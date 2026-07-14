import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, RefreshCcw, History, ShieldCheck, Megaphone, Ticket, Filter } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';

const KINDS = [
  { key: null, label: 'Tümü' },
  { key: 'match', label: 'Maç' },
  { key: 'announcement', label: 'Duyuru' },
  { key: 'ticket', label: 'Ticket' },
];
const RANGES = [
  { key: 1, label: 'Son 24s' },
  { key: 7, label: 'Son 7g' },
  { key: 30, label: 'Son 30g' },
  { key: null, label: 'Tümü' },
];
const KIND_META = {
  match: { label: 'Maç', icon: ShieldCheck, className: 'border-sky-500/30 bg-sky-500/10 text-sky-300' },
  announcement: { label: 'Duyuru', icon: Megaphone, className: 'border-violet-500/30 bg-violet-500/10 text-violet-300' },
  ticket: { label: 'Ticket', icon: Ticket, className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' },
};
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const sinceIso = (days) => (days ? new Date(Date.now() - days * 86400000).toISOString() : null);
const PAGE = 50;

export default function AdminAuditLogPage() {
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState(null);
  const [range, setRange] = useState(7);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const fetchPage = useCallback(async (reset) => {
    const offset = reset ? 0 : rows.length;
    if (reset) setLoading(true); else setMore(true);
    const { data, error } = await supabase.rpc('admin_list_audit_log', {
      p_kind: kind, p_since: sinceIso(range), p_limit: PAGE, p_offset: offset,
    });
    const list = error ? [] : data || [];
    setRows(reset ? list : [...rows, ...list]);
    setHasMore(list.length === PAGE);
    setLoading(false); setMore(false);
  }, [kind, range, rows]);

  useEffect(() => { fetchPage(true); /* eslint-disable-next-line */ }, [kind, range]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"><ArrowLeft className="h-4 w-4" /> Admin</Link>
        <button onClick={() => fetchPage(true)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"><RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile</button>
      </div>

      <h1 className="mb-1 flex items-center gap-2 text-lg font-semibold text-white"><History className="h-5 w-5 text-cyan-400" /> Admin Denetim Günlüğü</h1>
      <p className="mb-4 text-sm text-slate-400">Maç sonucu, duyuru ve ticket işlemlerinin birleşik kaydı — kim, ne zaman, ne yaptı.</p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs text-slate-500"><Filter className="h-3.5 w-3.5" /> Tür:</span>
        {KINDS.map((k) => (
          <button key={k.label} onClick={() => setKind(k.key)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${kind === k.key ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{k.label}</button>
        ))}
        <span className="ml-2 text-xs text-slate-500">Aralık:</span>
        {RANGES.map((r) => (
          <button key={r.label} onClick={() => setRange(r.key)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${range === r.key ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{r.label}</button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Yükleniyor…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-12 text-center text-slate-500">Kayıt yok.</div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="min-w-full text-xs">
              <thead><tr className="border-b border-slate-800 text-left text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2">Zaman</th><th className="px-3 py-2">Tür</th><th className="px-3 py-2">Aktör</th><th className="px-3 py-2">Hedef</th><th className="px-3 py-2">Özet</th><th className="px-3 py-2">IP</th>
              </tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const m = KIND_META[r.kind] || { label: r.kind, icon: History, className: 'border-slate-600 bg-slate-800 text-slate-300' };
                  const Icon = m.icon;
                  return (
                    <tr key={`${r.event_time}-${i}`} className="border-b border-slate-900/70 text-slate-300">
                      <td className="whitespace-nowrap px-3 py-1.5 text-slate-400">{fmt(r.event_time)}</td>
                      <td className="px-3 py-1.5"><span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${m.className}`}><Icon className="h-3 w-3" /> {m.label}</span></td>
                      <td className="max-w-[160px] truncate px-3 py-1.5" title={r.actor_email}>{r.actor_email}</td>
                      <td className="max-w-[160px] truncate px-3 py-1.5 text-slate-400" title={r.target}>{r.target}</td>
                      <td className="px-3 py-1.5 text-white">{r.summary}</td>
                      <td className="whitespace-nowrap px-3 py-1.5 font-mono text-slate-500">{r.ip_address || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hasMore ? (
            <div className="mt-3 text-center">
              <button onClick={() => fetchPage(false)} disabled={more} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50">{more ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Daha fazla</button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
