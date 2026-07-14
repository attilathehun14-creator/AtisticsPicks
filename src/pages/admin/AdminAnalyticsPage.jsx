import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, RefreshCcw, BarChart3, Users, UserPlus, Activity, Ticket, Unlock, CalendarDays } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';

const RANGES = [7, 14, 30, 90];
const METRICS = [
  { key: 'dau', label: 'Günlük Aktif (DAU)', color: 'bg-cyan-500' },
  { key: 'new_users', label: 'Yeni Üye', color: 'bg-emerald-500' },
  { key: 'tickets_loaded', label: 'Bilet Yüklenen', color: 'bg-amber-500' },
  { key: 'unlocks', label: 'Unlock', color: 'bg-violet-500' },
];
const fmtDay = (d) => new Date(d).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
const nf = (n) => (n ?? 0).toLocaleString('tr-TR');

function Kpi({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Icon className="h-3.5 w-3.5" /> {label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</div>
      {sub ? <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div> : null}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [kpi, setKpi] = useState(null);
  const [series, setSeries] = useState([]);
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState('dau');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [o, t] = await Promise.all([
      supabase.rpc('admin_kpi_overview'),
      supabase.rpc('admin_kpi_timeseries', { p_days: days }),
    ]);
    setKpi(o.error ? null : o.data || null);
    setSeries(t.error ? [] : t.data || []);
    setLoading(false);
  }, [days]);

  useEffect(() => { load(); }, [load]);

  const m = METRICS.find((x) => x.key === metric);
  const maxVal = useMemo(() => Math.max(1, ...series.map((r) => Number(r[metric]) || 0)), [series, metric]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"><ArrowLeft className="h-4 w-4" /> Admin</Link>
        <button onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"><RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile</button>
      </div>

      <h1 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><BarChart3 className="h-5 w-5 text-cyan-400" /> Analitik / KPI</h1>

      {loading && !kpi ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /> Yükleniyor…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi icon={Users} label="Toplam Üye" value={nf(kpi?.total_users)} />
            <Kpi icon={UserPlus} label="Yeni (7g / 30g)" value={`${nf(kpi?.new_7d)} / ${nf(kpi?.new_30d)}`} />
            <Kpi icon={Activity} label="Şu an aktif" value={nf(kpi?.active_now)} sub={`bugün DAU: ${nf(kpi?.dau_today)}`} />
            <Kpi icon={CalendarDays} label="MAU (30g)" value={nf(kpi?.mau_30d)} sub={kpi?.mau_since ? `${fmtDay(kpi.mau_since)}'den beri toplanıyor` : null} />
            <Kpi icon={Ticket} label="Bilet yüklenen (7g)" value={nf(kpi?.tickets_loaded_7d)} sub={`30g: ${nf(kpi?.tickets_loaded_30d)}`} />
            <Kpi icon={Unlock} label="Unlock (7g)" value={nf(kpi?.unlocks_7d)} sub={`30g: ${nf(kpi?.unlocks_30d)}`} />
          </div>

          {/* Chart */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {METRICS.map((x) => (
                  <button key={x.key} onClick={() => setMetric(x.key)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${metric === x.key ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{x.label}</button>
                ))}
              </div>
              <div className="flex gap-1.5">
                {RANGES.map((d) => (
                  <button key={d} onClick={() => setDays(d)} className={`rounded-md border px-2.5 py-1 text-xs font-medium ${days === d ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:bg-slate-800'}`}>{d}g</button>
                ))}
              </div>
            </div>

            <div className="flex h-44 items-end gap-[2px] overflow-hidden">
              {series.map((r) => {
                const v = Number(r[metric]) || 0;
                const h = Math.round((v / maxVal) * 100);
                return (
                  <div key={r.day} className="group relative flex h-full flex-1 items-end" title={`${fmtDay(r.day)}: ${nf(v)}`}>
                    <div className={`w-full rounded-t ${m.color} opacity-80 transition-opacity group-hover:opacity-100`} style={{ height: `${Math.max(h, v > 0 ? 3 : 0)}%` }} />
                    <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-950 px-1.5 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100">{nf(v)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-600">
              <span>{series.length ? fmtDay(series[0].day) : ''}</span>
              <span className="text-slate-400">{m.label} · maks {nf(maxVal)}</span>
              <span>{series.length ? fmtDay(series[series.length - 1].day) : ''}</span>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-600">
            DAU/MAU verisi {kpi?.mau_since ? `${fmtDay(kpi.mau_since)}` : 'yeni'} tarihinden itibaren toplanıyor (presence 7 günde temizlendiğinden geriye dönük tam değil; günlük snapshot ileriye doğru biriktiriyor). Yeni üye, bilet ve unlock verileri tam geçmişe sahiptir.
          </p>
        </>
      )}
    </div>
  );
}
