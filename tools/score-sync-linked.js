import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { resolveFastMatchResult } from './flashscore-fast-resolver.js';

const SCORE_SYNC_CUTOFF = '2025-06-01';
const DEFAULT_LIMIT = Number(process.env.SCORE_SYNC_LIMIT || '20');
const DEFAULT_ROUNDS = Number(process.env.SCORE_SYNC_ROUNDS || '1');
const ROUND_DELAY_MS = Number(process.env.SCORE_SYNC_ROUND_DELAY_MS || '250');
const DEFAULT_CONCURRENCY = Math.max(1, Number(process.env.SCORE_SYNC_CONCURRENCY || '12'));
const FETCH_TIMEOUT_MS = Math.max(1000, Number(process.env.SCORE_SYNC_FETCH_TIMEOUT_MS || '20000'));
const FAST_RESOLVER_TIMEOUT_MS = Math.min(
  FETCH_TIMEOUT_MS,
  Math.max(1000, Number(process.env.SCORE_SYNC_FAST_RESOLVER_TIMEOUT_MS || '3500')),
);
const DEBUG_SCORE_SYNC = process.env.SCORE_SYNC_DEBUG === 'true';
const PROJECT_REF = process.env.PROJECT_REF || 'ksyklydaapcnucqxanam';
const BACKFILL_FLASHSCORE_ONLY = SCORE_SYNC_CUTOFF < '2026-05-01';
const TEAM_PREFIX_STOPWORDS = new Set(['fc', 'cf', 'sk', 'club', 'fk', 'as', 'ac', 'sc', 'spor', 'team', 'apo', 'pae', 'ao', 'gs']);
const ENABLE_GOOGLE_FALLBACK = process.env.SCORE_SYNC_ENABLE_GOOGLE_FALLBACK === 'true'
  ? true
  : process.env.SCORE_SYNC_ENABLE_GOOGLE_FALLBACK === 'false'
    ? false
    : !BACKFILL_FLASHSCORE_ONLY;
const ENABLE_SECONDARY_FALLBACK = process.env.SCORE_SYNC_ENABLE_SECONDARY_FALLBACK === 'true';
const FAILURE_REASON_LABELS = {
  no_candidates: 'Flashscore aday listesi bos geldi',
  no_confident_match: 'Takim isimleri eslesmedi',
  missing_score: 'Aday kayitta final skor yoktu',
  fetch_error: 'Dis kaynak istegi basarisiz oldu',
};
const FLASHSCORE_TR_LOCALE_HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksScoreSyncLinked/1.0)',
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
  cookie: 'fs_lang=1; language=tr; lng=tr; locale=tr_TR',
  referer: 'https://www.flashscore.mobi/',
};
const GOOGLE_TR_LOCALE_HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; AtisticsPicksScoreSyncLinked/1.0)',
  accept: 'text/html,application/xhtml+xml',
  'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
  referer: 'https://www.google.com/',
};
const FLASHSCORE_SEARCH_HEADERS = {
  ...FLASHSCORE_TR_LOCALE_HEADERS,
  referer: 'https://www.flashscore.com/search/',
};
let PG_POOL = null;

function loadLocalEnvFile() {
  const candidates = [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    const content = readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const separatorIndex = line.indexOf('=');
      if (separatorIndex === -1) continue;
      const key = line.slice(0, separatorIndex).trim();
      const value = line.slice(separatorIndex + 1).trim();
      if (!key || process.env[key] !== undefined) continue;
      process.env[key] = value.replace(/^['"]|['"]$/g, '');
    }
  }
}

loadLocalEnvFile();

function getDirectDbConfig() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || null;
  if (connectionString) {
    return {
      connectionString,
      ssl: { rejectUnauthorized: false },
    };
  }

  const password = process.env.SUPABASE_DB_PASSWORD || null;
  if (!password) return null;

  return {
    user: process.env.SUPABASE_DB_USER || 'postgres',
    password,
    host: process.env.SUPABASE_DB_HOST || `db.${PROJECT_REF}.supabase.co`,
    port: Number(process.env.SUPABASE_DB_PORT || 5432),
    database: process.env.SUPABASE_DB_NAME || 'postgres',
    ssl: { rejectUnauthorized: false },
    max: Number(process.env.SUPABASE_DB_POOL_MAX || 4),
  };
}

function getPgPool() {
  if (PG_POOL) return PG_POOL;
  const config = getDirectDbConfig();
  if (!config) return null;
  PG_POOL = new Pool(config);
  return PG_POOL;
}

