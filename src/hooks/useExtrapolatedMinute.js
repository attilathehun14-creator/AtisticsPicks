import { useEffect, useState } from 'react';

// Mackolik's long-poll stream only pushes events on score / period changes —
// minute increments don't fire their own events. So the `live_status_label`
// we read from the DB stays frozen at the minute of the last meaningful
// event until the next one arrives. Without compensation, the UI shows
// "Canlı 23'" for two minutes straight, then jumps to "Canlı 26'".
//
// This hook extrapolates the displayed minute client-side using wall-clock
// drift from `live_last_synced_at`. It does NOT mutate the DB row; it only
// affects rendering, and only for the "pure live minute" case:
//
//   ✓ "23"   / "23'"   → bumps to "24'" after a minute, "25'" after two…
//   ✗ "45+1" / "90+3"  → stoppage time, Mackolik will push the actual value
//   ✗ "IY"             → halftime, no minute concept
//   ✗ "MS"             → finished, terminal state
//
// Returns a string like "24'" when extrapolation applies, otherwise null
// (caller falls back to its existing label rendering).
export function useExtrapolatedMinute(match) {
  const liveStatusCode = Number(match?.live_status_code ?? match?.liveStatusCode ?? 0);
  const rawLabel = String(match?.live_status_label ?? match?.statusLabel ?? '').trim();
  const syncedAtRaw = match?.live_last_synced_at ?? match?.liveLastSyncedAt;

  const isLive = liveStatusCode === 1 || liveStatusCode === 3;
  const baseMatch = isLive ? rawLabel.match(/^(\d+)'?$/) : null;
  const shouldExtrapolate = Boolean(baseMatch && syncedAtRaw);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!shouldExtrapolate) return;
    // Immediate refresh: without this, the first 60s after a match flips
    // live show a stale `now` (initialized at component mount, which may be
    // hours before kickoff if the tab was open through pre-match). That
    // makes driftMin clamp to 0 and the display freeze at the base minute
    // for a full minute before the 10s interval catches up.
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(t);
  }, [shouldExtrapolate]);

  if (!shouldExtrapolate) return null;

  const baseMinute = Number(baseMatch[1]);
  const syncedAt = new Date(syncedAtRaw).getTime();
  if (!Number.isFinite(syncedAt)) return null;

  // Whole-minute drift from the last sync. Capped at 30 — long enough to
  // cover Mackolik's "quiet matches" (no goals/cards/period changes push
  // long-poll events, only meaningful events do) while still preventing
  // unbounded extrapolation if Mackolik goes completely silent. With the
  // 5-min reconcile loop the displayed minute resyncs anyway; this cap
  // just stops the badge from freezing at base+5 between reconciles.
  const driftMin = Math.max(0, Math.floor((now - syncedAt) / 60_000));
  const next = baseMinute + Math.min(driftMin, 30);

  // Don't extrapolate past half boundaries. At 45 / 90 Mackolik emits IY /
  // 90+1' / MS events; bumping to "46'" while the match is actually in the
  // half-time tunnel would be wrong.
  if (baseMinute <= 45 && next > 45) return `45'`;
  if (baseMinute <= 90 && next > 90) return `90'`;

  return `${next}'`;
}
