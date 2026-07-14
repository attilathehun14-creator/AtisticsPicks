import { chromium } from 'playwright';

const SEARCH_URL = 'https://s.livesport.services/api/v2/search/';
const REQUEST_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'accept-language': 'en-US,en;q=0.9,tr;q=0.8',
};
const TEAM_SEARCH_CACHE = new Map();
const TEAM_RESULTS_CACHE = new Map();

let sharedBrowserPromise = null;
let sharedContextPromise = null;
let sharedPagePromise = null;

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

function tokenize(value) {
  return stripTeamNoise(value).split(' ').filter(Boolean);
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
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function parseResultDate(raw, fallbackYear) {
  if (!raw) return null;
  const withYear = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (withYear) return `${withYear[3]}-${withYear[2]}-${withYear[1]}`;
  const withTime = raw.match(/^(\d{2})\.(\d{2})\.\s+(\d{2}):(\d{2})$/);
  if (withTime && fallbackYear) return `${fallbackYear}-${withTime[2]}-${withTime[1]}`;
  return null;
}

function extractResultsSection(bodyText) {
  const lines = String(bodyText || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const startIndex = lines.findIndex((line) => line === 'RESULTS');
  if (startIndex === -1) return [];
  const tail = lines.slice(startIndex + 1);
  const endIndex = tail.findIndex((line) =>
    line === 'Advertisement' ||
    line === 'GERMANY' ||
    line === 'HELP: You are on' ||
    line === 'COUNTRIES' ||
    line === 'MY TEAMS',
  );
  return endIndex === -1 ? tail : tail.slice(0, endIndex);
}

function parseResultsFromLines(lines, targetYear) {
  const matches = [];
  let currentDate = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const parsedDate = parseResultDate(line, targetYear);
    if (!parsedDate) continue;

    currentDate = parsedDate;
    const maybeHome = lines[index + 1];
    const maybeAway = lines[index + 2];
    const score1 = lines[index + 3];
    const score2 = lines[index + 4];

    if (!maybeHome || !maybeAway) continue;
    if (!/^\d+$/.test(String(score1 || '')) || !/^\d+$/.test(String(score2 || ''))) continue;

    matches.push({
      matchDate: currentDate,
      matchTime: line.includes(' ') ? line.split(/\s+/).at(-1) : null,
      homeTeam: maybeHome,
      awayTeam: maybeAway,
      score: `${score1}:${score2}`,
    });
  }

  return matches;
}

async function searchTeam(query) {
  const cacheKey = String(query || '').trim().toLocaleLowerCase('tr-TR');
  if (TEAM_SEARCH_CACHE.has(cacheKey)) return TEAM_SEARCH_CACHE.get(cacheKey);
  const url = `${SEARCH_URL}?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: REQUEST_HEADERS });
  if (!response.ok) throw new Error(`Flashscore search failed: ${response.status}`);
  const json = await response.json();
  TEAM_SEARCH_CACHE.set(cacheKey, json);
  return json;
}

function pickBestTeamCandidate(expectedName, results) {
  const candidates = (results || []).filter((item) =>
    item?.sport?.id === 1 &&
    item?.type?.id === 2 &&
    typeof item.id === 'string' &&
    typeof item.url === 'string' &&
    typeof item.name === 'string',
  );

  const scored = candidates
    .map((item) => ({
      item,
      score: stringSimilarity(stripTeamNoise(expectedName), stripTeamNoise(item.name)),
    }))
    .sort((a, b) => b.score - a.score);

  return scored[0]?.item || null;
}

function uniqueStrings(values) {
  return [...new Set(values.filter((value) => typeof value === 'string' && value.trim().length > 0))];
}

function buildExpectedVariants(inputName, candidateName) {
  return uniqueStrings([
    inputName,
    candidateName,
    stripTeamNoise(inputName),
    stripTeamNoise(candidateName),
  ]);
}

async function collectTeamResults(teamCandidate, targetDate) {
  const resultsUrl = `https://www.flashscore.com/team/${teamCandidate.url}/${teamCandidate.id}/results/`;
  const cacheKey = `${teamCandidate.id}:${targetDate}`;
  if (TEAM_RESULTS_CACHE.has(cacheKey)) return TEAM_RESULTS_CACHE.get(cacheKey);

  const page = await getSharedPage();

  try {
    await page.goto(resultsUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const targetYear = targetDate.slice(0, 4);

    for (let attempts = 0; attempts < 6; attempts += 1) {
      await page.waitForTimeout(1200);
      const bodyText = await page.locator('body').innerText();
      const section = extractResultsSection(bodyText);
      const parsedMatches = parseResultsFromLines(section, targetYear);
      const earliest = parsedMatches.at(-1)?.matchDate || null;
      if (parsedMatches.some((matchItem) => matchItem.matchDate === targetDate)) {
        const payload = { resultsUrl, parsedMatches };
        TEAM_RESULTS_CACHE.set(cacheKey, payload);
        return payload;
      }
      if (!earliest || earliest <= targetDate) {
        const showMore = page.getByText('Show more matches').first();
        if (await showMore.isVisible().catch(() => false)) {
          await showMore.click().catch(() => {});
          continue;
        }
      }
      const payload = { resultsUrl, parsedMatches };
      TEAM_RESULTS_CACHE.set(cacheKey, payload);
      return payload;
    }

    const bodyText = await page.locator('body').innerText();
    const payload = {
      resultsUrl,
      parsedMatches: parseResultsFromLines(extractResultsSection(bodyText), targetYear),
    };
    TEAM_RESULTS_CACHE.set(cacheKey, payload);
    return payload;
  } catch (error) {
    TEAM_RESULTS_CACHE.delete(cacheKey);
    throw error;
  }
}

async function getSharedBrowser() {
  if (!sharedBrowserPromise) {
    sharedBrowserPromise = chromium.launch({ headless: true });
  }
  return sharedBrowserPromise;
}

async function getSharedContext() {
  if (!sharedContextPromise) {
    sharedContextPromise = (async () => {
      const browser = await getSharedBrowser();
      return browser.newContext({
        userAgent: REQUEST_HEADERS['user-agent'],
        locale: 'en-US',
      });
    })();
  }
  return sharedContextPromise;
}

async function getSharedPage() {
  if (!sharedPagePromise) {
    sharedPagePromise = (async () => {
      const context = await getSharedContext();
      return context.newPage();
    })();
  }
  return sharedPagePromise;
}

export async function closeStrictResolverResources() {
  const page = await sharedPagePromise?.catch(() => null);
  const context = await sharedContextPromise?.catch(() => null);
  const browser = await sharedBrowserPromise?.catch(() => null);

  sharedPagePromise = null;
  sharedContextPromise = null;
  sharedBrowserPromise = null;

  if (page) await page.close().catch(() => {});
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
}

export async function resolveStrictMatchResult({ homeTeam, awayTeam, matchDate }) {
  const normalizedDate = normalizeTargetDate(matchDate);
  if (!normalizedDate) return null;

  const [homeSearch, awaySearch] = await Promise.all([
    searchTeam(homeTeam),
    searchTeam(awayTeam),
  ]);

  const homeCandidate = pickBestTeamCandidate(homeTeam, homeSearch);
  const awayCandidate = pickBestTeamCandidate(awayTeam, awaySearch);
  const homeVariants = buildExpectedVariants(homeTeam, homeCandidate?.name);
  const awayVariants = buildExpectedVariants(awayTeam, awayCandidate?.name);
  const pagesToTry = [homeCandidate, awayCandidate].filter(Boolean);

  for (const teamCandidate of pagesToTry) {
    const { resultsUrl, parsedMatches } = await collectTeamResults(teamCandidate, normalizedDate);
    const matchItem = parsedMatches.find((item) =>
      item.matchDate === normalizedDate &&
      namesMatch(homeVariants, item.homeTeam) &&
      namesMatch(awayVariants, item.awayTeam),
    );

    if (matchItem) {
      return {
        ...matchItem,
        sourceUrl: resultsUrl,
        teamPageIdTried: teamCandidate.id,
      };
    }
  }

  return null;
}

if (process.argv[1] && process.argv[1].endsWith('flashscore-strict-resolver.js')) {
  const [homeTeam, awayTeam, matchDate] = process.argv.slice(2);
  const result = await resolveStrictMatchResult({ homeTeam, awayTeam, matchDate });
  console.log(JSON.stringify(result, null, 2));
  await closeStrictResolverResources();
}
