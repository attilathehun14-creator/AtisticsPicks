export type PendingEntryLike = {
  home_team: string;
  away_team: string;
  match_date: string;
  match_time: string | null;
};

export type FlashscoreCandidate = {
  homeTeam: string;
  awayTeam: string;
  matchDate: string | null;
  matchTime: string | null;
  score: string | null;
  sourceUrl: string | null;
  raw?: Record<string, unknown> | null;
};

export type TeamAliasMap = Record<string, string>;
const TEAM_PREFIX_STOPWORDS = new Set(['fc', 'cf', 'sk', 'club', 'fk', 'as', 'ac', 'sc', 'spor', 'team', 'apo', 'pae', 'ao', 'gs', 'us', 'stade']);

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripTeamNoise(value: string) {
  return value
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\brw\b/g, 'rot weiss')
    .replace(/\b(fc|cf|sk|club|fk|as|ac|sc|spor|team|apo|pae|ao|gs|us|stade)\b/g, ' ')
    .replace(/\b(u19|u20|u21|u23|women|w|reserves|reserve|ii|b)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildTeamAliasMap(rows: Array<{ alias_name?: string | null; canonical_name?: string | null }> = []): TeamAliasMap {
  return rows.reduce((accumulator, row) => {
    const aliasName = typeof row.alias_name === 'string' ? stripTeamNoise(row.alias_name) : '';
    const canonicalName = typeof row.canonical_name === 'string' ? stripTeamNoise(row.canonical_name) : '';
    if (!aliasName || !canonicalName) return accumulator;
    accumulator[aliasName] = canonicalName;
    return accumulator;
  }, {} as TeamAliasMap);
}

function applyTeamAliases(value: string, aliasMap: TeamAliasMap = {}) {
  const keys = Object.keys(aliasMap).sort((left, right) => right.length - left.length);
  return keys.reduce((currentValue, key) => {
    const pattern = new RegExp(`\\b${escapeRegExp(key)}\\b`, 'g');
    return currentValue.replace(pattern, aliasMap[key]);
  }, value);
}

export function normalizeDateString(value: unknown) {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function normalizeScore(value: string) {
  return value.trim().replace(/\s+/g, '').replace('-', ':');
}

export function normalizeTeamName(value: unknown, aliasMap: TeamAliasMap = {}) {
  if (typeof value !== 'string') return '';

  const normalized = stripTeamNoise(value);

  return applyTeamAliases(normalized, aliasMap)
    .replace(/\s+/g, ' ')
    .trim();
}

export function stringSimilarity(a: string, b: string) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = new Set<string>();
  const setB = new Set<string>();

  for (let i = 0; i < a.length - 1; i += 1) setA.add(a.slice(i, i + 2));
  for (let i = 0; i < b.length - 1; i += 1) setB.add(b.slice(i, i + 2));

  if (setA.size === 0 || setB.size === 0) return 0;

  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }

  return (2 * overlap) / (setA.size + setB.size);
}

function tokenizeTeamName(value: string) {
  return value.split(' ').filter(Boolean);
}

function tokenSimilarity(left: string, right: string) {
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.94;
  return stringSimilarity(left, right);
}

function extractRequiredTeamTokens(value: string) {
  return tokenizeTeamName(value).filter((token) => token.length >= 3 && !TEAM_PREFIX_STOPWORDS.has(token));
}

function containsFullTeamPhrase(expected: string, candidate: string) {
  if (!expected || !candidate) return false;
  return candidate === expected || candidate.includes(expected);
}

function containsTeamPartsFallback(expected: string, candidate: string) {
  const expectedTokens = extractRequiredTeamTokens(expected);
  if (expectedTokens.length === 0) return false;
  const candidateTokens = tokenizeTeamName(candidate);
  if (
    candidateTokens.length > 0 &&
    candidateTokens.length < expectedTokens.length &&
    candidateTokens.every((candidateToken) => expectedTokens.some((token) => tokenSimilarity(token, candidateToken) >= 0.9))
  ) {
    return true;
  }
  if (expectedTokens.length === 1) {
    return candidateTokens.some((token) => tokenSimilarity(expectedTokens[0], token) >= 0.72);
  }
  return expectedTokens.every((token) => candidateTokens.some((candidateToken) => tokenSimilarity(token, candidateToken) >= 0.72));
}

function containsRequiredTeamToken(expected: string, candidate: string) {
  return containsFullTeamPhrase(expected, candidate) || containsTeamPartsFallback(expected, candidate);
}

function tokenOverlapRatio(left: string, right: string) {
  const leftTokens = tokenizeTeamName(left);
  const rightTokens = new Set(tokenizeTeamName(right));
  if (leftTokens.length === 0 || rightTokens.size === 0) return 0;
  let overlap = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) overlap += 1;
  }
  return overlap / Math.max(leftTokens.length, rightTokens.size);
}

function dateDistanceDays(expected: string, candidate: string | null) {
  const normalizedCandidate = normalizeDateString(candidate);
  if (!normalizedCandidate) return 0;
  const expectedUtc = new Date(`${expected}T00:00:00.000Z`);
  const candidateUtc = new Date(`${normalizedCandidate}T00:00:00.000Z`);
  if (Number.isNaN(expectedUtc.getTime()) || Number.isNaN(candidateUtc.getTime())) return 0;
  return Math.round(Math.abs(candidateUtc.getTime() - expectedUtc.getTime()) / 86400000);
}

