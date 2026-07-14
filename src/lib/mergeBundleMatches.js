// Merge the LIVE match snapshot (from a section's safe RPC — refreshed on
// every poll + Realtime event) with the SECURE premium-content snapshot
// (one-time fetch holding prediction + analysis).
//
// Why this exists: secureContent is fetched once on mount and never
// refreshed. Using it as the primary source of `displayMatches` freezes
// every live field (live_status_code, live_home_goals, live_away_goals,
// live_score, match_score) — the goal animation, score updates, and
// "Canlı 62'" badge all stop firing.
//
// Rule: live fields come from `liveMatches` (always). secure fields
// (prediction + analysis) overlay on top, keyed by `id`. No exceptions.
//
// Bundle cards (WhatsappSpecialRollCard, GununKombinesiCard) MUST go
// through this helper. Anything else risks the frozen-snapshot bug.
export function mergeBundleMatches(liveMatches, secureMatches) {
  const live = Array.isArray(liveMatches) ? liveMatches : [];
  const secure = Array.isArray(secureMatches) ? secureMatches : [];
  if (live.length === 0) return secure;
  if (secure.length === 0) return live;
  const byId = new Map();
  for (const s of secure) {
    if (s && s.id != null) byId.set(s.id, s);
  }
  return live.map((lm) => {
    const s = byId.get(lm?.id);
    if (!s) return lm;
    return {
      ...lm,
      prediction: s.prediction ?? lm.prediction,
      analysis: s.analysis ?? lm.analysis,
    };
  });
}
