/**
 * AdminDashboardPage — Route: /admin (Public, self-guards internally)
 * - Not logged in OR unauthorized role → shows inline login form
 * - Logged in + admin/moderator role   → shows dashboard scoped by role
 */
import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Mail, Lock, Loader2, AlertTriangle, Eye, EyeOff,
  Megaphone, BarChart2, Trophy, KeyRound,
  Gauge, BookOpen,
  Activity, Clock,
  LayoutDashboard, CalendarPlus, MessageSquare,
  Home, ChevronRight, ChevronDown, Zap, Server, UserCog, Search,
  Vote, UserPlus, FileText,
  History, ShieldAlert, BarChart3,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/hooks/useAuth';
import DashboardOverview from '@/components/admin/DashboardOverview';

// ─── Admin Modules ────────────────────────────────────────────────────────────
const MODULES = [
  {
    title: 'Maç İşlemleri',
    description: 'Yeni maç ekle, mevcut maçları düzenle ve sonuçları yönet.',
    href: '/admin/mac-girisi',
    icon: CalendarPlus,
    accent: 'from-orange-500/20 to-orange-600/5',
    ring: 'ring-orange-500/30',
    iconBg: 'bg-orange-400/8',
    iconColor: 'text-orange-300',
    badge: null,
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Günün Bülteni',
    description: 'Seçilen tarihin tüm maçlarını tahminleriyle açık şekilde, site dışı üyeler için PDF bülten olarak indir.',
    href: '/admin/bulten',
    icon: FileText,
    accent: 'from-amber-500/20 to-amber-600/5',
    ring: 'ring-amber-500/30',
    iconBg: 'bg-amber-400/8',
    iconColor: 'text-amber-300',
    badge: 'PDF',
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Ticket İşlemleri',
    description: 'Kullanıcılara e-posta ile ticket yükle, paket seç veya manuel miktar gir.',
    href: '/admin/ticket-islemleri',
    icon: KeyRound,
    accent: 'from-emerald-500/20 to-emerald-600/5',
    ring: 'ring-emerald-500/30',
    iconBg: 'bg-emerald-400/8',
    iconColor: 'text-emerald-300',
    badge: 'Yeni',
    roles: ['admin'],
  },
  {
    title: 'Mesaj Yönetimi',
    description: 'Kullanıcılara anlık bildirim gönder. Herkese, gruba veya tek kişiye.',
    href: '/admin/mesaj-yonetimi',
    icon: MessageSquare,
    accent: 'from-violet-500/20 to-violet-600/5',
    ring: 'ring-violet-500/30',
    iconBg: 'bg-violet-400/8',
    iconColor: 'text-violet-300',
    badge: null,
    roles: ['admin'],
  },
  {
    title: 'Tuttolig Kontrolü',
    description: 'Tuttolig sezon başlığını, bilgi metnini ve puan tablosunu yönet.',
    href: '/admin/tuttolig',
    icon: Trophy,
    accent: 'from-yellow-500/20 to-orange-600/5',
    ring: 'ring-yellow-500/30',
    iconBg: 'bg-yellow-400/8',
    iconColor: 'text-yellow-200',
    badge: 'Lig',
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Anket Yönetimi',
    description: 'Topluluk anketlerini oluştur, düzenle ve aktif anketi belirle.',
    href: '/admin/anketler',
    icon: Vote,
    accent: 'from-pink-500/20 to-rose-600/5',
    ring: 'ring-pink-500/30',
    iconBg: 'bg-pink-400/8',
    iconColor: 'text-pink-200',
    badge: 'Anket',
    roles: ['admin'],
  },
  {
    title: 'Duyuru Yönetimi',
    description: 'Sistem genelinde kullanıcılara duyuru yayınla, geçmiş duyuruları yönet.',
    href: '/admin/duyurular',
    icon: Megaphone,
    accent: 'from-blue-500/20 to-blue-600/5',
    ring: 'ring-blue-500/30',
    iconBg: 'bg-blue-400/8',
    iconColor: 'text-blue-300',
    badge: null,
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Pop-up Yönetimi',
    description: 'Banner sisteminden bağımsız tam ekran pop-up duyuruları yönet.',
    href: '/admin/popup-duyurular',
    icon: LayoutDashboard,
    accent: 'from-fuchsia-500/20 to-fuchsia-600/5',
    ring: 'ring-fuchsia-500/30',
    iconBg: 'bg-fuchsia-400/8',
    iconColor: 'text-fuchsia-300',
    badge: 'Popup',
    roles: ['admin'],
  },
  {
    title: 'Ticket Raporu',
    description: 'Günlük ticket harcamalarını ve analiz açılımlarını görüntüle.',
    href: '/admin/raporlar',
    icon: BarChart2,
    accent: 'from-teal-500/20 to-teal-600/5',
    ring: 'ring-teal-500/30',
    iconBg: 'bg-teal-400/8',
    iconColor: 'text-teal-300',
    badge: 'Rapor',
    roles: ['admin'],
  },
  {
    title: 'Maç Sonuçları',
    description: 'Maç sonuçlarını gir, düzenle ve onay durumlarını yönet.',
    href: '/admin/mac-sonuclari',
    icon: Trophy,
    accent: 'from-amber-500/20 to-amber-600/5',
    ring: 'ring-amber-500/30',
    iconBg: 'bg-amber-400/8',
    iconColor: 'text-amber-300',
    badge: null,
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Köşe Yazıları',
    description: 'Köşe yazılarını oluştur, düzenle ve yayına al.',
    href: '/admin/articles',
    icon: BookOpen,
    accent: 'from-cyan-500/20 to-sky-600/5',
    ring: 'ring-cyan-500/30',
    iconBg: 'bg-cyan-400/8',
    iconColor: 'text-cyan-200',
    badge: 'İçerik',
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Üye Listesi',
    description: 'Yeni üyeleri tarih aralığına göre listele, isim/email ile ara.',
    href: '/admin/uyeler?range=week',
    icon: UserPlus,
    accent: 'from-violet-500/20 to-violet-600/5',
    ring: 'ring-violet-500/30',
    iconBg: 'bg-violet-400/8',
    iconColor: 'text-violet-300',
    badge: 'Yeni',
    roles: ['admin', 'moderator'],
  },
  {
    title: 'Canlı Kullanıcılar',
    description: 'Sitede anlık gezinen kullanıcıları, email ve aktif sayfa bilgileriyle izle.',
    href: '/admin/canli-kullanicilar',
    icon: Activity,
    accent: 'from-sky-500/20 to-blue-600/5',
    ring: 'ring-sky-500/30',
    iconBg: 'bg-sky-400/8',
    iconColor: 'text-sky-200',
    badge: 'Canlı',
    roles: ['admin'],
  },
  {
    title: 'Performans Metrikleri',
    description: 'Uygulama hızı, render süreleri ve Supabase sorgu istatistiklerini izle.',
    href: '/admin/performance',
    icon: Gauge,
    accent: 'from-purple-500/20 to-purple-600/5',
    ring: 'ring-purple-500/30',
    iconBg: 'bg-purple-400/8',
    iconColor: 'text-purple-300',
    badge: null,
    roles: ['admin'],
  },
  {
    title: 'Yetki Ayarlari',
    description: 'Kullanici ara, profilini incele ve rolunu user veya admin olarak guncelle.',
    href: '/admin/yetki-ayarlari',
    icon: UserCog,
    accent: 'from-cyan-500/20 to-cyan-600/5',
    ring: 'ring-cyan-500/30',
    iconBg: 'bg-cyan-400/8',
    iconColor: 'text-cyan-300',
    badge: 'Rol',
    roles: ['admin'],
  },
  {
    title: 'Analitik / KPI',
    description: 'DAU/MAU, yeni üye, bilet ve unlock trendleri; büyüme metrikleri.',
    href: '/admin/analitik',
    icon: BarChart3,
    accent: 'from-cyan-500/20 to-cyan-600/5',
    ring: 'ring-cyan-500/30',
    iconBg: 'bg-cyan-400/8',
    iconColor: 'text-cyan-300',
    badge: 'Yeni',
    roles: ['admin'],
  },
  {
    title: 'Denetim Günlüğü',
    description: 'Maç sonucu, duyuru ve ticket işlemlerinin birleşik kaydı — kim ne zaman ne yaptı.',
    href: '/admin/denetim-gunlugu',
    icon: History,
    accent: 'from-slate-500/20 to-slate-600/5',
    ring: 'ring-slate-500/30',
    iconBg: 'bg-slate-400/8',
    iconColor: 'text-slate-300',
    badge: 'Yeni',
    roles: ['admin'],
  },
  {
    title: 'Güvenlik Olayları',
    description: 'RLS/yetki ihlali ve yetkisiz erişim denemeleri; tip ve tarih filtreli.',
    href: '/admin/guvenlik-olaylari',
    icon: ShieldAlert,
    accent: 'from-rose-500/20 to-rose-600/5',
    ring: 'ring-rose-500/30',
    iconBg: 'bg-rose-400/8',
    iconColor: 'text-rose-300',
    badge: 'Yeni',
    roles: ['admin'],
  },
];