function stripTeamNoise(value) {
  return value
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(fc|cf|sk|club|fk|as|ac|sc|izmir|spor|team|apo|pae|ao|gs)\b/g, ' ')
    .replace(/\b(u19|u20|u21|u23|women|w|reserves|reserve|ii|b)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildTeamAliasMap(rows) {
  return (rows || []).reduce((accumulator, row) => {
    const aliasName = typeof row.alias_name === 'string' ? stripTeamNoise(row.alias_name) : '';
    const canonicalName = typeof row.canonical_name === 'string' ? stripTeamNoise(row.canonical_name) : '';
    if (!aliasName || !canonicalName) return accumulator;
    accumulator[aliasName] = canonicalName;
    return accumulator;
  }, {});
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyTeamAliases(value, aliasMap = {}) {
  return Object.keys(aliasMap)
    .sort((left, right) => right.length - left.length)
    .reduce((currentValue, key) => (
      currentValue.replace(new RegExp(`\\b${escapeRegExp(key)}\\b`, 'g'), aliasMap[key])
    ), value);
}

function runSupabaseCliQuery(sql) {
  const output = execFileSync(
    'supabase',
    ['db', 'query', '--linked', '-o', 'json', sql],
    { encoding: 'utf8' }
  );
  const parsed = JSON.parse(output);
  return parsed.rows || [];
}

async function runSupabaseQuery(sql, params = []) {
  const pool = getPgPool();
  if (pool) {
    const result = await pool.query(sql, params);
    return result.rows || [];
  }
  return runSupabaseCliQuery(sql);
}

async function tryRunSupabaseQuery(sql, fallbackValue = []) {
  try {
    return await runSupabaseQuery(sql);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('score_sync_team_aliases') && message.includes('does not exist')) {
      return fallbackValue;
    }
    if (message.includes('score_sync_team_aliases')) {
      console.warn(`[score-sync-linked] alias query skipped: ${message}`);
      return fallbackValue;
    }
    throw error;
  }
}

function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

function normalizeDateString(value) {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const isoDateMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoDateMatch) return isoDateMatch[1];
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(parsed);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

const ACCEPTABLE_MATCH_DATE_DRIFT_DAYS = 2;

function normalizeScore(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/\s+/g, '').replace('-', ':');
  return /^\d+:\d+$/.test(normalized) ? normalized : null;
}

function normalizeTeamName(value) {
  if (typeof value !== 'string') return '';
  const normalized = stripTeamNoise(
    value.replace(/\((?:ertelendi|ertelendi\.|postponed|canceled|cancelled)[^)]+\)/gi, ' ')
      .replace(/\((?:ertelendi|ertelendi\.|postponed|canceled|cancelled)\)/gi, ' ')
  );
  return applyTeamAliases(normalized, TEAM_ALIAS_MAP)
    .replace(/\s+/g, ' ')
    .trim();
}

let TEAM_ALIAS_MAP = {};
let TEAM_ALIAS_MAP_LOADED = false;

