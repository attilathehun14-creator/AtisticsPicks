import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy, Radio, AlarmClock, AlertTriangle,
  Users, UserPlus, Activity, Wifi,
  Ticket, CheckCircle2, PlusCircle,
  Megaphone, RefreshCw, History, ChevronDown,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';

const REFRESH_MS = 30_000;
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.04 } } };
const itemVariants = { hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

function StatCard({ icon: Icon, label, value, accent = 'slate', href, hint, warn }) {
  const tones = {
    slate:   { ring: 'ring-slate-700/30', icon: 'text-slate-300', bg: 'bg-slate-500/8' },
    emerald: { ring: 'ring-emerald-500/30', icon: 'text-emerald-300', bg: 'bg-emerald-500/10' },
    red:     { ring: 'ring-red-500/30', icon: 'text-red-300', bg: 'bg-red-500/10' },
    amber:   { ring: 'ring-amber-500/30', icon: 'text-amber-300', bg: 'bg-amber-500/10' },
    indigo:  { ring: 'ring-indigo-500/30', icon: 'text-indigo-300', bg: 'bg-indigo-500/10' },
    violet:  { ring: 'ring-violet-500/30', icon: 'text-violet-300', bg: 'bg-violet-500/10' },
    pink:    { ring: 'ring-pink-500/30', icon: 'text-pink-300', bg: 'bg-pink-500/10' },
    cyan:    { ring: 'ring-cyan-500/30', icon: 'text-cyan-300', bg: 'bg-cyan-500/10' },
  };
  const t = tones[accent] || tones.slate;
  const inner = (
    <motion.div variants={itemVariants}
      className={`group relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/80 to-slate-950/60 p-3 ring-1 ${t.ring} transition-all hover:border-slate-600/60 hover:-translate-y-0.5 ${warn ? 'shadow-[0_0_0_1px_rgba(239,68,68,0.18)]' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${t.bg} ${t.icon} ring-1 ring-white/5`}>
          <Icon className="h-4 w-4" />
        </div>
        {warn ? <AlertTriangle className="h-3.5 w-3.5 text-red-400" /> : null}
      </div>
      <div className="mt-2">
        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</div>
        <div className="mt-0.5 text-2xl font-black tabular-nums leading-tight text-white">{value}</div>
        {hint ? <div className="mt-0.5 text-[10px] text-slate-500">{hint}</div> : null}
      </div>
    </motion.div>
  );
  return href ? <Link to={href} className="block">{inner}</Link> : inner;
}

const KIND_META = {
  match_result: { icon: Trophy, label: 'Maç Sonucu', color: 'text-emerald-300' },
  announcement: { icon: Megaphone, label: 'Duyuru', color: 'text-indigo-300' },
  ticket: { icon: Ticket, label: 'Ticket', color: 'text-amber-300' },
};

function formatRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return 'az önce';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} dk önce`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} sa önce`;
  return `${Math.floor(diff / 86_400_000)} gün önce`;
}

export default function DashboardOverview() {
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [overviewOpen, setOverviewOpen] = useState(false); // Hızlı Bakış varsayılan kapalı

  const fetchAll = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [overview, feed] = await Promise.all([
        supabase.rpc('admin_dashboard_overview'),
        supabase.rpc('admin_dashboard_activity', { p_limit: 12 }),
      ]);
      if (overview.error) throw overview.error;
      if (feed.error) throw feed.error;
      setStats(overview.data);
      setActivity(feed.data || []);
    } catch (err) {
      setError(err?.message || 'Veri alınamadı.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(true);
    const id = setInterval(() => {
      setRefreshTick((t) => t + 1);
      fetchAll(false);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [fetchAll]);

  if (loading && !stats) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-500">
        İstatistikler yükleniyor...
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-300">
        İstatistikler alınamadı: {error}
      </div>
    );
  }
  if (!stats) return null;

  const { matches, users, tickets } = stats;

  return (
    <div className="space-y-4">
      {/* Stats grid */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOverviewOpen((o) => !o)}
            aria-expanded={overviewOpen}
            className="flex items-center gap-2.5 text-left"
          >
            <Activity className="h-4 w-4 text-slate-500" />
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">Hızlı Bakış</h2>
            <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${overviewOpen ? 'rotate-180' : ''}`} />
          </button>
          {overviewOpen && (
            <button
              type="button"
              onClick={() => fetchAll(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/50 px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Yenile
            </button>
          )}
        </div>
        {overviewOpen && (
        <motion.div variants={containerVariants} initial="hidden" animate="visible"
          className="mt-2.5 grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          <StatCard icon={Radio}        label="Canlı Maç"      value={matches.live_now}       accent="red"     hint="şu an oynuyor" href="/admin/mac-sonuclari" />
          <StatCard icon={AlarmClock}   label="Bugün Bekleyen" value={matches.today_pending}  accent="amber"   hint={`bugün toplam ${matches.today_total}`} href="/admin/mac-girisi" />
          <StatCard icon={Trophy}       label="Stale Bekleyen" value={matches.stale_pending}  accent="red"     warn={matches.stale_pending > 0} hint="2 günden eski" href="/admin/mac-sonuclari" />
          <StatCard icon={Wifi}         label="Aktif Şu An"    value={users.active_now}       accent="emerald" hint="son 5 dk" href="/admin/canli-kullanicilar" />
          <StatCard icon={Users}        label="Bugün Aktif"    value={users.active_today}     accent="indigo"  hint={`toplam ${users.total} üye`} href="/admin/canli-kullanicilar?range=today" />
          <StatCard icon={UserPlus}     label="Yeni Üye"       value={users.new_this_week}    accent="violet"  hint={`bugün ${users.new_today}`} href="/admin/uyeler?range=week" />
          <StatCard icon={CheckCircle2} label="Bugün Açılan"   value={tickets.unlocked_today} accent="cyan"    hint={`hafta ${tickets.unlocked_week}`} href="/admin/raporlar" />
          <StatCard icon={PlusCircle}   label="Bugün Yüklenen" value={tickets.added_today}    accent="emerald" hint="ticket adedi" href="/admin/ticket-islemleri" />
        </motion.div>
        )}
      </div>

      {/* Activity feed — collapsed by default, click chevron to expand */}
      <ActivityFeed activity={activity} />
    </div>
  );
}

function ActivityFeed({ activity }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="mb-2.5 flex w-full items-center gap-2.5 text-left transition-opacity hover:opacity-80"
        aria-expanded={open}
      >
        <History className="h-4 w-4 text-slate-500" />
        <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">Son İşlemler</h2>
        <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] tabular-nums text-slate-300">
          {activity.length}
        </span>
        <div className="h-px flex-1 bg-slate-800/80" />
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-2">
          {activity.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">Henüz işlem yok.</div>
          ) : (
            <ul className="divide-y divide-slate-800/60">
              {activity.map((row, idx) => {
                const meta = KIND_META[row.kind] || { icon: Activity, label: row.kind, color: 'text-slate-400' };
                const Icon = meta.icon;
                return (
                  <li key={`${row.ts}-${idx}`} className="flex items-center gap-3 px-2 py-2.5">
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800/60 ${meta.color}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className={`font-bold uppercase tracking-wider ${meta.color}`}>{meta.label}</span>
                        <span className="text-slate-600">·</span>
                        <span className="truncate text-slate-400">{row.actor_name || 'sistem'}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-slate-200">{row.summary}</div>
                    </div>
                    <div className="shrink-0 text-[10px] tabular-nums text-slate-500">{formatRelative(row.ts)}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
