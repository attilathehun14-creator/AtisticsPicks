import pg from 'pg';
import { getDbUrl } from './db-url.mjs';

const { Client } = pg;

const client = new Client({
  connectionString: getDbUrl(),
  ssl: { rejectUnauthorized: false },
});

const baseRowsSql = `
with rows as (
  select
    'daily' as kind,
    id::text as id,
    home_team,
    away_team,
    match_date::text as match_date,
    match_time::text as match_time,
    coalesce(result_status, '') as status,
    coalesce(match_score, '') as score
  from daily_matches

  union all

  select
    'kombine' as kind,
    gkm.id::text as id,
    gkm.home_team,
    gkm.away_team,
    coalesce(gk.display_date::text, gk.kombine_date::text) as match_date,
    gkm.match_time::text as match_time,
    coalesce(gk.result_status, '') as status,
    coalesce(gkm.match_score, '') as score
  from gunun_kombinesi_matches gkm
  join gunun_kombinesi gk on gk.id = gkm.kombine_id

  union all

  select
    'roll' as kind,
    wrm.id::text as id,
    wrm.home_team,
    wrm.away_team,
    coalesce(wsr.display_date::text, wsr.roll_date::text) as match_date,
    wrm.match_time::text as match_time,
    coalesce(wsr.result_status, '') as status,
    coalesce(wrm.match_score, '') as score
  from whatsapp_roll_matches wrm
  join whatsapp_special_rolls wsr on wsr.id = wrm.roll_id
)
`;

const missingScorePredicate = `
(
  score = ''
  or score = '-:-'
  or score = '--:--'
  or score ~ '^-+\\s*:\\s*-+$'
)
`;

const countsSql = `
${baseRowsSql}
select
  count(*) filter (
    where ${missingScorePredicate}
      and status in ('Kazandı', 'Kaybetti')
  )::int as concluded_missing,
  count(*) filter (
    where ${missingScorePredicate}
      and status not in ('Kazandı', 'Kaybetti', 'İptal')
  )::int as waiting_missing
from rows
`;

await client.connect();

try {
  const counts = await client.query(countsSql);
  const sampleSql = `
  ${baseRowsSql}
  select
    kind,
    id,
    home_team,
    away_team,
    match_date,
    match_time,
    status,
    score
  from rows
  where ${missingScorePredicate}
    and status not in ('Kazandı', 'Kaybetti', 'İptal')
  order by match_date asc nulls last, match_time asc nulls last
  limit 20
  `;
  const sample = await client.query(sampleSql);
  console.log(
    JSON.stringify(
      {
        counts: counts.rows[0],
        rows: sample.rows,
      },
      null,
      2,
    ),
  );
} catch (error) {
  const comboCols = await client.query(`
    select column_name
    from information_schema.columns
    where table_schema = 'public' and table_name = 'gunun_kombinesi_matches'
    order by ordinal_position
  `);
  const rollCols = await client.query(`
    select column_name
    from information_schema.columns
    where table_schema = 'public' and table_name = 'whatsapp_roll_matches'
    order by ordinal_position
  `);

  console.log(
    JSON.stringify(
      {
        error: error.message,
        gunun_kombinesi_matches_columns: comboCols.rows.map((row) => row.column_name),
        whatsapp_roll_matches_columns: rollCols.rows.map((row) => row.column_name),
      },
      null,
      2,
    ),
  );
} finally {
  await client.end();
}
