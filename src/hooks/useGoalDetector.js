import { useEffect, useRef, useState } from 'react';

// Plays /sounds/goal.mp3 when a tracked match's goal count increments.
// The sound is sourced from futbol24.com's public /sounds/goal1.mp3 (licensed
// for our use). Detection works by remembering each match's previous total
// goal count in a ref keyed by match id; when the new total exceeds the old,
// the sound fires exactly once.
//
// Initial load is silent — until the ref has seen a row at least once we
// never know if its current count is "new", so we record but don't play.
//
// Only matches in live status codes 1, 2, 3 (in-play / half-time) trigger
// playback. A goal that was already on the row when the page loaded is
// treated as the baseline.
//
// Browser autoplay policy: every modern browser blocks audio playback until
// at least one user gesture has happened on the page. We install passive
// gesture listeners (pointer/mouse/wheel/scroll/keyboard/touch) that silently
// unlock the audio element on first interaction. If the user never
// interacts (or only switches into a backgrounded tab), the in-app
// AudioUnlockBanner component shows a "Sesi aç" button which performs an
// explicit click-triggered unlock.

const GOAL_SOUND_URL = '/sounds/goal.mp3';
const GOAL_CANCEL_SOUND_URL = '/sounds/goal-cancel.mp3';
const LIVE_STATUS_CODES = new Set([1, 2, 3]);
const DEBUG = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV;

let sharedAudio = null;
let sharedCancelAudio = null;
let audioUnlocked = false;
const unlockSubscribers = new Set();

function notifyUnlocked() {
  for (const fn of unlockSubscribers) {
    try { fn(audioUnlocked); } catch {}
  }
}

function getAudio() {
  if (typeof window === 'undefined') return null;
  if (sharedAudio) return sharedAudio;
  try {
    sharedAudio = new Audio(GOAL_SOUND_URL);
    sharedAudio.preload = 'auto';
    sharedAudio.volume = 0.7;
    sharedAudio.load();
  } catch {
    sharedAudio = null;
  }
  return sharedAudio;
}

function getCancelAudio() {
  if (typeof window === 'undefined') return null;
  if (sharedCancelAudio) return sharedCancelAudio;
  try {
    sharedCancelAudio = new Audio(GOAL_CANCEL_SOUND_URL);
    sharedCancelAudio.preload = 'auto';
    sharedCancelAudio.volume = 0.7;
    sharedCancelAudio.load();
  } catch {
    sharedCancelAudio = null;
  }
  return sharedCancelAudio;
}

// Explicit unlock — call from a real user click handler. Plays the audio with
// sound briefly (then resets). After this resolves, audioUnlocked is true and
// future playGoalSound() calls work even when the tab is backgrounded.
export function tryUnlockAudio() {
  const audio = getAudio();
  if (!audio) return Promise.resolve(false);
  if (audioUnlocked) return Promise.resolve(true);

  return new Promise((resolve) => {
    try {
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          // Let it play for a moment so the browser's gesture-credit sticks,
          // then pause + reset for the next real goal.
          setTimeout(() => {
            try { audio.pause(); audio.currentTime = 0; } catch {}
            audioUnlocked = true;
            notifyUnlocked();
            if (DEBUG) console.info('[goal-sound] audio unlocked (explicit)');
            resolve(true);
          }, 200);
        }).catch((err) => {
          if (DEBUG) console.warn('[goal-sound] explicit unlock blocked:', err?.message || err);
          resolve(false);
        });
      } else {
        audioUnlocked = true;
        notifyUnlocked();
        resolve(true);
      }
    } catch (err) {
      if (DEBUG) console.warn('[goal-sound] explicit unlock threw:', err?.message || err);
      resolve(false);
    }
  });
}

// Hook that returns true once the audio element is unlocked. Components can
// use this to hide an "enable sound" prompt.
export function useAudioUnlocked() {
  const [unlocked, setUnlocked] = useState(audioUnlocked);
  useEffect(() => {
    unlockSubscribers.add(setUnlocked);
    setUnlocked(audioUnlocked);
    return () => { unlockSubscribers.delete(setUnlocked); };
  }, []);
  return unlocked;
}

