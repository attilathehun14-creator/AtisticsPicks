import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Search, Shield, User, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { Input } from '@/components/ui/input.jsx';
import { useToast } from '@/components/ui/use-toast.js';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog.jsx';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RoleBadge({ role }) {
  const isAdmin = role === 'admin';
  const isModerator = role === 'moderator';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${
      isAdmin
        ? 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300'
        : isModerator
          ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
        : 'border-slate-600/60 bg-slate-800/80 text-slate-300'
    }`}>
      {isAdmin ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}
      {role || 'user'}
    </span>
  );
}

function getRoleCapabilities(role) {
  if (role === 'admin') {
    return [
      'Tum admin paneline erisir',
      'Mac ekleyebilir',
      'Mevcut mac kayitlarini gorebilir',
      'Mac kayitlarini guncelleyebilir ve silebilir',
      'Ticket islemlerini gorebilir ve yonetebilir',
      'Kullanici rollerini degistirebilir',
      'Duyuru, rapor ve diger yonetim modullerine erisebilir',
    ];
  }

  if (role === 'moderator') {
    return [
      'Admin paneline sinirli erisir',
      'Mac ekleyebilir',
      'Mevcut mac kayitlarini gorebilir',
      'Mac kayitlarini guncelleyebilir ve silebilir',
      'Ticket islemlerine erisemez',
      'Ticket yukleme veya dusme yapamaz',
      'Yetki ayarlari ve diger admin modullerine erisemez',
    ];
  }

  return [
    'Admin paneline erisemez',
    'Mac ekleyemez',
    'Ticket islemlerine erisemez',
    'Standart kullanici ozelliklerini kullanir',
  ];
}

export default function AdminRoleManagementPage() {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [staffProfiles, setStaffProfiles] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [pendingRole, setPendingRole] = useState('user');
  const [lastMessage, setLastMessage] = useState('');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const suggestionRef = useRef(null);
  const { toast } = useToast();

  const profileRoleChanged = useMemo(
    () => profile && pendingRole && profile.role !== pendingRole,
    [pendingRole, profile]
  );
  const displayedRole = pendingRole || profile?.role || 'user';
  const displayedCapabilities = useMemo(
    () => getRoleCapabilities(displayedRole),
    [displayedRole]
  );

  const loadStaffProfiles = useCallback(async () => {
    setLoadingStaff(true);
    try {
      const { data, error } = await supabase.rpc('admin_list_staff_profiles');
      if (error) throw error;
      setStaffProfiles(data || []);
    } catch (error) {
      setStaffProfiles([]);
      toast({
        title: 'Yetkili listesi yuklenemedi',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoadingStaff(false);
    }
  }, [toast]);

  useEffect(() => {
    loadStaffProfiles();
  }, [loadStaffProfiles]);

  const fetchSuggestions = useCallback(async (value) => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    setSearching(true);
    try {
      const { data, error } = await supabase.rpc('admin_find_user_by_name_or_email', {
        p_search: trimmed,
      });
      if (error) throw error;
      setSuggestions(data || []);
      setShowSuggestions(true);
    } catch (error) {
      setSuggestions([]);
      toast({
        title: 'Kullanıcı aranamadı',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setSearching(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestions(query);
    }, 250);

    return () => clearTimeout(timer);
  }, [fetchSuggestions, query]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const loadUserProfile = useCallback(async (user) => {
    setSelectedUser(user);
    setQuery(user.name || user.username || user.email || '');
    setSuggestions([]);
    setShowSuggestions(false);
    setLoadingProfile(true);
    setLastMessage('');
    try {
      const { data, error } = await supabase.rpc('admin_get_user_role_profile', {
        p_user_id: user.id,
      });
      if (error) throw error;
      const nextProfile = data?.[0];
      if (!nextProfile) throw new Error('Profil bulunamadi.');
      setProfile(nextProfile);
      setPendingRole(nextProfile.role || 'user');
    } catch (error) {
      setProfile(null);
      toast({
        title: 'Profil yüklenemedi',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoadingProfile(false);
    }
  }, [toast]);

  const confirmSaveRole = async () => {
    if (!profileRoleChanged || !profile?.id) return;
    setSavingRole(true);
    setLastMessage('');
    try {
      const { data, error } = await supabase.rpc('admin_update_user_role', {
        p_user_id: profile.id,
        p_role: pendingRole,
      });
      if (error) throw error;
      const result = data?.[0];
      if (!result?.success) {
        throw new Error(result?.message || 'Rol guncellenemedi.');
      }
      const nextProfile = { ...profile, role: result.role };
      setProfile(nextProfile);
      setPendingRole(result.role);
      setLastMessage(result.message || 'Rol guncellendi.');
      await loadStaffProfiles();
      toast({
        title: 'Rol guncellendi',
        description: `${nextProfile.name || nextProfile.email} artik ${result.role}.`,
      });
    } catch (error) {
      toast({
        title: 'Rol guncellenemedi',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setSavingRole(false);
      setIsConfirmOpen(false);
    }
  };

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-5xl space-y-6">
        <div className="admin-page-header">
          <div className="flex items-center gap-3">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="admin-page-title">Yetki Ayarlari</h1>
              <p className="admin-page-subtitle">Kullanici ara, profilini incele ve rolunu user veya admin olarak guncelle.</p>
            </div>
          </div>
        </div>

        <div className="admin-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400" />
            <h2 className="admin-section-title">Aktif Admin ve Moderatorler</h2>
          </div>

          {loadingStaff ? (
            <div className="flex items-center justify-center py-5 text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : staffProfiles.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {staffProfiles.map((staffUser) => (
                <button
                  key={staffUser.id}
                  type="button"
                  onClick={() => loadUserProfile(staffUser)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    profile?.id === staffUser.id
                      ? 'border-cyan-500/50 bg-cyan-500/10'
                      : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-white">
                      {staffUser.name || staffUser.username || 'Adsiz Kullanici'}
                    </p>
                    <RoleBadge role={staffUser.role} />
                  </div>
                  <p className="truncate text-xs text-slate-400">{staffUser.email || 'E-posta yok'}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-sm text-slate-400">
              Aktif admin veya moderator bulunamadi.
            </div>
          )}
        </div>

        <div className="admin-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400" />
            <h2 className="admin-section-title">Kullanici Ara</h2>
          </div>

          <div ref={suggestionRef} className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Ad, kullanici adi veya e-posta ile ara..."
              className="admin-input pl-10"
            />

            {showSuggestions && !profile && query.trim().length >= 2 && (searching || suggestions.length > 0) && (
              <div className="absolute z-20 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950/95 p-2 shadow-2xl">
                {searching ? (
                  <div className="flex items-center justify-center py-5 text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </div>
                ) : (
                  suggestions.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => loadUserProfile(user)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left transition hover:bg-slate-800/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{user.name || user.username || 'Adsiz Kullanici'}</p>
                        <p className="truncate text-xs text-slate-400">{user.email || 'E-posta yok'}</p>
                      </div>
                      <div className="ml-3 shrink-0">
                        <RoleBadge role={user.role} />
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {(loadingProfile || profile) && (
          <div className="admin-card p-5 sm:p-6">
            {loadingProfile && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
              </div>
            )}

            {profile && !loadingProfile && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-xl font-bold text-white">{profile.name || profile.username || 'Adsiz Kullanici'}</h2>
                    <RoleBadge role={profile.role} />
                  </div>
                  <p className="text-sm text-slate-300">{profile.email || 'E-posta bilgisi yok'}</p>
                  <div className="grid gap-2 pt-2 text-xs text-slate-400 sm:grid-cols-2">
                    <p>Kullanici ID: <span className="font-mono text-slate-300">{profile.id}</span></p>
                    <p>Username: <span className="text-slate-300">{profile.username || '—'}</span></p>
                    <p>Ticket Bakiyesi: <span className="text-slate-300">{profile.tickets ?? 0}</span></p>
                    <p>VIP Bitis: <span className="text-slate-300">{formatDate(profile.vip_chat_expires_at)}</span></p>
                    <p>Kayit Tarihi: <span className="text-slate-300">{formatDate(profile.created_at)}</span></p>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-slate-400">
                  Rol degisikligi aninda yetkileri etkiler.
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Yetki Ozeti</h3>
                </div>

                <div className="grid gap-2">
                  {displayedCapabilities.map((capability) => (
                    <div
                      key={capability}
                      className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-300"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">Profil Tipi Ayarla</h3>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {['user', 'moderator', 'admin'].map((roleOption) => {
                    const active = pendingRole === roleOption;
                    const isAdminOption = roleOption === 'admin';
                    const isModeratorOption = roleOption === 'moderator';
                    return (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => setPendingRole(roleOption)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? isAdminOption
                              ? 'border-yellow-500/50 bg-yellow-500/10'
                              : isModeratorOption
                                ? 'border-cyan-500/50 bg-cyan-500/10'
                              : 'border-cyan-500/50 bg-cyan-500/10'
                            : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <RoleBadge role={roleOption} />
                          {active && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                        </div>
                        <p className="text-sm text-slate-300">
                          {isAdminOption
                            ? 'Admin panellerine, yonetim islemlerine ve kritik backend aksiyonlarina erisir.'
                            : isModeratorOption
                              ? 'Sadece mac girislerini ve mevcut mac kayitlarini yonetebilir; ticket islemlerine erisemez.'
                            : 'Standart kullanici olarak giris yapar; admin modullerine erisemez.'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {lastMessage && (
                  <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                    {lastMessage}
                  </div>
                )}

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">
                    Mevcut rol: <span className="font-semibold text-slate-300">{profile.role}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsConfirmOpen(true)}
                    disabled={!profileRoleChanged || savingRole}
                    className="admin-primary-button min-h-11 min-w-[180px] justify-center disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingRole ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
                    Rolu Guncelle
                  </button>
                </div>
              </div>
            </div>
            )}
          </div>
        )}

        <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
          <AlertDialogContent className="border-slate-700 bg-slate-950 text-white">
            <AlertDialogHeader>
              <AlertDialogTitle>Rol Degisikligini Onayla</AlertDialogTitle>
              <AlertDialogDescription className="text-slate-300">
                {profile?.name || profile?.email || 'Bu kullanici'} icin rol
                {' '}<span className="font-semibold text-white">{pendingRole}</span>{' '}
                olarak guncellenecek. Bu degisiklik kullanicinin panel erisimini aninda etkiler.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white">
                Vazgec
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmSaveRole}
                className="bg-cyan-600 text-white hover:bg-cyan-500"
              >
                Rolu Guncelle
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </main>
  );
}
