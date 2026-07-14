import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Loader2, Mail, ShieldCheck, Ticket, Calendar, Clock3, User, History,
  RefreshCcw, Crown, MessageSquare, VolumeX, Ban, Users, StickyNote, Trash2, Send,
  MapPin, Smartphone, AlertTriangle,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { useToast } from '@/components/ui/use-toast.js';

const ROLE_META = {
  admin: { label: 'Admin', className: 'border-rose-500/30 bg-rose-500/10 text-rose-300' },
  moderator: { label: 'Moderatör', className: 'border-sky-500/30 bg-sky-500/10 text-sky-300' },
  vip: { label: 'VIP', className: 'border-amber-500/30 bg-amber-500/10 text-amber-300' },
  user: { label: 'Üye', className: 'border-slate-600 bg-slate-800/80 text-slate-300' },
};
const roleMeta = (r) => ROLE_META[r] || { label: r || 'Üye', className: 'border-slate-600 bg-slate-800/80 text-slate-300' };

function getInitials(name, email) {
  const s = (name || email || '?').trim();
  const p = s.split(/[\s@.]+/).filter(Boolean);
  if (!p.length) return '?';
  return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[1][0]).toUpperCase();
}
const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }) : '—';

// Permanent ≈ yıl 2099. Süre presetleri ISO timestamp üretir.
const PERMANENT_ISO = '2099-12-31T23:59:59.000Z';
const inMinutes = (m) => new Date(Date.now() + m * 60000).toISOString();
const isActive = (iso) => !!iso && new Date(iso) > new Date();
const isPermanent = (iso) => !!iso && new Date(iso).getUTCFullYear() >= 2099;
const statusText = (iso) => (isPermanent(iso) ? 'Kalıcı' : `bitiş: ${fmtDateTime(iso)}`);

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{label}</div>
        <div className="mt-0.5 break-words text-sm text-white">{value}</div>
      </div>
    </div>
  );
}

const MUTE_PRESETS = [
  { label: '1 saat', until: () => inMinutes(60) },
  { label: '1 gün', until: () => inMinutes(1440) },
  { label: '7 gün', until: () => inMinutes(10080) },
  { label: 'Kalıcı', until: () => PERMANENT_ISO },
];
const BAN_PRESETS = [
  { label: '1 gün', until: () => inMinutes(1440) },
  { label: '7 gün', until: () => inMinutes(10080) },
  { label: '30 gün', until: () => inMinutes(43200) },
  { label: 'Kalıcı', until: () => PERMANENT_ISO },
];