let passiveListenersInstalled = false;
function installPassiveUnlockListeners() {
  if (typeof window === 'undefined') return;
  if (passiveListenersInstalled) return;
  passiveListenersInstalled = true;

  const passiveUnlock = () => {
    if (audioUnlocked) return;
    const audio = getAudio();
    if (!audio) return;
    const wasVolume = audio.volume;
    const wasMuted = audio.muted;
    audio.muted = true;
    audio.volume = 0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = wasMuted;
        audio.volume = wasVolume;
        audioUnlocked = true;
        notifyUnlocked();
        if (DEBUG) console.info('[goal-sound] audio unlocked (passive)');
      }).catch(() => {
        audio.muted = wasMuted;
        audio.volume = wasVolume;
      });
    } else {
      audio.muted = wasMuted;
      audio.volume = wasVolume;
      audioUnlocked = true;
      notifyUnlocked();
    }
  };

  const opts = { capture: true, passive: true };
  const events = [
    'pointerdown', 'pointerup',
    'mousedown', 'mouseup',
    'wheel',
    'keydown', 'keyup',
    'touchstart', 'touchend',
    'click',
  ];
  for (const ev of events) {
    window.addEventListener(ev, passiveUnlock, opts);
  }
}

function playGoalSound() {
  const audio = getAudio();
  if (!audio) return;
  if (DEBUG) console.info('[goal-sound] play attempt — unlocked:', audioUnlocked);
  try {
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (DEBUG) console.info('[goal-sound] play started');
      }).catch((err) => {
        if (DEBUG) console.warn('[goal-sound] play blocked:', err?.message || err);
      });
    }
  } catch (err) {
    if (DEBUG) console.warn('[goal-sound] play threw:', err?.message || err);
  }
}

function playGoalCancelSound() {
  const audio = getCancelAudio();
  if (!audio) return;
  if (DEBUG) console.info('[goal-cancel] play attempt — unlocked:', audioUnlocked);
  try {
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (DEBUG) console.info('[goal-cancel] play started');
      }).catch((err) => {
        if (DEBUG) console.warn('[goal-cancel] play blocked:', err?.message || err);
      });
    }
  } catch (err) {
    if (DEBUG) console.warn('[goal-cancel] play threw:', err?.message || err);
  }
}

// Per-row goal animation helper. Returns { homeJustScored, awayJustScored }
// which stay true for 10s after a goal is detected on that specific match
// row. Use one instance per match row (i.e. inside a row sub-component) so
// each match tracks its own previous goal counts.
export function useGoalAnimation(matchItem) {
  const [homeJustScored, setHomeJustScored] = useState(false);
  const [awayJustScored, setAwayJustScored] = useState(false);
  const [homeJustCancelled, setHomeJustCancelled] = useState(false);
  const [awayJustCancelled, setAwayJustCancelled] = useState(false);
  const prevHomeRef = useRef(null);
  const prevAwayRef = useRef(null);

  // null/undefined live goals = "unknown this tick" → coerce to NaN so the
  // Number.isFinite guards below SKIP it. Number(null) is 0 (finite!), which
  // would read a transient null score as "0 goals" and fire a phantom
  // cancel→score flash, then a phantom score when the real value returns.
  const home = matchItem?.live_home_goals == null ? NaN : Number(matchItem.live_home_goals);
  const away = matchItem?.live_away_goals == null ? NaN : Number(matchItem.live_away_goals);
  const status = Number(matchItem?.live_status_code);
  const isLive = LIVE_STATUS_CODES.has(status);

  useEffect(() => {
    const prevHome = prevHomeRef.current;
    const prevAway = prevAwayRef.current;
    const timers = [];
    // Mutually exclusive: scored and cancelled flags for the SAME side must
    // never be true at the same time, or rendering applies conflicting
    // colour + line-through + zoom CSS in one tick. Whichever direction
    // fired last wins; the opposite flag is force-cleared.
    if (isLive && prevHome != null && Number.isFinite(home)) {
      if (home > prevHome) {
        setHomeJustScored(true);
        setHomeJustCancelled(false);
        timers.push(setTimeout(() => setHomeJustScored(false), 10000));
      } else if (home < prevHome) {
        setHomeJustCancelled(true);
        setHomeJustScored(false);
        timers.push(setTimeout(() => setHomeJustCancelled(false), 10000));
      }
    }
    if (isLive && prevAway != null && Number.isFinite(away)) {
      if (away > prevAway) {
        setAwayJustScored(true);
        setAwayJustCancelled(false);
        timers.push(setTimeout(() => setAwayJustScored(false), 10000));
      } else if (away < prevAway) {
        setAwayJustCancelled(true);
        setAwayJustScored(false);
        timers.push(setTimeout(() => setAwayJustCancelled(false), 10000));
      }
    }
    if (Number.isFinite(home)) prevHomeRef.current = home;
    if (Number.isFinite(away)) prevAwayRef.current = away;
    return () => { timers.forEach((t) => clearTimeout(t)); };
  }, [home, away, isLive]);

  return { homeJustScored, awayJustScored, homeJustCancelled, awayJustCancelled };
}

