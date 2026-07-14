// Secondary long-poll subscriber. Acts as a redundancy / failover path for
// the PM2 `mackolik-live-runner` on the VDS. Invoked by pg_cron once per
// minute; each invocation pulls the last ~60s of Mackolik events and
// applies them to our DB.
//
// Why a separate subscriber (instead of trusting the VDS runner alone):
//   - If the VDS reboots or the runner crashes, the primary path stops.
//   - `apply_live_snapshots` is idempotent (UPDATEs only on state diff), so
//     overlapping writes from both subscribers are free; the "loser" is a
//     no-op UPDATE that doesn't even fire downstream triggers.
//
// The lookback strategy:
//   1. Fetch `?group=0` to learn the current global eId.
//   2. Long-poll with `eId = current - LOOKBACK` so the server returns
//      immediately with the most recent N events (stale-cursor → instant
//      response, ~290ms in our probes).
//   3. Apply only events matching our watched matches; ignore the rest.
//
// Failure modes / mitigations:
//   - Mackolik 5xx → log + return; pg_cron retries next minute.
//   - Long-poll body shape changes → graceful skip per-event.
//   - Event format flag (sport_id at last position) → filter to football (1).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
import { buildCorsHeaders } from './cors.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CRON_SECRET = Deno.env.get('MACKOLIK_CRON_SECRET') ?? '';

// How many event-IDs back to look. Mackolik emits ~0.1–0.5 events/sec
// globally during peak. 250 covers a ~1–2 minute window — plenty of
// overlap between consecutive cron firings without huge over-fetch.
const LOOKBACK = 250;
const LP_TIMEOUT_MS = 10_000;
const GROUP_TIMEOUT_MS = 8_000;

const ALLOWED_FETCH_HOSTS = new Set(['vd.mackolik.com', 'lp.mackolik.com']);
function assertAllowedUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('fetch_protocol_denied');
  if (!ALLOWED_FETCH_HOSTS.has(u.hostname)) throw new Error(`fetch_host_denied:${u.hostname}`);
}

const MACKOLIK_HEADERS: Record<string, string> = {
  accept: '*/*',
  'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
  referer: 'https://arsiv.mackolik.com/',
  'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksLPSecondary/1.0; +https://atisticspicks.com)',
};

function labelToStatusCode(label: string): number {
  const l = label.trim().toUpperCase();
  if (!l || l === 'NS' || l === 'BAŞLAMADI') return 0;
  if (l === 'MS' || l === 'M.S.') return 4;
  if (l === 'IY' || l === 'I.Y.') return 2;
  if (/^\d+'?$/.test(l) || /^\d+\+\d+'?$/.test(l) || l === 'DA' || l.startsWith('UZ.')) return 1;
  return 1;
}

type Snapshot = {
  live_source_match_id: number;
  live_status_code: number;
  live_status_label: string | null;
  live_home_goals: number | null;
  live_away_goals: number | null;
  live_score: string | null;
  live_last_synced_at: string;
};

function parseFootballEvent(ev: unknown): { matchId: number; snapshot: Snapshot } | null {
  if (!Array.isArray(ev) || ev.length < 23) return null;
  const sportId = Number(ev[ev.length - 1]);
  if (sportId !== 1) return null;
  const matchId = Number(ev[2]);
  if (!Number.isFinite(matchId)) return null;
  const statusLabel = String(ev[4] ?? '').trim();
  const homeRaw = Number(ev[5]);
  const awayRaw = Number(ev[6]);
  const homeGoals = Number.isFinite(homeRaw) ? homeRaw : null;
  const awayGoals = Number.isFinite(awayRaw) ? awayRaw : null;
  return {
    matchId,
    snapshot: {
      live_source_match_id: matchId,
      live_status_code: labelToStatusCode(statusLabel),
      live_status_label: statusLabel || null,
      live_home_goals: homeGoals,
      live_away_goals: awayGoals,
      live_score: homeGoals != null && awayGoals != null ? `${homeGoals}:${awayGoals}` : null,
      live_last_synced_at: new Date().toISOString(),
    },
  };
}

async function fetchWithTimeout(url: string, timeoutMs: number, init: RequestInit = {}): Promise<Response> {
  assertAllowedUrl(url);
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, headers: { ...MACKOLIK_HEADERS, ...(init.headers as Record<string, string> | undefined) }, signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
}

type SupabaseClient = ReturnType<typeof createClient>;

