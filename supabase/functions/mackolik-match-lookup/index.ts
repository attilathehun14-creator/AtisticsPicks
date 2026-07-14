import { buildCorsHeaders } from './cors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

type Headers = Record<string, string>;

const MACKOLIK_BOOTSTRAP_URL = Deno.env.get('MACKOLIK_BOOTSTRAP_URL') ?? 'https://arsiv.mackolik.com/LiveScores/LiveData.aspx?group=all';

const ALLOWED_FETCH_HOSTS = new Set(['arsiv.mackolik.com', 'www.mackolik.com', 'mackolik.com']);
function assertAllowedUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('fetch_protocol_denied');
  if (!ALLOWED_FETCH_HOSTS.has(u.hostname)) throw new Error(`fetch_host_denied:${u.hostname}`);
}

const safeInt = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const parseJsonp = (body: string) => {
  const raw = String(body || '').trim();
  const evalLiteral = (literal: string) => {
    // deno-lint-ignore no-new-func
    return Function(`"use strict"; return (${literal});`)();
  };
  const patterns = [
    /\((\{[\s\S]*\})\)\s*;?\s*$/m,
    /\((\[[\s\S]*\])\)\s*;?\s*$/m,
    /_p\(([\s\S]*)\)\s*;?\s*$/m,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (!match?.[1]) continue;
    try {
      return JSON.parse(match[1].trim());
    } catch {
      try { return evalLiteral(match[1].trim()); } catch { /* try next */ }
    }
  }
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const literal = raw.slice(firstBrace, lastBrace + 1);
    try { return JSON.parse(literal); } catch { return evalLiteral(literal); }
  }
  throw new Error('Invalid JSONP payload');
};

const formatDateToISO = (value: string) => {
  const m = String(value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
};

const extractRows = (parsed: unknown): unknown[] => {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];
  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.m)) return obj.m as unknown[];
  if (Array.isArray(obj.M)) return obj.M as unknown[];
  for (const v of Object.values(obj)) {
    if (Array.isArray(v) && v.length > 0 && Array.isArray(v[0])) return v;
  }
  return [];
};

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Method not allowed' }, 405);

  try {
    // Admin/moderator-only tool. verify_jwt=true in config + explicit role check here.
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
    const homeKey = String(body?.home_team_unique_key || '').trim();
    const awayKey = String(body?.away_team_unique_key || '').trim();
    const matchDate = String(body?.match_date || '').trim();

    if (!homeKey || !awayKey || !matchDate) {
      return jsonResponse({ success: false, error: 'home_team_unique_key, away_team_unique_key, match_date are required' }, 400);
    }

    assertAllowedUrl(MACKOLIK_BOOTSTRAP_URL);
    const response = await fetch(MACKOLIK_BOOTSTRAP_URL, {
      headers: {
        'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
        'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksMatchLookup/1.0)',
      },
    });
    if (!response.ok) {
      return jsonResponse({ success: false, error: `Mackolik bootstrap failed: ${response.status}` }, 502);
    }
    const raw = await response.text();
    const parsed = parseJsonp(raw);
    const rows = extractRows(parsed);

    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const homeTeamId = safeInt(row[1]);
      const awayTeamId = safeInt(row[3]);
      const meta = row[row.length - 1];
      const sportId = Array.isArray(meta) ? safeInt(meta[11]) : null;
      const rowDateIso = formatDateToISO(String(row[35] ?? row[34] ?? ''));
      if (!sportId || !homeTeamId || !awayTeamId || !rowDateIso) continue;
      if (rowDateIso !== matchDate) continue;

      const rowHomeKey = `${sportId}:${homeTeamId}`;
      const rowAwayKey = `${sportId}:${awayTeamId}`;
      if (rowHomeKey !== homeKey || rowAwayKey !== awayKey) continue;

      const kickoff = String(row[16] ?? '').trim() || null;
      const statusCode = safeInt(row[5]);
      const statusLabel = String(row[6] ?? '').trim() || null;
      const liveScore = String(row[7] ?? '').trim() || null;

      return jsonResponse({
        success: true,
        match: {
          source_match_id: safeInt(row[0]),
          home_team_name: String(row[2] ?? '') || null,
          away_team_name: String(row[4] ?? '') || null,
          match_date: rowDateIso,
          match_time: kickoff,
          status_code: statusCode,
          status_label: statusLabel,
          live_score: liveScore,
        },
      });
    }

    return jsonResponse({ success: true, match: null, reason: 'not_found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error';
    return jsonResponse({ success: false, error: message }, 500);
  }
});
