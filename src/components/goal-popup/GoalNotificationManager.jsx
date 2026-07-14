import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabaseClient.js';
import { playGoalSound, installGoalSoundUnlock } from './goalSound.js';
import { GoalPopup } from './GoalPopup.jsx';
import { GoalScoreBar } from './GoalScoreBar.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Global goal-notification manager (PROTOTYPE).
//
// Mounted ONCE at the app root (outside <Routes>) so the popup can fire on ANY
// page, for ANY user (logged-in / anonymous / admin / moderator) — exactly as
// requested.
//
// HOW IT DETECTS A GOAL:
//   A DB trigger (trg_broadcast_goal_watch, see supabase/migrations/
//   20260711124000_broadcast_goal_watch_update.sql) fires on every UPDATE to
//   the three match tables and broadcasts an explicit whitelist of columns
//   (team names, live goals, live status — never `prediction`/`analysis`) to
//   the public 'goal-popup-watch' Realtime Broadcast topic. We subscribe to
//   that topic and compare `old.live_home_goals` / `old.live_away_goals`
//   against the new values. When a side's goal count increases while the
//   match is in-play, that is a goal — we surface it as a popup.
//
//   This used to run on raw postgres_changes (migration 20260513133000),
//   which required granting anon/authenticated table-level SELECT on these
//   tables. That grant let anyone read the locked `prediction` column
//   directly via PostgREST, bypassing all app-level unlock gating — a real
//   leak that was exploited in production. The grant was revoked (see
//   20260711120000) and postgres_changes replaced with this whitelisted
//   Broadcast so goal detection keeps working without re-opening it.
//
//   No new RPC, no polling, no DB/runner change beyond the trigger.
//   apply_live_snapshots already guarantees exactly one UPDATE per real
//   score change (idempotent dedup), so each goal produces exactly one
//   event. The existing goal SOUND + per-row animations (useGoalDetector /
//   useGoalAnimation on the home page) are completely untouched.
//
// COVERAGE NOTE: the trigger fires regardless of who can currently see the
//   row via RLS (SECURITY DEFINER), so — unlike the old postgres_changes
//   setup — pending/non-unlocked viewers now get goal popups for roll/
//   kombine inner matches too, not just daily_matches.
// ─────────────────────────────────────────────────────────────────────────────

const GOAL_WATCH_TOPIC = 'goal-popup-watch';
const LIVE_STATUS_CODES = new Set([1, 2, 3]);
const DISPLAY_MS = 10_000; // mobile popup: stays 10s, then auto-closes
const DESKTOP_BAR_MS = 12_000; // desktop score bar: stays 12s, then auto-closes
const MAX_QUEUE = 5;

