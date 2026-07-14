import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  global: { headers: { 'x-application-name': 'web-app' } },
});

function hasMissingScore(row) {
  const score = String(row?.match_score || '').trim();
  return (
    score.length === 0 ||
    score === '-:-' ||
    score === '--:--' ||
    /^-+\s*:\s*-+$/.test(score)
  );
}

function isPendingWithoutScore(row) {
  const status = String(row?.effective_result_status || row?.result_status || '').trim();
  return hasMissingScore(row) && status !== 'Kazandı' && status !== 'Kaybetti' && status !== 'İptal';
}

const dailyResponse = await supabase
  .from('daily_matches')
  .select('id, home_team, away_team, match_date, match_time, match_score, result_status, score_sync_status');

const rows = (dailyResponse.data || []).map((row) => ({
  ...row,
  source_type: 'daily_match',
  source_label: 'Tekli Maç',
  parent_title: null,
  effective_result_status: row.result_status || null,
}));

const waitingRows = rows.filter(isPendingWithoutScore);

console.log(JSON.stringify({
  error: dailyResponse.error?.message || null,
  total: rows.length,
  waitingCount: waitingRows.length,
  sample: waitingRows.slice(0, 20).map((row) => ({
    id: row.id,
    home_team: row.home_team,
    away_team: row.away_team,
    result_status: row.result_status,
    effective_result_status: row.effective_result_status,
    match_score: row.match_score,
  })),
}, null, 2));
