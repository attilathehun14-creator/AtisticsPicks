import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Monitor, RefreshCcw, ShieldCheck, Mail, Clock3, Globe, Search, Laptop2, Layers3, X, History, PanelRightOpen } from 'lucide-react';
import { fetchAdminActiveUserPresence, fetchAdminActiveUserPresenceHistory, fetchAdminActiveUserPresencePageCounts } from '@/infrastructure/api/adminPresence.api.js';
import { useToast } from '@/components/ui/use-toast.js';

const POLL_MS = 10000;

const RANGE_OPTIONS = [
  { key: 'now',   label: 'Şu An (15dk)', shortLabel: 'Şu An',   sinceIso: () => null },
  { key: 'today', label: 'Bugün',         shortLabel: 'Bugün',   sinceIso: () => new Date(new Date().setHours(0, 0, 0, 0)).toISOString() },
  { key: 'week',  label: 'Son 7 Gün',     shortLabel: '7 Gün',   sinceIso: () => new Date(Date.now() - 7 * 86_400_000).toISOString() },
  { key: '30d',   label: 'Son 30 Gün',    shortLabel: '30 Gün',  sinceIso: () => new Date(Date.now() - 30 * 86_400_000).toISOString() },
];

function formatSeen(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'şimdi';
  if (seconds < 60) return `${seconds} sn önce`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  return `${days} gün önce`;
}