export function areDatesCompatible(expected: string, candidate: string | null) {
  const normalizedCandidate = normalizeDateString(candidate);
  return !normalizedCandidate || normalizedCandidate === expected;
}

export function areTimesCompatible(expected: string | null, candidate: string | null) {
  if (!expected || !candidate) return true;
  const [expectedHour = '0', expectedMinute = '0'] = expected.split(':');
  const [candidateHour = '0', candidateMinute = '0'] = candidate.split(':');
  const expectedMinutes = Number(expectedHour) * 60 + Number(expectedMinute);
  const candidateMinutes = Number(candidateHour) * 60 + Number(candidateMinute);
  return Math.abs(expectedMinutes - candidateMinutes) <= 180;
}

export function scoreCandidate(entry: PendingEntryLike, candidate: FlashscoreCandidate, aliasMap: TeamAliasMap = {}) {
  const normalizedHome = normalizeTeamName(entry.home_team, aliasMap);
  const normalizedAway = normalizeTeamName(entry.away_team, aliasMap);
  const candidateHome = normalizeTeamName(candidate.homeTeam, aliasMap);
  const candidateAway = normalizeTeamName(candidate.awayTeam, aliasMap);

  const homeSimilarity = Math.max(
    stringSimilarity(normalizedHome, candidateHome),
    tokenOverlapRatio(normalizedHome, candidateHome),
  );
  const awaySimilarity = Math.max(
    stringSimilarity(normalizedAway, candidateAway),
    tokenOverlapRatio(normalizedAway, candidateAway),
  );
  const averageSimilarity = (homeSimilarity + awaySimilarity) / 2;
  const exactHome = normalizedHome === candidateHome;
  const exactAway = normalizedAway === candidateAway;
  const partialHome = normalizedHome.includes(candidateHome) || candidateHome.includes(normalizedHome);
  const partialAway = normalizedAway.includes(candidateAway) || candidateAway.includes(normalizedAway);
  const hasHomeToken = containsRequiredTeamToken(normalizedHome, candidateHome);
  const hasAwayToken = containsRequiredTeamToken(normalizedAway, candidateAway);

  let directMatch = averageSimilarity;
  if (exactHome) directMatch += 0.08;
  if (exactAway) directMatch += 0.08;
  if (!exactHome && partialHome) directMatch += 0.04;
  if (!exactAway && partialAway) directMatch += 0.04;
  directMatch = Math.min(directMatch, 0.99);
  const reverseMatch =
    (stringSimilarity(normalizedHome, candidateAway) + stringSimilarity(normalizedAway, candidateHome)) / 2;
  const daysOff = dateDistanceDays(entry.match_date, candidate.matchDate);

  if (!areDatesCompatible(entry.match_date, candidate.matchDate) && daysOff > 1) return null;
  if (!areTimesCompatible(entry.match_time, candidate.matchTime)) return null;

  if (reverseMatch > directMatch + 0.05) return null;
  const homeCertain = exactHome || (hasHomeToken && homeSimilarity >= 0.88);
  const awayCertain = exactAway || (hasAwayToken && awaySimilarity >= 0.88);

  if ((!hasHomeToken || homeSimilarity < 0.55) && awayCertain) {
    return {
      confidence: Math.max(0.78, awaySimilarity - (daysOff === 1 ? 0.05 : 0)),
      candidate,
    };
  }

  if ((!hasAwayToken || awaySimilarity < 0.55) && homeCertain) {
    return {
      confidence: Math.max(0.78, homeSimilarity - (daysOff === 1 ? 0.05 : 0)),
      candidate,
    };
  }

  if (!hasHomeToken || !hasAwayToken) return null;
  if (homeSimilarity < 0.55 || awaySimilarity < 0.55) {
    const oneSideStrong = (exactHome && awaySimilarity >= 0.48) || (exactAway && homeSimilarity >= 0.48);
    if (!oneSideStrong) return null;
  }

  const confidence = Math.max(0, directMatch - (daysOff === 1 ? 0.05 : 0));

  return {
    confidence,
    candidate,
  };
}

export function parseScoreText(value: unknown) {
  if (typeof value !== 'string') return null;
  const normalized = normalizeScore(value);
  return /^\d+:\d+$/.test(normalized) ? normalized : null;
}

export function resolveBestCandidate(entry: PendingEntryLike, candidates: FlashscoreCandidate[], aliasMap: TeamAliasMap = {}) {
  const scored = candidates
    .map((candidate) => scoreCandidate(entry, candidate, aliasMap))
    .filter((item): item is { confidence: number; candidate: FlashscoreCandidate } => !!item)
    .sort((a, b) => b.confidence - a.confidence);

  if (scored.length === 0) {
    return { outcome: 'retry', reason: 'no_confident_match' } as const;
  }

  const [best] = scored;

  if (!best.candidate.score) {
    return { outcome: 'retry', reason: 'missing_score' } as const;
  }

  return {
    outcome: 'resolved',
    candidate: best.candidate,
    confidence: best.confidence,
  } as const;
}
