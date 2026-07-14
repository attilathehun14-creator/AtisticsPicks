import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Mail, Ticket, Loader2, CheckCircle2, AlertTriangle, Hash, MinusCircle, PlusCircle, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabaseClient';

const PACKAGES = [
  { label: 'Mini Paket',   tickets: 3,  price: '119,00 TL' },
  { label: 'Başlangıç',    tickets: 5,  price: '199,00 TL' },
  { label: 'Pro Paket',    tickets: 10, price: '399,00 TL' },
  { label: 'Uzman Paket',  tickets: 25, price: '899,00 TL', originalPrice: '999,00 TL' },
  { label: 'Efsane Paket', tickets: 50, price: '1.599,00 TL', originalPrice: '1.999,00 TL' },
];

const RANGES = [
  { label: 'Son 30 Gün',  days: 30  },
  { label: 'Son 90 Gün',  days: 90  },
  { label: 'Son 180 Gün', days: 180 },
];

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function TransactionRow({ tx }) {
  const isAdd = tx.operation === 'add';
  const date = new Date(tx.created_at);
  const dateStr = date.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="flex items-center justify-between gap-4 py-3.5 border-b border-slate-800 last:border-0">
      <div className="flex min-w-0 items-center gap-3">
        <div className={`p-2 rounded-xl shrink-0 ${isAdd ? 'bg-green-500/15' : 'bg-red-500/15'}`}>
          {isAdd
            ? <PlusCircle className="h-3.5 w-3.5 text-green-400" />
            : <MinusCircle className="h-3.5 w-3.5 text-red-400" />}
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <p className="text-xs text-slate-300 truncate">{tx.admin_email}</p>
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${isAdd ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
              {isAdd ? 'Ticket Eklendi' : 'Ticket Silindi'}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Clock className="h-3 w-3" />
            {dateStr} {timeStr}
          </div>
        </div>
      </div>
      <span className={`font-bold text-sm shrink-0 tabular-nums ${isAdd ? 'text-green-400' : 'text-red-400'}`}>
        {isAdd ? '+' : '-'}{tx.amount}
      </span>
    </div>
  );
}

