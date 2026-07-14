// Mackolik live ingest worker.
//
// Two concurrent loops:
//   1) LONG-POLL primary path — opens a held HTTP request against
//      lp.mackolik.com/?eId=N and reacts to events the instant Mackolik
//      pushes them. Per-match score / status changes hit the DB in ~1s.
//   2) RECONCILE safety net — every 5 minutes calls the existing
//      mackolik-live-sync edge function (which does the full ?date=
//      snapshot scan). Catches anything long-poll missed (connection
//      drops, pre-match metadata, late corrections).
//
// The watch cache (live_source_match_id → [{table,id}, …]) is refreshed
// every 60s from the DB via service_role. Matches that don't yet have a
// live_source_match_id (cold rows) are bound by the reconcile path.

import { writeFile } from 'node:fs/promises';

// We hit PostgREST directly with fetch instead of @supabase/supabase-js.
// supabase-js eagerly constructs a Realtime client (websocket) on creation,
// which Node 20 doesn't satisfy natively and we don't need for a worker.

const SUPABASE_URL = process.env.SUPABASE_URL
  || process.env.VITE_SUPABASE_URL
  || 'https://ksyklydaapcnucqxanam.supabase.co';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const RECONCILE_ENDPOINT = process.env.MACKOLIK_LIVE_SYNC_ENDPOINT
  || `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/mackolik-live-sync`;
const RECONCILE_INTERVAL_MS = Number(process.env.MACKOLIK_RECONCILE_INTERVAL_MS || 300_000); // 5 min
const RECONCILE_TIMEOUT_MS = Number(process.env.MACKOLIK_LIVE_SYNC_TIMEOUT_MS || 45_000);
const WATCH_REFRESH_MS = Number(process.env.MACKOLIK_WATCH_REFRESH_MS || 60_000);
const LP_TIMEOUT_MS = Number(process.env.MACKOLIK_LP_TIMEOUT_MS || 65_000);

const heartbeatFile = process.env.MACKOLIK_LIVE_SYNC_HEARTBEAT_FILE || '/tmp/mackolik-live-runner-heartbeat';
const apiKey = process.env.SUPABASE_ANON_KEY
  || process.env.VITE_SUPABASE_ANON_KEY
  || process.env.SUPABASE_PUBLISHABLE_KEY
  || '';
const cronSecret = process.env.MACKOLIK_CRON_SECRET || '';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (level, payload) => {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, ...payload });
  (level === 'error' ? console.error : console.log)(line);
};

let shuttingDown = false;
process.on('SIGINT', () => { shuttingDown = true; log('info', { event: 'shutdown', signal: 'SIGINT' }); setTimeout(() => process.exit(0), 100); });
process.on('SIGTERM', () => { shuttingDown = true; log('info', { event: 'shutdown', signal: 'SIGTERM' }); setTimeout(() => process.exit(0), 100); });

const updateHeartbeat = async () => {
  try { await writeFile(heartbeatFile, `${Date.now()}\n`, 'utf8'); } catch {}
};

const MACKOLIK_HEADERS = {
  'accept': '*/*',
  'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
  'referer': 'https://arsiv.mackolik.com/',
  'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksLiveSync/3.0; long-poll)',
};

