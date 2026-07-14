import { buildCorsHeaders } from './cors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

// Endpoint reverse-engineered from arsiv.mackolik.com/Canli-Sonuclar:
//   Mackolik.LiveScore.getDailyScores(date) → GET vd.mackolik.com/livedata?date=DD/MM/YYYY
// Returns { m: [], e: [], t: "..." } where:
//   m[] = scheduled/upcoming (or in-play that hasn't ended)
//   e[] = finished or currently live with a status code
const VD_ENDPOINT = 'https://vd.mackolik.com/livedata';
const ALLOWED_FETCH_HOSTS = new Set(['vd.mackolik.com']);

function assertAllowedUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('fetch_protocol_denied');
  if (!ALLOWED_FETCH_HOSTS.has(u.hostname)) throw new Error(`fetch_host_denied:${u.hostname}`);
}

const safeInt = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const safeStr = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  return trimmed || null;
};

// Convert YYYY-MM-DD or DD/MM/YYYY input → DD/MM/YYYY for Mackolik
function normalizeDate(input: string): string {
  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const tr = input.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (tr) return input;
  throw new Error('invalid_date_format');
}

// Country-code → Turkish country name mapping (used when e[] has no country name).
// Compiled from the live m[] payload's meta arrays observed in production.
const COUNTRY_CODE_FALLBACK: Record<number, string> = {
  13: 'Portekiz',
  14: 'İspanya',
  17: 'İngiltere',
  20: 'Almanya',
  21: 'Fransa',
  22: 'İtalya',
  24: 'Hollanda',
  56: 'Paraguay',
  60: 'Uruguay',
  102: 'Kolombiya',
};

// Try to extract a clean country name from the league title in archive `e[]` rows.
// e[5] is the full league name e.g. "Portekiz Premier Lig" — country is usually the first token.
function deriveCountryFromLeague(league: string | null): string | null {
  if (!league) return null;
  const parts = league.split(/[\s\-]+/);
  if (!parts.length) return null;
  const candidate = parts[0];
  if (candidate.length < 3) return null;
  return candidate;
}

type MatchOut = {
  matchId: number;
  home: { id: number; name: string; uniqueKey: string };
  away: { id: number; name: string; uniqueKey: string };
  kickoff: string | null;
  sportId: number;
  date: string;
  status: 'scheduled' | 'live' | 'finished' | 'unknown';
  statusLabel: string | null;
  liveScore: string | null;
};

type LeagueOut = {
  id: number | null;
  name: string;
  matches: MatchOut[];
};

type CountryOut = {
  id: number;
  name: string;
  matchCount: number;
  leagues: LeagueOut[];
};

