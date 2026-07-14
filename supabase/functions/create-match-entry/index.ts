import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
import { buildCorsHeaders } from './cors.ts';

type JsonRecord = Record<string, unknown>;

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX_REQUESTS = 100;
const RATE_LIMIT_WINDOW_MS = 60000;

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) rateLimitStore.delete(key);
  }
}, 300000);

function validateRequiredString(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeScoreValue(value: unknown) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/\s+/g, '').replace('-', ':');
  return /^\d+:\d+$/.test(normalized) ? normalized : null;
}

const SCORE_SYNC_CUTOFF = '2026-05-01';

function isConcludedStatus(status: unknown) {
  if (typeof status !== 'string') return false;
  const normalized = status.trim().toLowerCase();
  return normalized === 'kazandı' || normalized === 'kaybetti';
}

function hasScoreValue(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeDateString(value: unknown) {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function isEligibleScoreDate(value: unknown) {
  const normalized = normalizeDateString(value);
  return !!normalized && normalized >= SCORE_SYNC_CUTOFF;
}

function deriveScoreSyncStatus({
  resultStatus,
  matchScore,
  matchDate,
}: {
  resultStatus: unknown;
  matchScore: unknown;
  matchDate: unknown;
}) {
  if (hasScoreValue(matchScore)) return 'resolved';
  if (isConcludedStatus(resultStatus) && isEligibleScoreDate(matchDate)) return 'pending';
  return 'idle';
}

function buildChildScoreSyncPayload(params: {
  resultStatus: unknown;
  matchScore: unknown;
  matchDate: unknown;
}) {
  const normalizedScore = normalizeScoreValue(params.matchScore);
  const score_sync_status = deriveScoreSyncStatus({
    resultStatus: params.resultStatus,
    matchScore: normalizedScore,
    matchDate: params.matchDate,
  });

  if (score_sync_status === 'resolved') {
    return {
      score_sync_status,
      score_last_checked_at: new Date().toISOString(),
      score_resolved_at: new Date().toISOString(),
      score_source: 'admin-manual',
      score_source_url: null,
      score_sync_failure_reason: null,
    };
  }

  return {
    score_sync_status,
    score_last_checked_at: null,
    score_resolved_at: null,
    score_source: null,
    score_source_url: null,
    score_sync_failure_reason: null,
  };
}

async function syncBundleChildScoreStatus(
  adminClient: ReturnType<typeof createClient>,
  params: {
    isRoll: boolean;
    headerId: number;
    headerDate: unknown;
    resultStatus: unknown;
  },
) {
  const score_sync_status = deriveScoreSyncStatus({
    resultStatus: params.resultStatus,
    matchScore: null,
    matchDate: params.headerDate,
  });

  const updatePayload = {
    score_sync_status,
    score_last_checked_at: null,
    score_source: null,
    score_source_url: null,
    score_sync_failure_reason: null,
    ...(score_sync_status === 'resolved'
      ? { score_resolved_at: new Date().toISOString() }
      : { score_resolved_at: null }),
  };

  if (params.isRoll) {
    const { error } = await adminClient
      .from('whatsapp_roll_matches')
      .update(updatePayload)
      .eq('roll_id', params.headerId);
    return error;
  }

  const { error } = await adminClient
    .from('gunun_kombinesi_matches')
    .update(updatePayload)
    .eq('kombine_id', params.headerId);
  return error;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse = (body: JsonRecord, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return jsonResponse({ success: false, error: 'Unauthorized' }, 401);
    const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!accessToken) return jsonResponse({ success: false, error: 'Unauthorized' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await callerClient.auth.getUser(accessToken);
    if (authError || !user) return jsonResponse({ success: false, error: 'Unauthorized' }, 401);

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: priv, error: privError } = await adminClient
      .from('profiles_private')
      .select('role')
      .eq('id', user.id)
      .single();

    const callerRole = typeof priv?.role === 'string' ? priv.role : null;
    if (privError || !['admin', 'moderator'].includes(callerRole || '')) {
      return jsonResponse({
        success: false,
        error: `Forbidden: Admin or moderator access required (role=${callerRole || 'unknown'})`,
      }, 403);
    }

    const now = Date.now();
    const existing = rateLimitStore.get(user.id);
    if (existing && now < existing.resetTime) {
      if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
        return jsonResponse({ success: false, error: 'Rate limit exceeded' }, 429);
      }
      existing.count += 1;
    } else {
      rateLimitStore.set(user.id, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    }

    const { action, payload } = await req.json();
    if (!action || !payload || typeof payload !== 'object') {
      return jsonResponse({ success: false, error: 'Bad request: Missing action or payload' }, 400);
    }

    if (action === 'list_recent_entries') {
      const size = typeof payload.size === 'number' ? Math.max(1, Math.min(payload.size, 100)) : 25;
      const page = typeof payload.page === 'number' ? Math.max(0, payload.page) : 0;
      const filter = typeof payload.filter === 'string' ? payload.filter : 'all';
      const selectedDate = typeof payload.selectedDate === 'string' && payload.selectedDate.trim().length > 0
        ? payload.selectedDate
        : null;
      const fetchSize = Math.max(size * 3, 100);

      let dailyQuery = adminClient
        .from('daily_matches')
        .select('id, home_team, away_team, home_team_unique_key, away_team_unique_key, match_date, match_time, category, prediction, analysis, confidence, required_tickets, base_odd, analyst_name, result_status, match_score, score_sync_status, is_signature_match, created_at')
        .order('id', { ascending: false });

      if (selectedDate) {
        dailyQuery = dailyQuery.eq('match_date', selectedDate);
      } else {
        dailyQuery = dailyQuery.limit(fetchSize);
      }

      const { data: dailyMatches, error: dailyError } = await dailyQuery;

      if (dailyError) return jsonResponse({ success: false, error: dailyError.message }, 500);

      let playerQuery = adminClient
        .from('player_predictions')
        .select('id, player_name, prediction, analysis, confidence, required_tickets, display_date, result_status, category, match_time, odds, is_content_locked, created_at')
        .order('id', { ascending: false });

      if (selectedDate) {
        playerQuery = playerQuery.eq('display_date', selectedDate);
      } else {
        playerQuery = playerQuery.limit(fetchSize);
      }

      const { data: playerPredictions, error: playerError } = await playerQuery;

      if (playerError) return jsonResponse({ success: false, error: playerError.message }, 500);

      let kombineQuery = adminClient
        .from('gunun_kombinesi')
        .select('id, title, kombine_date, display_date, start_time, category, required_tickets, total_odd_iddaa, total_odd_abroad, confidence, analyst_name, result_status, created_at, gunun_kombinesi_matches(id, home_team, away_team, home_team_unique_key, away_team_unique_key, prediction, match_time, match_score, score_sync_status)')
        .order('id', { ascending: false });

      if (selectedDate) {
        kombineQuery = kombineQuery.or(`display_date.eq.${selectedDate},kombine_date.eq.${selectedDate}`);
      } else {
        kombineQuery = kombineQuery.limit(fetchSize);
      }

      const { data: kombines, error: kombineError } = await kombineQuery;

      if (kombineError) return jsonResponse({ success: false, error: kombineError.message }, 500);

      let rollQuery = adminClient
        .from('whatsapp_special_rolls')
        .select('id, title, roll_date, display_date, start_time, category, required_tickets, total_odd_iddaa, total_odd_abroad, confidence, analyst_name, result_status, created_at, whatsapp_roll_matches(id, home_team, away_team, home_team_unique_key, away_team_unique_key, prediction, match_time, match_score, score_sync_status)')
        .order('id', { ascending: false });

      if (selectedDate) {
        rollQuery = rollQuery.or(`display_date.eq.${selectedDate},roll_date.eq.${selectedDate}`);
      } else {
        rollQuery = rollQuery.limit(fetchSize);
      }

      const { data: rolls, error: rollError } = await rollQuery;

      if (rollError) return jsonResponse({ success: false, error: rollError.message }, 500);

      const combined = [
        ...(dailyMatches || []).map((item) => ({
          ...item,
          entry_type: 'daily_match',
          entry_key: `daily_match_${item.id}`,
        })),
        ...(playerPredictions || []).map((item) => ({
          ...item,
          entry_type: 'player_prediction',
          entry_key: `player_prediction_${item.id}`,
        })),
        ...(kombines || []).map((item) => ({
          ...item,
          matches: item.gunun_kombinesi_matches || [],
          entry_type: 'gunun_kombinesi',
          entry_key: `gunun_kombinesi_${item.id}`,
        })),
        ...(rolls || []).map((item) => ({
          ...item,
          matches: item.whatsapp_roll_matches || [],
          entry_type: 'whatsapp_roll',
          entry_key: `whatsapp_roll_${item.id}`,
        })),
      ]
        .filter((item) => filter === 'all' || item.entry_type === filter)
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

      const from = page * size;
      const entries = combined.slice(from, from + size);
      return jsonResponse({ success: true, entries });
    }

    if (action === 'get_score_sync_report') {
      const { data: dailyRows, error: dailyError } = await adminClient
        .from('daily_matches')
        .select('score_sync_status');
      if (dailyError) return jsonResponse({ success: false, error: dailyError.message }, 500);

      const { data: kombineRows, error: kombineError } = await adminClient
        .from('gunun_kombinesi_matches')
        .select('score_sync_status');
      if (kombineError) return jsonResponse({ success: false, error: kombineError.message }, 500);

      const { data: rollRows, error: rollError } = await adminClient
        .from('whatsapp_roll_matches')
        .select('score_sync_status');
      if (rollError) return jsonResponse({ success: false, error: rollError.message }, 500);

      const summarize = (rows: Array<{ score_sync_status?: string | null }> | null | undefined) => {
        const summary = {
          pending: 0,
          resolved: 0,
          failed: 0,
        };

        for (const row of rows || []) {
          const status = typeof row.score_sync_status === 'string'
            ? row.score_sync_status.trim().toLowerCase()
            : '';
          if (status === 'pending') summary.pending += 1;
          if (status === 'resolved') summary.resolved += 1;
          if (status === 'failed') summary.failed += 1;
        }

        return summary;
      };

      const daily = summarize(dailyRows);
      const kombine = summarize(kombineRows);
      const roll = summarize(rollRows);

      return jsonResponse({
        success: true,
        report: {
          daily_matches: daily,
          gunun_kombinesi_matches: kombine,
          whatsapp_roll_matches: roll,
          total: {
            pending: daily.pending + kombine.pending + roll.pending,
            resolved: daily.resolved + kombine.resolved + roll.resolved,
            failed: daily.failed + kombine.failed + roll.failed,
          },
        },
      });
    }

    if (action === 'delete_entry') {
      const entryType = typeof payload.entry_type === 'string' ? payload.entry_type : '';
      const entryId = typeof payload.id === 'number' ? payload.id : null;
      if (!entryType || !entryId) {
        return jsonResponse({ success: false, error: 'Bad request: Missing entry delete payload' }, 400);
      }

      if (entryType === 'daily_match') {
        const { error } = await adminClient.from('daily_matches').delete().eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      if (entryType === 'player_prediction') {
        const { error } = await adminClient.from('player_predictions').delete().eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      if (entryType === 'gunun_kombinesi') {
        const { error: childError } = await adminClient.from('gunun_kombinesi_matches').delete().eq('kombine_id', entryId);
        if (childError) return jsonResponse({ success: false, error: childError.message }, 500);
        const { error } = await adminClient.from('gunun_kombinesi').delete().eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      if (entryType === 'whatsapp_roll') {
        const { error: childError } = await adminClient.from('whatsapp_roll_matches').delete().eq('roll_id', entryId);
        if (childError) return jsonResponse({ success: false, error: childError.message }, 500);
        const { error } = await adminClient.from('whatsapp_special_rolls').delete().eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      return jsonResponse({ success: false, error: `Unknown entry type: ${entryType}` }, 400);
    }

    if (action === 'update_entry') {
      const entryType = typeof payload.entry_type === 'string' ? payload.entry_type : '';
      const entryId = typeof payload.id === 'number' ? payload.id : null;
      const values = payload.values && typeof payload.values === 'object' ? payload.values : null;
      if (!entryType || !entryId || !values) {
        return jsonResponse({ success: false, error: 'Bad request: Missing entry update payload' }, 400);
      }

      if (entryType === 'daily_match') {
        const matchDate = values.match_date;
        const scoreSyncStatus = deriveScoreSyncStatus({
          resultStatus: values.result_status,
          matchScore: values.match_score,
          matchDate,
        });
        const nextValues = {
          ...values,
          score_sync_status: scoreSyncStatus,
          score_resolved_at: scoreSyncStatus === 'resolved' ? new Date().toISOString() : null,
        };
        const { error } = await adminClient.from('daily_matches').update(nextValues).eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      if (entryType === 'player_prediction') {
        const { error } = await adminClient.from('player_predictions').update(values).eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true });
      }

      if (entryType === 'gunun_kombinesi') {
        const childMatches = Array.isArray(values.child_matches) ? values.child_matches : [];
        const { child_matches: _childMatches, ...headerValues } = values;
        const { error } = await adminClient.from('gunun_kombinesi').update(headerValues).eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        if (childMatches.length > 0) {
          for (const child of childMatches) {
            const childId = typeof child?.id === 'number' ? child.id : null;
            if (!childId) continue;
            const childScoreMeta = buildChildScoreSyncPayload({
              resultStatus: values.result_status,
              matchScore: child.match_score ?? null,
              matchDate: values.kombine_date,
            });
            const { error: childUpdateError } = await adminClient
              .from('gunun_kombinesi_matches')
              .update({
                home_team: child.home_team ?? null,
                away_team: child.away_team ?? null,
                home_team_unique_key: child.home_team_unique_key ?? null,
                away_team_unique_key: child.away_team_unique_key ?? null,
                prediction: child.prediction ?? null,
                match_time: child.match_time ?? null,
                match_score: child.match_score ?? null,
                ...childScoreMeta,
              })
              .eq('id', childId)
              .eq('kombine_id', entryId);
            if (childUpdateError) return jsonResponse({ success: false, error: childUpdateError.message }, 500);
          }
        } else {
          const childError = await syncBundleChildScoreStatus(adminClient, {
            isRoll: false,
            headerId: entryId,
            headerDate: values.kombine_date,
            resultStatus: values.result_status,
          });
          if (childError) return jsonResponse({ success: false, error: childError.message }, 500);
        }
        return jsonResponse({ success: true });
      }

      if (entryType === 'whatsapp_roll') {
        const childMatches = Array.isArray(values.child_matches) ? values.child_matches : [];
        const { child_matches: _childMatches, ...headerValues } = values;
        const { error } = await adminClient.from('whatsapp_special_rolls').update(headerValues).eq('id', entryId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        if (childMatches.length > 0) {
          for (const child of childMatches) {
            const childId = typeof child?.id === 'number' ? child.id : null;
            if (!childId) continue;
            const childScoreMeta = buildChildScoreSyncPayload({
              resultStatus: values.result_status,
              matchScore: child.match_score ?? null,
              matchDate: values.roll_date,
            });
            const { error: childUpdateError } = await adminClient
              .from('whatsapp_roll_matches')
              .update({
                home_team: child.home_team ?? null,
                away_team: child.away_team ?? null,
                home_team_unique_key: child.home_team_unique_key ?? null,
                away_team_unique_key: child.away_team_unique_key ?? null,
                prediction: child.prediction ?? null,
                match_time: child.match_time ?? null,
                match_score: child.match_score ?? null,
                ...childScoreMeta,
              })
              .eq('id', childId)
              .eq('roll_id', entryId);
            if (childUpdateError) return jsonResponse({ success: false, error: childUpdateError.message }, 500);
          }
        } else {
          const childError = await syncBundleChildScoreStatus(adminClient, {
            isRoll: true,
            headerId: entryId,
            headerDate: values.roll_date,
            resultStatus: values.result_status,
          });
          if (childError) return jsonResponse({ success: false, error: childError.message }, 500);
        }
        return jsonResponse({ success: true });
      }

      return jsonResponse({ success: false, error: `Unknown entry type: ${entryType}` }, 400);
    }

    if (action === 'manual_score_sync_resolution') {
      const sourceType = typeof payload.source_type === 'string' ? payload.source_type : '';
      const rowId = typeof payload.id === 'number' ? payload.id : null;
      const normalizedScore = normalizeScoreValue(payload.match_score);

      if (!sourceType || !rowId || !normalizedScore) {
        return jsonResponse({ success: false, error: 'Bad request: Missing manual score resolution payload' }, 400);
      }

      const nextValues = {
        match_score: normalizedScore,
        score_sync_status: 'resolved',
        score_last_checked_at: new Date().toISOString(),
        score_resolved_at: new Date().toISOString(),
        score_source: 'admin-manual',
        score_source_url: null,
        score_sync_failure_reason: null,
      };

      if (sourceType === 'daily_match') {
        const { error } = await adminClient.from('daily_matches').update(nextValues).eq('id', rowId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true, match_score: normalizedScore });
      }

      if (sourceType === 'gunun_kombinesi_match') {
        const { error } = await adminClient.from('gunun_kombinesi_matches').update(nextValues).eq('id', rowId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true, match_score: normalizedScore });
      }

      if (sourceType === 'whatsapp_roll_match') {
        const { error } = await adminClient.from('whatsapp_roll_matches').update(nextValues).eq('id', rowId);
        if (error) return jsonResponse({ success: false, error: error.message }, 500);
        return jsonResponse({ success: true, match_score: normalizedScore });
      }

      return jsonResponse({ success: false, error: `Unknown source type: ${sourceType}` }, 400);
    }

    if (action === 'create_daily_match') {
      if (!validateRequiredString(payload.home_team) || !validateRequiredString(payload.away_team) || !validateRequiredString(payload.prediction)) {
        return jsonResponse({ success: false, error: 'Bad request: Missing required daily match fields' }, 400);
      }

      const score_sync_status = deriveScoreSyncStatus({
        resultStatus: payload.result_status,
        matchScore: payload.match_score,
        matchDate: payload.match_date,
      });
      const nextPayload = {
        ...payload,
        score_sync_status,
        score_resolved_at: score_sync_status === 'resolved' ? new Date().toISOString() : null,
        score_sync_failure_reason: null,
      };
      const { error } = await adminClient.from('daily_matches').insert(nextPayload);
      if (error) return jsonResponse({ success: false, error: error.message }, 500);
      return jsonResponse({ success: true });
    }

    if (action === 'create_player_prediction') {
      if (!validateRequiredString(payload.player_name) || !validateRequiredString(payload.prediction)) {
        return jsonResponse({ success: false, error: 'Bad request: Missing required player prediction fields' }, 400);
      }

      const { error } = await adminClient.from('player_predictions').insert(payload);
      if (error) return jsonResponse({ success: false, error: error.message }, 500);
      return jsonResponse({ success: true });
    }

    if (action === 'create_imza_match') {
      const { error } = await adminClient.from('imza_maci_tavsiyesi').insert(payload);
      if (error) return jsonResponse({ success: false, error: error.message }, 500);
      return jsonResponse({ success: true });
    }

    if (action === 'create_kombine') {
      const {
        isRoll,
        headerPayload,
        matchRows,
      } = payload as {
        isRoll?: boolean;
        headerPayload?: JsonRecord;
        matchRows?: JsonRecord[];
      };

      if (!headerPayload || !Array.isArray(matchRows) || matchRows.length < 2) {
        return jsonResponse({ success: false, error: 'Bad request: Invalid kombine payload' }, 400);
      }
      const { data: insertedHeaderId, error: bundleError } = await adminClient.rpc('create_ticket_bundle', {
        p_is_roll: !!isRoll,
        p_header_payload: headerPayload,
        p_match_rows: matchRows,
      });

      if (bundleError || !insertedHeaderId) {
        return jsonResponse({ success: false, error: bundleError?.message || 'Bundle create failed' }, 500);
      }

      const childError = await syncBundleChildScoreStatus(adminClient, {
        isRoll: !!isRoll,
        headerId: insertedHeaderId,
        headerDate: headerPayload.display_date || headerPayload.kombine_date || headerPayload.roll_date,
        resultStatus: headerPayload.result_status,
      });
      if (childError) {
        return jsonResponse({ success: false, error: childError.message }, 500);
      }

      return jsonResponse({ success: true, id: insertedHeaderId });
    }

    return jsonResponse({ success: false, error: `Unknown action: ${action}` }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return jsonResponse({ success: false, error: message }, 500);
  }
});
