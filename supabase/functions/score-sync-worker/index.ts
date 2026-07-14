import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
import { buildCorsHeaders } from './cors.ts';
import {
  buildTeamAliasMap,
  normalizeDateString,
  normalizeScore,
  parseScoreText,
  resolveBestCandidate,
  type TeamAliasMap,
} from './matching.ts';

type JsonRecord = Record<string, unknown>;

type PendingEntry = {
  id: number;
  entry_type: 'daily_match' | 'gunun_kombinesi_match' | 'whatsapp_roll_match';
  parent_id: number | null;
  home_team: string;
  away_team: string;
  match_date: string;
  match_time: string | null;
  result_status: string;
  match_score: string | null;
  score_sync_status: string;
  score_last_checked_at: string | null;
  score_resolved_at: string | null;
  score_sync_failure_reason?: string | null;
  // live_* columns exist on all three match tables (daily_matches,
  // gunun_kombinesi_matches, whatsapp_roll_matches) since
  // 20260513123000_add_live_columns_to_kombine_and_roll.sql.
  live_status_code?: number | null;
  live_score?: string | null;
  live_home_goals?: number | null;
  live_away_goals?: number | null;
};

const RETRYABLE_FAILURE_REASONS = new Set([
  // Used by local cross-row resolution (resolveFromLocalRecords) when no other
  // table has yet captured a matching score. Re-tried on the next cron tick.
  'no_candidates',
  'no_confident_match',
  'ambiguous_candidates',
  // Used when the same row is concluded by admin but Mackolik hasn't surfaced
  // a full-time snapshot yet — live-sync will fill it on a later run.
  'waiting_live_signal',
]);

type ScoreCandidate = {
  homeTeam: string;
  awayTeam: string;
  matchDate: string | null;
  matchTime: string | null;
  score: string | null;
  sourceUrl: string | null;
  raw?: JsonRecord | null;
};

type ResolutionResult =
  | {
      outcome: 'resolved';
      matchScore: string;
      sourceUrl: string | null;
      source: string;
      resultStatus?: string | null;
    }
  | {
      outcome: 'retry';
      reason: string;
    }
  | {
      outcome: 'failed';
      reason: string;
    };

const SCORE_SYNC_CUTOFF = '2026-05-01';
const RETRY_WINDOW_HOURS = 48;
const DEFAULT_BATCH_LIMIT = 20;
const MAX_BATCH_LIMIT = 20;
const LOCAL_DB_SOURCE = 'local-db';
const MACKOLIK_LIVE_SOURCE = 'mackolik-live';
// Mackolik statusCode 4 = "MS" (Maç Sonu / Full Time). Only trust the live snapshot
// as a final score when the source has explicitly marked the match as finished.
const MACKOLIK_FULL_TIME_STATUS_CODE = 4;

// jsonResponse is created as a closure inside Deno.serve to capture per-request corsHeaders.
type JsonResponder = (body: JsonRecord, status?: number) => Response;

function isConcludedStatus(status: unknown) {
  if (typeof status !== 'string') return false;
  const normalized = status.trim().toLowerCase();
  return normalized === 'kazandı' || normalized === 'kazandi' || normalized === 'kaybetti';
}

