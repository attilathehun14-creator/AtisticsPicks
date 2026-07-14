/**
 * UserProfilePage — Route: /profil (ProtectedRoute)
 * Shows logged-in user's profile data fetched live from Supabase.
 * Also displayed when a non-admin tries to reach /admin.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Mail, Ticket, Shield, Calendar, Unlock,
  Star, ArrowRight, Loader2, AlertTriangle, KeyRound, X, ChevronDown,
  TrendingUp, Clock, BadgeCheck,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';

// ─── Animations ───────────────────────────────────────────────────────────────
const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };
const itemVariants = { hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4 } } };

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, color, sub, onClick }) {
  return (
    <Card
      onClick={onClick}
      className={`bg-gradient-to-br ${color} border border-slate-700/50 ${onClick ? 'cursor-pointer hover:border-slate-500/60 transition-colors' : ''}`}
    >
      <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
        <CardTitle className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</CardTitle>
        <Icon className="h-4 w-4 text-slate-500" />
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <div className="text-2xl font-extrabold text-white tabular-nums">{value ?? '—'}</div>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-slate-800/60 last:border-0">
      <div className="p-2 rounded-lg bg-slate-800/60">
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-0.5">{label}</p>
        <p className="text-sm text-white font-medium truncate">{value || '—'}</p>
      </div>
    </div>
  );
}

// ─── Role Badge ───────────────────────────────────────────────────────────────
function RoleBadge({ role }) {
  if (role === 'admin') return <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30 text-xs">Admin</Badge>;
  if (role === 'premium') return <Badge className="bg-yellow-500/20 text-yellow-300 border-yellow-500/30 text-xs">Premium</Badge>;
  return <Badge className="bg-slate-700/60 text-slate-300 border-slate-600/50 text-xs">Üye</Badge>;
}

const getMatchNumericId = (analysisId) => {
  const tail = String(analysisId || '').split('_').pop();
  const parsed = parseInt(tail, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const formatResultStatus = (status) => {
  if (!status) return 'Bekleniyor/Bilinmiyor';
  return status;
};

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function UserProfilePage() {
  const { user, profile: authProfile, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [unlockCount, setUnlockCount] = useState(null);
  const [unlockHistory, setUnlockHistory] = useState([]);
  const [ticketTransactions, setTicketTransactions] = useState([]);
  const [expandedUnlockId, setExpandedUnlockId] = useState(null);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [showUnlocksModal, setShowUnlocksModal] = useState(false);
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const historyRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && authProfile?.role === 'moderator') {
      navigate('/admin', { replace: true });
    }
  }, [authLoading, authProfile?.role, navigate]);

  useEffect(() => {
    if (authLoading || !user?.id || authProfile?.role === 'moderator') return;
    let cancelled = false;

    async function fetchData() {
      // ── Profile (required) ────────────────────────────────────────────────
      try {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profileError) throw profileError;
        if (!cancelled) setProfile(profileData);
      } catch (e) {
        if (!cancelled) {
          setError('Profil bilgileri yüklenirken bir hata oluştu.');
          console.error('UserProfilePage: profile fetch error:', e?.message || e);
        }
        if (!cancelled) setLoading(false);
        return;
      }

      // ── Unlock count (optional — silently 0 if table/column unavailable) ─
      try {
        const { count } = await supabase
          .from('unlocked_analyses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id);

        if (!cancelled) setUnlockCount(count ?? 0);
      } catch {
        // non-fatal — display 0
        if (!cancelled) setUnlockCount(0);
      }

      try {
        const { data: usageRows, error: usageError } = await supabase
          .from('ticket_usage_log')
          .select('id, analysis_id, analysis_type, ticket_cost, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50);

        if (usageError) throw usageError;
        const rows = usageRows || [];
        if (rows.length === 0) {
          const { data: unlockRows } = await supabase
            .from('unlocked_analyses')
            .select('id, match_id, unlocked_at')
            .eq('user_id', user.id)
            .order('unlocked_at', { ascending: false })
            .limit(50);

          const fallbackRows = unlockRows || [];
          const fallbackIds = fallbackRows
            .map((u) => getMatchNumericId(u.match_id))
            .filter((v) => v !== null);

          let fallbackMatchMap = new Map();
          if (fallbackIds.length > 0) {
            const uniqFallbackIds = [...new Set(fallbackIds)];
            const { data: fallbackMatchRows } = await supabase
              .from('daily_matches')
              .select('id, home_team, away_team, result_status, match_score, required_tickets')
              .in('id', uniqFallbackIds);
            fallbackMatchMap = new Map((fallbackMatchRows || []).map((m) => [m.id, m]));
          }

          const fallback = fallbackRows.map((u) => {
            const parsed = getMatchNumericId(u.match_id);
            const match = parsed === null ? null : fallbackMatchMap.get(parsed);
            return {
              id: `unlock-${u.id}`,
              analysis_id: u.match_id,
              analysis_type: String(u.match_id || '').startsWith('imza_maci_') ? 'imza_maci' : 'daily_match',
              ticket_cost: null,
              created_at: u.unlocked_at,
              match,
            };
          });
          const fallbackTx = fallback.map((f) => {
            const note = f.match ? `${f.match.home_team} - ${f.match.away_team}` : `Maç #${getMatchNumericId(f.analysis_id) || '-'}`;
            return {
              id: `spend-fallback-${f.id}`,
              type: 'spend',
              amount: f.match?.required_tickets ?? 0,
              note,
              created_at: f.created_at,
            };
          });
          if (!cancelled) setUnlockHistory(fallback);
          if (!cancelled) setTicketTransactions(fallbackTx);
          // Yükleme ve admin transaction sorguları da çalışsın diye burada return etmiyoruz.
        }

        if (rows.length > 0) {
          const dailyIds = rows
            .filter((r) => r.analysis_type === 'daily_match' || r.analysis_type === 'imza_maci')
            .map((r) => getMatchNumericId(r.analysis_id))
            .filter((v) => v !== null);

          let matchMap = new Map();
          if (dailyIds.length > 0) {
            const uniq = [...new Set(dailyIds)];
            const { data: matchRows } = await supabase
              .from('daily_matches')
              .select('id, home_team, away_team, result_status, match_score, required_tickets')
              .in('id', uniq);
            matchMap = new Map((matchRows || []).map((m) => [m.id, m]));
          }

          const enriched = rows.map((r) => {
            const parsed = getMatchNumericId(r.analysis_id);
            const match = parsed === null ? null : matchMap.get(parsed);
            return { ...r, match };
          });

          if (!cancelled) setUnlockHistory(enriched);
          if (!cancelled) {
            const spendingTx = enriched.map((r) => {
              const note = r.match ? `${r.match.home_team} - ${r.match.away_team}` : `Maç #${getMatchNumericId(r.analysis_id) || '-'}`;
              return {
                id: `spend-${r.id}`,
                type: 'spend',
                amount: r.ticket_cost ?? r.match?.required_tickets ?? 0,
                note,
                created_at: r.created_at,
              };
            });
            setTicketTransactions(spendingTx);
          }
        }
      } catch {
        try {
          const { data: unlockRows } = await supabase
            .from('unlocked_analyses')
            .select('id, match_id, unlocked_at')
            .eq('user_id', user.id)
            .order('unlocked_at', { ascending: false })
            .limit(50);

          const fallbackRows = unlockRows || [];
          const fallbackIds = fallbackRows
            .map((u) => getMatchNumericId(u.match_id))
            .filter((v) => v !== null);

          let fallbackMatchMap = new Map();
          if (fallbackIds.length > 0) {
            const uniqFallbackIds = [...new Set(fallbackIds)];
            const { data: fallbackMatchRows } = await supabase
              .from('daily_matches')
              .select('id, home_team, away_team, result_status, match_score, required_tickets')
              .in('id', uniqFallbackIds);
            fallbackMatchMap = new Map((fallbackMatchRows || []).map((m) => [m.id, m]));
          }

          const fallback = fallbackRows.map((u) => {
            const parsed = getMatchNumericId(u.match_id);
            const match = parsed === null ? null : fallbackMatchMap.get(parsed);
            return {
              id: `unlock-${u.id}`,
              analysis_id: u.match_id,
              analysis_type: String(u.match_id || '').startsWith('imza_maci_') ? 'imza_maci' : 'daily_match',
              ticket_cost: null,
              created_at: u.unlocked_at,
              match,
            };
          });
          if (!cancelled) setUnlockHistory(fallback);
          if (!cancelled) {
            const fallbackTx = fallback.map((f) => {
              const note = f.match ? `${f.match.home_team} - ${f.match.away_team}` : `Maç #${getMatchNumericId(f.analysis_id) || '-'}`;
              return {
                id: `spend-fallback-${f.id}`,
                type: 'spend',
                amount: f.match?.required_tickets ?? 0,
                note,
                created_at: f.created_at,
              };
            });
            setTicketTransactions(fallbackTx);
          }
        } catch {
          if (!cancelled) setUnlockHistory([]);
          if (!cancelled) setTicketTransactions([]);
        }
      }

      try {
        let { data: paymentRows } = await supabase
          .from('payment_notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50);

        // Bazı ortamlarda payment kaydı user_id yerine email ile tutulabiliyor.
        if ((!paymentRows || paymentRows.length === 0) && user?.email) {
          const byEmail = await supabase
            .from('payment_notifications')
            .select('*')
            .eq('email', user.email)
            .order('created_at', { ascending: false })
            .limit(50);
          paymentRows = byEmail.data || [];
        }

        if (paymentRows && paymentRows.length > 0 && !cancelled) {
          const loadingTx = paymentRows
            .map((p) => ({
              id: `load-payment-${p.id}`,
              type: 'load',
              amount: p.ticket_amount ?? p.amount ?? p.tickets ?? p.ticket_count ?? 0,
              note: `${p.package_name || 'Ticket yükleme'}${p.status ? ` (${p.status})` : ''}`,
              source: 'payment',
              actor: p.admin_note || null,
              created_at: p.created_at,
            }));

          setTicketTransactions((prev) => {
            const merged = [...prev, ...loadingTx];
            merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return merged;
          });
        }
      } catch {
        // optional source; ignore safely
      }

      let collectedAdminTx = [];
      try {
        const { data: adminTxRows } = await supabase.rpc('admin_get_ticket_transactions', { target_id: user.id });
        collectedAdminTx = (adminTxRows || []).map((r) => ({
          id: `tx-${r.id}`,
          type: r.operation === 'remove' ? 'spend' : 'load',
          amount: r.amount ?? 0,
          note: r.operation === 'remove' ? 'Admin ticket düşümü' : 'Admin ticket yükleme',
          source: 'admin',
          actor: r.admin_email || null,
          created_at: r.created_at,
        }));
      } catch {
        // RPC opsiyonel
      }

      try {
        const { data: directTxRows } = await supabase
          .from('ticket_transactions')
          .select('id, target_user_id, admin_user_id, amount, operation, created_at')
          .eq('target_user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100);

        const directTx = (directTxRows || []).map((r) => ({
          id: `tx-${r.id}`,
          type: r.operation === 'remove' ? 'spend' : 'load',
          amount: r.amount ?? 0,
          note: r.operation === 'remove' ? 'Admin ticket düşümü' : 'Admin ticket yükleme',
          source: 'direct',
          actor: r.admin_user_id || null,
          created_at: r.created_at,
        }));

        if (!cancelled && (collectedAdminTx.length > 0 || directTx.length > 0)) {
          setTicketTransactions((prev) => {
            const merged = [...prev, ...collectedAdminTx, ...directTx];
            const uniq = Array.from(new Map(merged.map((m) => [m.id, m])).values());
            uniq.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return uniq;
          });
        }
      } catch {
        if (!cancelled && collectedAdminTx.length > 0) {
          setTicketTransactions((prev) => {
            const merged = [...prev, ...collectedAdminTx];
            const uniq = Array.from(new Map(merged.map((m) => [m.id, m])).values());
            uniq.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return uniq;
          });
        }
      }

      if (!cancelled) setLoading(false);
    }

    fetchData();
    return () => { cancelled = true; };
  }, [user, authLoading]);

  // ── Auth loading ──
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-blue-400" />
      </div>
    );
  }

  // ── Error ──
  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <AlertTriangle className="h-10 w-10 text-red-400 mx-auto" />
          <p className="text-red-400">{error}</p>
          <Button onClick={() => window.location.reload()} variant="outline" className="border-slate-700 text-slate-300">
            Yenile
          </Button>
        </div>
      </div>
    );
  }

  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  const displayName = profile?.name || user?.email?.split('@')[0] || 'Kullanıcı';
  const initials = displayName.slice(0, 2).toUpperCase();
  const sortedTransactions = [...ticketTransactions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return (
    <main className="min-h-screen bg-slate-950">
      <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">

        {/* ── Header Card ── */}
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <Card className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950/30 to-slate-900 border border-blue-500/20">
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
            <CardContent className="p-6">
              <div className="flex items-center gap-5">
                {/* Avatar */}
                {profile?.avatar_url ? (
                  <img loading="lazy"
                    src={profile.avatar_url}
                    alt={displayName}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-500/30"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center border-2 border-blue-500/30 shrink-0">
                    <span className="text-xl font-bold text-white">{initials}</span>
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h1 className="text-xl font-bold text-white truncate">{displayName}</h1>
                    <RoleBadge role={profile?.role} />
                  </div>
                  <p className="text-sm text-slate-400 truncate">{user?.email}</p>
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Katılım: {joinDate}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Stats ── */}
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            {
              label: 'Ticket Bakiye',
              value: profile?.tickets ?? 0,
              icon: Ticket,
              color: 'from-amber-900/30 to-slate-900/60',
              sub: 'Mevcut bakiye',
              onClick: () => setShowTransactionsModal(true),
            },
            {
              label: 'Toplam Unlock',
              value: unlockCount,
              icon: Unlock,
              color: 'from-emerald-900/30 to-slate-900/60',
              sub: 'Açılan analiz sayısı',
              onClick: () => setShowUnlocksModal(true),
            },
            {
              label: 'Hesap Tipi',
              value: profile?.role === 'admin' ? 'Admin' : profile?.role === 'premium' ? 'Premium' : 'Standart',
              icon: Shield,
              color: 'from-blue-900/30 to-slate-900/60',
              sub: 'Üyelik seviyesi',
            },
          ].map((s) => (
            <motion.div key={s.label} variants={itemVariants}>
              <StatCard {...s} />
            </motion.div>
          ))}
        </motion.div>

        {/* ── Profile Info ── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card className="bg-slate-900/60 border border-slate-700/50">
            <CardHeader className="px-5 pt-5 pb-3">
              <button
                type="button"
                onClick={() => setShowProfileInfo((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-400" />
                  <CardTitle className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Hesap Bilgileri</CardTitle>
                </div>
                <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${showProfileInfo ? 'rotate-180' : ''}`} />
              </button>
            </CardHeader>
            {showProfileInfo && (
              <CardContent className="px-5 pb-4">
                <InfoRow icon={User} label="Ad / Kullanıcı" value={profile?.name} />
                <InfoRow icon={Mail} label="E-posta" value={user?.email} />
                <InfoRow icon={Shield} label="Rol" value={profile?.role || 'user'} />
                <InfoRow icon={Calendar} label="Kayıt Tarihi" value={joinDate} />
                <InfoRow icon={BadgeCheck} label="Hesap ID" value={profile?.id} />
              </CardContent>
            )}
          </Card>
        </motion.div>

        {/* ── Quick Links ── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card className="bg-slate-900/60 border border-slate-700/50">
            <CardHeader className="px-5 pt-5 pb-1">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-slate-400" />
                <CardTitle className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Hızlı Erişim</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                {[
                  { label: 'Şifre Değiştir', href: '/sifre-degistir', icon: KeyRound, desc: 'Hesap şifreni güncelle' },
                  { label: 'Ticket Yükle', href: '/ticket-paketleri', icon: Ticket, desc: 'Bakiyeni artır' },
                  { label: 'Liderlik Tablosu', href: '/liderlik-tablosu', icon: Star, desc: 'Sıralamana bak' },
                  { label: 'Analiz Takibi', href: '/analiz-takibi', icon: Clock, desc: 'Geçmiş analizlerin' },
                ].map(({ label, href, icon: Icon, desc }) => (
                  <Link
                    key={href}
                    to={href}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-700/40
                      hover:bg-slate-800 hover:border-slate-600/60 transition-all group"
                  >
                    <div className="p-2 rounded-lg bg-slate-700/60">
                      <Icon className="h-4 w-4 text-slate-300" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white">{label}</p>
                      <p className="text-xs text-slate-500">{desc}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-600 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

      </div>
      {showTransactionsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowTransactionsModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex-1">
                <div className="flex items-center justify-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider text-center">Hesap Hareketleri</h3>
                </div>
                <div className="mt-2 flex items-center justify-center gap-4">
                  <div className="flex items-center gap-1.5 text-sm text-slate-300">
                    <Ticket className="h-4 w-4 text-amber-400" />
                    <span>Güncel Bakiye: <span className="font-bold text-white">{profile?.tickets ?? 0}</span></span>
                  </div>
                  <Link
                    to="/ticket-paketleri"
                    className="text-xs font-semibold text-blue-300 hover:text-blue-200 underline underline-offset-2"
                    onClick={() => setShowTransactionsModal(false)}
                  >
                    Ticket Satın Al
                  </Link>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTransactionsModal(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto max-h-[calc(85vh-65px)]">
              {sortedTransactions.length === 0 ? (
                <p className="text-sm text-slate-500">Henüz kredi hareketi bulunamadı.</p>
              ) : (
                <div className="space-y-2">
                  {sortedTransactions.map((tx) => (
                    <div key={tx.id} className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5">
                      {(() => {
                        const isAdminAdjustment = (tx.source === 'admin' || tx.source === 'direct');
                        const label = isAdminAdjustment
                          ? `${tx.type === 'load' ? '+' : '-'}${tx.amount} ${tx.type === 'load' ? 'Ticket Yükleme' : 'Silindi (Admin Düzeltme)'}`
                          : (tx.type === 'load'
                            ? `+${tx.amount} Ticket Yükleme`
                            : `-${tx.amount} Maç Unlock${tx.note ? ` (${tx.note})` : ''}`);
                        return (
                          <div className="flex items-center justify-between gap-3">
                            <p className={`text-sm ${tx.type === 'load' ? 'text-emerald-300' : 'text-red-400'}`}>
                              {label}
                            </p>
                            <p className="text-xs text-slate-400">{new Date(tx.created_at).toLocaleString('tr-TR')}</p>
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {showUnlocksModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowUnlocksModal(false)}>
          <div className="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-xl border border-slate-700 bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Unlock className="h-4 w-4 text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">Satın Alınan Analizler</h3>
              </div>
              <button type="button" onClick={() => setShowUnlocksModal(false)} className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors" aria-label="Kapat">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto max-h-[calc(85vh-65px)]">
              {unlockHistory.length === 0 ? (
                <p className="text-sm text-slate-500">Kayıt bulunamadı.</p>
              ) : (
                <div className="space-y-2">
                  {unlockHistory.map((item) => {
                    const isOpen = expandedUnlockId === item.id;
                    const paidTicket = item.ticket_cost ?? item.match?.required_tickets ?? '-';
                    const title = item.match ? `${item.match.home_team} - ${item.match.away_team}` : `Maç #${getMatchNumericId(item.analysis_id) || '-'}`;
                    return (
                      <div key={item.id} className="rounded-lg border border-slate-800 bg-slate-950/50 overflow-hidden">
                        <button type="button" onClick={() => setExpandedUnlockId(isOpen ? null : item.id)} className="w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-800/50 transition-colors">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{title}</p>
                            <p className="text-xs text-slate-400">{paidTicket} ticket • {new Date(item.created_at).toLocaleString('tr-TR')}</p>
                          </div>
                          <ArrowRight className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3 pt-1 text-xs text-slate-300 space-y-1 border-t border-slate-800">
                            <p>Analiz Tipi: <span className="text-slate-100">{item.analysis_type || '-'}</span></p>
                            <p>Ödenen Ticket: <span className="text-slate-100">{paidTicket}</span></p>
                            <p>Maç Sonucu: <span className="text-slate-100">{formatResultStatus(item.match?.result_status)}</span></p>
                            <p>Skor: <span className="text-slate-100">{item.match?.match_score || '-'}</span></p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