function dedupeHistoryRows(rows = []) {
  const seen = new Set();
  return rows.filter((item) => {
    const key = [
      item.current_path || '',
      item.page_title || '',
      item.browser_label || '',
      item.device_label || '',
    ].join('__');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function PageUsersHoverCard({ users = [] }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-full z-[120] mt-2 hidden w-[320px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-slate-700 bg-slate-950/95 p-3 shadow-2xl shadow-black/50 backdrop-blur group-hover:block">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        Bu Sayfadaki Kullanıcılar
      </div>
      {users.length === 0 ? (
        <div className="text-xs text-slate-500">Bu path üzerinde canlı kullanıcı görünmüyor.</div>
      ) : (
        <div className="space-y-2">
          {users.map((user) => (
            <div key={user.actor_key || `${user.display_name}-${user.email}`} className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
              <div className="truncate text-sm font-medium text-white">{user.display_name || (user.user_id ? 'İsimsiz Üye' : 'Misafir Ziyaretçi')}</div>
              <div className="mt-0.5 truncate text-xs text-slate-400">{user.email || 'Misafir ziyaretçi'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminActiveUsersPage() {
  const [rows, setRows] = useState([]);
  const [pageCounts, setPageCounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pathFilter, setPathFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawRange = searchParams.get('range') || 'now';
  const activeRange = RANGE_OPTIONS.find((r) => r.key === rawRange) || RANGE_OPTIONS[0];
  const isHistoricalRange = activeRange.key !== 'now';

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const sinceIso = activeRange.sinceIso();
      const fetches = [fetchAdminActiveUserPresence(sinceIso)];
      // page counts sadece "now" görünümünde anlamlı
      if (!isHistoricalRange) fetches.push(fetchAdminActiveUserPresencePageCounts());
      const results = await Promise.all(fetches);
      const { data, error } = results[0];
      if (error) throw error;
      setRows(Array.isArray(data) ? data : []);
      if (!isHistoricalRange) {
        const { data: pageData, error: pageError } = results[1];
        if (pageError) throw pageError;
        setPageCounts(Array.isArray(pageData) ? pageData : []);
      } else {
        setPageCounts([]);
      }
    } catch (error) {
      toast({
        title: 'Hata',
        description: error.message || 'Canlı kullanıcılar yüklenemedi',
        variant: 'destructive',
      });
    } finally {
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, [toast, activeRange, isHistoricalRange]);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      if (mounted) {
        await load();
      }
    };

    run();
    if (isHistoricalRange) {
      return () => {
        mounted = false;
      };
    }
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load({ silent: true });
      }
    }, POLL_MS);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, [load, isHistoricalRange]);

  const onlineCount = useMemo(() => rows.filter((row) => row.is_online).length, [rows]);
  const listHeading = isHistoricalRange
    ? (activeRange.key === 'today'
        ? 'Bugünkü Kullanıcılar'
        : activeRange.key === 'week'
          ? 'Son 7 Gün Kullanıcıları'
          : 'Son 30 Gün Kullanıcıları')
    : 'Anlık Kullanıcı Listesi';
  const sessionsLabel = isHistoricalRange ? 'Benzersiz Kullanıcı' : 'Aktif Oturumlar';
  const pathOptions = useMemo(() => {
    const unique = Array.from(new Set(rows.map((row) => row.current_path).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [rows]);
  const countryOptions = useMemo(() => {
    const unique = Array.from(new Set(rows.map((row) => row.country_code || 'unknown')));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [rows]);
  const hottestPages = useMemo(() => pageCounts.slice(0, 3), [pageCounts]);
  const onlineUsersByPath = useMemo(() => {
    return rows.reduce((acc, row) => {
      if (!row?.is_online || !row?.current_path) return acc;
      if (!acc[row.current_path]) acc[row.current_path] = [];
      acc[row.current_path].push(row);
      return acc;
    }, {});
  }, [rows]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesSearch =
        !q ||
        row.display_name?.toLowerCase().includes(q) ||
        row.email?.toLowerCase().includes(q) ||
        row.current_path?.toLowerCase().includes(q) ||
        row.browser_label?.toLowerCase().includes(q) ||
        row.device_label?.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'online' && row.is_online) ||
        (statusFilter === 'stale' && !row.is_online);

      const matchesPath = pathFilter === 'all' || row.current_path === pathFilter;
      const matchesCountry = countryFilter === 'all' || (row.country_code || 'unknown') === countryFilter;

      return matchesSearch && matchesStatus && matchesPath && matchesCountry;
    });
  }, [countryFilter, pathFilter, rows, search, statusFilter]);

  const openUserDetails = useCallback(async (row) => {
    setSelectedUser(row);
    setHistoryLoading(true);
    setDrawerOpen(true);
    try {
      const { data, error } = await fetchAdminActiveUserPresenceHistory(row.actor_key);
      if (error) throw error;
      setHistoryRows(dedupeHistoryRows(Array.isArray(data) ? data : []));
    } catch (error) {
      toast({
        title: 'Hata',
        description: error.message || 'Kullanıcı hareket geçmişi yüklenemedi',
        variant: 'destructive',
      });
    } finally {
      setHistoryLoading(false);
    }
  }, [toast]);

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-6xl space-y-4 sm:space-y-5">
        <div className="admin-page-header">
          <div className="flex items-start gap-2.5">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="admin-page-title">Canlı Kullanıcılar</h1>
              <p className="admin-page-subtitle">
                {isHistoricalRange
                  ? `${activeRange.label} içinde aktif olan benzersiz kullanıcılar.`
                  : 'Sitede o an gezinen kullanıcıları admin olarak güvenli şekilde izleyin.'}
              </p>
            </div>
          </div>
        </div>

        <div className="admin-card flex flex-col gap-2 p-2 sm:flex-row sm:items-center sm:justify-between sm:p-2.5">
          <div className="inline-flex w-full overflow-x-auto rounded-xl border border-slate-700 bg-slate-950/40 p-1 sm:w-auto">
            {RANGE_OPTIONS.map((opt) => {
              const isActive = opt.key === activeRange.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    if (opt.key === 'now') next.delete('range');
                    else next.set('range', opt.key);
                    setSearchParams(next, { replace: true });
                  }}
                  className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none ${
                    isActive
                      ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-500/40'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => load({ silent: true })}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-900"
          >
            <RefreshCcw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Yenile
          </button>
        </div>

        <section className={`grid grid-cols-1 gap-2.5 ${isHistoricalRange ? '' : 'sm:grid-cols-2 md:grid-cols-3'}`}>
          <div className="admin-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">{sessionsLabel}</span>
              <Monitor className="h-4 w-4 text-slate-500" />
            </div>
            <div className="text-3xl font-black tracking-tight text-white tabular-nums">{filteredRows.length}</div>
          </div>
          {!isHistoricalRange ? (
            <>
              <div className="admin-card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Canlı</span>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="text-3xl font-black tracking-tight text-emerald-300 tabular-nums">{onlineCount}</div>
              </div>
              <div className="admin-card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Yenileme</span>
                  <Clock3 className="h-4 w-4 text-slate-500" />
                </div>
                <div className="text-3xl font-black tracking-tight text-white tabular-nums">10s</div>
              </div>
            </>
          ) : null}
        </section>

        {!isHistoricalRange && hottestPages.length > 0 ? (
          <section className="relative z-10 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {hottestPages.map((item, index) => {
              const intensity = index === 0 ? 'from-cyan-500/20 to-cyan-600/5 border-cyan-500/30' : index === 1 ? 'from-blue-500/16 to-blue-600/5 border-blue-500/25' : 'from-slate-500/14 to-slate-600/5 border-slate-500/20';
              return (
                <div
                  key={item.current_path}
                  className={`group relative z-10 hover:z-[130] rounded-2xl border bg-gradient-to-br ${intensity} p-4`}
                >
                  <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400">
                    {index === 0 ? 'En Yoğun Sayfa' : index === 1 ? 'İkinci Yoğunluk' : 'Üçüncü Yoğunluk'}
                  </div>
                  <div className="mt-2 truncate font-mono text-xs text-cyan-300">{item.current_path}</div>
                  <div className="mt-3 text-3xl font-black tabular-nums text-white">{item.active_users}</div>
                  <div className="text-xs text-slate-400">canlı kullanıcı</div>
                  <PageUsersHoverCard users={onlineUsersByPath[item.current_path] || []} />
                </div>
              );
            })}
          </section>
        ) : null}

        {!isHistoricalRange ? (
          <section className="admin-card relative z-0 overflow-visible p-3 sm:p-4">
            <div className="mb-3 flex items-center gap-2">
              <Layers3 className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-white">Sayfa Bazlı Canlı Yoğunluk</h2>
            </div>

            {loading ? (
              <div className="admin-empty-compact flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                Yükleniyor
              </div>
            ) : pageCounts.length === 0 ? (
              <div className="admin-empty-compact">Aktif sayfa yoğunluğu şu anda yok.</div>
            ) : (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {pageCounts.slice(0, 9).map((item) => (
                  <div key={item.current_path} className="group relative z-10 hover:z-[130] rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-3">
                    <div className="truncate font-mono text-xs text-cyan-300">{item.current_path}</div>
                    <div className="mt-2 text-2xl font-black tabular-nums text-white">{item.active_users}</div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500">canlı kullanıcı</div>
                    <PageUsersHoverCard users={onlineUsersByPath[item.current_path] || []} />
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        <section className="admin-card p-2.5 sm:p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">{listHeading}</h2>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                {isHistoricalRange
                  ? 'Sadece adminler görebilir. Seçili aralıkta sitede görülen benzersiz kullanıcılar.'
                  : 'Sadece adminler. Email ve sayfa bilgisi admin RPC’den gelir.'}
              </p>
            </div>
          </div>

          <div className="mb-2.5 grid grid-cols-1 gap-1.5 md:grid-cols-[minmax(0,1.6fr)_140px_200px_140px]">
            <label className="flex h-8 items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 text-xs text-slate-300">
              <Search className="h-3.5 w-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="İsim, email, sayfa, cihaz ara"
                className="w-full bg-transparent outline-none placeholder:text-slate-500"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-8 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 text-xs text-slate-300 outline-none"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="online">Sadece Canlı</option>
              <option value="stale">Pasif</option>
            </select>
            <select
              value={pathFilter}
              onChange={(event) => setPathFilter(event.target.value)}
              className="h-8 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 text-xs text-slate-300 outline-none"
            >
              <option value="all">Tüm Sayfalar</option>
              {pathOptions.map((path) => (
                <option key={path} value={path}>{path}</option>
              ))}
            </select>
            <select
              value={countryFilter}
              onChange={(event) => setCountryFilter(event.target.value)}
              className="h-8 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 text-xs text-slate-300 outline-none"
            >
              <option value="all">Tüm Ülkeler</option>
              {countryOptions.map((code) => (
                <option key={code} value={code}>{code === 'unknown' ? 'Bilinmiyor' : code}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="admin-empty-compact flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
              Yükleniyor
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="admin-empty-compact flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Filtrelere uyan kullanıcı görünmüyor.
            </div>
          ) : (
            <>
            <div className="space-y-2.5 md:hidden">
              {filteredRows.map((row) => (
                <button
                  key={row.actor_key || row.user_id}
                  type="button"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-3 text-left transition-colors hover:bg-slate-900/60"
                  onClick={() => openUserDetails(row)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">{row.display_name || (row.user_id ? 'İsimsiz Üye' : 'Misafir Ziyaretçi')}</div>
                      <div className="mt-1 break-all text-xs">
                        {row.user_id ? (
                          <span
                            role="link"
                            tabIndex={0}
                            onClick={(e) => { e.stopPropagation(); navigate(`/admin/uye/${row.user_id}`); }}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); navigate(`/admin/uye/${row.user_id}`); } }}
                            className="cursor-pointer text-cyan-400 underline-offset-2 hover:text-cyan-300 hover:underline"
                            title="Kullanıcı profilini aç"
                          >
                            {row.email}
                          </span>
                        ) : (
                          <span className="text-slate-400">{row.email || 'Misafir ziyaretçi'}</span>
                        )}
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-1 text-[11px] font-semibold ${row.is_online ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 bg-slate-800/80 text-slate-300'}`}>
                      {row.is_online ? 'Canlı' : 'Pasif'}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs text-slate-400">
                    <div className="font-mono text-cyan-300">{row.current_path || '/'}</div>
                    <div>{row.device_label || 'Bilinmiyor'} · {row.browser_label || 'Bilinmiyor'}</div>
                    <div>{row.country_name || row.country_code || 'Bilinmiyor'} · {formatSeen(row.seconds_since_seen)}</div>
                  </div>
                </button>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Kullanıcı</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Email</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Sayfa</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Cihaz</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Konum</th>
                    <th className="whitespace-nowrap px-2 py-1.5 text-right font-semibold">Oturum</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Durum</th>
                    <th className="whitespace-nowrap px-2 py-1.5 font-semibold">Son</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr
                      key={row.actor_key || row.user_id}
                      className="cursor-pointer border-b border-slate-900/80 text-slate-200 transition-colors hover:bg-slate-900/40"
                      onClick={() => openUserDetails(row)}
                    >
                      <td className="max-w-[140px] truncate px-2 py-1.5 font-medium text-white">
                        {row.display_name || (row.user_id ? 'İsimsiz Üye' : 'Misafir Ziyaretçi')}
                      </td>
                      <td className="max-w-[180px] truncate px-2 py-1.5 text-slate-300" title={row.email || ''}>
                        {row.user_id ? (
                          <Link
                            to={`/admin/uye/${row.user_id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-cyan-400 underline-offset-2 hover:text-cyan-300 hover:underline"
                          >
                            {row.email || '—'}
                          </Link>
                        ) : (
                          row.email || '—'
                        )}
                      </td>
                      <td className="max-w-[220px] px-2 py-1.5">
                        <div className="truncate font-mono text-[11px] text-cyan-300" title={row.current_path || '/'}>
                          {row.current_path || '/'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-slate-200">
                        {(row.device_label || '?')}<span className="text-slate-500"> · </span>{(row.browser_label || '?')}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-slate-200" title={row.ip_address_masked || ''}>
                        {row.country_name || row.country_code || 'Bilinmiyor'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold tabular-nums text-white">
                        {row.active_sessions ?? 0}
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5">
                        <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${row.is_online ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 bg-slate-800/80 text-slate-300'}`}>
                          {row.is_online ? 'Canlı' : 'Pasif'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-slate-400">{formatSeen(row.seconds_since_seen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </section>

        {selectedUser && drawerOpen ? (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => {
                setDrawerOpen(false);
                setSelectedUser(null);
                setHistoryRows([]);
              }}
            />
            <aside className="fixed right-0 top-0 z-50 flex h-screen w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl shadow-black/50">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <PanelRightOpen className="h-4 w-4 text-cyan-300" />
                    <h2 className="text-sm font-semibold text-white">Kullanıcı Detayı</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {selectedUser.display_name} · {selectedUser.email || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setSelectedUser(null);
                    setHistoryRows([]);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
                  aria-label="Detayı kapat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Canlı Sayfa</div>
                    <div className="mt-2 break-all font-mono text-xs text-cyan-300">{selectedUser.current_path || '/'}</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Oturum</div>
                    <div className="mt-2 text-2xl font-black tabular-nums text-white">{selectedUser.active_sessions ?? 0}</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Konum</div>
                    <div className="mt-2 text-sm text-white">{selectedUser.country_name || selectedUser.country_code || 'Bilinmiyor'}</div>
                    <div className="mt-1 text-xs text-slate-500">{selectedUser.ip_address_masked || 'IP yok'}</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Cihaz</div>
                    <div className="mt-2 text-sm text-white">{selectedUser.device_label || 'Bilinmiyor'} · {selectedUser.browser_label || 'Bilinmiyor'}</div>
                    <div className="mt-1 text-xs text-slate-500">{selectedUser.client_locale || '—'} · {selectedUser.client_timezone || '—'}</div>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-3 flex items-center gap-2">
                    <History className="h-4 w-4 text-cyan-300" />
                    <div className="text-sm font-semibold text-white">Son 15 Dakikalık Hareket Geçmişi</div>
                  </div>
                  {historyLoading ? (
                    <div className="admin-empty-compact flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                      Yükleniyor
                    </div>
                  ) : historyRows.length === 0 ? (
                    <div className="admin-empty-compact">Bu kullanıcı için son 15 dakikada kayıtlı hareket yok.</div>
                  ) : (
                    <div className="space-y-2">
                      {historyRows.map((item, index) => (
                        <div key={`${item.current_path}-${item.last_seen_at}-${index}`} className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-3">
                          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                            <div className="min-w-0">
                              <div className="font-mono text-xs text-cyan-300">{item.current_path || '/'}</div>
                              {item.page_title ? <div className="mt-1 text-sm text-white">{item.page_title}</div> : null}
                              <div className="mt-2 text-xs text-slate-500">
                                {(item.device_label || 'Bilinmiyor')} · {(item.browser_label || 'Bilinmiyor')} · {(item.country_name || 'Bilinmiyor')}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="text-sm font-medium text-white">{formatSeen(item.seconds_since_seen)}</div>
                              <div className="mt-1 text-xs text-slate-500">{item.ip_address_masked || 'IP yok'}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </>
        ) : null}
      </div>
    </main>
  );
}