const MODULE_GROUPS = [
  {
    id: 'match',
    title: 'Mac Operasyonlari',
    description: 'Mac ekleme, sonuc guncelleme ve lig yonetimi tek yerde.',
    modules: ['Maç İşlemleri', 'Günün Bülteni', 'Maç Sonuçları', 'Tuttolig Kontrolü'],
  },
  {
    id: 'ticket',
    title: 'Ticket ve Rapor',
    description: 'Ticket yukleme, raporlama ve performans takibi.',
    modules: ['Ticket İşlemleri', 'Ticket Raporu'],
  },
  {
    id: 'content',
    title: 'Iletisim ve Icerik',
    description: 'Mesaj, duyuru, popup, anket ve kose yazisi yonetimi.',
    modules: ['Mesaj Yönetimi', 'Duyuru Yönetimi', 'Pop-up Yönetimi', 'Anket Yönetimi', 'Köşe Yazıları'],
  },
  {
    id: 'system',
    title: 'Sistem ve Yetki',
    description: 'Canli kullanim, yetki yapisi ve yonetsel kontroller.',
    modules: ['Üye Listesi', 'Canlı Kullanıcılar', 'Performans Metrikleri', 'Yetki Ayarlari'],
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────
function ModuleCard({ title, href, icon: Icon, iconBg, iconColor, badge }) {
  return (
    <Link
      to={href}
      className="group flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-slate-950/40 px-2.5 py-2 transition-colors hover:border-white/20 hover:bg-slate-900/70"
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${iconBg} ${iconColor}`}>
        <Icon className="h-[15px] w-[15px]" strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-slate-200 group-hover:text-white">{title}</span>
      {(badge === 'Yeni' || badge === 'Canlı') && (
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide ${
          badge === 'Yeni' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-sky-500/15 text-sky-300'
        }`}>{badge}</span>
      )}
    </Link>
  );
}