const POSTGREST = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1`;
const sbHeaders = () => ({
  'apikey': SERVICE_ROLE_KEY,
  'authorization': `Bearer ${SERVICE_ROLE_KEY}`,
  'content-type': 'application/json',
  'accept': 'application/json',
});

async function sbSelect(table, query) {
  const url = `${POSTGREST}/${table}?${query}`;
  const r = await fetch(url, { headers: sbHeaders() });
  if (!r.ok) throw new Error(`select ${table} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function sbRpc(name, body) {
  const url = `${POSTGREST}/rpc/${name}`;
  const r = await fetch(url, { method: 'POST', headers: sbHeaders(), body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`rpc ${name} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const text = await r.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return text; }
}

// ──────────────────────────────────────────────────────────────────────────
// Watch cache: live_source_match_id → [{ table, id }, …]
// One match_id can map to multiple rows (a single fixture can appear in
// daily_matches + a roll + a kombine at the same time).
// ──────────────────────────────────────────────────────────────────────────

const watchCache = new Map();
let watchCacheUpdatedAt = 0;

async function refreshWatchCache() {
  if (!SERVICE_ROLE_KEY) return;
  try {
    // Single RPC instead of five PostgREST SELECTs. The function encapsulates
    // the active-date window + parent-table joins; we just consume the flat
    // list and bucket by match_id.
    const rows = await sbRpc('get_live_watch_list', {});
    if (!Array.isArray(rows)) {
      log('error', { event: 'watch_cache_error', message: 'unexpected_shape' });
      return;
    }

    const next = new Map();
    for (const r of rows) {
      const k = Number(r.live_source_match_id);
      if (!Number.isFinite(k)) continue;
      const arr = next.get(k) || [];
      arr.push({ table: r.target_table, id: Number(r.target_id) });
      next.set(k, arr);
    }

    watchCache.clear();
    for (const [k, v] of next) watchCache.set(k, v);
    watchCacheUpdatedAt = Date.now();
    log('info', { event: 'watch_cache_refreshed', matches: watchCache.size });
  } catch (e) {
    log('error', { event: 'watch_cache_error', message: String(e?.message || e) });
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Long-poll loop
// ──────────────────────────────────────────────────────────────────────────

let latestEventId = null;
let lpEventsApplied = 0;
let lpLastEventAt = 0;

async function bootstrapEventId() {
  const r = await fetch('https://vd.mackolik.com/livedata?group=0', { headers: MACKOLIK_HEADERS });
  if (!r.ok) throw new Error(`bootstrap_status_${r.status}`);
  const j = await r.json();
  if (!j.eId) throw new Error('bootstrap_missing_eId');
  latestEventId = j.eId;
  log('info', { event: 'lp_bootstrap', eId: latestEventId });
}

// Status label → status_code. Mackolik feeds use Turkish convention:
//   '' / 'NS'      → 0 (not started)
//   "X'" / '90+X'  → 1 (live)
//   'DA'           → 1 (interval — we still treat as live for UI purposes)
//   'IY'           → 2 (half-time)
//   'MS' / 'M.S.'  → 4 (full time)
//   'BTM' / 'ERT'  → other terminal codes; reconcile path covers them
function labelToStatusCode(label) {
  const l = String(label || '').trim().toUpperCase();
  if (!l || l === 'NS' || l === 'BAŞLAMADI') return 0;
  if (l === 'MS' || l === 'M.S.') return 4;
  if (l === 'IY' || l === 'I.Y.') return 2;
  if (/^\d+'$/.test(l) || /^\d+\+\d+'$/.test(l) || l === 'DA' || l.startsWith('UZ.')) return 1;
  return 1; // unknown labels — assume live; reconcile will correct
}

function parseFootballEvent(ev) {
  // Position layout observed via Playwright capture:
  //   [0]=eId, [2]=match_id, [3]='1-0', [4]=status_label, [5]=home_g,
  //   [6]=away_g, [12]=home_name, [13]=away_name, [22]=sport_id (1=football)
  if (!Array.isArray(ev) || ev.length < 23) return null;
  const sportId = ev[ev.length - 1];
  if (sportId !== 1) return null; // football only
  const matchId = Number(ev[2]);
  if (!Number.isFinite(matchId)) return null;
  const statusLabel = String(ev[4] || '').trim();
  const homeGoals = Number.isFinite(Number(ev[5])) ? Number(ev[5]) : null;
  const awayGoals = Number.isFinite(Number(ev[6])) ? Number(ev[6]) : null;
  const liveScore = homeGoals != null && awayGoals != null ? `${homeGoals}:${awayGoals}` : null;
  return {
    matchId,
    snapshot: {
      live_source_match_id: matchId,
      live_status_code: labelToStatusCode(statusLabel),
      live_status_label: statusLabel || null,
      live_home_goals: homeGoals,
      live_away_goals: awayGoals,
      live_score: liveScore,
      live_last_synced_at: new Date().toISOString(),
    },
  };
}

async function applyEventToWatchedRows(parsed) {
  const hits = watchCache.get(parsed.matchId);
  if (!hits || hits.length === 0) return 0;
  // Group by table → single RPC call per table.
  const byTable = new Map();
  for (const { table, id } of hits) {
    const arr = byTable.get(table) || [];
    arr.push({ id, ...parsed.snapshot });
    byTable.set(table, arr);
  }
  let totalUpdated = 0;
  for (const [table, rows] of byTable) {
    try {
      const data = await sbRpc('apply_live_snapshots', { p_table: table, p_rows: rows });
      if (typeof data === 'number') totalUpdated += data;
    } catch (e) {
      log('error', { event: 'rpc_error', table, rows: rows.length, message: String(e?.message || e) });
    }
  }
  return totalUpdated;
}

async function longPollOnce() {
  if (latestEventId == null) {
    try { await bootstrapEventId(); } catch (e) {
      log('error', { event: 'lp_bootstrap_failed', message: String(e?.message || e) });
      await wait(2000);
      return;
    }
  }
  const url = `https://lp.mackolik.com/?eId=${latestEventId}&callback=_p`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LP_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const r = await fetch(url, { headers: MACKOLIK_HEADERS, signal: controller.signal });
    const text = await r.text();
    if (!r.ok) {
      log('error', { event: 'lp_http_error', status: r.status, durationMs: Date.now() - startedAt });
      await wait(1000);
      return;
    }
    const m = text.match(/^_p\((.+)\);?\s*$/s);
    if (!m) {
      log('error', { event: 'lp_bad_body', preview: text.slice(0, 100) });
      await wait(1000);
      return;
    }
    let parsed;
    try { parsed = JSON.parse(m[1]); } catch (e) {
      log('error', { event: 'lp_json_error', message: String(e?.message || e) });
      await wait(1000);
      return;
    }
    const events = Array.isArray(parsed.e) ? parsed.e : [];
    if (events.length === 0) {
      // Server held until timeout, no new events. Just reconnect.
      return;
    }

    let applied = 0;
    let footballEvents = 0;
    for (const ev of events) {
      if (!Array.isArray(ev) || ev.length < 1) continue;
      const eid = Number(ev[0]);
      if (Number.isFinite(eid) && eid > latestEventId) latestEventId = eid;
      const p = parseFootballEvent(ev);
      if (!p) continue;
      footballEvents += 1;
      const n = await applyEventToWatchedRows(p);
      applied += n;
    }
    lpEventsApplied += applied;
    if (applied > 0) {
      lpLastEventAt = Date.now();
      log('info', { event: 'lp_applied', durationMs: Date.now() - startedAt, footballEvents, applied, latestEventId });
    }
    await updateHeartbeat();
  } catch (e) {
    if (shuttingDown) return;
    const aborted = controller.signal.aborted;
    log('error', {
      event: aborted ? 'lp_timeout' : 'lp_fetch_error',
      durationMs: Date.now() - startedAt,
      message: String(e?.message || e),
    });
    await wait(500);
  } finally {
    clearTimeout(timer);
  }
}

async function longPollLoop() {
  while (!shuttingDown) {
    await longPollOnce();
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Reconcile loop — calls the edge function every RECONCILE_INTERVAL_MS.
// Existing semantics: fetches ?date= snapshots, applies via RPC. Safety net
// for anything long-poll missed (pre-match metadata, late corrections,
// cold rows without live_source_match_id, long-poll outages).
// ──────────────────────────────────────────────────────────────────────────

async function reconcileOnce() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RECONCILE_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const headers = { 'content-type': 'application/json' };
    if (apiKey) { headers.apikey = apiKey; headers.authorization = `Bearer ${apiKey}`; }
    if (cronSecret) headers['x-cron-secret'] = cronSecret;
    const r = await fetch(RECONCILE_ENDPOINT, { method: 'POST', headers, body: '{}', signal: controller.signal });
    const text = await r.text();
    if (!r.ok) {
      log('error', { event: 'reconcile_http_error', status: r.status, durationMs: Date.now() - startedAt, body: text.slice(0, 200) });
      return;
    }
    let parsed; try { parsed = JSON.parse(text); } catch { parsed = {}; }
    log('info', { event: 'reconcile_ok', durationMs: Date.now() - startedAt, updated: parsed.updated ?? 0, scanned: parsed.scanned });
  } catch (e) {
    if (shuttingDown) return;
    log('error', { event: 'reconcile_error', durationMs: Date.now() - startedAt, message: String(e?.message || e) });
  } finally {
    clearTimeout(timer);
  }
}

async function reconcileLoop() {
  // Initial reconcile immediately on startup — primes the watch cache via
  // edge function side too (binding cold rows with live_source_match_id).
  await reconcileOnce();
  while (!shuttingDown) {
    await wait(RECONCILE_INTERVAL_MS);
    if (shuttingDown) break;
    await reconcileOnce();
  }
}

async function watchCacheLoop() {
  await refreshWatchCache();
  while (!shuttingDown) {
    await wait(WATCH_REFRESH_MS);
    if (shuttingDown) break;
    await refreshWatchCache();
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Boot
// ──────────────────────────────────────────────────────────────────────────

if (!SERVICE_ROLE_KEY) {
  log('error', { event: 'startup_fatal', message: 'SUPABASE_SERVICE_ROLE_KEY missing — long-poll path cannot write to DB' });
  process.exit(2);
}
if (!cronSecret) log('warn', { event: 'startup_warning', message: 'MACKOLIK_CRON_SECRET missing — reconcile (edge fn) will 401' });
if (!apiKey) log('warn', { event: 'startup_warning', message: 'SUPABASE anon/publishable key missing — reconcile auth headers incomplete' });

log('info', {
  event: 'started',
  reconcileEndpoint: RECONCILE_ENDPOINT,
  reconcileIntervalMs: RECONCILE_INTERVAL_MS,
  watchRefreshMs: WATCH_REFRESH_MS,
  lpTimeoutMs: LP_TIMEOUT_MS,
  serviceRoleSet: Boolean(SERVICE_ROLE_KEY),
  cronSecretSet: Boolean(cronSecret),
  apiKeySet: Boolean(apiKey),
  pid: process.pid,
});

// Run all three loops concurrently.
await Promise.all([
  watchCacheLoop(),
  longPollLoop(),
  reconcileLoop(),
]);
