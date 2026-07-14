import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

const execFileAsync = promisify(execFile);

const SEARCH_URL = 'https://s.livesport.services/api/v2/search/';
const REQUEST_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'accept-language': 'tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6',
  referer: 'https://www.flashscore.com.tr/',
  cookie: 'fs_lang=1; language=tr; lng=tr; locale=tr_TR',
};
const SEARCH_ENGINE_HEADERS = {
  'user-agent': REQUEST_HEADERS['user-agent'],
  'accept-language': REQUEST_HEADERS['accept-language'],
};
const FLASHSCORE_TIMEZONE = 'Europe/Berlin';
const FEED_SIGN = 'SW9D1eZo';
const FEED_HEADERS = {
  'user-agent': REQUEST_HEADERS['user-agent'],
  'accept-language': REQUEST_HEADERS['accept-language'],
  'x-fsign': FEED_SIGN,
};
const FETCH_TIMEOUT_MS = Number(process.env.SCORE_SYNC_FAST_FETCH_TIMEOUT_MS || 4000);

const TEAM_SEARCH_CACHE = new Map();
const TEAM_RESULTS_CACHE = new Map();
const TEAM_FEED_PAGE_CACHE = new Map();
const SEARCH_PAGE_CACHE = new Map();
const EVENT_PAGE_CACHE = new Map();
const ENABLE_BROWSER_SEARCH_FALLBACK = process.env.SCORE_SYNC_ENABLE_BROWSER_SEARCH === 'true';
let BROWSER = null;
let BROWSER_CONTEXT = null;
const BROWSER_SEARCH_CACHE = new Map();
const STOPWORD_TOKENS = new Set(['fc', 'cf', 'sk', 'fk', 'as', 'ac', 'bk', 'if', 'ik', 'sc']);
const NBA_TEAM_KEYS = new Set([
  'atlanta', 'boston', 'brooklyn', 'charlotte', 'chicago', 'cleveland', 'dallas', 'denver',
  'detroit', 'golden state', 'houston', 'indiana', 'la clippers', 'los angeles clippers',
  'la lakers', 'los angeles lakers', 'memphis', 'miami', 'milwaukee', 'minnesota',
  'new orleans', 'ny knicks', 'new york knicks', 'oklahoma city', 'orlando', 'philadelphia',
  'phoenix', 'portland', 'sacramento', 'san antonio', 'toronto', 'utah', 'washington',
]);
const NATIONAL_TEAM_KEYS = new Set([
  'spain', 'turkey', 'turkiye', 'iceland', 'ukraine', 'sweden', 'switzerland', 'slovenia',
  'italy', 'northern ireland', 'england', 'scotland', 'denmark', 'bulgaria', 'greece',
  'georgia', 'albania', 'armenia', 'azerbaijan', 'luxembourg', 'kosovo', 'belgium',
  'france', 'croatia', 'serbia', 'montenegro', 'north macedonia', 'cyprus', 'israel',
  'san marino', 'wales', 'czech republic', 'hungary', 'romania', 'portugal', 'norway',
  'estonia', 'latvia', 'lithuania', 'liechtenstein', 'kazakhstan', 'bosnia and herzegovina',
  'poland', 'morocco',
]);
const NAME_SYNONYMS = new Map([
  ['marsilya', 'marseille'],
  ['sporting lizbon', 'sporting cp'],
  ['kizil yildiz', 'crvena zvezda'],
  ['mechelen', 'kv mechelen'],
  ['club brugge', 'club brugge kv'],
  ['athletic bilbao', 'bilbao'],
  ['qingdao jonoon', 'qingdao haishi'],
  ['qingdao youth island', 'qingdao west coast'],
  ['nk celje', 'celje'],
  ['olimpija ljubljana', 'olimpija'],
  ['nk radomlje', 'radomlje'],
  ['shenzhen peng city', 'shenzhen peng city fc'],
  ['wuhan three towns', 'wuhan three towns fc'],
  ['radnicki', 'radnicki nis'],
  ['rad surdulic', 'radnik surdulica'],
  ['nk aluminij kidricevo', 'aluminij'],
  ['ns mura', 'mura'],
  ['dundee united', 'dundee utd'],
  ['sheffield united', 'sheffield utd'],
  ['oxford united', 'oxford utd'],
  ['stoke city', 'stoke'],
  ['swansea city', 'swansea'],
  ['hearts', 'heart of midlothian'],
  ['paris saint-germain', 'psg'],
  ['zurih', 'zurich'],
  ['slovakya', 'slovakia'],
  ['ukrayna', 'ukraine'],
  ['isvec', 'sweden'],
  ['danimarka', 'denmark'],
  ['kuzey makedonya', 'north macedonia'],
  ['italya', 'italy'],
  ['kuzey irlanda', 'northern ireland'],
  ['polonya', 'poland'],
  ['arnavutluk', 'albania'],
  ['isvicre', 'switzerland'],
  ['belcika', 'belgium'],
  ['fransa', 'france'],
  ['romanya', 'romania'],
  ['turkiye', 'turkiye'],
  ['kibris rum kesimi', 'cyprus'],
  ['estonya', 'estonia'],
  ['lihtenstayn', 'liechtenstein'],
  ['macaristan', 'hungary'],
  ['iskoçya', 'scotland'],
  ['iskocya', 'scotland'],
  ['kazakistan', 'kazakhstan'],
  ['cekya', 'czech republic'],
  ['galler', 'wales'],
  ['azerbaycan', 'azerbaijan'],
  ['kopenhag', 'copenhagen'],
  ['ispanya', 'spain'],
  ['turkiye', 'turkey'],
  ['yunanistan', 'greece'],
  ['gurcistan', 'georgia'],
  ['avusturya', 'austria'],
  ['bosna hersek', 'bosnia and herzegovina'],
  ['almanya', 'germany'],
  ['hollanda', 'netherlands'],
  ['karadag', 'montenegro'],
  ['hirvatistan', 'croatia'],
  ['luksemburg', 'luxembourg'],
  ['norvec', 'norway'],
  ['ingiltere', 'england'],
  ['sirbistan', 'serbia'],
  ['izlanda', 'iceland'],
  ['portekiz', 'portugal'],
  ['ermenistan', 'armenia'],
  ['fas', 'morocco'],
  ['kosova', 'kosovo'],
  ['isvichre', 'switzerland'],
  ['isvicre', 'switzerland'],
  ['slovenya', 'slovenia'],
  ['bulgaristan', 'bulgaria'],
  ['gurcistan', 'georgia'],
  ['letonya', 'latvia'],
  ['litvanya', 'lithuania'],
  ['karadag', 'montenegro'],
  ['luksemburg', 'luxembourg'],
  ['arnavutluk', 'albania'],
  ['bosna hersek', 'bosnia and herzegovina'],
  ['hirvatistan', 'croatia'],
  ['yunanistan', 'greece'],
  ['norvec', 'norway'],
  ['wolverhampton', 'wolves'],
  ['wolverhampton wanderers', 'wolves'],
  ['queens park rangers', 'qpr'],
  ['kuopion', 'kups'],
  ['seinöjoen', 'sjk'],
  ['seinojoen', 'sjk'],
  ['tampereen', 'ilves'],
  ['vaasan ps', 'vps'],
  ['helsinki jk', 'hjk'],
  ['fc ktp', 'kotka'],
  ['gais', 'gais gothenburg'],
  ['hb koege', 'herfolge boldklub koge'],
  ['agf aarhus', 'agf'],
  ['odense bk', 'odense'],
  ['hamrun spartans fc', 'hamrun spartans'],
  ['union saint gilloise', 'union sg'],
  ['union saint-gilloise', 'union sg'],
  ['u saint gilloise', 'union sg'],
  ['u s-gilloise', 'union sg'],
  ['st gilioise', 'union sg'],
  ['paris saint germain', 'psg'],
  ['m gladbach', "monchengladbach"],
  ["m'gladbach", "monchengladbach"],
  ['villereal', 'villarreal'],
  ['man city', 'manchester city'],
  ['man. city', 'manchester city'],
  ['lauven', 'leuven'],
  ['o h leuven', 'leuven'],
  ['c krakow', 'cracovia'],
  ['c.krakow', 'cracovia'],
  ['z lubin', 'zaglebie lubin'],
  ['z. lubin', 'zaglebie lubin'],
  ['s prag', 'sparta prague'],
  ['s. prag', 'sparta prague'],
  ['s united', 'sheffield united'],
  ['s.united', 'sheffield united'],
  ['sassoulo', 'sassuolo'],
  ['k maedonya', 'north macedonia'],
  ['colombus crew', 'columbus crew'],
  ['kuopio', 'kups'],
  ['shkendija tetovo', 'shkendija'],
  ['qarabag fk', 'qarabag'],
  ['widzew lodz', 'widzew'],
  ['pogon szczecin', 'pogon'],
  ['zrinj mostar', 'zrinjski'],
  ['velje', 'vejle'],
  ['mditjylland', 'midtjylland'],
  ['aarhus', 'agf'],
  ['kravole', 'hradec kralove'],
  ['sian', 'sion'],
  ['avs futebol', 'afs'],
  ['avs futebol sad', 'afs'],
  ['la clippers', 'los angeles clippers'],
  ['new york knicks', 'ny knicks'],
  ['phoenix suns', 'phoenix'],
  ['san antonio spurs', 'san antonio'],
  ['philadelphia 76ers', 'philadelphia'],
  ['boston celtics', 'boston'],
  ['orlando magic', 'orlando'],
  ['brooklyn nets', 'brooklyn'],
  ['milwaukee bucks', 'milwaukee'],
  ['portland trail blazers', 'portland'],
  ['oklahoma city thunder', 'oklahoma city'],
  ['minnesota timberwolves', 'minnesota'],
  ['new orleans pelicans', 'new orleans'],
  ['indiana pacers', 'indiana'],
  ['cleveland cavaliers', 'cleveland'],
  ['golden state warriors', 'golden state'],
  ['charlotte hornets', 'charlotte'],
  ['washington wizards', 'washington'],
  ['denver nuggets', 'denver'],
  ['sacramento kings', 'sacramento'],
  ['toronto raptors', 'toronto'],
  ['memphis grizzlies', 'memphis'],
  ['miami heat', 'miami'],
  ['atlanta hawks', 'atlanta'],
  ['chicago bulls', 'chicago'],
  ['los angeles lakers', 'la lakers'],
  ['dallas mavericks', 'dallas'],
  ['houston rockets', 'houston'],
  ['detroit pistons', 'detroit'],
]);

