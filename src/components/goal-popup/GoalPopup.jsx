import React from 'react';
import { motion } from 'framer-motion';
import { X, Clock } from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// PRESENTATIONAL goal popup — pure UI, no data/realtime logic.
//
// Hero uses the supplied artwork at /gol.webp (stadium + flaming ball + "GOOOO!"
// speech bubble). The score bar + minute pill render below it on the card.
//
// Props:
//   homeTeam, awayTeam : string  — team names
//   homeGoals, awayGoals : number — current live score
//   scoringSide : 'home' | 'away' — which side just scored (for highlight)
//   minuteLabel : string         — e.g. "38. DAKİKA" / "DEVRE ARASI"
//   onClose : () => void         — fired by the X button / backdrop click
// ─────────────────────────────────────────────────────────────────────────────

// Generic placeholder shield (no real club logos available yet).
function Shield({ color, glow }) {
  return (
    <span
      className="goal-pop-shield"
      style={{ filter: glow ? 'drop-shadow(0 0 6px rgba(255,210,80,.9))' : 'none' }}
    >
      <svg width="28" height="32" viewBox="0 0 28 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <path
          d="M14 1.5 L26 5.5 V15 C26 23 20.5 28.5 14 30.5 C7.5 28.5 2 23 2 15 V5.5 Z"
          fill={color}
          stroke="rgba(255,255,255,.55)"
          strokeWidth="1.5"
        />
        <path d="M14 1.5 L26 5.5 V15 C26 23 20.5 28.5 14 30.5 Z" fill="rgba(0,0,0,.18)" />
      </svg>
    </span>
  );
}

export function GoalPopup({
  homeTeam = 'Ev Sahibi',
  awayTeam = 'Deplasman',
  homeGoals = 0,
  awayGoals = 0,
  scoringSide = 'home',
  minuteLabel = 'CANLI',
  onClose,
}) {
  const homeScored = scoringSide === 'home';
  const awayScored = scoringSide === 'away';

  return (
    <motion.div
      className="goal-pop-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-label="Gol bildirimi"
    >
      <motion.div
        className="goal-pop-card"
        initial={{ scale: 0.6, y: 30, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.7, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="goal-pop-close" onClick={onClose} aria-label="Kapat">
          <X className="w-4 h-4" />
        </button>

        {/* Hero artwork */}
        <div className="goal-pop-hero">
          <img src="/gol.webp" alt="GOOOL!" className="goal-pop-hero-img" draggable="false" />
        </div>

        {/* Score bar */}
        <div className="goal-pop-scorebar">
          <div className={`goal-pop-team left ${homeScored ? 'scored' : ''}`}>
            <Shield color="#2563eb" glow={homeScored} />
            <span className="goal-pop-team-name">{homeTeam}</span>
          </div>

          <div className="goal-pop-score">
            <span className={homeScored ? 'hot' : ''}>{homeGoals}</span>
            <span className="goal-pop-dash">-</span>
            <span className={awayScored ? 'hot' : ''}>{awayGoals}</span>
          </div>

          <div className={`goal-pop-team right ${awayScored ? 'scored' : ''}`}>
            <span className="goal-pop-team-name">{awayTeam}</span>
            <Shield color="#16a34a" glow={awayScored} />
          </div>
        </div>

        {/* Minute pill */}
        <div className="goal-pop-minute">
          <Clock className="w-3.5 h-3.5" />
          <span>{minuteLabel}</span>
        </div>

        <style>{`
          .goal-pop-overlay{
            position: fixed; inset: 0; z-index: 10000;
            display: flex; align-items: center; justify-content: center;
            padding: 1rem;
            background: rgba(2,6,23,.55);
            backdrop-filter: blur(4px);
          }
          .goal-pop-card{
            position: relative; width: 100%; max-width: 480px;
            border-radius: 22px; overflow: hidden;
            background: linear-gradient(180deg, #0b1a3a 0%, #102a5c 55%, #14532d 100%);
            box-shadow: 0 24px 70px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.06) inset;
          }
          .goal-pop-close{
            position: absolute; top: 12px; right: 12px; z-index: 5;
            width: 32px; height: 32px; border-radius: 9999px;
            display: flex; align-items: center; justify-content: center;
            background: rgba(0,0,0,.55); color: #e2e8f0;
            border: 1px solid rgba(255,255,255,.18);
            cursor: pointer; transition: background .15s, transform .15s;
          }
          .goal-pop-close:hover{ background: rgba(0,0,0,.85); transform: scale(1.06); }

          .goal-pop-hero{
            position: relative; width: 100%; line-height: 0;
            background: #0b1a3a; min-height: 120px;
          }
          .goal-pop-hero-img{
            display: block; width: 100%; height: auto; user-select: none;
            animation: goalPopHero .5s ease-out both;
          }

          .goal-pop-scorebar{
            position: relative; z-index: 2;
            margin: -14px 16px 0;
            display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
            gap: 8px; padding: 10px 12px;
            background: linear-gradient(180deg, rgba(2,6,23,.94), rgba(2,6,23,.85));
            border: 1px solid rgba(255,255,255,.1);
            border-radius: 16px;
            box-shadow: 0 10px 24px rgba(0,0,0,.45);
          }
          .goal-pop-team{ display: flex; align-items: center; gap: 8px; min-width: 0; }
          .goal-pop-team.right{ justify-content: flex-end; }
          .goal-pop-team-name{
            font-weight: 700; font-size: 15px; color: #e2e8f0;
            white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          }
          .goal-pop-team.scored .goal-pop-team-name{ color: #ffd23f; }
          .goal-pop-score{
            display: flex; align-items: center; gap: 6px;
            font-weight: 900; font-size: 30px; color: #fff;
            font-variant-numeric: tabular-nums; padding: 0 6px;
          }
          .goal-pop-score .hot{ color: #ffd23f; text-shadow: 0 0 14px rgba(255,210,80,.7); }
          .goal-pop-dash{ color: #64748b; }

          .goal-pop-minute{
            position: relative; z-index: 2;
            margin: 12px auto 16px;
            display: inline-flex; align-items: center; gap: 6px;
            padding: 5px 14px; border-radius: 9999px;
            background: rgba(2,6,23,.7);
            border: 1px solid rgba(52,211,153,.4);
            color: #6ee7b7; font-weight: 800; font-size: 12px;
            letter-spacing: .06em; text-transform: uppercase;
            left: 50%; transform: translateX(-50%);
          }

          @keyframes goalPopHero{
            0%{ transform: scale(1.06); opacity: 0; }
            100%{ transform: scale(1); opacity: 1; }
          }

          @media (prefers-reduced-motion: reduce){
            .goal-pop-hero-img{ animation: none !important; }
          }
        `}</style>
      </motion.div>
    </motion.div>
  );
}

export default GoalPopup;