function SystemStatus({ dbOk }) {
  const items = [
    { label: 'DB', ok: dbOk },
    { label: 'Auth', ok: true },
    { label: 'Edge Fn', ok: true },
  ];
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800/60 ring-1 ring-white/8">
      <Server className="h-3 w-3 text-slate-500" />
      {items.map(({ label, ok }) => (
        <div key={label} className="flex items-center gap-1 text-[10px] font-semibold">
          <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-yellow-400'}`} />
          <span className="text-slate-400">{label}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Brute-force Lock Config ──────────────────────────────────────────────────
const LOCK_KEY = 'ap_admin_lock_v1';
const PHASES = [
  { limit: 3, duration: 5 * 60 * 1000 },
  { limit: 2, duration: 10 * 60 * 1000 },
  { limit: 1, duration: 30 * 60 * 1000 },
];

function readLock() {
  try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || { phase: 0, attempts: 0, until: null }; }
  catch { return { phase: 0, attempts: 0, until: null }; }
}
function writeLock(s) { localStorage.setItem(LOCK_KEY, JSON.stringify(s)); }

function fmtTime(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} dk ${s % 60} sn` : `${s} sn`;
}

// ─── Login Form ───────────────────────────────────────────────────────────────
function AdminLoginForm() {
  const { signInWithPassword: login } = useAuth();

  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPass, setShowPass]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');
  const [lock, setLock]           = useState(readLock);
  const [remaining, setRemaining] = useState(0);
  const [shaking, setShaking]     = useState(false);

  useEffect(() => {
    if (!lock.until) { setRemaining(0); return; }
    const tick = () => {
      const left = lock.until - Date.now();
      if (left <= 0) {
        const nextPhase = Math.min(lock.phase + 1, PHASES.length - 1);
        const next = { phase: nextPhase, attempts: 0, until: null };
        writeLock(next); setLock(next); setRemaining(0);
      } else { setRemaining(left); }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [lock]);

  const isLocked = !!(lock.until && Date.now() < lock.until);

  const triggerShake = () => { setShaking(true); setTimeout(() => setShaking(false), 600); };

  const handleWrong = () => {
    triggerShake();
    const phase = Math.min(lock.phase, PHASES.length - 1);
    const cfg   = PHASES[phase];
    const newAttempts = lock.attempts + 1;
    if (newAttempts >= cfg.limit) {
      const until = Date.now() + cfg.duration;
      const next  = { phase, attempts: 0, until };
      writeLock(next); setLock(next); setError('');
    } else {
      const left = cfg.limit - newAttempts;
      const next = { ...lock, attempts: newAttempts };
      writeLock(next); setLock(next);
      setError(`E-posta veya şifre hatalı. ${left} deneme hakkınız kaldı.`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    setError(''); setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if (result?.error) {
        handleWrong();
      } else {
        const userId = result?.data?.user?.id;
        const { data: priv } = await supabase
          .from('profiles_private').select('role').eq('id', userId ?? '').single();
        if (!['admin', 'moderator'].includes(priv?.role || '')) {
          await supabase.auth.signOut();
          handleWrong();
          return;
        }
        const cleared = { phase: 0, attempts: 0, until: null };
        writeLock(cleared); setLock(cleared);
      }
    } catch { handleWrong(); }
    finally { setSubmitting(false); }
  };

  const phaseLabel = ['5 Dakika', '10 Dakika', '30 Dakika'][Math.min(lock.phase, 2)];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#080c14]">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-indigo-600/8 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-violet-600/6 rounded-full blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-sm relative z-10"
      >
        <motion.div
          animate={shaking ? { x: [0, -12, 12, -9, 9, -5, 5, 0] } : { x: 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="bg-slate-900/80 backdrop-blur-xl border border-white/8 rounded-2xl p-8 shadow-2xl shadow-black/60"
        >
          {/* Logo mark */}
          <div className="flex flex-col items-center mb-8">
            <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/25">
              <Shield className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">AtisticsPicks</h1>
            <p className="text-xs text-slate-500 mt-1 font-medium uppercase tracking-widest">Yonetim Girisi</p>
          </div>

          {/* Lockout Banner */}
          <AnimatePresence>
            {isLocked && (
              <motion.div key="lockout"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/8">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wide">Geçici Kilit — {phaseLabel}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1 bg-white/8 rounded-full overflow-hidden">
                      <motion.div className="h-full bg-amber-500 rounded-full"
                        initial={{ width: '100%' }}
                        animate={{ width: `${(remaining / PHASES[Math.min(lock.phase, PHASES.length - 1)].duration) * 100}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                    <span className="text-xs font-bold text-amber-400 tabular-nums min-w-[52px] text-right">{fmtTime(remaining)}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error */}
          <AnimatePresence>
            {error && !isLocked && (
              <motion.div key="err"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                className="overflow-hidden"
              >
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-red-500/30 bg-red-500/8 text-red-300 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-400" />
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <Input
                id="admin-email" type="email" autoComplete="email"
                placeholder="E-posta adresi" required
                value={email} onChange={(e) => setEmail(e.target.value)}
                disabled={submitting || isLocked}
                className="pl-10 h-10 text-sm text-white bg-slate-800/80 border-slate-700/60 focus:border-indigo-500/60 focus:ring-indigo-500/20 rounded-xl placeholder:text-slate-600"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <Input
                id="admin-password" type={showPass ? 'text' : 'password'}
                autoComplete="current-password" placeholder="Şifre" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                disabled={submitting || isLocked}
                className="pl-10 pr-10 h-10 text-sm text-white bg-slate-800/80 border-slate-700/60 focus:border-indigo-500/60 focus:ring-indigo-500/20 rounded-xl placeholder:text-slate-600"
              />
              <button type="button" onClick={() => setShowPass(v => !v)} tabIndex={-1} disabled={isLocked}
                className="absolute right-3.5 top-3 text-slate-500 hover:text-slate-300 transition-colors disabled:pointer-events-none">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {!isLocked && lock.attempts > 0 && (
              <p className="text-[11px] text-slate-600 text-right tabular-nums">
                {lock.attempts}/{PHASES[Math.min(lock.phase, PHASES.length - 1)].limit} deneme
              </p>
            )}

            <button type="submit"
              disabled={submitting || !email || !password || isLocked}
              className="w-full h-10 mt-1 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <><Loader2 className="h-4 w-4 animate-spin" />Giriş Yapılıyor...</>
              ) : isLocked ? (
                <><Clock className="h-4 w-4" />{fmtTime(remaining)} Bekleyin</>
              ) : (
                <><Zap className="h-4 w-4" />Giriş Yap</>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/" className="text-[11px] text-slate-600 hover:text-slate-400 transition-colors flex items-center justify-center gap-1">
              <Home className="h-3 w-3" /> Ana sayfaya dön
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function AdminDashboardPage() {
  const { user, profile, isLoading } = useAuth();
  const navigate = useNavigate();
  const [dbOk, setDbOk] = useState(true);
  const [now] = useState(new Date());
  const [moduleSearch, setModuleSearch] = useState('');
  // Modül grupları varsayılan KAPALI; aşağı oka basınca açılır. Arama varken hepsi açık.
  const [openGroups, setOpenGroups] = useState({});
  const toggleGroup = (id) => setOpenGroups((p) => ({ ...p, [id]: !p[id] }));

  // Role comes from AuthContext.profile.role — populated once during bootstrap
  // and on every SIGNED_IN. No redundant fetch here. While the profile is
  // loading (profile===null but user exists), we wait. Once loaded:
  //   - role === undefined/null → unauthorized
  //   - role === 'admin'|'moderator' → access granted
  const serverRole = profile?.role ?? (user && !profile ? null : false);
  const hasAdminAccess = !isLoading && user && ['admin', 'moderator'].includes(serverRole || '');
  const isAdmin = hasAdminAccess && serverRole === 'admin';
  const controlCenterLabel = serverRole === 'moderator' ? 'Moderator Kontrol Merkezi' : 'Kontrol Merkezi';
  // Memoized so the MODULES.filter / MODULE_GROUPS.map / .find / .filter chain
  // doesn't re-run on every unrelated render (e.g. countdown ticks, search
  // keystrokes affecting only a sibling, etc.). Deps are the actual inputs.
  const visibleGroups = useMemo(() => {
    const visibleModules = MODULES.filter((mod) => mod.roles.includes(serverRole || ''));
    const normalizedSearch = moduleSearch.trim().toLocaleLowerCase('tr-TR');
    return MODULE_GROUPS
      .map((group) => ({
        ...group,
        modules: group.modules
          .map((moduleTitle) => visibleModules.find((mod) => mod.title === moduleTitle))
          .filter(Boolean)
          .filter((mod) => {
            if (!normalizedSearch) return true;
            const haystack = `${mod.title} ${mod.description}`.toLocaleLowerCase('tr-TR');
            return haystack.includes(normalizedSearch);
          }),
      }))
      .filter((group) => group.modules.length > 0);
  }, [serverRole, moduleSearch]);

  useEffect(() => {
    if (!isLoading && user && serverRole === false) navigate('/profil', { replace: true });
  }, [isLoading, user, serverRole, navigate]);

  if (isLoading || (user && serverRole === null)) {
    return (
      <div className="min-h-screen bg-[#080c14] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
        </div>
      </div>
    );
  }

  if (!hasAdminAccess) return <AdminLoginForm />;

  const dateStr = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
  const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const displayName = profile?.name || profile?.username || user?.email?.split('@')[0] || 'Admin';

  return (
    <div className="admin-shell min-h-screen text-white">

      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-2 px-2.5 py-2 sm:h-14 sm:flex-nowrap sm:gap-4 sm:px-6">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30">
              <Shield className="h-4 w-4 text-white" />
            </div>
            <span className="truncate font-black text-sm tracking-tight text-white">AtisticsPicks</span>
            <ChevronRight className="hidden h-3.5 w-3.5 text-slate-600 sm:block" />
            <span className="text-[11px] font-semibold text-slate-400 sm:text-xs">Admin</span>
          </div>

          {/* Right */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="hidden sm:block">
              <SystemStatus dbOk={dbOk} />
            </div>
            <div className="hidden h-4 w-px bg-slate-800 sm:block" />
            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
              <div className="h-2 w-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
              <span className="max-w-[108px] truncate font-semibold text-slate-300 sm:max-w-[120px]">{displayName}</span>
            </div>
            <Link to="/" className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] text-slate-500 transition-colors hover:bg-slate-800/60 hover:text-slate-300 sm:flex">
              <Home className="h-3.5 w-3.5" />
              <span>Ana Sayfa</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="admin-container relative z-10 max-w-7xl space-y-4 sm:space-y-6">

        {/* Hero header */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <div className="relative overflow-hidden rounded-[20px] border border-slate-800/80 bg-slate-900/75 p-3 shadow-xl shadow-black/20 backdrop-blur sm:p-4 md:p-5">
            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500 sm:mb-2 sm:gap-2 sm:text-[10px]">
                  <span>Kontrol Merkezi</span>
                  <ChevronRight className="h-3 w-3 text-slate-700" />
                  <span>Moduller</span>
                </div>
                <div className="mb-1.5 flex items-center gap-2 sm:mb-2">
                  <Activity className="h-3.5 w-3.5 text-indigo-400" />
                  <span className="text-[10px] text-indigo-400 font-semibold uppercase tracking-[0.14em]">{controlCenterLabel}</span>
                </div>
                <h1 className="text-[1.45rem] font-black leading-tight text-white sm:text-[1.8rem] md:text-[1.95rem]">
                  Hoş geldin, <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">{displayName}</span>
                </h1>
              </div>
              <div className="flex items-center gap-2 self-start rounded-xl bg-slate-800/50 px-3 py-1.5 text-[11px] text-slate-500 ring-1 ring-white/6 sm:self-auto sm:px-3.5 sm:py-2 sm:text-xs">
                <Clock className="h-3.5 w-3.5 text-slate-600" />
                <span>{dateStr}</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono font-bold text-slate-400">{timeStr}</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Quick stats + activity feed — admin only (mods görmez) */}
        {isAdmin ? <DashboardOverview /> : null}

        {/* Modules */}
        <div>
          <div className="mb-3 flex flex-col gap-2.5 md:mb-4 md:flex-row md:items-center md:justify-between md:gap-3">
            <div className="flex items-center gap-2.5">
              <LayoutDashboard className="h-4 w-4 text-slate-500" />
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-[0.15em]">Modüller</h2>
              <div className="h-px w-16 bg-slate-800/80 md:w-24" />
            </div>
            <div className="relative w-full md:w-[320px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
              <Input
                value={moduleSearch}
                onChange={(e) => setModuleSearch(e.target.value)}
                placeholder="Modül ara..."
                className="h-9 rounded-xl border-slate-800 bg-slate-950/65 pl-9 text-sm text-white placeholder:text-slate-600 focus:border-slate-600/80 focus:ring-slate-700/30 md:h-10"
              />
            </div>
          </div>
          <div className="space-y-5">
            {visibleGroups.map((group) => {
              const isOpen = moduleSearch.trim() !== '' || !!openGroups[group.id];
              return (
              <div key={group.id} className="overflow-hidden rounded-xl border border-white/[0.07] bg-slate-950/30">
                {/* Section header — tıklayınca aç/kapa */}
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <h3 className="truncate text-[12px] font-bold uppercase tracking-[0.16em] text-white/90">{group.title}</h3>
                    <span className="shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-400">{group.modules.length}</span>
                  </div>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {isOpen && (
                  <div className="grid grid-cols-2 gap-1.5 px-3 pb-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {group.modules.map((mod) => <ModuleCard key={mod.href} {...mod} />)}
                  </div>
                )}
              </div>
              );
            })}
            {visibleGroups.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-950/35 px-4 py-10 text-center text-sm text-slate-500">
                Aramana uygun modul bulunamadi.
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 pb-2 text-center">
          <p className="mb-0 text-[11px] text-slate-600">
            Tum islemler audit log'a kaydedilir.
          </p>
          <div className="text-[11px] text-slate-700 font-medium">
            AtisticsPicks Admin Panel · v2
          </div>
        </div>
      </main>
    </div>
  );
}
