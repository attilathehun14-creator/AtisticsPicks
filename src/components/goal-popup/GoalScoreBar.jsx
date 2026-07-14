import React from 'react';
import { motion } from 'framer-motion';

// ─────────────────────────────────────────────────────────────────────────────
// Compact goal score-update bar (DESKTOP only).
//
// Rendered by GoalNotificationManager via a portal into the homepage
// `#goal-bar-slot` (between the date selector and the filter bar). Shows only
// the score status of the goal that just happened, then auto-dismisses.
//
// Props mirror GoalPopup so the manager can pass the same event object:
//   homeTeam, awayTeam : string
//   homeGoals, awayGoals : number
//   scoringSide : 'home' | 'away'
//   minuteLabel : string
//   onClose : () => void
// ─────────────────────────────────────────────────────────────────────────────
export function GoalScoreBar({
  homeTeam = 'Ev Sahibi',
  awayTeam = 'Deplasman',
  homeGoals = 0,
  awayGoals = 0,
  scoringSide = 'home',
  minuteLabel = 'CANLI',
  onClose,
}) {
  const homeScored = scoringSide === 'home';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      role="status"
      aria-label="Gol skor güncellemesi"
      className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-gradient-to-r from-emerald-600/15 via-slate-900/70 to-emerald-600/15 px-3 py-1.5 text-sm shadow-[0_0_18px_rgba(16,185,129,0.22)]"
    >
      <span className="text-base leading-none" aria-hidden>⚽</span>
      <span className="font-bold uppercase tracking-wide text-emerald-400">Gol</span>
      <span className={`truncate font-semibold ${homeScored ? 'text-white' : 'text-slate-300'}`}>
        {homeTeam}
      </span>
      <span className="px-1 font-extrabold tabular-nums text-white">
        {homeGoals}<span className="mx-0.5 text-slate-400">–</span>{awayGoals}
      </span>
      <span className={`truncate font-semibold ${!homeScored ? 'text-white' : 'text-slate-300'}`}>
        {awayTeam}
      </span>
      <span className="ml-1 whitespace-nowrap rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
        {minuteLabel}
      </span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="ml-1 text-slate-400 transition-colors hover:text-white"
        >
          ✕
        </button>
      )}
    </motion.div>
  );
}