function hasScoreValue(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isEligibleDate(value: unknown) {
  const normalized = normalizeDateString(value);
  return !!normalized && normalized >= SCORE_SYNC_CUTOFF;
}

function isRetryWindowExpired(matchDate: string) {
  const parsed = new Date(`${matchDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const expiresAt = parsed.getTime() + RETRY_WINDOW_HOURS * 60 * 60 * 1000;
  return Date.now() > expiresAt;
}

function isRetryableFailedEntry(
  scoreSyncStatus: string | null | undefined,
  failureReason: string | null | undefined,
) {
  return scoreSyncStatus === 'failed' && !!failureReason && RETRYABLE_FAILURE_REASONS.has(failureReason);
}

async function authorizeWorker(req: Request, jsonResponse: JsonResponder) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const workerSecret = Deno.env.get('SCORE_SYNC_WORKER_SECRET') ?? '';

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    throw new Error('Missing Supabase environment configuration');
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const secretHeader = req.headers.get('x-worker-secret');
  if (workerSecret && secretHeader && secretHeader === workerSecret) {
    return { adminClient, actor: 'worker-secret' };
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return { error: jsonResponse({ success: false, error: 'Unauthorized' }, 401) };
  }

  const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  const {
    data: { user },
    error: authError,
  } = await callerClient.auth.getUser(accessToken);

  if (authError || !user) {
    return { error: jsonResponse({ success: false, error: 'Unauthorized' }, 401) };
  }

  const { data: priv, error: privError } = await adminClient
    .from('profiles_private')
    .select('role')
    .eq('id', user.id)
    .single();

  const role = typeof priv?.role === 'string' ? priv.role : null;
  if (privError || !['admin', 'moderator'].includes(role || '')) {
    return { error: jsonResponse({ success: false, error: 'Forbidden' }, 403) };
  }

  return { adminClient, actor: user.id };
}

async function listPendingEntries(adminClient: ReturnType<typeof createClient>, limit: number) {
  const entries: PendingEntry[] = [];

  const { data: dailyMatches, error: dailyError } = await adminClient
    .from('daily_matches')
    .select('id, home_team, away_team, match_date, match_time, result_status, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason, live_status_code, live_score, live_home_goals, live_away_goals')
    .in('score_sync_status', ['pending', 'failed'])
    .order('match_date', { ascending: true })
    .limit(limit * 3);

  if (dailyError) throw dailyError;

  for (const row of dailyMatches || []) {
    const shouldSelfHealResolvedState = hasScoreValue(row.match_score) && isConcludedStatus(row.result_status);
    if (
      row.score_sync_status !== 'pending' &&
      !isRetryableFailedEntry(row.score_sync_status, row.score_sync_failure_reason) &&
      !shouldSelfHealResolvedState
    ) {
      continue;
    }
    entries.push({
      id: row.id,
      entry_type: 'daily_match',
      parent_id: null,
      home_team: row.home_team,
      away_team: row.away_team,
      match_date: row.match_date,
      match_time: row.match_time,
      result_status: row.result_status,
      match_score: row.match_score,
      score_sync_status: row.score_sync_status,
      score_last_checked_at: row.score_last_checked_at,
      score_resolved_at: row.score_resolved_at,
      score_sync_failure_reason: row.score_sync_failure_reason,
      live_status_code: row.live_status_code,
      live_score: row.live_score,
      live_home_goals: row.live_home_goals,
      live_away_goals: row.live_away_goals,
    });
  }

  const remaining = Math.max(limit - entries.length, 0);
  if (remaining > 0) {
    const { data: kombineMatches, error: kombineError } = await adminClient
      .from('gunun_kombinesi_matches')
      .select('id, kombine_id, home_team, away_team, match_time, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason, live_status_code, live_score, live_home_goals, live_away_goals, gunun_kombinesi!inner(display_date, kombine_date, result_status)')
      .in('score_sync_status', ['pending', 'failed'])
      .limit(limit * 3);

    if (kombineError) throw kombineError;

    for (const row of kombineMatches || []) {
      const header = Array.isArray(row.gunun_kombinesi) ? row.gunun_kombinesi[0] : row.gunun_kombinesi;
      const shouldSelfHealResolvedState =
        hasScoreValue(row.match_score) && isConcludedStatus(header?.result_status);
      if (
        row.score_sync_status !== 'pending' &&
        !isRetryableFailedEntry(row.score_sync_status, row.score_sync_failure_reason) &&
        !shouldSelfHealResolvedState
      ) {
        continue;
      }
      entries.push({
        id: row.id,
        entry_type: 'gunun_kombinesi_match',
        parent_id: row.kombine_id,
        home_team: row.home_team,
        away_team: row.away_team,
        match_date: header?.display_date || header?.kombine_date,
        match_time: row.match_time,
        result_status: header?.result_status,
        match_score: row.match_score,
        score_sync_status: row.score_sync_status,
        score_last_checked_at: row.score_last_checked_at,
        score_resolved_at: row.score_resolved_at,
        score_sync_failure_reason: row.score_sync_failure_reason,
        live_status_code: row.live_status_code,
        live_score: row.live_score,
        live_home_goals: row.live_home_goals,
        live_away_goals: row.live_away_goals,
      });
    }
  }

  const remainingAfterKombine = Math.max(limit - entries.length, 0);
  if (remainingAfterKombine > 0) {
    const { data: rollMatches, error: rollError } = await adminClient
      .from('whatsapp_roll_matches')
      .select('id, roll_id, home_team, away_team, match_time, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason, live_status_code, live_score, live_home_goals, live_away_goals, whatsapp_special_rolls!inner(display_date, roll_date, result_status)')
      .in('score_sync_status', ['pending', 'failed'])
      .limit(limit * 3);

    if (rollError) throw rollError;

    for (const row of rollMatches || []) {
      const header = Array.isArray(row.whatsapp_special_rolls) ? row.whatsapp_special_rolls[0] : row.whatsapp_special_rolls;
      const shouldSelfHealResolvedState =
        hasScoreValue(row.match_score) && isConcludedStatus(header?.result_status);
      if (
        row.score_sync_status !== 'pending' &&
        !isRetryableFailedEntry(row.score_sync_status, row.score_sync_failure_reason) &&
        !shouldSelfHealResolvedState
      ) {
        continue;
      }
      entries.push({
        id: row.id,
        entry_type: 'whatsapp_roll_match',
        parent_id: row.roll_id,
        home_team: row.home_team,
        away_team: row.away_team,
        match_date: header?.display_date || header?.roll_date,
        match_time: row.match_time,
        result_status: header?.result_status,
        match_score: row.match_score,
        score_sync_status: row.score_sync_status,
        score_last_checked_at: row.score_last_checked_at,
        score_resolved_at: row.score_resolved_at,
        score_sync_failure_reason: row.score_sync_failure_reason,
        live_status_code: row.live_status_code,
        live_score: row.live_score,
        live_home_goals: row.live_home_goals,
        live_away_goals: row.live_away_goals,
      });
    }
  }

  return entries
    .sort((left, right) => {
      const leftCheckedAt = left.score_last_checked_at ? new Date(left.score_last_checked_at).getTime() : 0;
      const rightCheckedAt = right.score_last_checked_at ? new Date(right.score_last_checked_at).getTime() : 0;
      if (leftCheckedAt !== rightCheckedAt) {
        return leftCheckedAt - rightCheckedAt;
      }

      const leftDateTime = new Date(`${left.match_date}T${left.match_time || '00:00'}:00`).getTime();
      const rightDateTime = new Date(`${right.match_date}T${right.match_time || '00:00'}:00`).getTime();
      return leftDateTime - rightDateTime;
    })
    .slice(0, limit);
}

async function listWaitingEntriesForLocalResolution(
  adminClient: ReturnType<typeof createClient>,
  limit: number,
) {
  const entries: PendingEntry[] = [];

  const { data: dailyMatches, error: dailyError } = await adminClient
    .from('daily_matches')
    .select('id, home_team, away_team, match_date, match_time, result_status, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason')
    .gte('match_date', SCORE_SYNC_CUTOFF)
    .order('match_date', { ascending: true })
    .limit(limit * 3);

  if (dailyError) throw dailyError;

  for (const row of dailyMatches || []) {
    if (hasScoreValue(row.match_score)) continue;
    entries.push({
      id: row.id,
      entry_type: 'daily_match',
      parent_id: null,
      home_team: row.home_team,
      away_team: row.away_team,
      match_date: row.match_date,
      match_time: row.match_time,
      result_status: row.result_status,
      match_score: row.match_score,
      score_sync_status: row.score_sync_status,
      score_last_checked_at: row.score_last_checked_at,
      score_resolved_at: row.score_resolved_at,
      score_sync_failure_reason: row.score_sync_failure_reason,
    });
  }

  const { data: kombineMatches, error: kombineError } = await adminClient
    .from('gunun_kombinesi_matches')
    .select('id, kombine_id, home_team, away_team, match_time, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason, gunun_kombinesi!inner(display_date, kombine_date, result_status)')
    .limit(limit * 3);

  if (kombineError) throw kombineError;

  for (const row of kombineMatches || []) {
    if (hasScoreValue(row.match_score)) continue;
    const header = Array.isArray(row.gunun_kombinesi) ? row.gunun_kombinesi[0] : row.gunun_kombinesi;
    const matchDate = header?.display_date || header?.kombine_date;
    if (!isEligibleDate(matchDate)) continue;
    entries.push({
      id: row.id,
      entry_type: 'gunun_kombinesi_match',
      parent_id: row.kombine_id,
      home_team: row.home_team,
      away_team: row.away_team,
      match_date: matchDate,
      match_time: row.match_time,
      result_status: header?.result_status,
      match_score: row.match_score,
      score_sync_status: row.score_sync_status,
      score_last_checked_at: row.score_last_checked_at,
      score_resolved_at: row.score_resolved_at,
      score_sync_failure_reason: row.score_sync_failure_reason,
    });
  }

  const { data: rollMatches, error: rollError } = await adminClient
    .from('whatsapp_roll_matches')
    .select('id, roll_id, home_team, away_team, match_time, match_score, score_sync_status, score_last_checked_at, score_resolved_at, score_sync_failure_reason, whatsapp_special_rolls!inner(display_date, roll_date, result_status)')
    .limit(limit * 3);

  if (rollError) throw rollError;

  for (const row of rollMatches || []) {
    if (hasScoreValue(row.match_score)) continue;
    const header = Array.isArray(row.whatsapp_special_rolls) ? row.whatsapp_special_rolls[0] : row.whatsapp_special_rolls;
    const matchDate = header?.display_date || header?.roll_date;
    if (!isEligibleDate(matchDate)) continue;
    entries.push({
      id: row.id,
      entry_type: 'whatsapp_roll_match',
      parent_id: row.roll_id,
      home_team: row.home_team,
      away_team: row.away_team,
      match_date: matchDate,
      match_time: row.match_time,
      result_status: header?.result_status,
      match_score: row.match_score,
      score_sync_status: row.score_sync_status,
      score_last_checked_at: row.score_last_checked_at,
      score_resolved_at: row.score_resolved_at,
      score_sync_failure_reason: row.score_sync_failure_reason,
    });
  }

  return entries
    .sort((left, right) => {
      const leftDateTime = new Date(`${left.match_date}T${left.match_time || '00:00'}:00`).getTime();
      const rightDateTime = new Date(`${right.match_date}T${right.match_time || '00:00'}:00`).getTime();
      return leftDateTime - rightDateTime;
    })
    .slice(0, limit);
}

async function resolveFromLocalRecords(
  adminClient: ReturnType<typeof createClient>,
  entry: PendingEntry,
  aliasMap: TeamAliasMap,
): Promise<ResolutionResult> {
  const candidates: ScoreCandidate[] = [];

  const { data: dailyMatches, error: dailyError } = await adminClient
    .from('daily_matches')
    .select('home_team, away_team, match_date, match_time, match_score, result_status')
    .eq('match_date', entry.match_date)
    .neq('id', entry.id)
    .not('match_score', 'is', null);

  if (dailyError) throw dailyError;

  for (const row of dailyMatches || []) {
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      homeTeam: row.home_team,
      awayTeam: row.away_team,
      matchDate: row.match_date,
      matchTime: row.match_time,
      score,
      sourceUrl: null,
      raw: { source: LOCAL_DB_SOURCE, result_status: row.result_status },
    });
  }

  const { data: kombineMatches, error: kombineError } = await adminClient
    .from('gunun_kombinesi_matches')
    .select('home_team, away_team, match_time, match_score, gunun_kombinesi!inner(display_date, kombine_date, result_status)')
    .not('match_score', 'is', null);

  if (kombineError) throw kombineError;

  for (const row of kombineMatches || []) {
    const header = Array.isArray(row.gunun_kombinesi) ? row.gunun_kombinesi[0] : row.gunun_kombinesi;
    const matchDate = header?.display_date || header?.kombine_date;
    if (matchDate !== entry.match_date) continue;
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      homeTeam: row.home_team,
      awayTeam: row.away_team,
      matchDate,
      matchTime: row.match_time,
      score,
      sourceUrl: null,
      raw: { source: LOCAL_DB_SOURCE, result_status: header?.result_status },
    });
  }

  const { data: rollMatches, error: rollError } = await adminClient
    .from('whatsapp_roll_matches')
    .select('home_team, away_team, match_time, match_score, whatsapp_special_rolls!inner(display_date, roll_date, result_status)')
    .not('match_score', 'is', null);

  if (rollError) throw rollError;

  for (const row of rollMatches || []) {
    const header = Array.isArray(row.whatsapp_special_rolls) ? row.whatsapp_special_rolls[0] : row.whatsapp_special_rolls;
    const matchDate = header?.display_date || header?.roll_date;
    if (matchDate !== entry.match_date) continue;
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      homeTeam: row.home_team,
      awayTeam: row.away_team,
      matchDate,
      matchTime: row.match_time,
      score,
      sourceUrl: null,
      raw: { source: LOCAL_DB_SOURCE, result_status: header?.result_status },
    });
  }

  if (candidates.length === 0) {
    return { outcome: 'retry', reason: 'no_candidates' };
  }

  const bestMatch = resolveBestCandidate(entry, candidates, aliasMap);
  if (bestMatch.outcome !== 'resolved') {
    return bestMatch;
  }

  return {
    outcome: 'resolved',
    matchScore: bestMatch.candidate.score,
    sourceUrl: null,
    source: LOCAL_DB_SOURCE,
    resultStatus: typeof bestMatch.candidate.raw?.result_status === 'string' ? String(bestMatch.candidate.raw.result_status) : null,
  };
}

async function resolveFromExactLocalFixture(
  adminClient: ReturnType<typeof createClient>,
  entry: PendingEntry,
): Promise<ResolutionResult | null> {
  const candidates: Array<{ score: string; resultStatus: string | null }> = [];

  const { data: dailyMatches, error: dailyError } = await adminClient
    .from('daily_matches')
    .select('id, result_status, match_score')
    .eq('home_team', entry.home_team)
    .eq('away_team', entry.away_team)
    .eq('match_date', entry.match_date)
    .eq('match_time', entry.match_time)
    .neq('id', entry.id)
    .not('match_score', 'is', null);

  if (dailyError) throw dailyError;

  for (const row of dailyMatches || []) {
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      score,
      resultStatus: typeof row.result_status === 'string' ? row.result_status : null,
    });
  }

  const { data: kombineMatches, error: kombineError } = await adminClient
    .from('gunun_kombinesi_matches')
    .select('match_score, gunun_kombinesi!inner(display_date, kombine_date, result_status)')
    .eq('home_team', entry.home_team)
    .eq('away_team', entry.away_team)
    .eq('match_time', entry.match_time)
    .not('match_score', 'is', null);

  if (kombineError) throw kombineError;

  for (const row of kombineMatches || []) {
    const header = Array.isArray(row.gunun_kombinesi) ? row.gunun_kombinesi[0] : row.gunun_kombinesi;
    const matchDate = header?.display_date || header?.kombine_date;
    if (matchDate !== entry.match_date) continue;
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      score,
      resultStatus: typeof header?.result_status === 'string' ? header.result_status : null,
    });
  }

  const { data: rollMatches, error: rollError } = await adminClient
    .from('whatsapp_roll_matches')
    .select('match_score, whatsapp_special_rolls!inner(display_date, roll_date, result_status)')
    .eq('home_team', entry.home_team)
    .eq('away_team', entry.away_team)
    .eq('match_time', entry.match_time)
    .not('match_score', 'is', null);

  if (rollError) throw rollError;

  for (const row of rollMatches || []) {
    const header = Array.isArray(row.whatsapp_special_rolls) ? row.whatsapp_special_rolls[0] : row.whatsapp_special_rolls;
    const matchDate = header?.display_date || header?.roll_date;
    if (matchDate !== entry.match_date) continue;
    const score = parseScoreText(row.match_score);
    if (!score) continue;
    candidates.push({
      score,
      resultStatus: typeof header?.result_status === 'string' ? header.result_status : null,
    });
  }

  if (candidates.length === 0) return null;

  const uniqueScores = [...new Set(candidates.map((candidate) => candidate.score))];
  if (uniqueScores.length !== 1) {
    return { outcome: 'retry', reason: 'ambiguous_candidates' };
  }

  const bestResultStatus = candidates.find((candidate) => candidate.resultStatus)?.resultStatus ?? null;

  return {
    outcome: 'resolved',
    matchScore: uniqueScores[0],
    sourceUrl: null,
    source: LOCAL_DB_SOURCE,
    resultStatus: bestResultStatus,
  };
}

async function loadTeamAliasMap(adminClient: ReturnType<typeof createClient>): Promise<TeamAliasMap> {
  const { data, error } = await adminClient
    .from('score_sync_team_aliases')
    .select('alias_name, canonical_name')
    .eq('is_active', true);

  if (error) throw error;
  return buildTeamAliasMap(data || []);
}

function isEntryEligible(entry: PendingEntry) {
  return (
    isConcludedStatus(entry.result_status) &&
    !hasScoreValue(entry.match_score) &&
    isEligibleDate(entry.match_date)
  );
}

function resolveFromLiveScore(entry: PendingEntry): ResolutionResult | null {
  // live_* columns exist on all three match tables since
  // 20260513123000_add_live_columns_to_kombine_and_roll.sql. They are populated
  // by mackolik-live-sync for any row that has unique-key columns set.
  if (Number(entry.live_status_code) !== MACKOLIK_FULL_TIME_STATUS_CODE) return null;

  const home = entry.live_home_goals;
  const away = entry.live_away_goals;
  if (Number.isFinite(Number(home)) && Number.isFinite(Number(away))) {
    return {
      outcome: 'resolved',
      matchScore: `${Number(home)}:${Number(away)}`,
      sourceUrl: null,
      source: MACKOLIK_LIVE_SOURCE,
    };
  }

  const parsed = parseScoreText(entry.live_score);
  if (parsed) {
    return {
      outcome: 'resolved',
      matchScore: parsed,
      sourceUrl: null,
      source: MACKOLIK_LIVE_SOURCE,
    };
  }

  return null;
}

async function markResolved(
  adminClient: ReturnType<typeof createClient>,
  entry: PendingEntry,
  resolution: Extract<ResolutionResult, { outcome: 'resolved' }>,
) {
  const payload = {
    match_score: normalizeScore(resolution.matchScore),
    score_sync_status: 'resolved',
    score_resolved_at: new Date().toISOString(),
    score_last_checked_at: new Date().toISOString(),
    score_source: resolution.source,
    score_source_url: resolution.sourceUrl,
    score_sync_failure_reason: null,
  };

  if (entry.entry_type === 'daily_match') {
    const { error } = await adminClient.from('daily_matches').update({
      ...payload,
      ...(resolution.resultStatus ? { result_status: resolution.resultStatus } : {}),
    }).eq('id', entry.id);
    if (error) throw error;
    return;
  }

  if (entry.entry_type === 'gunun_kombinesi_match') {
    const { error } = await adminClient.from('gunun_kombinesi_matches').update(payload).eq('id', entry.id);
    if (error) throw error;
    return;
  }

  const { error } = await adminClient.from('whatsapp_roll_matches').update(payload).eq('id', entry.id);
  if (error) throw error;
}

async function markExistingScoreResolved(
  adminClient: ReturnType<typeof createClient>,
  entry: PendingEntry,
) {
  const normalizedScore = typeof entry.match_score === 'string' ? normalizeScore(entry.match_score) : null;
  if (!normalizedScore) return;

  await markResolved(adminClient, entry, {
    outcome: 'resolved',
    matchScore: normalizedScore,
    sourceUrl: null,
    // Self-heal path: the row already carries a match_score (likely set by admin
    // or an earlier resolution). Keep it but normalize the bookkeeping fields.
    source: LOCAL_DB_SOURCE,
    resultStatus: entry.result_status,
  });
}

async function markPendingOrFailed(
  adminClient: ReturnType<typeof createClient>,
  entry: PendingEntry,
  nextStatus: 'pending' | 'failed',
  failureReason: string | null = null,
) {
  const payload = {
    score_sync_status: nextStatus,
    score_last_checked_at: new Date().toISOString(),
    score_sync_failure_reason: failureReason,
  };

  if (entry.entry_type === 'daily_match') {
    const { error } = await adminClient.from('daily_matches').update(payload).eq('id', entry.id);
    if (error) throw error;
    return;
  }

  if (entry.entry_type === 'gunun_kombinesi_match') {
    const { error } = await adminClient.from('gunun_kombinesi_matches').update(payload).eq('id', entry.id);
    if (error) throw error;
    return;
  }

  const { error } = await adminClient.from('whatsapp_roll_matches').update(payload).eq('id', entry.id);
  if (error) throw error;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse: JsonResponder = (body, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const auth = await authorizeWorker(req, jsonResponse);
    if ('error' in auth) return auth.error;

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const requestedLimit = typeof body.limit === 'number' ? body.limit : DEFAULT_BATCH_LIMIT;
    const limit = Math.max(1, Math.min(requestedLimit, MAX_BATCH_LIMIT));

    const summary = {
      success: true,
      actor: auth.actor,
      scanned: 0,
      resolved: 0,
      pending: 0,
      failed: 0,
      skipped: 0,
      errors: [] as string[],
      source: MACKOLIK_LIVE_SOURCE,
    };
    const aliasMap = await loadTeamAliasMap(auth.adminClient);
    try {
      await auth.adminClient.rpc('score_sync_resolve_local_fixture_copies', {
        p_limit: limit * 5,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      summary.errors.push(`local-fixture-rpc:${message}`);
    }
    const localResolutionEntries = await listWaitingEntriesForLocalResolution(auth.adminClient, limit);
    const entries = await listPendingEntries(auth.adminClient, limit);

    const seenLocalResolutionKeys = new Set<string>();

    for (const entry of localResolutionEntries) {
      const entryKey = `${entry.entry_type}:${entry.id}`;
      if (seenLocalResolutionKeys.has(entryKey)) continue;
      seenLocalResolutionKeys.add(entryKey);

      try {
        const exactLocalResolution = await resolveFromExactLocalFixture(auth.adminClient, entry);
        if (exactLocalResolution?.outcome === 'resolved') {
          await markResolved(auth.adminClient, entry, exactLocalResolution);
          summary.resolved += 1;
          continue;
        }

        const localResolution = await resolveFromLocalRecords(auth.adminClient, entry, aliasMap);
        if (localResolution.outcome === 'resolved') {
          await markResolved(auth.adminClient, entry, localResolution);
          summary.resolved += 1;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        summary.errors.push(`local:${entry.entry_type}:${entry.id}:${message}`);
      }
    }

    for (const entry of entries) {
      summary.scanned += 1;

      try {
        if (!isEntryEligible(entry)) {
          if (hasScoreValue(entry.match_score) && isConcludedStatus(entry.result_status)) {
            await markExistingScoreResolved(auth.adminClient, entry);
            summary.resolved += 1;
            continue;
          }
          summary.skipped += 1;
          await markPendingOrFailed(auth.adminClient, entry, 'failed', 'not_eligible');
          summary.failed += 1;
          continue;
        }

        // Primary path: Mackolik already streamed a full-time (MS) snapshot into
        // the same row via mackolik-live-sync. A statusCode=4 reading is itself
        // proof the match is over, so we trust it directly — no external scoring
        // service is consulted.
        const liveResolution = resolveFromLiveScore(entry);
        if (liveResolution?.outcome === 'resolved') {
          await markResolved(auth.adminClient, entry, liveResolution);
          summary.resolved += 1;
          continue;
        }

        // No MS snapshot yet. Either the match is still in play, the row was
        // marked concluded by admin before kickoff, or Mackolik's feed momentarily
        // dropped the fixture. Stay pending so the next worker tick can retry
        // once mackolik-live-sync refreshes live_* columns. After RETRY_WINDOW_HOURS
        // give up and mark failed so admin gets a clear signal to enter manually.
        if (isRetryWindowExpired(entry.match_date)) {
          await markPendingOrFailed(auth.adminClient, entry, 'failed', 'waiting_live_signal');
          summary.failed += 1;
          continue;
        }

        await markPendingOrFailed(auth.adminClient, entry, 'pending', 'waiting_live_signal');
        summary.pending += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        summary.errors.push(`${entry.entry_type}:${entry.id}:${message}`);
      }
    }

    return jsonResponse(summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return jsonResponse({ success: false, error: message }, 500);
  }
});
