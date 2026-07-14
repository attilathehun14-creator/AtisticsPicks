import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
import { buildCorsHeaders } from './cors.ts';

type WatchRow = {
  id: number;
  match_date: string; // ISO yyyy-mm-dd
  home_team_unique_key: string | null;
  away_team_unique_key: string | null;
};

type LiveSnapshot = {
  matchId: number | null;
  statusCode: number | null;
  statusLabel: string;
  homeGoals: number | null;
  awayGoals: number | null;
  liveScore: string | null;
};

type TargetTable = 'daily_matches' | 'gunun_kombinesi_matches' | 'whatsapp_roll_matches';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const MACKOLIK_LIVEDATA_URL = Deno.env.get('MACKOLIK_LIVEDATA_URL') ?? 'https://vd.mackolik.com/livedata';

const ALLOWED_FETCH_HOSTS = new Set(['vd.mackolik.com']);
function assertAllowedUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('fetch_protocol_denied');
  if (!ALLOWED_FETCH_HOSTS.has(u.hostname)) throw new Error(`fetch_host_denied:${u.hostname}`);
}

const formatIsoToMackolik = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return `${m[3]}/${m[2]}/${m[1]}`;
};

const formatMackolikToIso = (value: string) => {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
};

const safeInt = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const offsetDate = (baseIso: string, dayOffset: number) => {
  const dt = new Date(`${baseIso}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + dayOffset);
  return dt.toISOString().slice(0, 10);
};

async function fetchMackolikDate(isoDate: string): Promise<unknown[]> {
  const mackolikDate = formatIsoToMackolik(isoDate);
  if (!mackolikDate) return [];

  const url = `${MACKOLIK_LIVEDATA_URL}?date=${encodeURIComponent(mackolikDate)}`;
  assertAllowedUrl(url);

  const response = await fetch(url, {
    headers: {
      'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
      'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksLiveSync/2.1)',
      'referer': 'https://arsiv.mackolik.com/',
    },
  });
  if (!response.ok) throw new Error(`Mackolik livedata failed for ${mackolikDate}: ${response.status}`);

  const parsed: { m?: unknown[] } = await response.json().catch(() => ({}));
  return Array.isArray(parsed.m) ? parsed.m : [];
}

function rowToSnapshot(row: unknown[]): { key: string; snapshot: LiveSnapshot } | null {
  if (!Array.isArray(row)) return null;
  const homeTeamId = safeInt(row[1]);
  const awayTeamId = safeInt(row[3]);
  // vd.mackolik.com m[] rows are length 38 with meta at index 36 (a trailing
  // flag sits at row[37]). Older arsiv rows put meta at the last index. Look
  // up index 36 first, then fall back to the last element, so this stays
  // resilient if Mackolik tweaks the shape again.
  const metaCandidate = row[36];
  const meta = Array.isArray(metaCandidate) ? metaCandidate : row[row.length - 1];
  const sportId = Array.isArray(meta) ? safeInt(meta[11]) : null;
  const rowDateIso = formatMackolikToIso(String(row[35] ?? row[34] ?? ''));
  if (!sportId || !homeTeamId || !awayTeamId || !rowDateIso) return null;

  const key = `${rowDateIso}|${sportId}:${homeTeamId}|${sportId}:${awayTeamId}`;

  return {
    key,
    snapshot: {
      matchId: safeInt(row[0]),
      statusCode: safeInt(row[5]),
      statusLabel: String(row[6] ?? '').trim(),
      // row[12]/row[13] are the full-time home/away goal counts. row[7] is the
      // half-time pretty string ("1-1") which is misleading post-match — never
      // prefer it when we have the integer goal counts.
      homeGoals: safeInt(row[12]),
      awayGoals: safeInt(row[13]),
      liveScore: String(row[7] ?? '').trim() || null,
    },
  };
}

function snapshotToUpdate(snapshot: LiveSnapshot) {
  const scoreValue = Number.isFinite(Number(snapshot.homeGoals)) && Number.isFinite(Number(snapshot.awayGoals))
    ? `${snapshot.homeGoals}:${snapshot.awayGoals}`
    : snapshot.liveScore;
  return {
    live_source_match_id: snapshot.matchId,
    live_status_code: snapshot.statusCode,
    live_status_label: snapshot.statusLabel || null,
    live_home_goals: snapshot.homeGoals,
    live_away_goals: snapshot.awayGoals,
    live_score: scoreValue || null,
    live_last_synced_at: new Date().toISOString(),
  };
}

type SupabaseClient = ReturnType<typeof createClient>;

async function fetchDailyWatchList(supabase: SupabaseClient, watchDates: string[]): Promise<WatchRow[]> {
  const { data, error } = await supabase
    .from('daily_matches')
    .select('id, match_date, home_team_unique_key, away_team_unique_key')
    .in('match_date', watchDates)
    .not('home_team_unique_key', 'is', null)
    .not('away_team_unique_key', 'is', null);
  if (error) throw error;
  return (data || []) as WatchRow[];
}

async function fetchKombineWatchList(supabase: SupabaseClient, watchDates: string[]): Promise<WatchRow[]> {
  // Child date comes from the parent kombine's display_date (preferred) or
  // kombine_date. Use a !inner join via the embedded select to filter.
  const { data, error } = await supabase
    .from('gunun_kombinesi_matches')
    .select('id, home_team_unique_key, away_team_unique_key, gunun_kombinesi!inner(display_date, kombine_date)')
    .not('home_team_unique_key', 'is', null)
    .not('away_team_unique_key', 'is', null);
  if (error) throw error;

  return (data || [])
    .map((row) => {
      const header = Array.isArray(row.gunun_kombinesi) ? row.gunun_kombinesi[0] : row.gunun_kombinesi;
      const matchDate = (header?.display_date as string | null) || (header?.kombine_date as string | null);
      if (!matchDate || !watchDates.includes(matchDate)) return null;
      return {
        id: row.id as number,
        match_date: matchDate,
        home_team_unique_key: row.home_team_unique_key as string | null,
        away_team_unique_key: row.away_team_unique_key as string | null,
      } satisfies WatchRow;
    })
    .filter((row): row is WatchRow => row !== null);
}

async function fetchRollWatchList(supabase: SupabaseClient, watchDates: string[]): Promise<WatchRow[]> {
  const { data, error } = await supabase
    .from('whatsapp_roll_matches')
    .select('id, home_team_unique_key, away_team_unique_key, whatsapp_special_rolls!inner(display_date, roll_date)')
    .not('home_team_unique_key', 'is', null)
    .not('away_team_unique_key', 'is', null);
  if (error) throw error;

  return (data || [])
    .map((row) => {
      const header = Array.isArray(row.whatsapp_special_rolls) ? row.whatsapp_special_rolls[0] : row.whatsapp_special_rolls;
      const matchDate = (header?.display_date as string | null) || (header?.roll_date as string | null);
      if (!matchDate || !watchDates.includes(matchDate)) return null;
      return {
        id: row.id as number,
        match_date: matchDate,
        home_team_unique_key: row.home_team_unique_key as string | null,
        away_team_unique_key: row.away_team_unique_key as string | null,
      } satisfies WatchRow;
    })
    .filter((row): row is WatchRow => row !== null);
}

async function applySnapshotsToTable(
  supabase: SupabaseClient,
  table: TargetTable,
  watchList: WatchRow[],
  liveMap: Map<string, LiveSnapshot>,
): Promise<number> {
  // Build a single payload of {id, live_*} pairs and ship them to the
  // apply_live_snapshots RPC. The RPC does ONE bulk UPDATE per table and
  // only touches rows whose state actually changed — eliminates N round-trips
  // and stops the row's `updated_at`/realtime channels from firing on every
  // 30s tick when nothing changed.
  const payload: Array<Record<string, unknown>> = [];
  for (const localRow of watchList) {
    const key = `${localRow.match_date}|${localRow.home_team_unique_key}|${localRow.away_team_unique_key}`;
    const live = liveMap.get(key);
    if (!live) continue;
    payload.push({ id: localRow.id, ...snapshotToUpdate(live) });
  }

  if (payload.length === 0) return 0;

  const { data, error } = await supabase.rpc('apply_live_snapshots', {
    p_table: table,
    p_rows: payload,
  });
  if (error) throw error;
  return typeof data === 'number' ? data : 0;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  // Shared-secret check: this endpoint runs verify_jwt=false (PM2 cron caller),
  // so we require X-Cron-Secret to match an env value. If the secret is unset
  // the function refuses every request (fail-closed) — this avoids silent open access.
  const cronSecret = Deno.env.get('MACKOLIK_CRON_SECRET') ?? '';
  const providedSecret = req.headers.get('x-cron-secret') ?? '';
  if (!cronSecret || providedSecret !== cronSecret) {
    return new Response(JSON.stringify({ success: false, error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const todayISO = new Date().toISOString().slice(0, 10);
    const watchDates = [
      offsetDate(todayISO, -1), // dün — finished matches still need their FT score captured
      todayISO,                 // bugün — live + earlier today's finished
      offsetDate(todayISO, 1),  // yarın — pre-match metadata
    ];

    const [dailyWatch, kombineWatch, rollWatch] = await Promise.all([
      fetchDailyWatchList(supabase, watchDates),
      fetchKombineWatchList(supabase, watchDates),
      fetchRollWatchList(supabase, watchDates),
    ]);

    const totalRowsToTrack = dailyWatch.length + kombineWatch.length + rollWatch.length;
    if (totalRowsToTrack === 0) {
      return new Response(JSON.stringify({ success: true, updated: 0, reason: 'no_rows' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Only fetch the dates that are actually referenced by ≥1 watched row.
    // Cuts wall-time roughly to 1/3 on a typical night where dün/yarın have no
    // tracked matches (Mackolik returns 200–300 rows per date; we don't need
    // the dün/yarın feeds if no row in DB points at them).
    const neededDates = new Set<string>([
      ...dailyWatch.map((r) => r.match_date),
      ...kombineWatch.map((r) => r.match_date),
      ...rollWatch.map((r) => r.match_date),
    ]);
    const fetchDates = watchDates.filter((d) => neededDates.has(d));

    const datedRows = await Promise.all(fetchDates.map((d) => fetchMackolikDate(d)));

    const liveMap = new Map<string, LiveSnapshot>();
    let totalSourceRows = 0;
    const perDateRows: Record<string, number> = {};
    for (let i = 0; i < fetchDates.length; i++) {
      const rows = datedRows[i];
      totalSourceRows += rows.length;
      perDateRows[fetchDates[i]] = rows.length;
      for (const row of rows) {
        const entry = rowToSnapshot(row as unknown[]);
        if (!entry) continue;
        const [entryDate] = entry.key.split('|');
        if (!neededDates.has(entryDate)) continue;
        liveMap.set(entry.key, entry.snapshot);
      }
    }

    const [dailyUpdated, kombineUpdated, rollUpdated] = await Promise.all([
      applySnapshotsToTable(supabase, 'daily_matches', dailyWatch, liveMap),
      applySnapshotsToTable(supabase, 'gunun_kombinesi_matches', kombineWatch, liveMap),
      applySnapshotsToTable(supabase, 'whatsapp_roll_matches', rollWatch, liveMap),
    ]);

    return new Response(JSON.stringify({
      success: true,
      updated: dailyUpdated + kombineUpdated + rollUpdated,
      updatedByTable: {
        daily_matches: dailyUpdated,
        gunun_kombinesi_matches: kombineUpdated,
        whatsapp_roll_matches: rollUpdated,
      },
      scanned: {
        daily_matches: dailyWatch.length,
        gunun_kombinesi_matches: kombineWatch.length,
        whatsapp_roll_matches: rollWatch.length,
      },
      sourceRows: totalSourceRows,
      perDateRows,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error';
    return new Response(JSON.stringify({ success: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