export default function AdminTicketIslemleriPage() {
  const [email, setEmail]           = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSug, setLoadingSug] = useState(false);
  const [showSug, setShowSug]       = useState(false);
  const sugRef                       = useRef(null);

  const [foundUser, setFoundUser]   = useState(null);
  const [searching, setSearching]   = useState(false);
  const [searchError, setSearchError] = useState('');

  const [mode, setMode]             = useState('add');
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [manualCount, setManualCount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [submitError, setSubmitError] = useState('');

  const [transactions, setTransactions] = useState([]);
  const [loadingTx, setLoadingTx]   = useState(false);
  const [rangeDays, setRangeDays]   = useState(30);

  const ticketAmount = selectedPkg !== null
    ? PACKAGES[selectedPkg].tickets
    : (parseInt(manualCount, 10) || 0);

  // ── Email / name autocomplete ───────────────────────────────
  const fetchSuggestions = useCallback(async (q) => {
    if (!q || q.trim().length < 2) { setSuggestions([]); return; }
    setLoadingSug(true);
    try {
      const { data } = await supabase.rpc('admin_find_user_by_name_or_email', { p_search: q.trim() });
      setSuggestions(data || []);
    } finally {
      setLoadingSug(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => fetchSuggestions(email), 300);
    return () => clearTimeout(t);
  }, [email, fetchSuggestions]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => { if (sugRef.current && !sugRef.current.contains(e.target)) setShowSug(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectSuggestion = (u) => {
    setEmail(u.email);
    setSuggestions([]);
    setShowSug(false);
  };

  // ── Transactions ───────────────────────────────────────────
  const fetchTransactionsByUser = useCallback(async (userId, days) => {
    setLoadingTx(true);
    try {
      const { data, error } = await supabase.rpc('admin_get_user_ticket_transactions', {
        p_target_id: userId,
        p_start:     daysAgo(days),
        p_end:       today(),
      });
      if (error) throw error;
      setTransactions(data || []);
    } catch {
      // fallback to original RPC
      const { data } = await supabase.rpc('admin_get_ticket_transactions', { target_id: userId });
      setTransactions(data || []);
    } finally {
      setLoadingTx(false);
    }
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setFoundUser(null);
    setSearchError('');
    setSuccessMsg('');
    setSubmitError('');
    setSelectedPkg(null);
    setManualCount('');
    setTransactions([]);
    setShowSug(false);
    setSearching(true);
    try {
      const { data, error } = await supabase
        .rpc('admin_find_user_by_name_or_email', { p_search: email.trim() });
      if (error || !data || data.length === 0) {
        setSearchError('Bu isim veya e-posta ile kayıtlı kullanıcı bulunamadı.');
      } else if (data.length === 1) {
        setFoundUser(data[0]);
        fetchTransactionsByUser(data[0].id, rangeDays);
      } else {
        // Birden fazla sonuç — dropdown'dan seçilmesini bekle
        setSuggestions(data);
        setShowSug(true);
        setSearchError('Birden fazla sonuç bulundu, listeden seçin.');
      }
    } catch {
      setSearchError('Arama sırasında hata oluştu.');
    } finally {
      setSearching(false);
    }
  };

  // Refetch when range changes
  useEffect(() => {
    if (foundUser) fetchTransactionsByUser(foundUser.id, rangeDays);
  }, [rangeDays, foundUser, fetchTransactionsByUser]);

  const handleSubmit = async () => {
    if (!foundUser || ticketAmount <= 0) return;
    setSubmitting(true);
    setSubmitError('');
    setSuccessMsg('');
    try {
      const fn = mode === 'add' ? 'admin_add_tickets' : 'admin_remove_tickets';
      const { error } = await supabase.rpc(fn, { target_id: foundUser.id, amount: ticketAmount });
      if (error) throw error;

      let notifErr = null;
      if (mode === 'add') {
        const { error: nErr } = await supabase.from('notifications').insert({
          user_id: foundUser.id,
          title: 'Ticket Yüklendi',
          message: `Hesabınıza ${ticketAmount} ticket yüklendi.`,
          is_read: false,
        });
        notifErr = nErr;
      }

      const newBalance = mode === 'add'
        ? (foundUser.tickets || 0) + ticketAmount
        : Math.max(0, (foundUser.tickets || 0) - ticketAmount);
      setFoundUser(prev => ({ ...prev, tickets: newBalance }));
      setSuccessMsg(
        (mode === 'add'
          ? `${ticketAmount} ticket eklendi. Yeni bakiye: ${newBalance}`
          : `${ticketAmount} ticket silindi. Yeni bakiye: ${newBalance}`)
        + (mode === 'add' && notifErr ? ' (Bildirim gönderilemedi.)' : '')
      );
      setSelectedPkg(null);
      setManualCount('');
      fetchTransactionsByUser(foundUser.id, rangeDays);
    } catch {
      setSubmitError('İşlem sırasında hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-4xl space-y-6">

        {/* Header */}
        <div className="admin-page-header">
          <div className="flex items-center gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Ticket İşlemleri</h1>
            <p className="admin-page-subtitle">Kullanıcı arayın, paket veya manuel miktar seçin ve ticket bakiyesini yönetin.</p>
          </div>
          </div>
        </div>

        {/* User search */}
        <div className="admin-card p-5 sm:p-6 space-y-4">
          <h2 className="admin-section-title">Kullanıcı Ara</h2>
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1" ref={sugRef}>
              <Mail className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground z-10" />
              <Input
                type="text"
                placeholder="İsim veya e-posta adresi"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setShowSug(true); }}
                onFocus={() => setShowSug(true)}
                className="admin-input pl-10"
                disabled={searching}
                autoComplete="off"
              />
              {loadingSug && (
                <Loader2 className="absolute right-3 top-3.5 h-4 w-4 text-slate-400 animate-spin" />
              )}
              {showSug && suggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
                  {suggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => selectSuggestion(u)}
                      className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 transition-colors text-left"
                    >
                      <div>
                        <p className="text-sm text-white">{u.name || '—'}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                      {u.role === 'admin' && (
                        <span className="text-[10px] text-yellow-400 border border-yellow-500/40 px-1.5 py-0.5 rounded shrink-0">admin</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={searching || !email}
              className="admin-primary-button sm:w-auto"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Ara'}
            </button>
          </form>

          {searchError && (
            <div className="admin-alert-error">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {searchError}
            </div>
          )}

          {foundUser && (
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/70 bg-slate-950/45 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-white">{foundUser.name || '—'}</p>
                <p className="text-xs text-slate-400">{foundUser.email}</p>
              </div>
              <div className="flex items-center gap-1.5 text-green-400 font-bold">
                <Ticket className="h-4 w-4" />
                <span>{foundUser.tickets ?? 0} ticket</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        {foundUser && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">

            {/* Mode toggle */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => { setMode('add'); setSelectedPkg(null); setManualCount(''); setSuccessMsg(''); setSubmitError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                  mode === 'add'
                    ? 'bg-green-500/15 border-green-500 text-green-400'
                    : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
              >
                <PlusCircle className="h-4 w-4" /> Ticket Yükle
              </button>
              <button
                type="button"
                onClick={() => { setMode('remove'); setSelectedPkg(null); setManualCount(''); setSuccessMsg(''); setSubmitError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                  mode === 'remove'
                    ? 'bg-red-500/15 border-red-500 text-red-400'
                    : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
              >
                <MinusCircle className="h-4 w-4" /> Ticket Sil
              </button>
            </div>

            <div className="admin-card p-5 sm:p-6 space-y-5">

              {/* Packages — only for add mode */}
              {mode === 'add' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PACKAGES.map((pkg, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => { setSelectedPkg(i); setManualCount(''); }}
                      className={`text-left rounded-2xl border px-4 py-4 transition-all ${
                        selectedPkg === i
                          ? 'border-green-500 bg-green-500/10'
                          : 'border-slate-700 bg-slate-950/45 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold text-white">{pkg.label}</span>
                        <span className="flex items-center gap-1 text-green-400 font-bold text-sm">
                          <Ticket className="h-3.5 w-3.5" />{pkg.tickets}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {pkg.originalPrice && (
                          <span className="line-through text-slate-600 mr-1">{pkg.originalPrice}</span>
                        )}
                        <span className={pkg.originalPrice ? 'text-yellow-400 font-semibold' : ''}>{pkg.price}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Manual */}
              <div className={`rounded-2xl border px-4 py-4 transition-all ${
                selectedPkg === null && manualCount
                  ? mode === 'add' ? 'border-green-500 bg-green-500/10' : 'border-red-500 bg-red-500/10'
                  : 'border-slate-700 bg-slate-950/45'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  <Hash className="h-4 w-4 text-slate-400" />
                  <span className="text-sm font-semibold text-white">Manuel Miktar</span>
                </div>
                <Input
                  type="number"
                  min="1"
                  placeholder="Ticket sayısı girin"
                  value={manualCount}
                  onChange={(e) => { setManualCount(e.target.value); setSelectedPkg(null); }}
                  className="admin-input bg-slate-900"
                />
              </div>

              {/* Feedback */}
              <AnimatePresence>
                {successMsg && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="admin-alert-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />{successMsg}
                  </motion.div>
                )}
                {submitError && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="admin-alert-error">
                    <AlertTriangle className="h-4 w-4 shrink-0" />{submitError}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit */}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || ticketAmount <= 0}
                className={`w-full min-h-11 transition-all text-white font-semibold rounded-xl text-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                  mode === 'add'
                    ? 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700'
                    : 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700'
                }`}
              >
                {submitting ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />İşleniyor...</>
                ) : mode === 'add' ? (
                  <><PlusCircle className="h-4 w-4" />{ticketAmount > 0 ? `${ticketAmount} Ticket Yükle` : 'Paket veya miktar seç'}</>
                ) : (
                  <><MinusCircle className="h-4 w-4" />{ticketAmount > 0 ? `${ticketAmount} Ticket Sil` : 'Miktar girin'}</>
                )}
              </button>
            </div>

            {/* Transaction history */}
            <div className="admin-card p-5 sm:p-6">
              <div className="flex flex-col justify-between mb-4 gap-3 sm:flex-row sm:items-center">
                <h2 className="admin-section-title">Son İşlemler</h2>
                <div className="flex flex-wrap gap-2">
                  {RANGES.map(({ label, days }) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setRangeDays(days)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all border ${
                        rangeDays === days
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-950/60 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {loadingTx ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                </div>
              ) : transactions.length === 0 ? (
                <div className="admin-empty-state">Seçili aralıkta işlem yok.</div>
              ) : (
                transactions.map((tx, i) => <TransactionRow key={i} tx={tx} />)
              )}
            </div>

          </motion.div>
        )}
      </div>
    </main>
  );
}