async function ensureTeamAliasMapLoaded() {
  if (TEAM_ALIAS_MAP_LOADED) return TEAM_ALIAS_MAP;
  try {
    TEAM_ALIAS_MAP = buildTeamAliasMap(
      await tryRunSupabaseQuery("select alias_name, canonical_name from public.score_sync_team_aliases where is_active = true order by alias_name asc;")
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[score-sync-linked] aliases disabled, continuing without alias map: ${message}`);
    TEAM_ALIAS_MAP = {};
  } finally {
    TEAM_ALIAS_MAP_LOADED = true;
  }
  return TEAM_ALIAS_MAP;
}

function stringSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = new Set();
  const setB = new Set();
  for (let i = 0; i < a.length - 1; i += 1) setA.add(a.slice(i, i + 2));
  for (let i = 0; i < b.length - 1; i += 1) setB.add(b.slice(i, i + 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  return (2 * overlap) / (setA.size + setB.size);
}

function tokenizeTeamName(value) {
  return String(value || '').split(' ').filter(Boolean);
}

function tokenSimilarity(left, right) {
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.94;
  return stringSimilarity(left, right);
}

function extractRequiredTeamTokens(value) {
  return tokenizeTeamName(value).filter((token) => token.length >= 3 && !TEAM_PREFIX_STOPWORDS.has(token));
}

function containsFullTeamPhrase(expected, candidate) {
  if (!expected || !candidate) return false;
  return candidate === expected || candidate.includes(expected);
}

function containsTeamPartsFallback(expected, candidate) {
  const expectedTokens = extractRequiredTeamTokens(expected);
  if (expectedTokens.length === 0) return false;
  const candidateTokens = tokenizeTeamName(candidate);
  if (expectedTokens.length === 1) {
    return candidateTokens.some((token) => tokenSimilarity(expectedTokens[0], token) >= 0.72);
  }
  return expectedTokens.every((token) => candidateTokens.some((candidateToken) => tokenSimilarity(token, candidateToken) >= 0.72));
}

function containsRequiredTeamToken(expected, candidate) {
  return containsFullTeamPhrase(expected, candidate) || containsTeamPartsFallback(expected, candidate);
}

function tokenOverlapRatio(left, right) {
  const leftTokens = tokenizeTeamName(left);
  const rightTokens = new Set(tokenizeTeamName(right));
  if (leftTokens.length === 0 || rightTokens.size === 0) return 0;
  let overlap = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) overlap += 1;
  }
  return overlap / Math.max(leftTokens.length, rightTokens.size);
}

function dateDistanceDays(expected, candidate) {
  const normalizedCandidate = normalizeDateString(candidate);
  if (!normalizedCandidate) return 0;
  const expectedUtc = new Date(`${expected}T00:00:00.000Z`);
  const candidateUtc = new Date(`${normalizedCandidate}T00:00:00.000Z`);
  if (Number.isNaN(expectedUtc.getTime()) || Number.isNaN(candidateUtc.getTime())) return 0;
  return Math.round(Math.abs(candidateUtc.getTime() - expectedUtc.getTime()) / 86400000);
}

function areTimesCompatible(expected, candidate) {
  if (!expected || !candidate) return true;
  const [expectedHour = '0', expectedMinute = '0'] = String(expected).slice(0, 5).split(':');
  const [candidateHour = '0', candidateMinute = '0'] = String(candidate).slice(0, 5).split(':');
  const expectedMinutes = Number(expectedHour) * 60 + Number(expectedMinute);
  const candidateMinutes = Number(candidateHour) * 60 + Number(candidateMinute);
  return Math.abs(expectedMinutes - candidateMinutes) <= 180;
}

function buildFlashscoreMobileFinishedUrl(targetDate, now = new Date()) {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const targetUtc = new Date(`${targetDate}T00:00:00.000Z`);
  const diffDays = Math.round((targetUtc.getTime() - todayUtc.getTime()) / 86400000);
  const params = new URLSearchParams({ s: '3' });
  if (diffDays !== 0) params.set('d', String(diffDays));
  return `https://www.flashscore.mobi/?${params.toString()}`;
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&uuml;/g, 'u')
    .replace(/&ouml;/g, 'o')
    .replace(/&ccedil;/g, 'c')
    .replace(/&Ccedil;/g, 'C')
    .replace(/&Uuml;/g, 'U')
    .replace(/&Ouml;/g, 'O');
}

function stripHtml(value) {
  return decodeHtml(value.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTeamDecorations(value) {
  return value
    .replace(/<img[^>]*>/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFlashscoreMobileFinishedCandidates(html, matchDate) {
  const scoreDataMatch = html.match(/<div id="score-data">([\s\S]*?)<\/div>/i);
  if (!scoreDataMatch) return [];
  const block = scoreDataMatch[1];
  const pieces = block.split(/<br\s*\/?>/i);
  const candidates = [];

  for (const rawPiece of pieces) {
    const piece = rawPiece.trim();
    if (!piece) continue;
    const cleanedPiece = piece.replace(/<img[^>]*>/gi, '');
    const scoreMatch = cleanedPiece.match(
      /<span[^>]*>([\s\S]*?)<\/span>\s*([\s\S]*?)\s*-\s*([\s\S]*?)\s*<a[^>]*href="([^"]+)"[^>]*class="fin"[^>]*>([^<]+)<\/a>/i,
    );
    if (!scoreMatch) continue;
    const rawTime = decodeHtml(scoreMatch[1].replace(/<[^>]+>/g, '').trim());
    const homeTeam = decodeHtml(stripTeamDecorations(scoreMatch[2]).replace(/<[^>]+>/g, '').trim());
    const awayTeam = decodeHtml(stripTeamDecorations(scoreMatch[3]).replace(/<[^>]+>/g, '').trim());
    const sourcePath = scoreMatch[4];
    const normalizedScore = normalizeScore(decodeHtml(scoreMatch[5]));
    if (!homeTeam || !awayTeam || !normalizedScore || normalizedScore === '-:-') continue;
    candidates.push({
      homeTeam,
      awayTeam,
      matchDate,
      matchTime: /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : null,
      score: normalizedScore,
      sourceUrl: sourcePath.startsWith('http') ? sourcePath : `https://www.flashscore.mobi${sourcePath}`,
      sourceType: 'flashscore-mobile',
    });
  }

  return candidates;
}

function buildGoogleDateLabels(matchDate) {
  const parsed = new Date(`${matchDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return [matchDate];
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const dayPlain = String(parsed.getUTCDate());
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = String(parsed.getUTCFullYear());
  const monthNamesTr = [
    'ocak',
    'subat',
    'mart',
    'nisan',
    'mayis',
    'haziran',
    'temmuz',
    'agustos',
    'eylul',
    'ekim',
    'kasim',
    'aralik',
  ];
  const monthNamesEn = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  const monthNameTr = monthNamesTr[parsed.getUTCMonth()];
  const monthNameEn = monthNamesEn[parsed.getUTCMonth()];
  return [
    matchDate,
    `${day}.${month}.${year}`,
    `${dayPlain}.${month}.${year}`,
    `${day}/${month}/${year}`,
    `${dayPlain}/${month}/${year}`,
    `${day} ${monthNameTr} ${year}`,
    `${dayPlain} ${monthNameTr} ${year}`,
    `${day} ${monthNameEn} ${year}`,
    `${dayPlain} ${monthNameEn} ${year}`,
  ];
}

function formatSearchDateTokens(matchDate) {
  const labels = buildGoogleDateLabels(matchDate);
  const [isoDate, dottedDate, , slashDate, , trLabel] = labels;
  return { isoDate, dottedDate, slashDate, trLabel };
}

function buildGoogleSearchUrls(entry) {
  const dateTokens = formatSearchDateTokens(entry.match_date);
  const compactTime = entry.match_time ? String(entry.match_time).slice(0, 5) : null;
  const queries = [
    `${entry.home_team} vs ${entry.away_team} ${dateTokens.dottedDate}${compactTime ? ` ${compactTime}` : ''}`,
    `${entry.home_team} ${entry.away_team} ${dateTokens.dottedDate}${compactTime ? ` ${compactTime}` : ''}`,
    `${entry.home_team} vs ${entry.away_team} ${dateTokens.isoDate}${compactTime ? ` ${compactTime}` : ''}`,
    `site:flashscore.com "${entry.home_team}" "${entry.away_team}" "${dateTokens.isoDate}"`,
    `site:flashscore.com "${entry.home_team}" "${entry.away_team}" "${dateTokens.dottedDate}"`,
    `site:flashscore.com "${entry.home_team}" "${entry.away_team}" "${dateTokens.trLabel}"`,
    `"${entry.home_team}" "${entry.away_team}" "${dateTokens.isoDate}"`,
    `"${entry.home_team}" "${entry.away_team}" "${dateTokens.dottedDate}"`,
    `"${entry.home_team}" "${entry.away_team}" "${dateTokens.trLabel}"`,
  ];
  if (compactTime) {
    queries.unshift(`site:flashscore.com "${entry.home_team}" "${entry.away_team}" "${compactTime}" "${dateTokens.isoDate}"`);
    queries.unshift(`"${entry.home_team}" "${entry.away_team}" "${compactTime}" "${dateTokens.isoDate}"`);
    queries.unshift(`"${entry.home_team}" "${entry.away_team}" "${compactTime}" "${dateTokens.dottedDate}"`);
  }
  return [...new Set(queries)].map((query) => `https://www.google.com/search?${new URLSearchParams({ hl: 'tr', q: query }).toString()}`);
}

function buildFlashscoreSearchUrls(entry) {
  const queries = [
    `${entry.home_team} ${entry.away_team}`,
    `${entry.home_team} ${entry.away_team} ${entry.match_date}`,
  ];
  if (entry.match_time) {
    queries.unshift(`${entry.home_team} ${entry.away_team} ${entry.match_time} ${entry.match_date}`);
  }
  return [...new Set(queries)].map((query) => `https://www.flashscore.com/search/?q=${encodeURIComponent(query)}`);
}

function extractTimeSnippet(value) {
  const match = String(value || '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

function parseSnippetCandidate(entry, text, sourceUrl, sourceType) {
  const normalizedHome = normalizeTeamName(entry.home_team);
  const normalizedAway = normalizeTeamName(entry.away_team);
  const normalizedText = normalizeTeamName(text);
  const normalizedDateText = stripTeamNoise(text);
  const dateLabels = buildGoogleDateLabels(entry.match_date).map((value) => stripTeamNoise(value));
  const hasHome = containsRequiredTeamToken(normalizedHome, normalizedText);
  const hasAway = containsRequiredTeamToken(normalizedAway, normalizedText);
  const hasDate = dateLabels.some((label) => normalizedDateText.includes(label));
  const timeSnippet = extractTimeSnippet(text);
  const hasCompatibleTime = !entry.match_time || !timeSnippet || areTimesCompatible(entry.match_time, timeSnippet);
  if (!hasHome || !hasAway || !hasDate || !hasCompatibleTime) return null;

  const scoreMatch = text.match(/(\d+)\s*[:\-]\s*(\d+)/);
  const score = scoreMatch ? `${scoreMatch[1]}:${scoreMatch[2]}` : null;
  if (!score) return null;

  return {
    homeTeam: entry.home_team,
    awayTeam: entry.away_team,
    matchDate: entry.match_date,
    matchTime: timeSnippet || entry.match_time,
    score,
    sourceUrl,
    sourceType,
    matchedBy: 'search-snippet',
  };
}

function parseGoogleFlashscoreCandidates(entry, html) {
  const resultBlocks = html.match(/<a href="\/url\?q=[\s\S]*?<\/a>/gi) || [];
  const candidates = [];

  for (const block of resultBlocks) {
    const hrefMatch = block.match(/href="\/url\?q=([^"&]+)[^"]*"/i);
    if (!hrefMatch) continue;
    const sourceUrl = decodeURIComponent(hrefMatch[1]);

    const text = stripHtml(block);
    if (!text) continue;
    const sourceType = /flashscore\./i.test(sourceUrl) ? 'google-flashscore' : 'google-generic';
    const candidate = parseSnippetCandidate(entry, text, sourceUrl, sourceType);
    if (candidate) candidates.push(candidate);
  }

  return candidates;
}

function parseFlashscoreSearchCandidates(entry, html, fallbackUrl) {
  const textBlocks = [
    ...html.matchAll(/<a[^>]*href="([^"]*flashscore[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi),
    ...html.matchAll(/"url"\s*:\s*"([^"]*flashscore[^"]*)"[\s\S]{0,300}?"name"\s*:\s*"([^"]+)"/gi),
  ];
  const candidates = [];

  for (const match of textBlocks) {
    const sourceUrl = decodeHtml(match[1] || fallbackUrl);
    const text = stripHtml(match[2] || '');
    if (!text) continue;
    const candidate = parseSnippetCandidate(entry, text, sourceUrl, 'flashscore-search');
    if (candidate) candidates.push(candidate);
  }

  return candidates;
}

function getSourceWeight(sourceType) {
  switch (sourceType) {
    case 'flashscore-fast':
      return 0.2;
    case 'flashscore-mobile':
      return 0.12;
    case 'flashscore-search':
      return 0.08;
    case 'google-flashscore':
      return 0.05;
    case 'google-generic':
      return 0.03;
    default:
      return 0;
  }
}

function resolveBestCandidate(entry, candidates) {
  const normalizedHome = normalizeTeamName(entry.home_team);
  const normalizedAway = normalizeTeamName(entry.away_team);

  const trustedSnippetCandidate = candidates.find((candidate) => {
    if (!['google-flashscore', 'google-generic', 'flashscore-search'].includes(candidate?.sourceType)) return false;
    if (candidate?.matchedBy !== 'search-snippet') return false;
    if (!normalizeScore(candidate.score || '')) return false;
    const daysOff = dateDistanceDays(entry.match_date, candidate.matchDate);
    if (daysOff > ACCEPTABLE_MATCH_DATE_DRIFT_DAYS) return false;
    if (!areTimesCompatible(entry.match_time, candidate.matchTime)) return false;
    return true;
  });

  if (trustedSnippetCandidate) {
    return { outcome: 'resolved', candidate: trustedSnippetCandidate };
  }

  const trustedFastCandidate = candidates.find((candidate) => {
    if (candidate?.sourceType !== 'flashscore-fast') return false;
    if (!normalizeScore(candidate.score || '')) return false;
    const daysOff = dateDistanceDays(entry.match_date, candidate.matchDate);
    if (daysOff > ACCEPTABLE_MATCH_DATE_DRIFT_DAYS) return false;

    const candidateHome = normalizeTeamName(candidate.homeTeam);
    const candidateAway = normalizeTeamName(candidate.awayTeam);
    const homeSimilarity = Math.max(stringSimilarity(normalizedHome, candidateHome), tokenOverlapRatio(normalizedHome, candidateHome));
    const awaySimilarity = Math.max(stringSimilarity(normalizedAway, candidateAway), tokenOverlapRatio(normalizedAway, candidateAway));
    const swappedHomeSimilarity = Math.max(stringSimilarity(normalizedHome, candidateAway), tokenOverlapRatio(normalizedHome, candidateAway));
    const swappedAwaySimilarity = Math.max(stringSimilarity(normalizedAway, candidateHome), tokenOverlapRatio(normalizedAway, candidateHome));
    const hasHomeToken = containsRequiredTeamToken(normalizedHome, candidateHome);
    const hasAwayToken = containsRequiredTeamToken(normalizedAway, candidateAway);
    const hasSwappedHomeToken = containsRequiredTeamToken(normalizedHome, candidateAway);
    const hasSwappedAwayToken = containsRequiredTeamToken(normalizedAway, candidateHome);

    const directEnough =
      (hasAwayToken && homeSimilarity >= 0.42) ||
      (hasHomeToken && awaySimilarity >= 0.42) ||
      homeSimilarity >= 0.78 ||
      awaySimilarity >= 0.78 ||
      (hasHomeToken && hasAwayToken);

    const swappedEnough =
      (hasSwappedAwayToken && swappedHomeSimilarity >= 0.42) ||
      (hasSwappedHomeToken && swappedAwaySimilarity >= 0.42) ||
      swappedHomeSimilarity >= 0.78 ||
      swappedAwaySimilarity >= 0.78 ||
      (hasSwappedHomeToken && hasSwappedAwayToken);

    return directEnough || swappedEnough;
  });

  if (trustedFastCandidate) {
    return { outcome: 'resolved', candidate: trustedFastCandidate };
  }

  const scored = candidates
    .map((candidate) => {
      const candidateHome = normalizeTeamName(candidate.homeTeam);
      const candidateAway = normalizeTeamName(candidate.awayTeam);
      const homeSimilarity = Math.max(stringSimilarity(normalizedHome, candidateHome), tokenOverlapRatio(normalizedHome, candidateHome));
      const awaySimilarity = Math.max(stringSimilarity(normalizedAway, candidateAway), tokenOverlapRatio(normalizedAway, candidateAway));
      const reverseMatch =
        (stringSimilarity(normalizedHome, candidateAway) + stringSimilarity(normalizedAway, candidateHome)) / 2;
      const exactHome = normalizedHome === candidateHome;
      const exactAway = normalizedAway === candidateAway;
      const partialHome = normalizedHome.includes(candidateHome) || candidateHome.includes(normalizedHome);
      const partialAway = normalizedAway.includes(candidateAway) || candidateAway.includes(normalizedAway);
      const hasHomeToken = containsRequiredTeamToken(normalizedHome, candidateHome);
      const hasAwayToken = containsRequiredTeamToken(normalizedAway, candidateAway);
      let directMatch = (homeSimilarity + awaySimilarity) / 2;
      if (exactHome) directMatch += 0.08;
      if (exactAway) directMatch += 0.08;
      if (!exactHome && partialHome) directMatch += 0.04;
      if (!exactAway && partialAway) directMatch += 0.04;
      directMatch = Math.min(directMatch, 0.99);
      if (reverseMatch > directMatch + 0.05) return null;
      if (!hasHomeToken || !hasAwayToken) return null;
      if (homeSimilarity < 0.55 || awaySimilarity < 0.55) {
        const oneSideStrong = (exactHome && awaySimilarity >= 0.48) || (exactAway && homeSimilarity >= 0.48);
        if (!oneSideStrong) return null;
      }
      const daysOff = dateDistanceDays(entry.match_date, candidate.matchDate);
      if (normalizeDateString(candidate.matchDate) && daysOff > ACCEPTABLE_MATCH_DATE_DRIFT_DAYS) return null;
      if (!areTimesCompatible(entry.match_time, candidate.matchTime)) return null;
      let confidence = Math.max(0, directMatch - (daysOff === 1 ? 0.05 : 0));
      confidence += getSourceWeight(candidate.sourceType);
      if (candidate.matchDate && normalizeDateString(candidate.matchDate) === entry.match_date) confidence += 0.05;
      if (entry.match_time && candidate.matchTime && String(candidate.matchTime).slice(0, 5) === String(entry.match_time).slice(0, 5)) confidence += 0.04;
      return { candidate, confidence: Math.min(confidence, 1.25) };
    })
    .filter(Boolean)
    .sort((a, b) => b.confidence - a.confidence);

  if (scored.length === 0) return { outcome: 'retry', reason: 'no_confident_match' };
  const [best] = scored;
  return { outcome: 'resolved', candidate: best.candidate };
}

function shiftDateString(dateValue, diffDays) {
  const parsed = new Date(`${dateValue}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return dateValue;
  parsed.setUTCDate(parsed.getUTCDate() + diffDays);
  return parsed.toISOString().slice(0, 10);
}

async function fetchCandidatesForDate(matchDate) {
  const url = buildFlashscoreMobileFinishedUrl(matchDate);
  const response = await fetch(url, { headers: FLASHSCORE_TR_LOCALE_HEADERS });
  if (!response.ok) throw new Error(`Flashscore fetch failed: ${response.status}`);
  const html = await response.text();
  return parseFlashscoreMobileFinishedCandidates(html, matchDate);
}

async function fetchFlashscoreSearchCandidates(entry) {
  const urls = buildFlashscoreSearchUrls(entry);
  const settled = await Promise.allSettled(
    urls.map(async (url) => {
      const response = await fetch(url, { headers: FLASHSCORE_SEARCH_HEADERS });
      if (!response.ok) return [];
      const html = await response.text();
      return parseFlashscoreSearchCandidates(entry, html, url);
    }),
  );

  return settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
}

async function fetchGoogleCandidates(entry) {
  const urls = buildGoogleSearchUrls(entry);
  const settled = await Promise.allSettled(
    urls.map(async (url) => {
      const response = await fetch(url, { headers: GOOGLE_TR_LOCALE_HEADERS });
      if (!response.ok) {
        if (response.status === 429) return [];
        throw new Error(`Google fallback failed: ${response.status}`);
      }
      const html = await response.text();
      return parseGoogleFlashscoreCandidates(entry, html);
    }),
  );

  return settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
}

function dedupeCandidates(candidates) {
  const seen = new Set();
  return candidates.filter((candidate) => {
    const key = [
      normalizeTeamName(candidate.homeTeam),
      normalizeTeamName(candidate.awayTeam),
      normalizeDateString(candidate.matchDate) || '',
      String(candidate.matchTime || ''),
      String(candidate.score || ''),
      String(candidate.sourceUrl || ''),
    ].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function fetchCandidates(entry) {
  const fastCandidate = await withTimeout(
    resolveFastMatchResult({
      homeTeam: entry.home_team,
      awayTeam: entry.away_team,
      matchDate: entry.match_date,
    }).catch(() => null),
    FAST_RESOLVER_TIMEOUT_MS,
    `fast-resolver ${entry.table_name}#${entry.row_id}`,
  ).catch(() => null);

  if (
    fastCandidate &&
    dateDistanceDays(entry.match_date, fastCandidate.matchDate) <= ACCEPTABLE_MATCH_DATE_DRIFT_DAYS &&
    normalizeScore(fastCandidate.score || '')
  ) {
    return [{
      homeTeam: fastCandidate.homeTeam,
      awayTeam: fastCandidate.awayTeam,
      matchDate: fastCandidate.matchDate,
      matchTime: fastCandidate.matchTime,
      score: fastCandidate.score,
      sourceUrl: fastCandidate.sourceUrl,
      sourceType: 'flashscore-fast',
    }];
  }

  if (!ENABLE_SECONDARY_FALLBACK) {
    return [];
  }

  const candidateDates = [entry.match_date, shiftDateString(entry.match_date, -1), shiftDateString(entry.match_date, 1)];
  const settled = await Promise.allSettled(candidateDates.map((candidateDate) => fetchCandidatesForDate(candidateDate)));
  const merged = fastCandidate
    ? [{
        homeTeam: fastCandidate.homeTeam,
        awayTeam: fastCandidate.awayTeam,
        matchDate: fastCandidate.matchDate,
        matchTime: fastCandidate.matchTime,
        score: fastCandidate.score,
        sourceUrl: fastCandidate.sourceUrl,
        sourceType: 'flashscore-fast',
      }]
    : [];
  for (const result of settled) {
    if (result.status === 'fulfilled') {
      merged.push(...result.value);
    }
  }
  merged.push(...await fetchFlashscoreSearchCandidates(entry));
  if (ENABLE_GOOGLE_FALLBACK) {
    merged.push(...await fetchGoogleCandidates(entry));
  }
  return dedupeCandidates(merged);
}

function classifyFailedReason(result, candidatesLength = 0) {
  if (candidatesLength === 0) return 'no_candidates';
  if (result?.reason && FAILURE_REASON_LABELS[result.reason]) return result.reason;
  return 'no_confident_match';
}

function deriveScoreSource(candidate) {
  switch (candidate?.sourceType) {
    case 'flashscore-fast':
      return 'flashscore-fast-linked';
    case 'flashscore-search':
      return 'flashscore-search-linked';
    case 'google-flashscore':
      return 'google-flashscore-linked';
    case 'google-generic':
      return 'google-generic-linked';
    default:
      return 'flashscore-linked';
  }
}

async function listPendingEntries(limit) {
  return runSupabaseQuery(`
    with entries as (
      select
        id,
        'daily_matches'::text as table_name,
        id as row_id,
        home_team,
        away_team,
        match_date::text as match_date,
        match_time::text as match_time,
        coalesce(score_sync_failure_reason, '')::text as score_sync_failure_reason
      from public.daily_matches
      where score_sync_status = 'pending'
      union all
      select
        wm.id,
        'whatsapp_roll_matches'::text as table_name,
        wm.id as row_id,
        wm.home_team,
        wm.away_team,
        coalesce(wr.display_date, wr.roll_date)::text as match_date,
        wm.match_time::text as match_time,
        coalesce(wm.score_sync_failure_reason, '')::text as score_sync_failure_reason
      from public.whatsapp_roll_matches wm
      join public.whatsapp_special_rolls wr on wr.id = wm.roll_id
      where wm.score_sync_status = 'pending'
      union all
      select
        gm.id,
        'gunun_kombinesi_matches'::text as table_name,
        gm.id as row_id,
        gm.home_team,
        gm.away_team,
        coalesce(gk.display_date, gk.kombine_date)::text as match_date,
        gm.match_time::text as match_time,
        coalesce(gm.score_sync_failure_reason, '')::text as score_sync_failure_reason
      from public.gunun_kombinesi_matches gm
      join public.gunun_kombinesi gk on gk.id = gm.kombine_id
      where gm.score_sync_status = 'pending'
    )
    select * from entries
    where match_date >= '${SCORE_SYNC_CUTOFF}'
    order by regexp_replace(lower(home_team), '[^a-z0-9]+', '', 'g') asc, regexp_replace(lower(away_team), '[^a-z0-9]+', '', 'g') asc, row_id asc
    limit ${Number(limit)};
  `);
}

function updateEntry(tableName, rowId, fields) {
  const assignments = Object.entries(fields).map(([key, value]) => {
    if (value === null) return `${key} = null`;
    return `${key} = '${escapeSql(value)}'`;
  }).join(', ');
  runSupabaseQuery(`update public.${tableName} set ${assignments} where id = ${Number(rowId)}; select ${Number(rowId)} as id;`);
}

function queueEntryUpdate(batchUpdates, tableName, rowId, fields) {
  batchUpdates.push({ tableName, rowId: Number(rowId), fields });
}

async function flushEntryUpdates(batchUpdates) {
  if (!Array.isArray(batchUpdates) || batchUpdates.length === 0) return;

  const statements = batchUpdates.map(({ tableName, rowId, fields }) => {
    const assignments = Object.entries(fields).map(([key, value]) => {
      if (value === null) return `${key} = null`;
      return `${key} = '${escapeSql(value)}'`;
    }).join(', ');
    return `update public.${tableName} set ${assignments} where id = ${Number(rowId)}`;
  });

  await runSupabaseQuery(`${statements.join('; ')}; select ${batchUpdates.length} as updated_count;`);
}

function createEmptySummary() {
  return {
    scanned: 0,
    resolved: 0,
    pending: 0,
    failed: 0,
    rounds: 0,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms, label) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function processBatch(limit, concurrency = DEFAULT_CONCURRENCY) {
  const entries = await listPendingEntries(limit);
  const batchUpdates = [];
  const summary = {
    scanned: 0,
    resolved: 0,
    pending: 0,
    failed: 0,
  };

  summary.scanned = entries.length;
  if (DEBUG_SCORE_SYNC) {
    console.log(`[score-sync-linked] fetched pending entries: ${entries.length}`);
  }

  async function processEntry(entry) {
    try {
      if (DEBUG_SCORE_SYNC) {
        console.log(`[score-sync-linked] resolving ${entry.table_name}#${entry.row_id} ${entry.home_team} vs ${entry.away_team} ${entry.match_date} ${entry.match_time || ''}`);
      }
      const candidates = await withTimeout(
        fetchCandidates(entry),
        FETCH_TIMEOUT_MS,
        `${entry.table_name}#${entry.row_id}`,
      );
      const result = resolveBestCandidate(entry, candidates);
      if (result.outcome === 'resolved') {
        if (DEBUG_SCORE_SYNC) {
          console.log(`[score-sync-linked] resolved ${entry.table_name}#${entry.row_id} -> ${result.candidate.score} via ${result.candidate.sourceType || 'unknown'}`);
        }
        return {
          entry,
          status: 'resolved',
          fields: {
            match_score: result.candidate.score,
            score_sync_status: 'resolved',
            score_last_checked_at: new Date().toISOString(),
            score_resolved_at: new Date().toISOString(),
            score_source: deriveScoreSource(result.candidate),
            score_source_url: result.candidate.sourceUrl || '',
            score_sync_failure_reason: null,
          },
        };
      }

      return {
        entry,
        status: 'failed',
        fields: {
          score_sync_status: 'failed',
          score_last_checked_at: new Date().toISOString(),
          score_sync_failure_reason: classifyFailedReason(result, candidates.length),
        },
      };
    } catch (error) {
      console.error(`[score-sync-linked] ${entry.table_name}#${entry.row_id}: ${error.message}`);
      return {
        entry,
        status: 'failed',
        fields: {
          score_sync_status: 'failed',
          score_last_checked_at: new Date().toISOString(),
          score_sync_failure_reason: 'fetch_error',
        },
      };
    }
  }

  for (let index = 0; index < entries.length; index += concurrency) {
    const chunk = entries.slice(index, index + concurrency);
    if (DEBUG_SCORE_SYNC) {
      console.log(`[score-sync-linked] processing chunk ${Math.floor(index / concurrency) + 1} size=${chunk.length}`);
    }
    const chunkResults = await Promise.all(chunk.map((entry) => processEntry(entry)));

    for (const result of chunkResults) {
      queueEntryUpdate(batchUpdates, result.entry.table_name, result.entry.row_id, result.fields);
      if (result.status === 'resolved') {
        summary.resolved += 1;
      } else {
        summary.failed += 1;
      }
    }
  }

  if (DEBUG_SCORE_SYNC) {
    console.log(`[score-sync-linked] flushing ${batchUpdates.length} updates`);
  }
  await flushEntryUpdates(batchUpdates);

  return summary;
}

export async function runScoreSyncLinked(options = {}) {
  await ensureTeamAliasMapLoaded();
  const limit = Number(options.limit || DEFAULT_LIMIT);
  const rounds = Number(options.rounds || DEFAULT_ROUNDS);
  const roundDelayMs = Number(options.roundDelayMs ?? ROUND_DELAY_MS);
  const concurrency = Math.max(1, Number(options.concurrency || DEFAULT_CONCURRENCY));
  const onLog = typeof options.onLog === 'function' ? options.onLog : null;

  const totalSummary = createEmptySummary();

  onLog?.(`[info] score sync basladi limit=${limit} rounds=${rounds} concurrency=${concurrency}`);

  for (let round = 0; round < rounds; round += 1) {
    onLog?.(`[info] round ${round + 1}/${rounds} basladi`);
    const batchSummary = await processBatch(limit, concurrency);
    totalSummary.rounds += 1;
    totalSummary.scanned += batchSummary.scanned;
    totalSummary.resolved += batchSummary.resolved;
    totalSummary.pending += batchSummary.pending;
    totalSummary.failed += batchSummary.failed;
    onLog?.(`[info] round ${round + 1}/${rounds} tamamlandi scanned=${batchSummary.scanned} resolved=${batchSummary.resolved} failed=${batchSummary.failed}`);

    if (batchSummary.scanned < limit) break;
    if (roundDelayMs > 0) {
      await sleep(roundDelayMs);
    }
  }

  const result = { success: true, projectRef: PROJECT_REF, ...totalSummary };
  onLog?.(`[done] rounds=${result.rounds} scanned=${result.scanned} resolved=${result.resolved} failed=${result.failed}`);
  if (PG_POOL) {
    await PG_POOL.end().catch(() => {});
    PG_POOL = null;
  }
  return result;
}

async function main() {
  const result = await runScoreSyncLinked();
  console.log(JSON.stringify(result, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
