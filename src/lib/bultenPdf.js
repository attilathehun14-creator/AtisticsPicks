// Günün Bülteni — admin/moderator-only PDF export.
//
// Pulls every match-type the site shares for a given date and renders a
// compact, print-ready bulletin PDF for off-site membership channels.
//
// Data source: the same RLS-aware "safe" RPCs the homepage uses. All four
// grant admin/moderator an unmasked (open) prediction via their staff
// override (see migrations *_staff_view.sql + *_player_predictions_staff*).
// So the caller MUST be a logged-in admin/moderator for predictions to be
// filled — which is enforced by the AdminRoute wrapping the page.
//
// pdfmake is loaded lazily (dynamic import) so its ~3MB bundle only lands
// on this admin route, never in the main app chunk. Turkish glyphs render
// from pdfmake's bundled Roboto (verified: ç ğ İ ı ş ö ü all present).

import { supabase } from '@/lib/supabaseClient';
import { formatHHmm } from '@/lib/timeFormatters';

// ── Colors (print-friendly: white page, dark ink) ────────────────────────
const COLOR = {
  title: '#0f172a',
  // Site palette (from index.css + Header): dark slate bg, brand blue (primary
  // #1e3a8a / secondary #1e40af), brand green accent (#4ade80, the wordmark's
  // green). Confidence green/amber/red mirror the site's ConfidenceBar.
  muted: '#64748b',
  section: '#1e40af', // brand secondary blue — section bar fill
  rule: '#e2e8f0',
  headText: '#334155',
  zebra: '#f1f5f9',   // slate-100
  track: '#e5e7eb',
  green: '#16a34a',
  amber: '#f59e0b',
  red: '#ef4444',
  navy: '#0f172a',        // slate-900 — site background, header band fill
  navyAccent: '#4ade80',  // green-400 — brand wordmark green, on navy
  navyDate: '#cbd5e1',    // slate-300 — date on navy
  headRow: '#1e293b',     // slate-800 — table column-header fill
  bundleBg: '#eff6ff',    // blue-50 — bundle title strip
  bundleInk: '#1e3a8a',   // brand primary blue — bundle title text
};

const SECTION_TITLES = {
  daily: 'GÜNLÜK ANALİZ',
  kombine: 'GÜNÜN KOMBİNESİ',
  roll: 'WHATSAPP ROLL',
  player: 'OYUNCU TAHMİNLERİ',
};

// ── Small helpers ────────────────────────────────────────────────────────
const fmtOdd = (v) => {
  if (v === null || v === undefined || v === '') return '-';
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n.toFixed(2) : String(v);
};

const confColor = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return COLOR.muted;
  if (n >= 70) return COLOR.green;
  if (n >= 40) return COLOR.amber;
  return COLOR.red;
};

const teamLine = (home, away) => {
  const h = (home || '').trim();
  const a = (away || '').trim();
  if (h && a) return `${h} - ${a}`;
  return h || a || '—';
};

const timeKey = (t) => formatHHmm(t).replace(':', '');
const byTime = (a, b) => String(a._t).localeCompare(String(b._t));

// ── Fetch + normalize all four match types for a date ────────────────────
// Returns { dateISO, sections: { daily, kombine, roll, player }, total }
export async function fetchBultenData(dateISO) {
  const [daily, rolls, kombines, players] = await Promise.all([
    supabase.rpc('get_daily_matches_safe', { p_date: dateISO }),
    supabase.rpc('get_whatsapp_rolls_safe', { p_date: dateISO }),
    supabase.rpc('get_gunun_kombinesi_safe', { p_date: dateISO }),
    supabase.rpc('get_player_predictions_safe', { p_date: dateISO }),
  ]);

  const firstErr = daily.error || rolls.error || kombines.error || players.error;
  if (firstErr) throw firstErr;

  // daily_matches → single rows
  const dailyRows = (Array.isArray(daily.data) ? daily.data : [])
    .map((m) => ({
      _t: timeKey(m.match_time),
      time: formatHHmm(m.match_time),
      label: teamLine(m.home_team, m.away_team),
      prediction: m.prediction || '',
      odd: fmtOdd(m.base_odd),
      confidence: m.confidence,
      category: m.category || '',
    }))
    .sort(byTime);

  // player_predictions → single rows (player name instead of teams)
  const playerRows = (Array.isArray(players.data) ? players.data : [])
    .map((p) => ({
      _t: timeKey(p.match_time),
      time: formatHHmm(p.match_time),
      label: (p.player_name || '—').trim(),
      prediction: p.prediction || '',
      odd: fmtOdd(p.odds),
      confidence: p.confidence,
      category: p.category || '',
    }))
    .sort(byTime);

  // rolls / kombines come back as jsonb arrays of bundles + inner matches.
  // preferAbroad: WhatsApp Roll's total odd lives in total_odd_abroad (yurt
  // dışı); its total_odd_iddaa is often an unset 1.01 placeholder. Kombine uses
  // the domestic (iddaa) odd.
  const normBundles = (arr, innerKey, preferAbroad = false) =>
    (Array.isArray(arr) ? arr : []).map((b) => ({
      title: (b.title || '').trim() || 'Kombine',
      category: b.category || '',
      totalOdd: fmtOdd(
        preferAbroad
          ? (b.total_odd_abroad ?? b.total_odd_iddaa)
          : (b.total_odd_iddaa ?? b.total_odd_abroad)
      ),
      confidence: b.confidence,
      legs: (Array.isArray(b[innerKey]) ? b[innerKey] : [])
        .map((m) => ({
          _t: timeKey(m.match_time),
          time: formatHHmm(m.match_time),
          label: teamLine(m.home_team, m.away_team),
          prediction: m.prediction || '',
        }))
        .sort(byTime),
    }));

  const rollBundles = normBundles(rolls.data, 'whatsapp_roll_matches', true);
  const kombineBundles = normBundles(kombines.data, 'gunun_kombinesi_matches', false);

  const total =
    dailyRows.length +
    playerRows.length +
    kombineBundles.reduce((s, b) => s + b.legs.length, 0) +
    rollBundles.reduce((s, b) => s + b.legs.length, 0);

  return {
    dateISO,
    sections: {
      daily: dailyRows,
      kombine: kombineBundles,
      roll: rollBundles,
      player: playerRows,
    },
    total,
  };
}

