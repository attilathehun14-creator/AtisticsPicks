// Self-contained goal sound for the popup prototype.
//
// Intentionally INDEPENDENT of src/hooks/useGoalDetector.js — that existing
// live-goal sound module is left byte-for-byte untouched. This helper owns its
// own <audio> element pointing at the same /sounds/goal.mp3 asset and its own
// autoplay-unlock handling, so nothing in the existing architecture changes.

const GOAL_SOUND_URL = '/sounds/goal.mp3';

let audioEl = null;
let unlocked = false;
let listenersInstalled = false;

function getAudio() {
  if (typeof window === 'undefined') return null;
  if (audioEl) return audioEl;
  try {
    audioEl = new Audio(GOAL_SOUND_URL);
    audioEl.preload = 'auto';
    audioEl.volume = 0.7;
    audioEl.load();
  } catch {
    audioEl = null;
  }
  return audioEl;
}

export function playGoalSound() {
  const a = getAudio();
  if (!a) return;
  try {
    a.currentTime = 0;
    const p = a.play();
    if (p && typeof p.then === 'function') p.catch(() => { /* autoplay blocked */ });
  } catch { /* ignore */ }
}

// Unlock browser autoplay on the first real user gesture (works on any page).
// Plays a very brief, low-volume blip inside the gesture so Safari/iOS grants
// real playback for subsequent DB-triggered goal sounds. Returns a cleanup fn.
export function installGoalSoundUnlock() {
  if (typeof window === 'undefined' || listenersInstalled) return () => {};
  listenersInstalled = true;

  const unlock = () => {
    if (unlocked) return;
    const a = getAudio();
    if (!a) return;
    const prevVol = a.volume;
    try {
      a.muted = false;
      a.volume = 0.25;
      a.currentTime = 0;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          setTimeout(() => { try { a.pause(); a.currentTime = 0; a.volume = prevVol; } catch { /* ignore */ } }, 150);
          unlocked = true;
        }).catch(() => { a.volume = prevVol; });
      } else {
        a.volume = prevVol;
        unlocked = true;
      }
    } catch { a.volume = prevVol; }
  };

  const events = ['pointerdown', 'touchstart', 'keydown', 'click'];
  for (const e of events) window.addEventListener(e, unlock, { capture: true });

  return () => {
    listenersInstalled = false;
    for (const e of events) window.removeEventListener(e, unlock, true);
  };
}
