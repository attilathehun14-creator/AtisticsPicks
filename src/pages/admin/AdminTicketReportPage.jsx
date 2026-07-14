import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { BarChart2, AlertTriangle, Loader, Ticket, Unlock, Shield, User, RefreshCw, Search, X, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const LoadingSpinner = () => (
  <div className="admin-empty-state flex justify-center items-center h-40">
    <Loader className="w-8 h-8 text-blue-400 animate-spin" />
  </div>
);

const ErrorMessage = ({ message }) => (
  <Card className="border-red-500/30 bg-red-900/10">
    <CardContent className="p-6 text-center text-red-400 flex items-center justify-center">
      <AlertTriangle className="h-6 w-6 mr-2" /><p>{message}</p>
    </CardContent>
  </Card>
);

const StatCard = ({ title, value, icon: Icon }) => (
  <Card className="bg-slate-800/50 border-slate-700/50">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-slate-400">{title}</CardTitle>
      <Icon className="h-4 w-4 text-slate-500" />
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold text-white">{value}</div>
    </CardContent>
  </Card>
);

const TABS = [
  { id: 'summary', label: 'Özet Rapor',            icon: BarChart2 },
  { id: 'admin',   label: 'Admin İşlemleri',        icon: Shield    },
  { id: 'user',    label: 'Kullanıcı Kullanımları', icon: User      },
  { id: 'history', label: 'Kullanıcı Geçmişi',      icon: Search    },
];

const RANGES = [
  { label: 'Son 30 Gün',  days: 30  },
  { label: 'Son 90 Gün',  days: 90  },
  { label: 'Son 180 Gün', days: 180 },
  { label: 'Özel Tarih',  days: 0   },
];

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function formatDate(str) {
  return new Date(str).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function AdminTicketReportPage() {
  const [activeTab, setActiveTab] = useState('summary');

  // Range filter — default son 30 gün
  const [rangeDays, setRangeDays]     = useState(30);
  const [customDate, setCustomDate]   = useState(today()); // used when rangeDays === 0

  // Summary tab (still uses single date for get_daily_ticket_report)
  const [reportData, setReportData]   = useState([]);
  const [loadingSum, setLoadingSum]   = useState(true);
  const [errorSum, setErrorSum]       = useState(null);

  // Admin tab - transactions
  const [adminRows, setAdminRows]           = useState([]);
  const [loadingAdm, setLoadingAdm]         = useState(false);
  const [errorAdm, setErrorAdm]             = useState(null);

  // Admin tab - unlocks
  const [adminUnlocks, setAdminUnlocks]     = useState([]);
  const [loadingUnlocks, setLoadingUnlocks] = useState(false);
  const [errorUnlocks, setErrorUnlocks]     = useState(null);

  // User tab
  const [userRows, setUserRows]   = useState([]);
  const [loadingUsr, setLoadingUsr] = useState(false);
  const [errorUsr, setErrorUsr]   = useState(null);

  // History tab
  const [historySearch, setHistorySearch]     = useState('');
  const [historySuggestions, setHistorySuggestions] = useState([]);
  const [loadingHistSug, setLoadingHistSug]   = useState(false);
  const [selectedHistUser, setSelectedHistUser] = useState(null);
  const [historyRows, setHistoryRows]         = useState([]);
  const [loadingHistory, setLoadingHistory]   = useState(false);
  const [errorHistory, setErrorHistory]       = useState(null);

  // Derive start/end from range
  const startDate = rangeDays > 0 ? daysAgo(rangeDays) : customDate;
  const endDate   = today();

  // Summary still uses single-date RPC with today's date as default
  const summaryDate = rangeDays > 0 ? today() : customDate;

  // ── Fetchers ────────────────────────────────────────────────
  const fetchSummary = useCallback(async (date) => {
    setLoadingSum(true); setErrorSum(null);
    try {
      const { data, error } = await supabase.rpc('get_daily_ticket_report', { p_report_date: date });
      if (error) throw error;
      setReportData(data || []);
    } catch {
      setErrorSum('Rapor verileri yüklenirken hata oluştu.');
    } finally {
      setLoadingSum(false);
    }
  }, []);

  const fetchAdminTx = useCallback(async (start, end) => {
    setLoadingAdm(true); setErrorAdm(null);
    setLoadingUnlocks(true); setErrorUnlocks(null);
    try {
      const [txRes, ulRes] = await Promise.all([
        supabase.rpc('admin_get_ticket_transactions_by_range', { p_start: start, p_end: end }),
        supabase.rpc('admin_get_admin_unlock_usage_by_range',  { p_start: start, p_end: end }),
      ]);
      if (txRes.error) throw txRes.error;
      if (ulRes.error) setErrorUnlocks('Açma işlemleri yüklenemedi: ' + ulRes.error.message);
      setAdminRows(txRes.data || []);
      setAdminUnlocks(ulRes.data || []);
    } catch (e) {
      setErrorAdm('Admin işlemleri yüklenemedi: ' + e.message);
    } finally {
      setLoadingAdm(false);
      setLoadingUnlocks(false);
    }
  }, []);

  const fetchUserUsage = useCallback(async (start, end) => {
    setLoadingUsr(true); setErrorUsr(null);
    try {
      const { data, error } = await supabase.rpc('admin_get_user_ticket_usage_by_range', { p_start: start, p_end: end });
      if (error) throw error;
      setUserRows(data || []);
    } catch (e) {
      setErrorUsr('Kullanıcı kullanım verileri yüklenemedi: ' + e.message);
    } finally {
      setLoadingUsr(false);
    }
  }, []);

  // ── History tab fetchers ─────────────────────────────────────
  const fetchHistorySuggestions = useCallback(async (q) => {
    if (!q || q.trim().length < 2) { setHistorySuggestions([]); return; }
    setLoadingHistSug(true);
    try {
      const { data } = await supabase.rpc('admin_find_user_by_name_or_email', { p_search: q.trim() });
      setHistorySuggestions(data || []);
    } finally {
      setLoadingHistSug(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => fetchHistorySuggestions(historySearch), 300);
    return () => clearTimeout(t);
  }, [historySearch, fetchHistorySuggestions]);

  const fetchUserHistory = useCallback(async (userId) => {
    setLoadingHistory(true); setErrorHistory(null);
    try {
      const { data, error } = await supabase.rpc('admin_get_user_full_history', { p_user_id: userId });
      if (error) throw error;
      setHistoryRows(data || []);
    } catch (e) {
      setErrorHistory('Geçmiş yüklenemedi: ' + e.message);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const selectHistoryUser = (u) => {
    setSelectedHistUser(u);
    setHistorySearch(u.name ? `${u.name} (${u.email})` : u.email);
    setHistorySuggestions([]);
    fetchUserHistory(u.id);
  };

  // ── Effects ──────────────────────────────────────────────────
  useEffect(() => { fetchSummary(summaryDate); }, [summaryDate, fetchSummary]);
  useEffect(() => { if (activeTab === 'admin') fetchAdminTx(startDate, endDate); }, [activeTab, startDate, endDate, fetchAdminTx]);
  useEffect(() => { if (activeTab === 'user')  fetchUserUsage(startDate, endDate); }, [activeTab, startDate, endDate, fetchUserUsage]);

  const handleRefresh = () => {
    if (activeTab === 'summary') fetchSummary(summaryDate);
    if (activeTab === 'admin')   fetchAdminTx(startDate, endDate);
    if (activeTab === 'user')    fetchUserUsage(startDate, endDate);
    if (activeTab === 'history' && selectedHistUser) fetchUserHistory(selectedHistUser.id);
  };

  const totalTickets = useMemo(
    () => reportData.reduce((a, i) => a + (i.total_tickets_spent || 0), 0),
    [reportData]
  );
  const totalUnlocks = useMemo(
    () => reportData.reduce((a, i) => a + (i.unlock_count || 0), 0),
    [reportData]
  );
  const adminAddedTickets = useMemo(
    () => adminRows.filter(r => r.operation === 'add').reduce((a, r) => a + (r.amount || 0), 0),
    [adminRows]
  );
  const adminUnlockTicketTotal = useMemo(
    () => adminUnlocks.reduce((a, r) => a + Number(r.ticket_cost || 0), 0),
    [adminUnlocks]
  );
  const userTicketTotal = useMemo(
    () => userRows.reduce((a, r) => a + Number(r.ticket_cost || 0), 0),
    [userRows]
  );
  const historyAddedTotal = useMemo(
    () => historyRows.filter(r => r.event_type === 'ticket_add').reduce((a, r) => a + (r.amount || 0), 0),
    [historyRows]
  );
  const historySpentTotal = useMemo(
    () => historyRows
      .filter(r => r.event_type === 'ticket_spent' || r.event_type === 'match_unlocked')
      .reduce((a, r) => a + (r.amount || 0), 0),
    [historyRows]
  );

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-6xl space-y-6">

        <div className="admin-page-header">
          <div className="flex items-center gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Ticket Raporları</h1>
            <p className="admin-page-subtitle">Ticket harcama, açma ve kullanıcı geçmişini filtreleyerek inceleyin.</p>
          </div>
          </div>
        </div>

        {/* Filter bar */}
        <Card className="admin-card p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-2">
            {RANGES.map(({ label, days }) => (
              <button
                key={days}
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
                  rangeDays === days
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-950/60 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            {rangeDays === 0 && (
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="admin-select w-auto"
              />
            )}
            </div>
            <button
              onClick={handleRefresh}
              className="admin-secondary-button lg:ml-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Yenile
            </button>
          </div>
          {rangeDays > 0 && (
            <p className="text-xs text-slate-500 mt-2">{startDate} — {endDate}</p>
          )}
        </Card>

        {/* Tab bar */}
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-1 sm:flex">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-medium transition-all ${
                activeTab === id ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* ── Summary Tab ── */}
        {activeTab === 'summary' && (
          <>
            {loadingSum ? <LoadingSpinner /> : errorSum ? <ErrorMessage message={errorSum} /> : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <StatCard title="Toplam Harcanan Ticket" value={totalTickets} icon={Ticket} />
                  <StatCard title="Toplam Analiz Açma"     value={totalUnlocks} icon={Unlock} />
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>İçerik Türü</th>
                        <th>Harcanan Ticket</th>
                        <th>Açılma Sayısı</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.length > 0 ? reportData.map((item, i) => (
                        <tr key={i}>
                          <td className="font-medium capitalize text-white">{item.analysis_type.replace(/_/g, ' ')}</td>
                          <td>{item.total_tickets_spent}</td>
                          <td>{item.unlock_count}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="3" className="p-4 text-center text-slate-400 text-sm">Seçili tarih için veri bulunamadı.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}

        {/* ── Admin Tab ── */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            {/* Ticket add/remove */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-yellow-400" /> Ticket Ekleme / Silme İşlemleri
              </h3>
              {loadingAdm ? <LoadingSpinner /> : errorAdm ? <ErrorMessage message={errorAdm} /> : (
                <>
                  <div className="grid gap-4 md:grid-cols-2 mb-3">
                    <StatCard title="Toplam İşlem" value={adminRows.length} icon={Shield} />
                    <StatCard
                      title="Toplam Eklenen Ticket"
                      value={adminAddedTickets}
                      icon={Ticket}
                    />
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr className="bg-slate-800 border-b border-slate-700">
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Tarih / Saat</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Admin Email</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Hedef Kullanıcı</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">İşlem</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Miktar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50">
                        {adminRows.length > 0 ? adminRows.map((row, i) => (
                          <tr key={i} className="hover:bg-slate-800/50">
                            <td className="p-3 text-xs text-slate-400 whitespace-nowrap">{formatDate(row.created_at)}</td>
                            <td className="p-3 text-sm text-yellow-300 whitespace-nowrap">{row.admin_email || '—'}</td>
                            <td className="p-3 text-sm text-slate-300 whitespace-nowrap">{row.target_user_email || '—'}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                                row.operation === 'add' ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'
                              }`}>
                                {row.operation === 'add' ? '+ Eklendi' : '− Silindi'}
                              </span>
                            </td>
                            <td className={`p-3 text-sm font-bold whitespace-nowrap ${row.operation === 'add' ? 'text-green-400' : 'text-red-400'}`}>
                              {row.operation === 'add' ? '+' : '−'}{row.amount}
                            </td>
                          </tr>
                        )) : (
                          <tr><td colSpan="5" className="p-4 text-center text-slate-400 text-sm">Seçili aralıkta admin ticket işlemi bulunamadı.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Admin unlock actions */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Unlock className="h-3.5 w-3.5 text-orange-400" /> Adminlerin Açtığı Maçlar
              </h3>
              {loadingUnlocks ? <LoadingSpinner /> : errorUnlocks ? <ErrorMessage message={errorUnlocks} /> : (
                <>
                  <div className="grid gap-4 md:grid-cols-2 mb-3">
                    <StatCard title="Toplam Açma" value={adminUnlocks.length} icon={Unlock} />
                    <StatCard
                      title="Toplam Harcanan Ticket"
                      value={adminUnlockTicketTotal}
                      icon={Ticket}
                    />
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr className="bg-slate-800 border-b border-slate-700">
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Tarih / Saat</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Admin Email</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">İçerik Türü</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Harcanan Ticket</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50">
                        {adminUnlocks.length > 0 ? adminUnlocks.map((row, i) => (
                          <tr key={i} className="hover:bg-slate-800/50">
                            <td className="p-3 text-xs text-slate-400 whitespace-nowrap">{formatDate(row.created_at)}</td>
                            <td className="p-3 text-sm text-yellow-300 whitespace-nowrap">{row.admin_email || '—'}</td>
                            <td className="p-3 text-sm text-white capitalize whitespace-nowrap">{(row.analysis_type || '').replace(/_/g, ' ')}</td>
                            <td className="p-3 text-sm font-bold text-orange-400 whitespace-nowrap">{row.ticket_cost}</td>
                          </tr>
                        )) : (
                          <tr><td colSpan="4" className="p-4 text-center text-slate-400 text-sm">Seçili aralıkta admin açma işlemi bulunamadı.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── User Tab ── */}
        {activeTab === 'user' && (
          <>
            {loadingUsr ? <LoadingSpinner /> : errorUsr ? <ErrorMessage message={errorUsr} /> : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <StatCard title="Toplam Açma İşlemi" value={userRows.length} icon={User} />
                  <StatCard
                    title="Toplam Harcanan Ticket"
                    value={userTicketTotal}
                    icon={Ticket}
                  />
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr className="bg-slate-800 border-b border-slate-700">
                        <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Tarih / Saat</th>
                        <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Kullanıcı Email</th>
                        <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">İçerik Türü</th>
                        <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Harcanan Ticket</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/50">
                      {userRows.length > 0 ? userRows.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-800/50">
                          <td className="p-3 text-xs text-slate-400 whitespace-nowrap">{formatDate(row.created_at)}</td>
                          <td className="p-3 text-sm text-blue-300 whitespace-nowrap">{row.user_email || '—'}</td>
                          <td className="p-3 text-sm text-white capitalize whitespace-nowrap">{(row.analysis_type || '').replace(/_/g, ' ')}</td>
                          <td className="p-3 text-sm font-bold text-orange-400 whitespace-nowrap">{row.ticket_cost}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan="4" className="p-4 text-center text-slate-400 text-sm">Seçili aralıkta kullanıcı kullanımı bulunamadı.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}

        {/* ── History Tab ── */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {/* User search */}
            <div className="relative">
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 focus-within:border-blue-500/60 transition-colors">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => { setHistorySearch(e.target.value); setSelectedHistUser(null); setHistoryRows([]); }}
                  placeholder="İsim veya e-posta ile kullanıcı ara..."
                  className="flex-1 bg-transparent text-white text-sm outline-none placeholder:text-slate-500"
                />
                {loadingHistSug && <Loader className="w-4 h-4 text-slate-400 animate-spin shrink-0" />}
                {selectedHistUser && (
                  <button onClick={() => { setHistorySearch(''); setSelectedHistUser(null); setHistoryRows([]); }}>
                    <X className="w-4 h-4 text-slate-400 hover:text-white" />
                  </button>
                )}
              </div>
              {historySuggestions.length > 0 && !selectedHistUser && (
                <div className="absolute z-20 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
                  {historySuggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => selectHistoryUser(u)}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 transition-colors text-left"
                    >
                      <div>
                        <p className="text-sm text-white">{u.name || '—'}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-green-400 font-semibold">{u.tickets} ticket</span>
                        {u.role === 'admin' && <span className="text-[10px] text-yellow-400 border border-yellow-500/40 px-1.5 py-0.5 rounded">admin</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selected user info */}
            {selectedHistUser && (
              <div className="flex items-center justify-between bg-slate-900 border border-slate-700 rounded-lg px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">{selectedHistUser.name || '—'}</p>
                  <p className="text-xs text-slate-400">{selectedHistUser.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-green-400 font-bold text-sm">
                    <Ticket className="h-4 w-4" />{selectedHistUser.tickets ?? 0} ticket
                  </span>
                  {selectedHistUser.role === 'admin' && <span className="text-[10px] text-yellow-400 border border-yellow-500/40 px-1.5 py-0.5 rounded">admin</span>}
                </div>
              </div>
            )}

            {/* History table */}
            {selectedHistUser && (
              loadingHistory ? <LoadingSpinner /> : errorHistory ? <ErrorMessage message={errorHistory} /> : (
                <>
                  <div className="grid gap-4 md:grid-cols-3">
                    <StatCard title="Toplam İşlem" value={historyRows.length} icon={BarChart2} />
                    <StatCard
                      title="Toplam Yüklenen"
                      value={historyAddedTotal}
                      icon={Ticket}
                    />
                    <StatCard
                      title="Toplam Harcanan"
                      value={historySpentTotal}
                      icon={Unlock}
                    />
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr className="bg-slate-800 border-b border-slate-700">
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Tarih / Saat</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">İşlem</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Detay</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">Miktar</th>
                          <th className="p-3 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">İşlemi Yapan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50">
                        {historyRows.length > 0 ? historyRows.map((row, i) => {
                          const typeConfig = {
                            ticket_add:     { label: 'Ticket Yüklendi',  cls: 'bg-green-500/15 text-green-400'  },
                            ticket_remove:  { label: 'Ticket Silindi',   cls: 'bg-red-500/15 text-red-400'      },
                            ticket_spent:   { label: 'Ticket Harcandı',  cls: 'bg-orange-500/15 text-orange-400'},
                            match_unlocked: { label: 'Maç Açıldı',       cls: 'bg-blue-500/15 text-blue-400'   },
                          }[row.event_type] || { label: row.event_type, cls: 'bg-slate-700 text-slate-300' };
                          return (
                            <tr key={i} className="hover:bg-slate-800/50">
                              <td className="p-3 text-xs text-slate-400 whitespace-nowrap">{formatDate(row.event_time)}</td>
                              <td className="p-3 whitespace-nowrap">
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${typeConfig.cls}`}>{typeConfig.label}</span>
                              </td>
                              <td className="p-3 text-sm text-slate-300 capitalize">{row.description}</td>
                              <td className={`p-3 text-sm font-bold whitespace-nowrap ${
                                row.event_type === 'ticket_add' ? 'text-green-400' :
                                row.event_type === 'ticket_remove' ? 'text-red-400' : 'text-orange-400'
                              }`}>
                                {row.event_type === 'ticket_add' ? '+' : '-'}{row.amount}
                              </td>
                              <td className="p-3 text-xs text-slate-400 whitespace-nowrap">{row.actor_email || '—'}</td>
                            </tr>
                          );
                        }) : (
                          <tr><td colSpan="5" className="p-4 text-center text-slate-400 text-sm">Bu kullanıcıya ait kayıt bulunamadı.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            )}

            {!selectedHistUser && !loadingHistSug && historySearch.length < 2 && (
              <div className="text-center py-12 text-slate-500 text-sm">
                Kullanıcı geçmişini görüntülemek için yukarıdan arama yapın.
              </div>
            )}
          </div>
        )}

      </div>
    </main>
  );
}
