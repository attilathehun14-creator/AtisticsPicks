import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, RefreshCcw, Search, ShieldCheck, Ticket, Calendar, Mail, UserMinus, UserPlus } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { useToast } from '@/components/ui/use-toast.js';

const RANGE_OPTIONS = [
  { key: 'today', label: 'Bugün',      sinceIso: () => new Date(new Date().setHours(0, 0, 0, 0)).toISOString() },
  { key: 'week',  label: '7 Gün',      sinceIso: () => new Date(Date.now() - 7 * 86_400_000).toISOString() },
  { key: 'month', label: '30 Gün',     sinceIso: () => new Date(Date.now() - 30 * 86_400_000).toISOString() },
  { key: 'all',   label: 'Tümü',       sinceIso: () => null },
];

const ROLE_LABELS = { admin: 'Admin', moderator: 'Mod', user: 'Üye' };
const ROLE_TONES = {
  admin: 'bg-violet-500/15 text-violet-300 ring-violet-500/30',
  moderator: 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/30',
  user: 'bg-slate-500/12 text-slate-300 ring-slate-500/25',
};

function getInitials(name = '') {
  return (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatRelative(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return 'az önce';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} dk önce`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} sa önce`;
  if (diff < 30 * 86_400_000) return `${Math.floor(diff / 86_400_000)} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: '2-digit' });
}

export default function AdminUyelerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawRange = searchParams.get('range') || 'week';
  const activeRange = RANGE_OPTIONS.find((r) => r.key === rawRange) || RANGE_OPTIONS[1];
  const initialQuery = searchParams.get('q') || '';
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const { toast } = useToast();

  // Debounce search
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(id);
  }, [search]);

  // Sync search to URL
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch) next.set('q', debouncedSearch); else next.delete('q');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const sinceIso = activeRange.sinceIso();
      const { data, error: rpcError } = await supabase.rpc('admin_list_recent_users', {
        p_since: sinceIso,
        p_search: debouncedSearch || null,
        p_limit: 200,
      });
      if (rpcError) throw rpcError;
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'Üye listesi alınamadı.');
      toast({ title: 'Hata', description: err?.message || 'Üye listesi alınamadı', variant: 'destructive' });
    } finally {
      if (silent) setRefreshing(false); else setLoading(false);
    }
  }, [activeRange, debouncedSearch, toast]);

  useEffect(() => { load(false); }, [load]);

  const totals = useMemo(() => {
    const total = rows.length;
    const muted = rows.filter((r) => r.muted_until && new Date(r.muted_until) > new Date()).length;
    const recentLogin = rows.filter((r) => r.last_login_at && Date.now() - new Date(r.last_login_at).getTime() < 7 * 86_400_000).length;
    const ticketSum = rows.reduce((s, r) => s + (r.tickets || 0), 0);
    return { total, muted, recentLogin, ticketSum };
  }, [rows]);

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-6xl space-y-4 sm:space-y-5">
        <div className="admin-page-header">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <h1 className="admin-page-title">Üye Listesi</h1>
                <p className="admin-page-subtitle">
                  {activeRange.label} içinde kayıt olan üyeler. Arama: isim veya e-posta.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900/80 p-1">
                {RANGE_OPTIONS.map((opt) => {
                  const isActive = opt.key === activeRange.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        const next = new URLSearchParams(searchParams);
                        next.set('range', opt.key);
                        setSearchParams(next, { replace: true });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        isActive
                          ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => load(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600"
              >
                <RefreshCcw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                Yenile
              </button>
            </div>
          </div>
        </div>

        {/* Stats */}
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="admin-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Liste</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-white">{totals.total}</div>
          </div>
          <div className="admin-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Son 7g login</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-emerald-300">{totals.recentLogin}</div>
          </div>
          <div className="admin-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Toplam Ticket</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-amber-300">{totals.ticketSum}</div>
          </div>
          <div className="admin-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Susturulmuş</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-red-300">{totals.muted}</div>
          </div>
        </section>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="İsim veya e-posta ara..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/65 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-slate-600 focus:outline-none"
          />
        </div>

        {/* List */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40">
          {loading ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">Yükleniyor...</div>
          ) : error ? (
            <div className="px-4 py-12 text-center text-sm text-red-300">{error}</div>
          ) : rows.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">
              {debouncedSearch ? 'Aramaya uygun üye bulunamadı.' : 'Bu aralıkta kayıt olmuş üye yok.'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/60">
              {rows.map((row) => {
                const roleKey = ROLE_LABELS[row.role] ? row.role : 'user';
                const isMuted = row.muted_until && new Date(row.muted_until) > new Date();
                return (
                  <li key={row.id} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold uppercase text-slate-300 ring-1 ring-slate-700">
                      {getInitials(row.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-white">{row.name}</span>
                        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ${ROLE_TONES[roleKey]}`}>
                          {ROLE_LABELS[roleKey]}
                        </span>
                        {isMuted && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-red-300 ring-1 ring-red-500/30">
                            <UserMinus className="h-3 w-3" /> Susturuldu
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate"><Mail className="h-3 w-3" />{row.email || '—'}</span>
                        <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />Üyelik: {formatDate(row.created_at)}</span>
                        <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />Son giriş: {formatRelative(row.last_login_at)}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-bold tabular-nums text-amber-200">
                        <Ticket className="h-3.5 w-3.5" />
                        {row.tickets}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {rows.length >= 200 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-2 text-center text-[12px] text-amber-300">
            İlk 200 sonuç gösteriliyor — daha dar bir aralık veya arama uygulayın.
          </div>
        )}
      </div>
    </main>
  );
}