function stripTeamNoise(value) {
  return String(value || '')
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
    .replace(/\b(fc|cf|sk|club|fk|as|ac|sc|izmir|spor|team)\b/g, ' ')
    .replace(/\b(u19|u20|u21|u23|women|w|reserves|reserve|ii|b)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value) {
  return stripTeamNoise(value).split(' ').filter(Boolean);
}

function expandSynonyms(value) {
  const raw = String(value || '').replace(/\s+/g, ' ').trim();
  const normalized = stripTeamNoise(raw);
  const variants = new Set([raw, normalized]);
  for (const [from, to] of NAME_SYNONYMS.entries()) {
    if (!normalized) continue;
    if (normalized === from || normalized.includes(from)) {
      variants.add(to);
      variants.add(normalized.replace(from, to));
    }
  }
  return [...variants].filter((item) => item && item.trim().length >= 2);
}

function sanitizeInputTeamName(value, counterpart = '') {
  const raw = String(value || '')
    .replace(/\((?:ertelendi|ertelendi\.|postponed|canceled|cancelled)[^)]+\)/gi, ' ')
    .replace(/\((?:ertelendi|ertelendi\.|postponed|canceled|cancelled)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const other = stripTeamNoise(counterpart);
  if (!raw) return raw;
  for (const separator of [' - ', ' – ', ' vs ', ' VS ']) {
    if (!raw.includes(separator)) continue;
    const parts = raw.split(separator).map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const [left, right] = parts;
      if (other && stripTeamNoise(right) === other) return left;
    }
  }
  return raw;
}

function buildQueryVariants(name) {
  const raw = String(name || '').replace(/\s+/g, ' ').trim();
  const normalizedTokens = tokenize(raw);
  const variants = new Set([raw]);
  const stripped = stripTeamNoise(raw);
  for (const synonym of expandSynonyms(raw)) variants.add(synonym);

  if (stripped && stripped !== raw) {
    variants.add(stripped);
  }

  if (normalizedTokens.length > 1) {
    variants.add(normalizedTokens.join(' '));
    variants.add(normalizedTokens.at(-1));
    variants.add(normalizedTokens.slice(-2).join(' '));
    variants.add(normalizedTokens.filter((token) => !STOPWORD_TOKENS.has(token)).join(' '));
  }

  return [...variants].filter((value) => value && value.trim().length >= 2);
}

function buildSearchVariants(name, options = {}) {
  const { targetSportId = null, preferNational = false } = options;
  const variants = new Set(buildQueryVariants(name));
  const normalized = stripTeamNoise(name);
  const directSynonym = normalized && NAME_SYNONYMS.has(normalized) ? NAME_SYNONYMS.get(normalized) : null;

  if (directSynonym) {
    variants.add(directSynonym);
  }

  for (const [from, to] of NAME_SYNONYMS.entries()) {
    if (!normalized) continue;
    if (normalized === from || normalized.includes(from)) {
      variants.add(to);
    }
  }

  if (preferNational || targetSportId === 1) {
    return uniqueStrings([
      directSynonym,
      normalized,
      ...expandSynonyms(name),
      ...buildQueryVariants(name),
    ]).slice(0, 4);
  }

  if (targetSportId === 3) {
    return uniqueStrings([
      directSynonym,
      normalized,
      ...expandSynonyms(name),
      ...buildQueryVariants(name),
    ]).slice(0, 5);
  }

  return [...variants].filter((value) => value && value.trim().length >= 2);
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

function namesMatch(expectedVariants, actual) {
  const variants = Array.isArray(expectedVariants) ? expectedVariants : [expectedVariants];
  const actualNorm = stripTeamNoise(actual);
  if (!actualNorm) return false;

  return variants.some((variant) => {
    const expectedNorm = stripTeamNoise(variant);
    if (!expectedNorm) return false;
    if (expectedNorm === actualNorm) return true;
    if (actualNorm.includes(expectedNorm) || expectedNorm.includes(actualNorm)) return true;
    const expectedTokens = tokenize(variant);
    const actualTokens = new Set(tokenize(actual));
    const required = expectedTokens.filter((token) => token.length >= 3);
    if (required.length > 0 && required.every((token) => actualTokens.has(token))) return true;
    return stringSimilarity(expectedNorm, actualNorm) >= 0.72;
  });
}

function normalizeTargetDate(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const isoDateMatch = String(value).match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoDateMatch) return isoDateMatch[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: FLASHSCORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(parsed);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function dateDistanceDays(left, right) {
  const leftNormalized = normalizeTargetDate(left);
  const rightNormalized = normalizeTargetDate(right);
  if (!leftNormalized || !rightNormalized) return Number.POSITIVE_INFINITY;
  const leftDate = new Date(`${leftNormalized}T00:00:00Z`);
  const rightDate = new Date(`${rightNormalized}T00:00:00Z`);
  return Math.abs(Math.round((leftDate.getTime() - rightDate.getTime()) / 86400000));
}

const ACCEPTABLE_MATCH_DATE_DRIFT_DAYS = 2;

function diffDaysFromToday(value) {
  const normalized = normalizeTargetDate(value);
  if (!normalized) return 0;
  const then = new Date(`${normalized}T00:00:00Z`);
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return Math.max(0, Math.floor((today.getTime() - then.getTime()) / 86400000));
}

function estimateFeedPageLimit(normalizedDate, teamCandidate) {
  const ageDays = diffDaysFromToday(normalizedDate);
  let limit = 8;
  if (ageDays > 30) limit = 12;
  if (ageDays > 60) limit = 16;
  if (ageDays > 120) limit = 24;
  if (ageDays > 180) limit = 32;
  if (teamCandidate?.sport?.id === 3) limit += 10;
  return Math.min(limit, 48);
}

function uniqueStrings(values) {
  return [...new Set(values.filter((value) => typeof value === 'string' && value.trim().length > 0))];
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildExpectedVariants(inputName, candidateName) {
  return uniqueStrings([
    inputName,
    candidateName,
    stripTeamNoise(inputName),
    stripTeamNoise(candidateName),
    ...expandSynonyms(inputName),
    ...expandSynonyms(candidateName),
  ]);
}

function isLikelyNationalTeam(name) {
  const normalized = stripTeamNoise(name);
  return NATIONAL_TEAM_KEYS.has(normalized);
}

function isLikelyNbaTeam(name) {
  const normalized = stripTeamNoise(name);
  return NBA_TEAM_KEYS.has(normalized);
}

function idsMatch(homeCandidate, awayCandidate, item) {
  if (!homeCandidate?.id || !awayCandidate?.id) return false;
  return item.homeTeamId === homeCandidate.id && item.awayTeamId === awayCandidate.id;
}

function idsMatchSwapped(homeCandidate, awayCandidate, item) {
  if (!homeCandidate?.id || !awayCandidate?.id) return false;
  return item.homeTeamId === awayCandidate.id && item.awayTeamId === homeCandidate.id;
}

function flipScore(score) {
  const parts = String(score || '').split(':');
  if (parts.length !== 2) return score;
  return `${parts[1]}:${parts[0]}`;
}

function orientMatchedItem(item, homeVariants, awayVariants, homeCandidate, awayCandidate) {
  if (
    idsMatch(homeCandidate, awayCandidate, item) ||
    (namesMatch(homeVariants, item.homeTeam) && namesMatch(awayVariants, item.awayTeam))
  ) {
    return item;
  }

  if (
    idsMatchSwapped(homeCandidate, awayCandidate, item) ||
    (namesMatch(homeVariants, item.awayTeam) && namesMatch(awayVariants, item.homeTeam))
  ) {
    return {
      ...item,
      homeTeam: item.awayTeam,
      awayTeam: item.homeTeam,
      homeTeamId: item.awayTeamId,
      awayTeamId: item.homeTeamId,
      score: flipScore(item.score),
    };
  }

  return null;
}

function pageOwnerMatchesSide(teamCandidate, sideTeamName, sideTeamId) {
  if (!teamCandidate) return false;
  if (teamCandidate.id && sideTeamId && teamCandidate.id === sideTeamId) return true;
  return namesMatch(buildExpectedVariants(teamCandidate.name, teamCandidate.name), sideTeamName);
}

function orientMatchedItemForPageOwner(item, teamCandidate, homeVariants, awayVariants) {
  const ownerIsHome = pageOwnerMatchesSide(teamCandidate, item.homeTeam, item.homeTeamId);
  const ownerIsAway = pageOwnerMatchesSide(teamCandidate, item.awayTeam, item.awayTeamId);
  if (!ownerIsHome && !ownerIsAway) return null;

  if (ownerIsHome) {
    if (namesMatch(awayVariants, item.awayTeam)) {
      return item;
    }
    if (namesMatch(homeVariants, item.awayTeam)) {
      return {
        ...item,
        homeTeam: item.awayTeam,
        awayTeam: item.homeTeam,
        homeTeamId: item.awayTeamId,
        awayTeamId: item.homeTeamId,
        score: flipScore(item.score),
      };
    }
  }

  if (ownerIsAway) {
    if (namesMatch(homeVariants, item.homeTeam)) {
      return item;
    }
    if (namesMatch(awayVariants, item.homeTeam)) {
      return {
        ...item,
        homeTeam: item.awayTeam,
        awayTeam: item.homeTeam,
        homeTeamId: item.awayTeamId,
        awayTeamId: item.homeTeamId,
        score: flipScore(item.score),
      };
    }
  }

  return null;
}

function resolvePrimarySearchName(name) {
  const normalized = stripTeamNoise(name);
  return NAME_SYNONYMS.get(normalized) || normalized || String(name || '').trim();
}

async function searchTeam(query) {
  const cacheKey = String(query || '').trim().toLocaleLowerCase('tr-TR');
  if (TEAM_SEARCH_CACHE.has(cacheKey)) return TEAM_SEARCH_CACHE.get(cacheKey);
  const url = `${SEARCH_URL}?q=${encodeURIComponent(query)}`;
  const response = await fetchWithTimeout(url, { headers: REQUEST_HEADERS }, `search:${query}`);
  if (!response.ok) throw new Error(`Flashscore search failed: ${response.status}`);
  const json = await response.json();
  TEAM_SEARCH_CACHE.set(cacheKey, json);
  return json;
}

async function fetchWithTimeout(url, options, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`${label} timed out after ${FETCH_TIMEOUT_MS}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function searchTeamVariants(query, options = {}) {
  const variants = buildSearchVariants(query, options);
  const settled = await Promise.allSettled(variants.map((variant) => searchTeam(variant)));
  return settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
}

function scoreTeamCandidate(expectedName, candidateName) {
  const variants = buildSearchVariants(expectedName);
  const candidateNorm = stripTeamNoise(candidateName);
  let best = 0;

  for (const variant of variants) {
    const variantNorm = stripTeamNoise(variant);
    if (!variantNorm || !candidateNorm) continue;
    if (variantNorm === candidateNorm) {
      best = Math.max(best, 1);
      continue;
    }
    if (candidateNorm.includes(variantNorm) || variantNorm.includes(candidateNorm)) {
      best = Math.max(best, 0.94);
      continue;
    }
    best = Math.max(best, stringSimilarity(variantNorm, candidateNorm));
  }

  return best;
}

function pickBestTeamCandidate(expectedName, results, options = {}) {
  const { targetSportId = null, preferNational = false } = options;
  const candidates = (results || []).filter((item) =>
    item?.type?.id === 2 &&
    typeof item.id === 'string' &&
    typeof item.url === 'string' &&
    typeof item.name === 'string' &&
    (!targetSportId || item?.sport?.id === targetSportId),
  );

  const scored = candidates
    .map((item) => ({
      item,
      score: scoreTeamCandidate(expectedName, item.name) +
        (preferNational && item?.defaultCountry?.name === 'Europe' ? 0.03 : 0),
    }))
    .sort((a, b) => b.score - a.score);

  return scored.find((entry) => entry.score >= 0.6)?.item || scored[0]?.item || null;
}


function pickTeamCandidates(expectedName, results, limit = 3, options = {}) {
  const { targetSportId = null, preferNational = false } = options;
  const candidates = (results || []).filter((item) =>
    item?.type?.id === 2 &&
    typeof item.id === 'string' &&
    typeof item.url === 'string' &&
    typeof item.name === 'string' &&
    (!targetSportId || item?.sport?.id === targetSportId),
  );

  return candidates
    .map((item) => ({
      item,
      score: scoreTeamCandidate(expectedName, item.name) +
        (preferNational && item?.defaultCountry?.name === 'Europe' ? 0.03 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

function parseFeedBlock(block) {
  const fields = {};
  for (const part of block.split('¬')) {
    const separatorIndex = part.indexOf('÷');
    if (separatorIndex === -1) continue;
    const key = part.slice(0, separatorIndex);
    const value = part.slice(separatorIndex + 1);
    fields[key] = value;
  }
  return fields;
}

function formatTimestampToMatchDate(seconds) {
  const timestamp = Number(seconds);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: FLASHSCORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(timestamp * 1000));
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    matchDate: `${map.year}-${map.month}-${map.day}`,
    matchTime: `${map.hour}:${map.minute}`,
  };
}

function parseEmbeddedMatchesFromHtml(html) {
  const start = html.indexOf('AA÷');
  if (start === -1) return [];

  const tail = html.slice(start);
  const rawBlocks = tail.split('~AA÷').map((value, index) => (index === 0 ? value : `AA÷${value}`));
  const matches = [];

  for (const rawBlock of rawBlocks) {
    const block = rawBlock.trim();
    if (!block.startsWith('AA÷')) continue;
    const fields = parseFeedBlock(block);
    if (!fields.AA || !fields.AD) continue;
    if (!fields.AE || !fields.AF || !fields.AG || !fields.AH) continue;

    const when = formatTimestampToMatchDate(fields.AD);
    if (!when) continue;

    matches.push({
      eventId: fields.AA,
      matchDate: when.matchDate,
      matchTime: when.matchTime,
      homeTeam: fields.AE,
      awayTeam: fields.AF,
      homeTeamId: fields.PX || null,
      awayTeamId: fields.PY || null,
      score: `${fields.AG}:${fields.AH}`,
      sourceUrl: null,
    });
  }

  return matches;
}

async function fetchTeamResultsHtml(teamCandidate) {
  const cacheKey = teamCandidate.id;
  if (TEAM_RESULTS_CACHE.has(cacheKey)) return TEAM_RESULTS_CACHE.get(cacheKey);

  const resultsUrl = `https://www.flashscore.com/team/${teamCandidate.url}/${teamCandidate.id}/results/`;
  const response = await fetchWithTimeout(resultsUrl, { headers: REQUEST_HEADERS }, `results:${teamCandidate.id}`);
  if (!response.ok) throw new Error(`Flashscore results fetch failed: ${response.status}`);
  const html = await response.text();
  const payload = {
    resultsUrl,
    parsedMatches: parseEmbeddedMatchesFromHtml(html).map((item) => ({ ...item, sourceUrl: resultsUrl })),
  };
  TEAM_RESULTS_CACHE.set(cacheKey, payload);
  return payload;
}

function buildTeamResultsFeedUrl(teamCandidate, pageNumber = 1) {
  const countryId = teamCandidate?.defaultCountry?.id;
  if (!countryId || !teamCandidate?.id) return null;
  return `https://global.flashscore.ninja/2/x/feed/pr_1_${countryId}_${teamCandidate.id}_${pageNumber}_2_en_1`;
}

async function fetchTeamResultsFeedPage(teamCandidate, pageNumber = 1) {
  const cacheKey = `${teamCandidate.id}:${pageNumber}`;
  if (TEAM_FEED_PAGE_CACHE.has(cacheKey)) return TEAM_FEED_PAGE_CACHE.get(cacheKey);

  const url = buildTeamResultsFeedUrl(teamCandidate, pageNumber);
  if (!url) return [];
  const response = await fetchWithTimeout(url, { headers: FEED_HEADERS }, `feed:${teamCandidate.id}:${pageNumber}`);
  if (!response.ok) throw new Error(`Flashscore feed fetch failed: ${response.status}`);
  const text = await response.text();
  const parsed = parseEmbeddedMatchesFromHtml(text).map((item) => ({ ...item, sourceUrl: url }));
  TEAM_FEED_PAGE_CACHE.set(cacheKey, parsed);
  return parsed;
}

function buildWebSearchQueries(homeTeam, awayTeam, normalizedDate) {
  const prettyDate = normalizedDate ? normalizedDate.split('-').reverse().join('.') : '';
  const homeVariants = buildQueryVariants(homeTeam).slice(0, 4);
  const awayVariants = buildQueryVariants(awayTeam).slice(0, 4);
  const queries = [];
  for (const homeVariant of homeVariants) {
    for (const awayVariant of awayVariants) {
      queries.push(`"${homeVariant}" "${awayVariant}" ${prettyDate} flashscore`);
      queries.push(`"${homeVariant}" "${awayVariant}" flashscore`);
      queries.push(`${homeVariant} ${awayVariant} ${prettyDate} flashscore`);
    }
  }
  return uniqueStrings(queries).slice(0, 12);
}

async function fetchSearchPage(query) {
  const cacheKey = `ddg:${query}`;
  if (SEARCH_PAGE_CACHE.has(cacheKey)) return SEARCH_PAGE_CACHE.get(cacheKey);
  const python = `
import sys, urllib.request, urllib.parse
query = sys.argv[1]
url = "https://lite.duckduckgo.com/lite/?q=" + urllib.parse.quote(query)
req = urllib.request.Request(url, headers={
  "User-Agent": "Mozilla/5.0",
  "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.7,en;q=0.6"
})
with urllib.request.urlopen(req, timeout=20) as response:
  sys.stdout.write(response.read().decode("utf-8", "ignore"))
`;
  let html = '';
  try {
    const result = await execFileAsync('python3', ['-c', python, query], {
      maxBuffer: 4 * 1024 * 1024,
    });
    html = result.stdout || '';
  } catch {
    html = '';
  }
  SEARCH_PAGE_CACHE.set(cacheKey, html);
  return html;
}

function extractSearchResultLinks(html) {
  const regex = /<a[^>]*href="([^"]+)"[^>]*>/g;
  const urls = [];
  for (const match of html.matchAll(regex)) {
    const raw = match[1].replace(/&amp;/g, '&');
    if (!/uddg=|flashscore\./i.test(raw)) continue;
    try {
      const absolute = raw.startsWith('//') ? `https:${raw}` : raw;
      const parsed = new URL(absolute);
      const redirectTarget = parsed.searchParams.get('uddg');
      urls.push(redirectTarget ? decodeURIComponent(redirectTarget) : absolute);
    } catch {
      continue;
    }
  }
  return uniqueStrings(urls);
}

async function fetchEventPage(url) {
  if (EVENT_PAGE_CACHE.has(url)) return EVENT_PAGE_CACHE.get(url);
  const response = await fetchWithTimeout(url, { headers: REQUEST_HEADERS }, `event:${url}`);
  if (!response.ok) throw new Error(`Event page fetch failed: ${response.status}`);
  const html = await response.text();
  EVENT_PAGE_CACHE.set(url, html);
  return html;
}

async function getBrowserContext() {
  if (BROWSER_CONTEXT) return BROWSER_CONTEXT;
  BROWSER = await chromium.launch({ headless: true });
  BROWSER_CONTEXT = await BROWSER.newContext({
    locale: 'tr-TR',
    userAgent: REQUEST_HEADERS['user-agent'],
  });
  return BROWSER_CONTEXT;
}

async function browserSearchResultLinks(query) {
  if (BROWSER_SEARCH_CACHE.has(query)) return BROWSER_SEARCH_CACHE.get(query);
  const context = await getBrowserContext();
  const page = await context.newPage();
  try {
    await page.goto(`https://www.google.com/search?q=${encodeURIComponent(query)}`, {
      waitUntil: 'domcontentloaded',
      timeout: 20000,
    });
    const hrefs = await page.locator('a').evaluateAll((nodes) =>
      nodes
        .map((node) => node.getAttribute('href') || '')
        .filter(Boolean)
    );
    const links = [...new Set(hrefs
      .map((href) => {
        try {
          const absolute = href.startsWith('http') ? href : new URL(href, 'https://www.google.com').toString();
          const parsed = new URL(absolute);
          if (parsed.hostname.includes('google.')) {
            const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
            return target ? decodeURIComponent(target) : '';
          }
          return absolute;
        } catch {
          return '';
        }
      })
      .filter((href) => /flashscore\.|sofascore\./i.test(href))
    )];
    BROWSER_SEARCH_CACHE.set(query, links);
    return links;
  } finally {
    await page.close().catch(() => {});
  }
}

function parseEventPageResult(html, url) {
  const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
  if (!titleMatch) return null;
  const title = titleMatch[1].replace(/&amp;/g, '&');
  const scoreMatch = title.match(/(.+?)\s*-\s*(.+?)\s+(\d+):(\d+)$/);
  if (!scoreMatch) return null;

  const dateMatch =
    html.match(/(\d{2}\.\d{2}\.\d{4})/) ||
    html.match(/(\d{4}-\d{2}-\d{2})/);
  let matchDate = null;
  if (dateMatch?.[1]) {
    if (dateMatch[1].includes('.')) {
      const [day, month, year] = dateMatch[1].split('.');
      matchDate = `${year}-${month}-${day}`;
    } else {
      matchDate = dateMatch[1];
    }
  }

  return {
    homeTeam: scoreMatch[1].trim(),
    awayTeam: scoreMatch[2].trim(),
    score: `${scoreMatch[3]}:${scoreMatch[4]}`,
    matchDate,
    matchTime: null,
    sourceUrl: url,
    eventId: null,
    homeTeamId: null,
    awayTeamId: null,
  };
}

async function resolveFromWebSearch(homeTeam, awayTeam, normalizedDate, homeVariants, awayVariants) {
  const queries = buildWebSearchQueries(homeTeam, awayTeam, normalizedDate);
  for (const query of queries) {
    const html = await fetchSearchPage(query);
    const links = extractSearchResultLinks(html)
      .filter((url) => /flashscore\./i.test(url) && /\/(game|match)\//i.test(url))
      .slice(0, 5);

    for (const url of links) {
      const eventHtml = await fetchEventPage(url);
      const parsed = parseEventPageResult(eventHtml, url);
      if (!parsed?.score) continue;
      if (parsed.matchDate && parsed.matchDate !== normalizedDate) continue;
      const directMatch = namesMatch(homeVariants, parsed.homeTeam) && namesMatch(awayVariants, parsed.awayTeam);
      const swappedMatch = namesMatch(homeVariants, parsed.awayTeam) && namesMatch(awayVariants, parsed.homeTeam);
      if (directMatch) return parsed;
      if (swappedMatch) {
        return {
          ...parsed,
          homeTeam: parsed.awayTeam,
          awayTeam: parsed.homeTeam,
          score: flipScore(parsed.score),
        };
      }
    }
  }

  return null;
}

async function resolveFromBrowserSearch(homeTeam, awayTeam, normalizedDate, homeVariants, awayVariants) {
  const queries = buildWebSearchQueries(homeTeam, awayTeam, normalizedDate);
  for (const query of queries) {
    let links = [];
    try {
      links = await browserSearchResultLinks(query);
    } catch {
      links = [];
    }
    for (const url of links.slice(0, 5)) {
      try {
        const eventHtml = await fetchEventPage(url);
        const parsed = parseEventPageResult(eventHtml, url);
        if (!parsed?.score) continue;
        if (parsed.matchDate && parsed.matchDate !== normalizedDate) continue;
        const directMatch = namesMatch(homeVariants, parsed.homeTeam) && namesMatch(awayVariants, parsed.awayTeam);
        const swappedMatch = namesMatch(homeVariants, parsed.awayTeam) && namesMatch(awayVariants, parsed.homeTeam);
        if (directMatch) return parsed;
        if (swappedMatch) {
          return {
            ...parsed,
            homeTeam: parsed.awayTeam,
            awayTeam: parsed.homeTeam,
            score: flipScore(parsed.score),
          };
        }
      } catch {
        continue;
      }
    }
  }
  return null;
}

async function findMatchInFeedPages(teamCandidate, normalizedDate, homeVariants, awayVariants, homeCandidate, awayCandidate, maxPages = 4) {
  if (teamCandidate?.sport?.id === 3) return null;
  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    const parsedMatches = await fetchTeamResultsFeedPage(teamCandidate, pageNumber);
    if (!parsedMatches.length) return null;

    const exactMatch = parsedMatches
      .filter((item) => dateDistanceDays(item.matchDate, normalizedDate) <= ACCEPTABLE_MATCH_DATE_DRIFT_DAYS)
      .map((item) => orientMatchedItem(item, homeVariants, awayVariants, homeCandidate, awayCandidate))
      .find(Boolean);
    if (exactMatch) {
      return {
        ...exactMatch,
        teamPageIdTried: teamCandidate.id,
      };
    }

    const pageOwnerMatch = parsedMatches
      .filter((item) => dateDistanceDays(item.matchDate, normalizedDate) <= ACCEPTABLE_MATCH_DATE_DRIFT_DAYS)
      .map((item) => orientMatchedItemForPageOwner(item, teamCandidate, homeVariants, awayVariants))
      .find(Boolean);
    if (pageOwnerMatch) {
      return {
        ...pageOwnerMatch,
        teamPageIdTried: teamCandidate.id,
      };
    }

    const oldestDate = parsedMatches.at(-1)?.matchDate || null;
    if (oldestDate && oldestDate < normalizedDate) {
      return null;
    }
  }

  return null;
}

async function resolveFromTeamCandidates({
  teamCandidates,
  normalizedDate,
  homeVariants,
  awayVariants,
  homeCandidate,
  awayCandidate,
  includeFeedFallback = false,
  feedPageLimit = 3,
}) {
  for (const teamCandidate of teamCandidates) {
    if (!teamCandidate) continue;
    const ageDays = diffDaysFromToday(normalizedDate);
    const shouldPreferFeed = ageDays > 30;
    const shouldSkipResultsHtml = ageDays > 120;

    if (includeFeedFallback && shouldPreferFeed) {
      const dynamicFeedPageLimit = Math.max(feedPageLimit, estimateFeedPageLimit(normalizedDate, teamCandidate));
      const feedMatch = await findMatchInFeedPages(
        teamCandidate,
        normalizedDate,
        homeVariants,
        awayVariants,
        homeCandidate,
        awayCandidate,
        dynamicFeedPageLimit,
      );
      if (feedMatch) return feedMatch;
    }

    if (!shouldSkipResultsHtml) {
      const { resultsUrl, parsedMatches } = await fetchTeamResultsHtml(teamCandidate);
      const sameDateMatches = parsedMatches
        .filter((item) => dateDistanceDays(item.matchDate, normalizedDate) <= ACCEPTABLE_MATCH_DATE_DRIFT_DAYS);

      const matchItem = sameDateMatches
        .map((item) => orientMatchedItem(item, homeVariants, awayVariants, homeCandidate, awayCandidate))
        .find(Boolean);

      if (matchItem) {
        return {
          ...matchItem,
          sourceUrl: resultsUrl,
          teamPageIdTried: teamCandidate.id,
        };
      }

      const pageOwnerMatch = sameDateMatches
        .map((item) => orientMatchedItemForPageOwner(item, teamCandidate, homeVariants, awayVariants))
        .find(Boolean);

      if (pageOwnerMatch) {
        return {
          ...pageOwnerMatch,
          sourceUrl: resultsUrl,
          teamPageIdTried: teamCandidate.id,
        };
      }
    }

    if (includeFeedFallback && !shouldPreferFeed) {
      const dynamicFeedPageLimit = Math.max(feedPageLimit, estimateFeedPageLimit(normalizedDate, teamCandidate));
      const feedMatch = await findMatchInFeedPages(
        teamCandidate,
        normalizedDate,
        homeVariants,
        awayVariants,
        homeCandidate,
        awayCandidate,
        dynamicFeedPageLimit,
      );
      if (feedMatch) return feedMatch;
    }
  }

  return null;
}

async function resolveFromPrimaryTeamPage({
  primaryQuery,
  expectedName,
  normalizedDate,
  homeVariants,
  awayVariants,
  searchOptions,
  homeCandidate = null,
  awayCandidate = null,
  includeFeedFallback = true,
  feedPageLimit = 4,
}) {
  const searchResults = await searchTeam(primaryQuery).catch(() => []);
  const teamCandidate = pickBestTeamCandidate(expectedName, searchResults, searchOptions);
  if (!teamCandidate) return null;
  return resolveFromTeamCandidates({
    teamCandidates: [teamCandidate],
    normalizedDate,
    homeVariants,
    awayVariants,
    homeCandidate,
    awayCandidate,
    includeFeedFallback,
    feedPageLimit,
  });
}

export async function resolveFastMatchResult({ homeTeam, awayTeam, matchDate }) {
  const normalizedDate = normalizeTargetDate(matchDate);
  if (!normalizedDate) return null;
  const cleanAwayTeam = sanitizeInputTeamName(String(awayTeam || '').trim(), homeTeam);
  const cleanHomeTeam = sanitizeInputTeamName(String(homeTeam || '').trim(), cleanAwayTeam);
  const likelyNationalFixture = isLikelyNationalTeam(cleanHomeTeam) || isLikelyNationalTeam(cleanAwayTeam);
  const likelyNbaFixture = isLikelyNbaTeam(cleanHomeTeam) || isLikelyNbaTeam(cleanAwayTeam);

  if (likelyNationalFixture || likelyNbaFixture) {
    const shortcutSportId = likelyNbaFixture ? 3 : 1;
    const shortcutHomeQuery = resolvePrimarySearchName(cleanHomeTeam);
    const shortcutAwayQuery = resolvePrimarySearchName(cleanAwayTeam);
    const shortcutOptions = {
      targetSportId: shortcutSportId,
      preferNational: likelyNationalFixture,
    };
    const shortcutHomeVariants = buildExpectedVariants(cleanHomeTeam, shortcutHomeQuery);
    const shortcutAwayVariants = buildExpectedVariants(cleanAwayTeam, shortcutAwayQuery);

    const shortcutHomeMatch = await resolveFromPrimaryTeamPage({
      primaryQuery: shortcutHomeQuery,
      expectedName: cleanHomeTeam,
      normalizedDate,
      homeVariants: shortcutHomeVariants,
      awayVariants: shortcutAwayVariants,
      searchOptions: shortcutOptions,
      includeFeedFallback: likelyNationalFixture,
      feedPageLimit: 3,
    });
    if (shortcutHomeMatch) return shortcutHomeMatch;

    return resolveFromPrimaryTeamPage({
      primaryQuery: shortcutAwayQuery,
      expectedName: cleanAwayTeam,
      normalizedDate,
      homeVariants: shortcutHomeVariants,
      awayVariants: shortcutAwayVariants,
      searchOptions: shortcutOptions,
      includeFeedFallback: likelyNationalFixture,
      feedPageLimit: 3,
    });
  }

  const targetSportId = likelyNbaFixture ? 3 : 1;
  const searchOptions = {
    targetSportId,
    preferNational: likelyNationalFixture,
  };

  const quickHomeQuery = resolvePrimarySearchName(cleanHomeTeam);
  const quickAwayQuery = resolvePrimarySearchName(cleanAwayTeam);
  const quickHomeVariants = buildExpectedVariants(cleanHomeTeam, quickHomeQuery);
  const quickAwayVariants = buildExpectedVariants(cleanAwayTeam, quickAwayQuery);

  const quickHomeMatch = await resolveFromPrimaryTeamPage({
    primaryQuery: quickHomeQuery,
    expectedName: cleanHomeTeam,
    normalizedDate,
    homeVariants: quickHomeVariants,
    awayVariants: quickAwayVariants,
    searchOptions,
    includeFeedFallback: true,
    feedPageLimit: 4,
  });
  if (quickHomeMatch) return quickHomeMatch;

  const quickAwayMatch = await resolveFromPrimaryTeamPage({
    primaryQuery: quickAwayQuery,
    expectedName: cleanAwayTeam,
    normalizedDate,
    homeVariants: quickHomeVariants,
    awayVariants: quickAwayVariants,
    searchOptions,
    includeFeedFallback: true,
    feedPageLimit: 4,
  });
  if (quickAwayMatch) return quickAwayMatch;

  const [homeSearch, awaySearch] = await Promise.all([
    searchTeamVariants(cleanHomeTeam, searchOptions),
    searchTeamVariants(cleanAwayTeam, searchOptions),
  ]);

  const homeCandidate = pickBestTeamCandidate(cleanHomeTeam, homeSearch, searchOptions);
  const awayCandidate = pickBestTeamCandidate(cleanAwayTeam, awaySearch, searchOptions);
  const homeVariants = buildExpectedVariants(cleanHomeTeam, homeCandidate?.name);
  const awayVariants = buildExpectedVariants(cleanAwayTeam, awayCandidate?.name);

  const pagesToTry = [
    ...pickTeamCandidates(cleanHomeTeam, homeSearch, 3, searchOptions),
    ...pickTeamCandidates(cleanAwayTeam, awaySearch, 3, searchOptions),
  ].filter((candidate, index, array) => (
    candidate && array.findIndex((item) => item.id === candidate.id) === index
  ));

  const genericMatch = await resolveFromTeamCandidates({
    teamCandidates: pagesToTry,
    normalizedDate,
    homeVariants,
    awayVariants,
    homeCandidate,
    awayCandidate,
    includeFeedFallback: !likelyNbaFixture,
    feedPageLimit: 4,
  });
  if (genericMatch) return genericMatch;

  if (likelyNationalFixture) {
    const englishHomeVariants = expandSynonyms(cleanHomeTeam)
      .map((item) => String(item || '').trim())
      .filter((item) => item && item !== cleanHomeTeam);
    const englishAwayVariants = expandSynonyms(cleanAwayTeam)
      .map((item) => String(item || '').trim())
      .filter((item) => item && item !== cleanAwayTeam);

    const [fallbackHomeSearch, fallbackAwaySearch] = await Promise.all([
      Promise.allSettled(englishHomeVariants.slice(0, 4).map((variant) => searchTeam(variant))),
      Promise.allSettled(englishAwayVariants.slice(0, 4).map((variant) => searchTeam(variant))),
    ]);

    const nationalHomeSearch = [
      ...homeSearch,
      ...fallbackHomeSearch.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
    ];
    const nationalAwaySearch = [
      ...awaySearch,
      ...fallbackAwaySearch.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
    ];

    const nationalHomeCandidate = pickBestTeamCandidate(cleanHomeTeam, nationalHomeSearch, { targetSportId: 1, preferNational: true });
    const nationalAwayCandidate = pickBestTeamCandidate(cleanAwayTeam, nationalAwaySearch, { targetSportId: 1, preferNational: true });
    const nationalPagesToTry = [
      ...pickTeamCandidates(cleanHomeTeam, nationalHomeSearch, 3, { targetSportId: 1, preferNational: true }),
      ...pickTeamCandidates(cleanAwayTeam, nationalAwaySearch, 3, { targetSportId: 1, preferNational: true }),
    ].filter((candidate, index, array) => (
      candidate && array.findIndex((item) => item.id === candidate.id) === index
    ));
    const nationalHomeVariants = buildExpectedVariants(cleanHomeTeam, nationalHomeCandidate?.name);
    const nationalAwayVariants = buildExpectedVariants(cleanAwayTeam, nationalAwayCandidate?.name);

    const nationalMatch = await resolveFromTeamCandidates({
      teamCandidates: nationalPagesToTry,
      normalizedDate,
      homeVariants: nationalHomeVariants,
      awayVariants: nationalAwayVariants,
      homeCandidate: nationalHomeCandidate,
      awayCandidate: nationalAwayCandidate,
      includeFeedFallback: false,
    });
    if (nationalMatch) return nationalMatch;
  }

  const fallbackWebMatch = await resolveFromWebSearch(cleanHomeTeam, cleanAwayTeam, normalizedDate, homeVariants, awayVariants);
  if (fallbackWebMatch) return fallbackWebMatch;
  if (ENABLE_BROWSER_SEARCH_FALLBACK) {
    return resolveFromBrowserSearch(cleanHomeTeam, cleanAwayTeam, normalizedDate, homeVariants, awayVariants);
  }
  return null;
}

if (process.argv[1] && process.argv[1].endsWith('flashscore-fast-resolver.js')) {
  const [homeTeam, awayTeam, matchDate] = process.argv.slice(2);
  const result = await resolveFastMatchResult({ homeTeam, awayTeam, matchDate });
  console.log(JSON.stringify(result, null, 2));
}
