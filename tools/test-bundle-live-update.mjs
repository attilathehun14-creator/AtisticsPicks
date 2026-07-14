#!/usr/bin/env node
// Regression guard for the "frozen secureContent" bug:
//
// Before the merge-helper fix, unlocked users' bundle cards (Roll / Kombine)
// read live_status_code from a one-time secureContent fetch, so live updates
// in the DB never reached the UI — the goal animation never fired and the
// status badge stayed on "Başlamadı" while the match was already at 80'.
//
// This test:
//   1. Pulls the production safe RPC (`get_whatsapp_rolls_safe`) and asserts
//      it returns live_status_code / live_home_goals / live_away_goals on
//      every inner match. The safe RPC is the FE's primary live source.
//   2. Pulls `get_premium_content` for an unlocked user and asserts it does
//      NOT include live_* fields — if it does, a careless `displayMatches`
//      could re-introduce the freeze.
//   3. Simulates the mergeBundleMatches helper and asserts live fields come
//      from the live path, not the secure path.
//
// Run with:  node tools/test-bundle-live-update.mjs

import pg from '../node_modules/pg/lib/index.js';
import { mergeBundleMatches } from '../src/lib/mergeBundleMatches.js';
import { getDbUrl } from './db-url.mjs';

const DB_URL = getDbUrl();

let failed = 0;
function assert(cond, msg) {
  if (cond) { console.log('  ✓', msg); return; }
  console.error('  ✗', msg);
  failed += 1;
}

const c = new pg.Client({ connectionString: DB_URL, ssl: { rejectUnauthorized: false } });
await c.connect();

console.log('\n1) get_whatsapp_rolls_safe returns live_* on every inner match');
{
  const r = await c.query("select public.get_whatsapp_rolls_safe(current_date)");
  const rolls = r.rows[0]?.get_whatsapp_rolls_safe || [];
  if (!Array.isArray(rolls) || rolls.length === 0) {
    console.log('  (no roll today, falling back to yesterday)');
    const r2 = await c.query("select public.get_whatsapp_rolls_safe(current_date - 1)");
    rolls.push(...(r2.rows[0]?.get_whatsapp_rolls_safe || []));
  }
  assert(rolls.length > 0, 'safe RPC returns at least one roll');
  const matches = rolls.flatMap((roll) => roll.whatsapp_roll_matches || []);
  assert(matches.length > 0, 'safe RPC includes inner matches');
  for (const m of matches) {
    assert('live_status_code' in m, `match ${m.id} has live_status_code`);
    assert('live_home_goals'  in m, `match ${m.id} has live_home_goals`);
    assert('live_away_goals'  in m, `match ${m.id} has live_away_goals`);
  }
}

console.log('\n2) get_premium_content does NOT leak live_* fields');
{
  // Hand-craft the JSON shape we expect; we can't invoke get_premium_content
  // server-side without a real user. Inspect the function source instead.
  const r = await c.query(`select pg_get_functiondef(p.oid) as def from pg_proc p where p.proname = 'get_premium_content' and p.pronamespace = 'public'::regnamespace`);
  // Strip SQL comments so the human-readable warning that NAMES the forbidden
  // columns isn't confused with the columns actually being emitted.
  const def = (r.rows[0]?.def || '')
    .replace(/--[^\n]*/g, '')      // line comments
    .replace(/\/\*[\s\S]*?\*\//g, ''); // block comments
  // Search for the JSON key form ('col') and the column-reference form (.col)
  // — either would mean the value is leaving the function.
  for (const col of ['live_status_code', 'live_home_goals', 'live_away_goals', 'live_score', 'live_status_label', 'match_score', 'score_sync_status']) {
    const asKey = `'${col}'`;
    const asRef = `.${col}`;
    assert(!def.includes(asKey) && !def.includes(asRef), `get_premium_content does not return ${col}`);
  }
}

console.log('\n3) mergeBundleMatches favours live data over secure');
{
  const live = [
    { id: 1, home_team: 'A', away_team: 'B', live_status_code: 1, live_home_goals: 2, live_away_goals: 1, prediction: null },
  ];
  const secure = [
    { id: 1, home_team: 'A', away_team: 'B', prediction: 'Üst' },
  ];
  const out = mergeBundleMatches(live, secure);
  assert(out[0].live_status_code === 1,  'live_status_code preserved from live path');
  assert(out[0].live_home_goals === 2,   'live_home_goals preserved from live path');
  assert(out[0].live_away_goals === 1,   'live_away_goals preserved from live path');
  assert(out[0].prediction === 'Üst',    'prediction overlaid from secure path');

  // Inverted secure shouldn't mask live status.
  const secureFrozen = [{ id: 1, home_team: 'A', away_team: 'B', prediction: 'Üst', live_status_code: 0, live_home_goals: 0 }];
  const out2 = mergeBundleMatches(live, secureFrozen);
  assert(out2[0].live_status_code === 1, 'frozen secure live_status_code does NOT override live (live is primary)');
  assert(out2[0].live_home_goals === 2,  'frozen secure live_home_goals does NOT override live');
}

await c.end();

console.log(`\n${failed === 0 ? 'OK' : `FAILED (${failed} assertion${failed > 1 ? 's' : ''})`}`);
process.exit(failed === 0 ? 0 : 1);