export default function AdminUserProfilePage() {
  const { userId } = useParams();
  const { toast } = useToast();
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState([]);
  const [moderation, setModeration] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [shared, setShared] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [muteReason, setMuteReason] = useState('');
  const [banReason, setBanReason] = useState('');
  const [noteText, setNoteText] = useState('');
  const [busy, setBusy] = useState('');

  const refreshModeration = useCallback(async () => {
    const { data } = await supabase.rpc('admin_get_user_moderation_status', { p_user_id: userId });
    setModeration(data?.[0] || null);
  }, [userId]);

  const refreshNotes = useCallback(async () => {
    const { data } = await supabase.rpc('admin_list_user_notes', { p_user_id: userId });
    setNotes(data || []);
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    try {
      const [prof, hist, mod, sess, sh, nt] = await Promise.all([
        supabase.rpc('admin_get_user_role_profile', { p_user_id: userId }),
        supabase.rpc('admin_get_user_full_history', { p_user_id: userId }),
        supabase.rpc('admin_get_user_moderation_status', { p_user_id: userId }),
        supabase.rpc('admin_get_user_session_history', { p_user_id: userId }),
        supabase.rpc('admin_detect_shared_accounts', { p_user_id: userId }),
        supabase.rpc('admin_list_user_notes', { p_user_id: userId }),
      ]);
      if (prof.error) throw prof.error;
      const row = prof.data?.[0] || null;
      if (!row) { setProfile(null); setError('Kullanıcı bulunamadı.'); return; }
      setProfile(row);
      setHistory(hist.error ? [] : hist.data || []);
      setModeration(mod.error ? null : mod.data?.[0] || null);
      setSessions(sess.error ? [] : sess.data || []);
      setShared(sh.error ? [] : sh.data || []);
      setNotes(nt.error ? [] : nt.data || []);
    } catch (err) {
      setProfile(null);
      setError(err?.message || 'Profil yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const doMute = useCallback(async (untilIso) => {
    setBusy('mute');
    const { error: e } = await supabase.rpc('admin_set_user_muted', {
      p_user_id: userId, p_until: untilIso, p_reason: untilIso ? (muteReason.trim() || null) : null,
    });
    if (e) toast({ title: 'Susturma başarısız', description: e.message, variant: 'destructive' });
    else { toast({ title: untilIso ? 'Kullanıcı susturuldu' : 'Susturma kaldırıldı' }); setMuteReason(''); await refreshModeration(); }
    setBusy('');
  }, [userId, muteReason, refreshModeration, toast]);

  const doBan = useCallback(async (untilIso) => {
    if (untilIso && !window.confirm('Bu kullanıcıyı banlamak (girişini engellemek) üzeresiniz. Devam edilsin mi?')) return;
    setBusy('ban');
    const { error: e } = await supabase.rpc('admin_set_user_banned', {
      p_user_id: userId, p_until: untilIso, p_reason: untilIso ? (banReason.trim() || null) : null,
    });
    if (e) toast({ title: 'İşlem başarısız', description: e.message, variant: 'destructive' });
    else { toast({ title: untilIso ? 'Kullanıcı banlandı' : 'Ban kaldırıldı' }); setBanReason(''); await refreshModeration(); }
    setBusy('');
  }, [userId, banReason, refreshModeration, toast]);

  const addNote = useCallback(async () => {
    const t = noteText.trim();
    if (!t) return;
    setBusy('note');
    const { error: e } = await supabase.rpc('admin_add_user_note', { p_user_id: userId, p_note: t });
    if (e) toast({ title: 'Not eklenemedi', description: e.message, variant: 'destructive' });
    else { setNoteText(''); await refreshNotes(); }
    setBusy('');
  }, [userId, noteText, refreshNotes, toast]);

  const deleteNote = useCallback(async (id) => {
    const { error: e } = await supabase.rpc('admin_delete_user_note', { p_note_id: id });
    if (e) toast({ title: 'Not silinemedi', description: e.message, variant: 'destructive' });
    else await refreshNotes();
  }, [refreshNotes, toast]);

  const vipActive = useMemo(
    () => profile?.vip_chat_expires_at && new Date(profile.vip_chat_expires_at) > new Date(), [profile]);
  const meta = roleMeta(profile?.role);
  const muted = isActive(moderation?.muted_until);
  const banned = isActive(moderation?.banned_until);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to="/admin/canli-kullanicilar"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-slate-800">
          <ArrowLeft className="h-4 w-4" /> Canlı Kullanıcılar
        </Link>
        <button type="button" onClick={load} disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50">
          <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/40 py-16 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Profil yükleniyor…
        </div>
      ) : error || !profile ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 px-4 py-10 text-center text-rose-200">{error || 'Kullanıcı bulunamadı.'}</div>
      ) : (
        <>
          {/* Header */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500/30 to-sky-700/30 text-lg font-bold text-cyan-200 ring-1 ring-slate-700">
                {getInitials(profile.name, profile.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-semibold text-white">{profile.name || 'İsimsiz Üye'}</h1>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}>
                    <ShieldCheck className="h-3 w-3" /> {meta.label}
                  </span>
                  {vipActive ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300"><Crown className="h-3 w-3" /> VIP</span>
                  ) : null}
                  {banned ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200"><Ban className="h-3 w-3" /> BANLI</span>
                  ) : null}
                  {muted ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-200"><VolumeX className="h-3 w-3" /> SUSTURULMUŞ</span>
                  ) : null}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-400"><Mail className="h-3.5 w-3.5" /><span className="break-all">{profile.email || '—'}</span></div>
                {profile.username ? (<div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><User className="h-3.5 w-3.5" /> @{profile.username}</div>) : null}
              </div>
            </div>
          </div>

          {/* Info grid */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InfoRow icon={Ticket} label="Bilet" value={profile.tickets ?? 0} />
            <InfoRow icon={MessageSquare} label="Thread açabilir" value={profile.can_create_thread ? 'Evet' : 'Hayır'} />
            <InfoRow icon={Calendar} label="Üyelik" value={fmtDate(profile.created_at)} />
            <InfoRow icon={Clock3} label="Son güncelleme" value={fmtDateTime(profile.updated_at)} />
            <InfoRow icon={Crown} label="VIP sohbet bitiş" value={profile.vip_chat_expires_at ? `${fmtDateTime(profile.vip_chat_expires_at)}${vipActive ? '' : ' (dolmuş)'}` : 'Yok'} />
            <InfoRow icon={User} label="Kullanıcı ID" value={<span className="break-all font-mono text-xs text-slate-400">{profile.id}</span>} />
          </div>

          {/* Moderasyon */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200"><ShieldCheck className="h-4 w-4 text-slate-500" /> Moderasyon</h2>

            {/* Mute */}
            <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm">
                <VolumeX className="h-4 w-4 text-orange-400" />
                <span className="font-medium text-white">Susturma</span>
                {muted ? (
                  <span className="text-xs text-orange-300">aktif — {statusText(moderation.muted_until)}{moderation.muted_reason ? ` · "${moderation.muted_reason}"` : ''}</span>
                ) : (<span className="text-xs text-slate-500">aktif değil</span>)}
              </div>
              <input value={muteReason} onChange={(e) => setMuteReason(e.target.value)} placeholder="Sebep (opsiyonel)"
                className="mb-2 w-full rounded-md border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none" />
              <div className="flex flex-wrap gap-1.5">
                {MUTE_PRESETS.map((p) => (
                  <button key={p.label} type="button" disabled={busy === 'mute'} onClick={() => doMute(p.until())}
                    className="rounded-md border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-xs font-medium text-orange-200 transition-colors hover:bg-orange-500/20 disabled:opacity-50">{p.label}</button>
                ))}
                {muted ? (
                  <button type="button" disabled={busy === 'mute'} onClick={() => doMute(null)}
                    className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-50">Kaldır</button>
                ) : null}
              </div>
            </div>

            {/* Ban */}
            <div className="mt-3 rounded-lg border border-slate-800 bg-slate-900/40 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm">
                <Ban className="h-4 w-4 text-rose-400" />
                <span className="font-medium text-white">Ban (giriş engelle)</span>
                {banned ? (
                  <span className="text-xs text-rose-300">aktif — {statusText(moderation.banned_until)}{moderation.banned_reason ? ` · "${moderation.banned_reason}"` : ''}</span>
                ) : (<span className="text-xs text-slate-500">aktif değil</span>)}
              </div>
              <input value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="Sebep (opsiyonel)"
                className="mb-2 w-full rounded-md border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none" />
              <div className="flex flex-wrap gap-1.5">
                {BAN_PRESETS.map((p) => (
                  <button key={p.label} type="button" disabled={busy === 'ban'} onClick={() => doBan(p.until())}
                    className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-50">{p.label}</button>
                ))}
                {banned ? (
                  <button type="button" disabled={busy === 'ban'} onClick={() => doBan(null)}
                    className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-50">Kaldır</button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Şüpheli / çoklu hesap */}
          {shared.length > 0 ? (
            <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4" /> Aynı IP'yi paylaşan hesaplar <span className="text-xs font-normal text-amber-400/80">({shared.length})</span>
              </h2>
              <ul className="space-y-1.5">
                {shared.map((s) => (
                  <li key={s.user_id} className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/20 bg-slate-900/40 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <Link to={`/admin/uye/${s.user_id}`} className="font-medium text-cyan-300 hover:underline">{s.name || s.email || s.user_id}</Link>
                      <div className="text-slate-500">{s.email} · IP {s.shared_ip} · {s.sessions} oturum</div>
                    </div>
                    <span className="shrink-0 text-slate-500">{fmtDateTime(s.last_seen_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Oturum & cihaz geçmişi */}
          <div className="mt-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Smartphone className="h-4 w-4 text-slate-500" /> Oturum & Cihaz Geçmişi <span className="text-xs font-normal text-slate-500">({sessions.length})</span>
            </h2>
            {sessions.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-6 text-center text-sm text-slate-500">Kayıtlı oturum yok.</div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="min-w-full text-xs">
                  <thead><tr className="border-b border-slate-800 text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2">Tarih</th><th className="px-3 py-2">IP</th><th className="px-3 py-2">Konum</th><th className="px-3 py-2">Cihaz</th><th className="px-3 py-2">Sayfa</th>
                  </tr></thead>
                  <tbody>
                    {sessions.map((s, i) => (
                      <tr key={`${s.session_id}-${i}`} className="border-b border-slate-900/70 text-slate-300">
                        <td className="whitespace-nowrap px-3 py-1.5">{fmtDateTime(s.last_seen_at)}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 font-mono text-slate-400">{s.ip_address_masked || '—'}</td>
                        <td className="whitespace-nowrap px-3 py-1.5"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3 text-slate-600" />{s.country_name || s.country_code || 'Bilinmiyor'}</span></td>
                        <td className="whitespace-nowrap px-3 py-1.5">{(s.device_label || '?')}<span className="text-slate-600"> · </span>{(s.browser_label || '?')}</td>
                        <td className="max-w-[160px] truncate px-3 py-1.5 font-mono text-cyan-300/80" title={s.current_path}>{s.current_path || '/'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Admin notları */}
          <div className="mt-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <StickyNote className="h-4 w-4 text-slate-500" /> Admin Notları <span className="text-xs font-normal text-slate-500">({notes.length})</span>
            </h2>
            <div className="mb-2 flex gap-2">
              <input value={noteText} onChange={(e) => setNoteText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addNote(); }}
                placeholder="Bu kullanıcı hakkında iç not ekle…"
                className="flex-1 rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none" />
              <button type="button" onClick={addNote} disabled={busy === 'note' || !noteText.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-sm font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 disabled:opacity-50">
                <Send className="h-3.5 w-3.5" /> Ekle
              </button>
            </div>
            {notes.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-5 text-center text-sm text-slate-500">Henüz not yok.</div>
            ) : (
              <ul className="space-y-1.5">
                {notes.map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="break-words text-sm text-white">{n.note}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{n.admin_email || 'admin'} · {fmtDateTime(n.created_at)}</div>
                    </div>
                    <button type="button" onClick={() => deleteNote(n.id)} title="Notu sil"
                      className="shrink-0 rounded p-1 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* İşlem geçmişi */}
          <div className="mt-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <History className="h-4 w-4 text-slate-500" /> İşlem Geçmişi <span className="text-xs font-normal text-slate-500">({history.length})</span>
            </h2>
            {history.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-6 text-center text-sm text-slate-500">Kayıtlı işlem geçmişi yok.</div>
            ) : (
              <ul className="space-y-1.5">
                {history.map((ev, i) => (
                  <li key={`${ev.event_time}-${i}`} className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white">{ev.event_type || 'işlem'}</span>
                        {typeof ev.amount === 'number' && ev.amount !== 0 ? (
                          <span className={`text-xs font-semibold tabular-nums ${ev.amount > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{ev.amount > 0 ? `+${ev.amount}` : ev.amount}</span>
                        ) : null}
                      </div>
                      {ev.description ? <div className="mt-0.5 break-words text-xs text-slate-400">{ev.description}</div> : null}
                      {ev.actor_email ? <div className="mt-0.5 text-[11px] text-slate-600">İşlem: {ev.actor_email}</div> : null}
                    </div>
                    <time className="shrink-0 whitespace-nowrap text-[11px] text-slate-500">{fmtDateTime(ev.event_time)}</time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
