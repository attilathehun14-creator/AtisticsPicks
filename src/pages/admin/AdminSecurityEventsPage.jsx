import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, RefreshCcw, ShieldAlert, Filter, ChevronDown } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';

const RANGES = [
  { key: 1, label: 'Son 24s' },
  { key: 7, label: 'Son 7g' },
  { key: 30, label: 'Son 30g' },
  { key: null, label: 'Tümü' },
];
const TYPE_LABELS = { unauthorized_content_access: 'Yetkisiz içerik erişimi' };
const typeLabel = (t) => TYPE_LABELS[t] || t;
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const sinceIso = (days) => (days ? new Date(Date.now() - days * 86400000).toISOString() : null);

function StatCard({ label, value, tone }) {
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${tone || 'border-slate-800 bg-slate-900/40'}`}>
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-0.5 text-xl font-bold tabular-nums text-white">{value}</div>
    </div>
  );
}

export default function AdminSecurityEventsPage() {
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [type, setType] = useState(null);
  const [range, setRange] = useState(30);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, l] = await Promise.all([
      supabase.rpc('admin_security_violation_summary'),
      supabase.rpc('admin_list_security_violations', { p_type: type, p_since: sinceIso(range), p_limit: 200, p_offset: 0 }),
    ]);
    setSummary(s.error ? null : s.data || null);
    setRows(l.error ? [] : l.data || []);
    setLoading(false);
  }, [type, range]);

  useEffect(() => { load(); }, [load]);

  const byType = summary?.by_type || {};

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"><ArrowLeft className="h-4 w-4" /> Admin</Link>
        <button onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"><RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile</button>
      </div>

      <h1 className="mb-1 flex items-center gap-2 text-lg font-semibold text-white"><ShieldAlert className="h-5 w-5 text-rose-400" /> Güvenlik Olayları</h1>
      <p className="mb-4 text-sm text-slate-400">RLS/yetki ihlali, yetkisiz erişim denemeleri. {summary?.note}</p>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Toplam" value={summary?.total ?? '—'} />
        <StatCard label="Son 24 saat" value={summary?.last_24h ?? '—'} tone={summary?.last_24h ? 'border-rose-500/30 bg-rose-500/10' : null} />
        <StatCard label="Son 7 gün" value={summary?.last_7d ?? '—'} tone={summary?.last_7d ? 'border-amber-500/30 bg-amber-500/10' : null} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs text-slate-500"><Filter className="h-3.5 w-3.5" /> Tip:</span>
        <button onClick={() => setType(null)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${type === null ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>Tümü</button>
        {Object.keys(byType).map((t) => (
          <button key={t} onClick={() => setType(t)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${type === t ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{typeLabel(t)} ({byType[t]})</button>
        ))}
        <span className="ml-2 text-xs text-slate-500">Aralık:</span>
        {RANGES.map((r) => (
          <button key={r.label} onClick={() => setRange(r.key)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${range === r.key ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{r.label}</button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Yükleniyor…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-12 text-center text-emerald-300/80">Seçili aralıkta güvenlik olayı yok. ✓</div>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.id} className="rounded-lg border border-slate-800 bg-slate-900/40">
              <button onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300">{typeLabel(r.violation_type)}</span>
                    <span className="truncate text-xs text-slate-300">{r.user_email || r.user_id || 'misafir'}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{fmt(r.created_at)} · IP {r.ip_address || '—'}</div>
                </div>
                {r.details ? <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open === r.id ? 'rotate-180' : ''}`} /> : null}
              </button>
              {open === r.id && r.details ? (
                <pre className="mx-3 mb-3 overflow-x-auto rounded-md border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] text-cyan-200/90">{JSON.stringify(r.details, null, 2)}</pre>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