async function loadWatchMap(supabase: SupabaseClient): Promise<Map<number, Array<{ table: string; id: number }>>> {
  // Single RPC: returns flat list (live_source_match_id, target_table, target_id)
  // for every match in the active-date window with a Mackolik binding.
  // Replaces 5 SELECTs + 2 client-side joins.
  const { data, error } = await supabase.rpc('get_live_watch_list');
  if (error) throw new Error(`watch_rpc: ${error.message}`);
  const rows = (data || []) as Array<{
    live_source_match_id: number;
    target_table: string;
    target_id: number;
  }>;

  const map = new Map<number, Array<{ table: string; id: number }>>();
  for (const r of rows) {
    const k = Number(r.live_source_match_id);
    if (!Number.isFinite(k)) continue;
    const arr = map.get(k) || [];
    arr.push({ table: r.target_table, id: Number(r.target_id) });
    map.set(k, arr);
  }
  return map;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const provided = req.headers.get('x-cron-secret') ?? '';
  if (!CRON_SECRET || provided !== CRON_SECRET) {
    return new Response(JSON.stringify({ success: false, error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const startedAt = Date.now();
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Step 1: discover the current global event id.
    const groupResp = await fetchWithTimeout('https://vd.mackolik.com/livedata?group=0', GROUP_TIMEOUT_MS);
    if (!groupResp.ok) throw new Error(`group0_status_${groupResp.status}`);
    const groupJson = await groupResp.json().catch(() => ({}));
    const currentEId = Number(groupJson.eId);
    if (!Number.isFinite(currentEId)) throw new Error('missing_eId');

    // Step 2: stale-cursor long-poll returns the recent backlog instantly.
    const startEId = currentEId - LOOKBACK;
    const lpResp = await fetchWithTimeout(`https://lp.mackolik.com/?eId=${startEId}&callback=_p`, LP_TIMEOUT_MS);
    if (!lpResp.ok) throw new Error(`lp_status_${lpResp.status}`);
    const lpText = await lpResp.text();
    const m = lpText.match(/^_p\((.+)\);?\s*$/s);
    if (!m) throw new Error('lp_bad_body');
    const lpJson = JSON.parse(m[1]);
    const rawEvents = Array.isArray(lpJson.e) ? lpJson.e : [];

    // Step 3: parse + filter to football, deduped per matchId.
    //
    // CRITICAL: when the 250-event backlog contains multiple events for the
    // same match (e.g. a goal + the subsequent minute tick, or two near-
    // simultaneous score updates), pushing them all into one
    // apply_live_snapshots call triggers undefined PostgreSQL `UPDATE FROM`
    // behaviour — only one of the duplicate rows in `new_data` is applied,
    // and the engine may arbitrarily pick the OLDER snapshot, rolling the
    // row backwards from the current state. That manifests on the client
    // as ghost goal-then-cancel animations every cron tick.
    //
    // The raw event stream is eId-ascending (oldest first), so the last
    // occurrence of each matchId in a Map is the freshest snapshot.
    const latestByMatch = new Map<number, { matchId: number; snapshot: Snapshot }>();
    for (const ev of rawEvents) {
      const p = parseFootballEvent(ev);
      if (p) latestByMatch.set(p.matchId, p);
    }
    const parsed = [...latestByMatch.values()];

    if (parsed.length === 0) {
      return new Response(JSON.stringify({
        success: true, currentEId, footballEvents: 0, applied: 0,
        durationMs: Date.now() - startedAt,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Step 4: load watch map and group events by target table.
    const watchMap = await loadWatchMap(supabase);
    const byTable = new Map<string, Array<Snapshot & { id: number }>>();
    let matchedEvents = 0;
    for (const p of parsed) {
      const hits = watchMap.get(p.matchId);
      if (!hits) continue;
      matchedEvents += 1;
      for (const { table, id } of hits) {
        const arr = byTable.get(table) || [];
        arr.push({ id, ...p.snapshot });
        byTable.set(table, arr);
      }
    }

    // Step 5: bulk-apply per table.
    let applied = 0;
    const perTable: Record<string, number> = {};
    for (const [table, rows] of byTable) {
      const { data, error } = await supabase.rpc('apply_live_snapshots', { p_table: table, p_rows: rows });
      if (error) {
        console.error('apply_live_snapshots error', table, error.message);
        continue;
      }
      const n = typeof data === 'number' ? data : 0;
      applied += n;
      perTable[table] = n;
    }

    return new Response(JSON.stringify({
      success: true,
      currentEId,
      footballEvents: parsed.length,
      matchedEvents,
      applied,
      perTable,
      watchedMatches: watchMap.size,
      durationMs: Date.now() - startedAt,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({
      success: false,
      error: e instanceof Error ? e.message : String(e),
      durationMs: Date.now() - startedAt,
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
