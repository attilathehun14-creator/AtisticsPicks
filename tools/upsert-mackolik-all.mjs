import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const csvPath = '/Users/eco/.gemini/antigravity/scratch/mackolik-takim-kodlari/MACKOLIK_UNIQUE_TEAMS_5YEARS_SORTED.csv';
const tableName = 'public."TAKIM_ISIMLERI_MACKOLIK"';
const batchSize = 200;

function escapeSql(value) {
  return value.replace(/'/g, "''");
}

function runQuery(sql) {
  const result = spawnSync('supabase', ['db', 'query', '--linked', sql], { encoding: 'utf-8' });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'supabase db query failed').trim());
  }
}

const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
if (lines[0] !== 'SportID,TeamID,TeamName,UniqueKey') {
  throw new Error(`Unexpected header: ${lines[0]}`);
}

let batch = [];
let processed = 0;

for (let i = 1; i < lines.length; i += 1) {
  const match = lines[i].match(/^(\d+),(\d+),"(.*)",([^,]+)$/);
  if (!match) {
    throw new Error(`Parse error at line ${i + 1}: ${lines[i]}`);
  }

  const [, sportId, teamId, teamName, uniqueKey] = match;
  batch.push(`(${sportId}, ${teamId}, '${escapeSql(teamName)}', '${escapeSql(uniqueKey)}')`);

  if (batch.length >= batchSize) {
    runQuery(
      `insert into ${tableName} ("SportID","TeamID","TeamName","UniqueKey") values ${batch.join(',')} on conflict ("UniqueKey") do update set "SportID"=excluded."SportID","TeamID"=excluded."TeamID","TeamName"=excluded."TeamName";`,
    );
    processed += batch.length;
    batch = [];
    if (processed % 2000 === 0) {
      console.log(`upserted ${processed}`);
    }
  }
}

if (batch.length > 0) {
  runQuery(
    `insert into ${tableName} ("SportID","TeamID","TeamName","UniqueKey") values ${batch.join(',')} on conflict ("UniqueKey") do update set "SportID"=excluded."SportID","TeamID"=excluded."TeamID","TeamName"=excluded."TeamName";`,
  );
  processed += batch.length;
}

console.log(`done ${processed}`);