// ── pdfmake lazy loader (handles 0.2.x vfs export shape variants) ─────────
let _pdfMakeP = null;
async function getPdfMake() {
  if (!_pdfMakeP) {
    _pdfMakeP = (async () => {
      const [pmMod, fontsMod] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('pdfmake/build/vfs_fonts'),
      ]);
      const pdfMake = pmMod.default || pmMod;
      const v = fontsMod.default || fontsMod;
      // 0.2.23 exports the vfs map directly; older builds wrap it.
      pdfMake.vfs = v?.pdfMake?.vfs || v?.vfs || v;
      return pdfMake;
    })();
  }
  return _pdfMakeP;
}

// Letterhead watermark logo. Loaded from the app's public/ folder at gen time
// and converted to a dataURL (pdfmake needs PNG/JPEG bytes inline; the site's
// only logo is WebP which pdfkit can't embed, so a PNG copy lives at
// /bulten-logo.png). Returns null on any failure so the PDF still generates
// without the watermark rather than throwing.
const LOGO_URL = '/bulten-logo.png';
let _logoP = null;
function loadLogoDataUrl() {
  if (!_logoP) {
    _logoP = (async () => {
      try {
        const res = await fetch(LOGO_URL);
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      } catch {
        return null;
      }
    })();
  }
  return _logoP;
}

// Confidence cell: "%80" colored + a vector mini-bar (font-independent, so
// it never renders as tofu the way a ★ glyph would in Roboto).
function confidenceCell(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return { text: '—', color: COLOR.muted, fontSize: 8, alignment: 'center' };
  const pct = Math.min(100, Math.max(0, n));
  const W = 46;
  const color = confColor(pct);
  return {
    stack: [
      { text: `%${Math.round(pct)}`, color, fontSize: 8, bold: true, alignment: 'center', margin: [0, 0, 0, 1] },
      {
        canvas: [
          { type: 'rect', x: 0, y: 0, w: W, h: 4, r: 2, color: COLOR.track },
          { type: 'rect', x: 0, y: 0, w: Math.max(1, (W * pct) / 100), h: 4, r: 2, color },
        ],
      },
    ],
  };
}

// Section header: filled amber bar with white title (tasteful, not loud).
const sectionHeader = (title) => ({
  table: { widths: ['*'], body: [[{ text: title, color: '#ffffff', bold: true, fontSize: 9.5 }]] },
  layout: {
    fillColor: () => COLOR.section,
    hLineWidth: () => 0, vLineWidth: () => 0,
    paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 4, paddingBottom: () => 4,
  },
  margin: [0, 10, 0, 5],
});

// Column-header cell: dark fill, white text.
const th = (text, alignment) => ({ text, bold: true, fontSize: 8.5, color: '#ffffff', fillColor: COLOR.headRow, alignment });

// daily + player share the same 5-column layout
function singleTable(rows, firstColHead) {
  return {
    table: {
      headerRows: 1,
      widths: ['auto', '*', 'auto', 'auto', 52],
      body: [
        [
          th('Saat'),
          th(firstColHead),
          th('Tahmin'),
          th('Oran', 'center'),
          th('Güven', 'center'),
        ],
        ...rows.map((r) => [
          { text: r.time, fontSize: 9 },
          { text: r.label, fontSize: 9, bold: true },
          { text: r.prediction || '—', fontSize: 9 },
          { text: r.odd, fontSize: 9, alignment: 'center' },
          confidenceCell(r.confidence),
        ]),
      ],
    },
    layout: zebraLayout,
  };
}