// Pass the FLAT list of match rows that carry live_home_goals / live_away_goals.
// For bundle sections, flatten kombine_matches / roll_matches into a single array
// before passing in.
export function useGoalDetector(rows) {
  const prevRef = useRef(new Map());

  useEffect(() => {
    getAudio();
    installPassiveUnlockListeners();
  }, []);

  useEffect(() => {
    if (!Array.isArray(rows)) return;

    let anyGoalIncrement = false;
    let anyGoalCancel = false;
    const seenIds = new Set();

    for (const row of rows) {
      if (!row || row.id == null) continue;
      const id = row.id;
      seenIds.add(id); // keep tracking this row so its baseline is retained

      // CRITICAL: do NOT coerce null/undefined goals to 0. A transient null —
      // e.g. a non-goal Mackolik event (card / sub / period) that momentarily
      // nulls the score before the next sync restores it — must be treated as
      // "unknown this tick", not "0 goals". Coercing to 0 fired a phantom
      // cancel (1 -> 0) followed by a phantom goal (0 -> 1) on the next sync.
      // Skip the comparison but keep the last known count so a REAL goal that
      // lands right after a null tick is still detected.
      const hv = row.live_home_goals;
      const av = row.live_away_goals;
      const home = Number(hv);
      const away = Number(av);
      if (hv == null || av == null || !Number.isFinite(home) || !Number.isFinite(away)) {
        continue;
      }

      const totalGoals = home + away;
      const status = Number(row.live_status_code ?? 0);

      const prev = prevRef.current.get(id);
      if (prev !== undefined && LIVE_STATUS_CODES.has(status)) {
        if (totalGoals > prev) {
          anyGoalIncrement = true;
          if (DEBUG) console.info(`[goal-sound] goal detected on match ${id}: ${prev} -> ${totalGoals}`);
        } else if (totalGoals < prev) {
          anyGoalCancel = true;
          if (DEBUG) console.info(`[goal-sound] goal cancel detected on match ${id}: ${prev} -> ${totalGoals}`);
        }
      }
      prevRef.current.set(id, totalGoals);
    }

    for (const id of [...prevRef.current.keys()]) {
      if (!seenIds.has(id)) prevRef.current.delete(id);
    }

    // If a goal AND cancel land in the same tick (rare but possible if two
    // matches updated together), play both — the cancel fires slightly later
    // so the user can distinguish them.
    if (anyGoalIncrement) playGoalSound();
    if (anyGoalCancel) {
      if (anyGoalIncrement) setTimeout(playGoalCancelSound, 700);
      else playGoalCancelSound();
    }
  }, [rows]);
}