function formatMinute(row) {
  const status = Number(row?.live_status_code);
  if (status === 2) return 'DEVRE ARASI';
  const label = String(row?.live_status_label ?? '').trim();
  const m = label.match(/^(\d+(?:\+\d+)?)'?$/);
  if (m) return `${m[1]}. DAKİKA`;
  if (label) return label.toUpperCase();
  return 'CANLI';
}

export default function GoalNotificationManager() {
  const [current, setCurrent] = useState(null);
  const [queue, setQueue] = useState([]);
  const timerRef = useRef(null);
  // Remembers the last score we popped per match id, so a re-delivered event
  // (or an unrelated label-only update) can never double-fire the same goal.
  const lastScoreRef = useRef(new Map());
  // Desktop (≥ md / 768px) shows the compact score bar in the homepage slot;
  // mobile keeps the original full-screen popup unchanged.
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // ── Realtime subscription (set up once) ───────────────────────────────────
  useEffect(() => {
    // Self-contained audio (see goalSound.js) — independent of the existing
    // useGoalDetector module, which stays byte-for-byte untouched. This unlocks
    // browser autoplay on the first user gesture so goal sounds work site-wide.
    const cleanupUnlock = installGoalSoundUnlock();

    const handleUpdate = (payload) => {
      const n = payload?.new;
      const o = payload?.old;
      if (!n || !o || n.id == null) return;

      if (!LIVE_STATUS_CODES.has(Number(n.live_status_code))) return;

      const newHome = Number(n.live_home_goals);
      const newAway = Number(n.live_away_goals);
      const oldHome = Number(o.live_home_goals);
      const oldAway = Number(o.live_away_goals);

      let scoringSide = null;
      if (Number.isFinite(newHome) && Number.isFinite(oldHome) && newHome > oldHome) scoringSide = 'home';
      else if (Number.isFinite(newAway) && Number.isFinite(oldAway) && newAway > oldAway) scoringSide = 'away';
      if (!scoringSide) return;

      const key = `${n.id}`;
      const scoreSig = `${newHome}-${newAway}`;
      if (lastScoreRef.current.get(key) === scoreSig) return; // already shown
      lastScoreRef.current.set(key, scoreSig);

      // Play the popup's own goal sound (independent of the section detector).
      playGoalSound();

      const event = {
        key: `${key}:${scoreSig}:${Date.now()}`,
        homeTeam: n.home_team || 'Ev Sahibi',
        awayTeam: n.away_team || 'Deplasman',
        homeGoals: Number.isFinite(newHome) ? newHome : 0,
        awayGoals: Number.isFinite(newAway) ? newAway : 0,
        scoringSide,
        minuteLabel: formatMinute(n),
      };

      setQueue((q) => (q.length >= MAX_QUEUE ? q : [...q, event]));
    };

    const channel = supabase.channel(GOAL_WATCH_TOPIC);
    channel.on('broadcast', { event: 'goal-check' }, ({ payload }) => {
      handleUpdate({ new: payload?.new, old: payload?.old });
    });
    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
      cleanupUnlock();
    };
  }, []);

  // ── Dev-only preview: run `__previewGoalPopup()` in the browser console to
  //    see the popup without waiting for a real goal. Stripped from prod. ─────
  useEffect(() => {
    if (!import.meta.env?.DEV || typeof window === 'undefined') return undefined;
    window.__previewGoalPopup = (opts = {}) => {
      playGoalSound();
      setQueue((q) => [
        ...q,
        {
          key: `preview:${Date.now()}`,
          homeTeam: opts.homeTeam || 'Ankaraspor',
          awayTeam: opts.awayTeam || 'Bursa',
          homeGoals: opts.homeGoals ?? 1,
          awayGoals: opts.awayGoals ?? 0,
          scoringSide: opts.scoringSide || 'home',
          minuteLabel: opts.minuteLabel || '38. DAKİKA',
        },
      ]);
    };
    return () => { delete window.__previewGoalPopup; };
  }, []);

  // ── Promote next queued goal when nothing is showing ──────────────────────
  useEffect(() => {
    if (current || queue.length === 0) return;
    setCurrent(queue[0]);
    setQueue((q) => q.slice(1));
  }, [current, queue]);

  // ── Auto-dismiss after 10s ────────────────────────────────────────────────
  useEffect(() => {
    if (!current) return undefined;
    timerRef.current = setTimeout(() => setCurrent(null), isDesktop ? DESKTOP_BAR_MS : DISPLAY_MS);
    return () => clearTimeout(timerRef.current);
  }, [current, isDesktop]);

  const handleClose = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setCurrent(null);
  };

  // Desktop: compact score bar portaled into the homepage slot (between the
  // date selector and the filter bar). If that slot isn't on the page (user is
  // not on the homepage), nothing renders — the goal sound still plays.
  if (isDesktop) {
    const slotEl = typeof document !== 'undefined' ? document.getElementById('goal-bar-slot') : null;
    if (!slotEl) return null;
    return createPortal(
      <AnimatePresence>
        {current && (
          <GoalScoreBar
            key={current.key}
            homeTeam={current.homeTeam}
            awayTeam={current.awayTeam}
            homeGoals={current.homeGoals}
            awayGoals={current.awayGoals}
            scoringSide={current.scoringSide}
            minuteLabel={current.minuteLabel}
            onClose={handleClose}
          />
        )}
      </AnimatePresence>,
      slotEl,
    );
  }

  // Mobile: original full-screen popup, unchanged.
  return (
    <AnimatePresence>
      {current && (
        <GoalPopup
          key={current.key}
          homeTeam={current.homeTeam}
          awayTeam={current.awayTeam}
          homeGoals={current.homeGoals}
          awayGoals={current.awayGoals}
          scoringSide={current.scoringSide}
          minuteLabel={current.minuteLabel}
          onClose={handleClose}
        />
      )}
    </AnimatePresence>
  );
}
