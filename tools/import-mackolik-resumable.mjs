import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const csvPath = '/Users/eco/.gemini/antigravity/scratch/mackolik-takim-kodlari/MACKOLIK_UNIQUE_TEAMS_5YEARS_SORTED.csv';
const tableName = 'public."TAKIM_ISIMLERI_MACKOLIK"';
const batchSize = 120;
const maxRetries = 6;

function runQuery(sql) {
  const result = spawnSync('supabase', ['db', 'query', '--linked', sql], { encoding: 'utf-8' });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'supabase db query failed').trim());
  }
  return result.stdout;
}

function escapeSql(value) {
  return value.replace(/'/g, "''");
}

function parseCountOutput(output) {
  const match = output.match(/"total"\s*:\s*(\d+)/);
  if (!match) return null;
  return Number(match[1]);
}

function sleepMs(ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // intentional sync wait for simple retry flow
  }
}

const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
if (lines[0] !== 'SportID,TeamID,TeamName,UniqueKey') {
  throw new Error(`Unexpected header: ${lines[0]}`);
}

const totalRows = lines.length - 1;

runQuery(`
  create table if not exists ${tableName} (
    "SportID" integer not null,
    "TeamID" integer not null,
    "TeamName" text not null,
    "UniqueKey" text not null primary key,
    created_at timestamptz not null default now()
  );
`);

// Hard reset for a clean reimport
runQuery(`truncate table ${tableName};`);

let processed = 0;
for (let i = 1; i < lines.length; i += batchSize) {
  const slice = lines.slice(i, i + batchSize);
  const values = [];

  for (const line of slice) {
    const match = line.match(/^(\d+),(\d+),"(.*)",([^,]+)$/);
    if (!match) {
      throw new Error(`Parse error at source line ${i + 1}: ${line}`);
    }
    const [, sportId, teamId, teamName, uniqueKey] = match;
    values.push(`(${sportId}, ${teamId}, '${escapeSql(teamName)}', '${escapeSql(uniqueKey)}')`);
  }

  const sql = `insert into ${tableName} ("SportID","TeamID","TeamName","UniqueKey") values ${values.join(',')} on conflict ("UniqueKey") do update set "SportID"=excluded."SportID","TeamID"=excluded."TeamID","TeamName"=excluded."TeamName";`;

  let success = false;
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      runQuery(sql);
      success = true;
      break;
    } catch (error) {
      if (attempt === maxRetries) throw error;
      const backoff = 800 * attempt;
      console.log(`batch ${i}-${i + slice.length - 1} retry ${attempt}/${maxRetries} after ${backoff}ms`);
      sleepMs(backoff);
    }
  }

  if (!success) {
    throw new Error(`Failed batch ${i}-${i + slice.length - 1}`);
  }

  processed += slice.length;
  if (processed % 1200 === 0 || processed === totalRows) {
    const countOut = runQuery(`select count(*) as total from ${tableName};`);
    const count = parseCountOutput(countOut);
    console.log(`progress: processed=${processed}/${totalRows}, table_count=${count ?? 'unknown'}`);
  }
}

const finalOut = runQuery(`select count(*) as total from ${tableName};`);
const finalCount = parseCountOutput(finalOut);
console.log(`done: csv_rows=${totalRows}, table_rows=${finalCount ?? 'unknown'}`);