// bundle (kombine/roll): an amber title strip per bundle + a 3-column leg table
function bundleBlocks(bundles) {
  const blocks = [];
  bundles.forEach((b, i) => {
    blocks.push({
      table: {
        widths: ['*', 'auto'],
        body: [[
          { text: b.title, bold: true, fontSize: 9.5, color: COLOR.bundleInk },
          { text: `Toplam Oran: ${b.totalOdd}`, fontSize: 9, color: COLOR.bundleInk, alignment: 'right' },
        ]],
      },
      layout: {
        fillColor: () => COLOR.bundleBg,
        hLineWidth: () => 0, vLineWidth: () => 0,
        paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 4, paddingBottom: () => 4,
      },
      margin: [0, i === 0 ? 2 : 8, 0, 3],
    });
    if (b.legs.length) {
      blocks.push({
        table: {
          headerRows: 0,
          widths: ['auto', '*', 'auto'],
          body: b.legs.map((l) => [
            { text: l.time, fontSize: 9 },
            { text: l.label, fontSize: 9, bold: true },
            { text: l.prediction || '—', fontSize: 9 },
          ]),
        },
        layout: zebraLayout,
      });
    }
  });
  return blocks;
}

// Zebra striping that leaves the header row (index 0) to its own cell fills.
const zebraLayout = {
  fillColor: (rowIndex) => (rowIndex !== 0 && rowIndex % 2 === 0 ? COLOR.zebra : null),
  hLineWidth: () => 0.5,
  vLineWidth: () => 0,
  hLineColor: () => COLOR.rule,
  paddingTop: () => 3,
  paddingBottom: () => 3,
  paddingLeft: () => 5,
  paddingRight: () => 5,
};

function buildDocDefinition(data, logoDataUrl) {
  const { sections } = data;
  const WM = 300; // watermark logo size (square)
  const d = new Date(`${data.dateISO}T00:00:00`);
  const prettyDate = d.toLocaleDateString('tr-TR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });

  // Navy letterhead header band: logo + brand + date.
  const titleStack = {
    stack: [
      { text: 'ATISTICSPICKS', color: '#ffffff', bold: true, fontSize: 16, characterSpacing: 0.5 },
      {
        columns: [
          { text: 'GÜNÜN BÜLTENİ', color: COLOR.navyAccent, bold: true, fontSize: 9, margin: [0, 2, 0, 0] },
          { text: prettyDate, color: COLOR.navyDate, fontSize: 9, alignment: 'right', margin: [0, 2, 0, 0] },
        ],
      },
    ],
  };
  const headerBand = {
    table: {
      widths: [logoDataUrl ? 34 : 0, '*'],
      body: [[
        logoDataUrl ? { image: logoDataUrl, width: 28, margin: [0, 1, 0, 0] } : {},
        titleStack,
      ]],
    },
    layout: {
      fillColor: () => COLOR.navy,
      hLineWidth: () => 0, vLineWidth: () => 0,
      paddingLeft: () => 12, paddingRight: () => 12, paddingTop: () => 10, paddingBottom: () => 10,
    },
    margin: [0, 0, 0, 4],
  };

  const content = [headerBand];

  if (sections.daily.length) {
    content.push(sectionHeader(SECTION_TITLES.daily), singleTable(sections.daily, 'Maç'));
  }
  if (sections.kombine.length) {
    content.push(sectionHeader(SECTION_TITLES.kombine), ...bundleBlocks(sections.kombine));
  }
  if (sections.roll.length) {
    content.push(sectionHeader(SECTION_TITLES.roll), ...bundleBlocks(sections.roll));
  }
  if (sections.player.length) {
    content.push(sectionHeader(SECTION_TITLES.player), singleTable(sections.player, 'Oyuncu'));
  }

  return {
    pageSize: 'A4',
    pageMargins: [28, 34, 28, 34],
    // Letterhead watermark: faint, centered logo behind every page's content.
    background: logoDataUrl
      ? (currentPage, pageSize) => ({
          image: logoDataUrl,
          width: WM,
          opacity: 0.08,
          absolutePosition: { x: (pageSize.width - WM) / 2, y: (pageSize.height - WM) / 2 },
        })
      : undefined,
    defaultStyle: { font: 'Roboto', fontSize: 9, color: COLOR.title },
    info: { title: `AtisticsPicks Bülten ${data.dateISO}`, author: 'AtisticsPicks' },
    content,
    footer: (currentPage, pageCount) => ({
      margin: [28, 6, 28, 0],
      columns: [
        { text: 'atisticspicks.com · Üyelere özeldir', fontSize: 7.5, color: COLOR.muted },
        { text: `${currentPage} / ${pageCount}`, fontSize: 7.5, color: COLOR.muted, alignment: 'right' },
      ],
    }),
  };
}

// Build + trigger a browser download. Returns nothing; throws on failure.
export async function downloadBultenPdf(data) {
  const [pdfMake, logoDataUrl] = await Promise.all([getPdfMake(), loadLogoDataUrl()]);
  const dd = buildDocDefinition(data, logoDataUrl);
  pdfMake.createPdf(dd).download(`atisticspicks-bulten-${data.dateISO}.pdf`);
}