function classifyStatus(statusCode: number | null, statusLabel: string | null): MatchOut['status'] {
  if (statusCode === 0) return 'scheduled';
  if (statusLabel === 'MS' || statusLabel === 'İY') return 'finished';
  if (statusCode !== null && statusCode > 0) return 'live';
  return 'unknown';
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'method_not_allowed' }, 405);

  try {
    // Admin/moderator-only
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ success: false, error: 'unauthorized' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return jsonResponse({ success: false, error: 'server_misconfigured' }, 500);
    }

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await callerClient.auth.getUser();
    if (authError || !user) return jsonResponse({ success: false, error: 'unauthorized' }, 401);

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: priv } = await adminClient
      .from('profiles_private')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    const role = typeof priv?.role === 'string' ? priv.role : null;
    if (!['admin', 'moderator'].includes(role || '')) {
      return jsonResponse({ success: false, error: 'forbidden' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const rawDate = String(body?.date || '').trim();
    if (!rawDate) return jsonResponse({ success: false, error: 'date_required' }, 400);

    // Sport filter: 1 = Futbol (default), 2 = Basketbol. Mackolik mixes all sports in one feed,
    // we filter by meta[11].
    const sportFilter = Number(body?.sport ?? 1);
    if (sportFilter !== 1 && sportFilter !== 2) {
      return jsonResponse({ success: false, error: 'invalid_sport' }, 400);
    }

    let mackolikDate: string;
    try {
      mackolikDate = normalizeDate(rawDate);
    } catch {
      return jsonResponse({ success: false, error: 'invalid_date_format' }, 400);
    }

    const url = `${VD_ENDPOINT}?date=${encodeURIComponent(mackolikDate)}`;
    assertAllowedUrl(url);

    const response = await fetch(url, {
      headers: {
        'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
        'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksMatchPicker/1.0)',
        'referer': 'https://arsiv.mackolik.com/',
      },
    });
    if (!response.ok) {
      return jsonResponse({ success: false, error: `mackolik_fetch_failed_${response.status}` }, 502);
    }

    const parsed: { m?: unknown[]; e?: unknown[] } = await response.json().catch(() => ({}));

    const countryMap = new Map<number, { name: string; leagueMap: Map<string, LeagueOut> }>();

    // m[] = scheduled / upcoming (and possibly in-play). Rich meta in m[i][36].
    for (const row of parsed.m || []) {
      if (!Array.isArray(row) || row.length < 37) continue;
      const matchId = safeInt(row[0]);
      const homeId = safeInt(row[1]);
      const homeName = safeStr(row[2]);
      const awayId = safeInt(row[3]);
      const awayName = safeStr(row[4]);
      const statusCode = safeInt(row[5]);
      const liveScore = safeStr(row[7]);
      const kickoff = safeStr(row[16]);
      const matchDate = safeStr(row[35]);
      const meta = Array.isArray(row[36]) ? row[36] : null;
      if (!matchId || !homeId || !awayId || !homeName || !awayName || !meta) continue;

      // sport_id is at meta[11] (1=Futbol, 2=Basketbol). Filter against caller's requested sport.
      const sportId = safeInt(meta[11]);
      if (!sportId || sportId !== sportFilter) continue;

      const countryId = safeInt(meta[0]);
      const countryName = safeStr(meta[1]);
      const leagueId = safeInt(meta[2]);
      const leagueName = safeStr(meta[3]);
      if (!countryId || !countryName) continue;

      if (!countryMap.has(countryId)) {
        countryMap.set(countryId, { name: countryName, leagueMap: new Map() });
      }
      const country = countryMap.get(countryId)!;
      const leagueKey = `${leagueId ?? ''}:${leagueName ?? ''}`;
      if (!country.leagueMap.has(leagueKey)) {
        country.leagueMap.set(leagueKey, {
          id: leagueId,
          name: leagueName || 'Bilinmeyen Lig',
          matches: [],
        });
      }
      const league = country.leagueMap.get(leagueKey)!;
      league.matches.push({
        matchId,
        home: { id: homeId, name: homeName, uniqueKey: `${sportId}:${homeId}` },
        away: { id: awayId, name: awayName, uniqueKey: `${sportId}:${awayId}` },
        kickoff,
        sportId,
        date: matchDate || mackolikDate,
        status: classifyStatus(statusCode, null),
        statusLabel: null,
        liveScore,
      });
    }

    // e[] = finished / in-play. Different shape, less meta. Empirically vd.mackolik.com/livedata's
    // e[] array carries only football entries — skip it when caller wants basketball.
    const includeArchive = sportFilter === 1;
    for (const row of (includeArchive ? (parsed.e || []) : [])) {
      if (!Array.isArray(row) || row.length < 19) continue;
      const matchId = safeInt(row[0]);
      const countryId = safeInt(row[3]);
      const leagueId = safeInt(row[4]);
      const fullLeague = safeStr(row[5]);
      // Country code (row[6]) is short, prefer it for fallback name
      const homeId = safeInt(row[7]);
      const homeName = safeStr(row[8]);
      const awayId = safeInt(row[9]);
      const awayName = safeStr(row[10]);
      const kickoff = safeStr(row[11]);
      const statusCode = safeInt(row[12]);
      const homeFt = safeInt(row[14]);
      const awayFt = safeInt(row[16]);
      const statusLabel = safeStr(row[18]);
      if (!matchId || !countryId || !homeId || !awayId || !homeName || !awayName) continue;

      // Sport ID isn't in e[] payload — entries empirically football only, so canonical 1.
      const sportId = 1;

      const countryName = COUNTRY_CODE_FALLBACK[countryId]
        || deriveCountryFromLeague(fullLeague)
        || `Country#${countryId}`;
      if (!countryMap.has(countryId)) {
        countryMap.set(countryId, { name: countryName, leagueMap: new Map() });
      }
      const country = countryMap.get(countryId)!;
      const leagueKey = `${leagueId ?? ''}:${fullLeague ?? ''}`;
      if (!country.leagueMap.has(leagueKey)) {
        country.leagueMap.set(leagueKey, {
          id: leagueId,
          name: fullLeague || 'Bilinmeyen Lig',
          matches: [],
        });
      }
      const league = country.leagueMap.get(leagueKey)!;

      const liveScore = (homeFt !== null && awayFt !== null) ? `${homeFt}:${awayFt}` : null;

      league.matches.push({
        matchId,
        home: { id: homeId, name: homeName, uniqueKey: `${sportId}:${homeId}` },
        away: { id: awayId, name: awayName, uniqueKey: `${sportId}:${awayId}` },
        kickoff,
        sportId,
        date: mackolikDate,
        status: classifyStatus(statusCode, statusLabel),
        statusLabel,
        liveScore,
      });
    }

    // Materialize + sort: countries A→Z (Turkish-aware), leagues A→Z, matches by kickoff then home name.
    const trCollator = new Intl.Collator('tr', { sensitivity: 'base' });
    const countries: CountryOut[] = Array.from(countryMap.entries())
      .map(([id, { name, leagueMap }]) => {
        const leagues = Array.from(leagueMap.values())
          .map((lg) => ({
            ...lg,
            matches: lg.matches.sort((a, b) => {
              const ak = a.kickoff || '99:99';
              const bk = b.kickoff || '99:99';
              if (ak !== bk) return ak.localeCompare(bk);
              return trCollator.compare(a.home.name, b.home.name);
            }),
          }))
          .sort((a, b) => trCollator.compare(a.name, b.name));
        const matchCount = leagues.reduce((acc, lg) => acc + lg.matches.length, 0);
        return { id, name, matchCount, leagues };
      })
      .filter((c) => c.matchCount > 0)
      .sort((a, b) => trCollator.compare(a.name, b.name));

    return jsonResponse({
      success: true,
      date: mackolikDate,
      sport: sportFilter,
      totalMatches: countries.reduce((acc, c) => acc + c.matchCount, 0),
      countryCount: countries.length,
      countries,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error';
    return jsonResponse({ success: false, error: message }, 500);
  }
});
