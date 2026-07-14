import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Send, Users, User, Shield, Globe, Loader2, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';

const MESSAGE_DRAFT_STORAGE_KEY = 'admin_notification_draft_v1';

const TARGET_OPTIONS = [
  { value: 'all',     label: 'Herkese',             desc: 'Tüm kullanıcılar',            icon: <Globe className="w-5 h-5" />,  color: 'blue'   },
  { value: 'regular', label: 'Normal Kullanıcılar',  desc: 'Admin olmayanlar',             icon: <Users className="w-5 h-5" />,  color: 'green'  },
  { value: 'admins',  label: 'Sadece Adminler',      desc: 'Admin rolündeki kullanıcılar', icon: <Shield className="w-5 h-5" />, color: 'yellow' },
  { value: 'user',    label: 'Seçili Kullanıcılar',  desc: 'Bir veya daha fazla kişi',    icon: <User className="w-5 h-5" />,   color: 'purple' },
];

const COLOR_CLASSES = {
  blue:   { border: 'border-blue-500/60',   bg: 'bg-blue-500/10',   text: 'text-blue-300',   icon: 'text-blue-400'   },
  green:  { border: 'border-green-500/60',  bg: 'bg-green-500/10',  text: 'text-green-300',  icon: 'text-green-400'  },
  yellow: { border: 'border-yellow-500/60', bg: 'bg-yellow-500/10', text: 'text-yellow-300', icon: 'text-yellow-400' },
  purple: { border: 'border-purple-500/60', bg: 'bg-purple-500/10', text: 'text-purple-300', icon: 'text-purple-400' },
};

export default function AdminMesajYonetimiPage() {
  const [targetType, setTargetType] = useState(() => {
    try {
      const saved = localStorage.getItem(MESSAGE_DRAFT_STORAGE_KEY);
      return saved ? JSON.parse(saved).targetType || 'all' : 'all';
    } catch {
      return 'all';
    }
  });
  const [selectedUsers, setSelectedUsers] = useState(() => {
    try {
      const saved = localStorage.getItem(MESSAGE_DRAFT_STORAGE_KEY);
      return saved ? JSON.parse(saved).selectedUsers || [] : [];
    } catch {
      return [];
    }
  }); // [{id, name, role}]
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [title, setTitle] = useState(() => {
    try {
      const saved = localStorage.getItem(MESSAGE_DRAFT_STORAGE_KEY);
      return saved ? JSON.parse(saved).title || '' : '';
    } catch {
      return '';
    }
  });
  const [body, setBody] = useState(() => {
    try {
      const saved = localStorage.getItem(MESSAGE_DRAFT_STORAGE_KEY);
      return saved ? JSON.parse(saved).body || '' : '';
    } catch {
      return '';
    }
  });
  const [sending, setSending] = useState(false);
  const [flash, setFlash] = useState(null);
  const [sentList, setSentList] = useState([]);
  const [loadingSent, setLoadingSent] = useState(true);

  const showFlash = (type, message) => {
    setFlash({ type, message });
    setTimeout(() => setFlash(null), 3000);
  };

  const searchUsers = useCallback(async (q) => {
    if (!q || q.trim().length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const { data, error } = await supabase.rpc('admin_search_users_for_notify', { p_search: q.trim() });
      if (error) throw error;
      // Zaten seçilenleri filtrele
      setSearchResults((data || []).filter(u => !selectedUsers.find(s => s.id === u.id)));
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  }, [selectedUsers]);

  useEffect(() => {
    const t = setTimeout(() => searchUsers(userSearch), 350);
    return () => clearTimeout(t);
  }, [userSearch, searchUsers]);

  const addUser = (u) => {
    if (selectedUsers.find(s => s.id === u.id)) return;
    setSelectedUsers(prev => [...prev, u]);
    setUserSearch('');
    setSearchResults([]);
  };

  const removeUser = (id) => setSelectedUsers(prev => prev.filter(u => u.id !== id));

  const loadSentNotifications = useCallback(async () => {
    setLoadingSent(true);
    try {
      const { data, error } = await supabase.rpc('admin_get_sent_notifications');
      if (error) throw error;
      setSentList(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSent(false);
    }
  }, []);

  useEffect(() => { loadSentNotifications(); }, [loadSentNotifications]);

  useEffect(() => {
    try {
      localStorage.setItem(MESSAGE_DRAFT_STORAGE_KEY, JSON.stringify({
        targetType,
        selectedUsers,
        title,
        body,
      }));
    } catch (error) {
      console.error('[AdminMesajYonetimiPage] draft save failed:', error);
    }
  }, [targetType, selectedUsers, title, body]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (targetType === 'user' && selectedUsers.length === 0) {
      showFlash('error', 'En az bir kullanıcı seçin');
      return;
    }
    setSending(true);
    try {
      const { error } = await supabase.rpc('send_notification', {
        p_title: title.trim(),
        p_body: body.trim(),
        p_target_type: targetType,
        p_target_user_ids: targetType === 'user' ? selectedUsers.map(u => u.id) : null,
      });
      if (error) throw error;
      showFlash('success', `Bildirim gönderildi${targetType === 'user' ? ` (${selectedUsers.length} kişi)` : ''}`);
      setTitle('');
      setBody('');
      setSelectedUsers([]);
      setUserSearch('');
      setTargetType('all');
      try {
        localStorage.removeItem(MESSAGE_DRAFT_STORAGE_KEY);
      } catch (error) {
        console.error('[AdminMesajYonetimiPage] draft clear failed:', error);
      }
      await loadSentNotifications();
    } catch (err) {
      showFlash('error', err.message || 'Gönderim başarısız');
    } finally {
      setSending(false);
    }
  };

  const targetLabel = (n) => {
    if (n.target_type === 'all') return 'Herkes';
    if (n.target_type === 'admins') return 'Adminler';
    if (n.target_type === 'regular') return 'Normal Kullanıcılar';
    if (n.target_type === 'user') return 'Seçili Kullanıcı';
    return n.target_type;
  };

  const canSend = title.trim() && body.trim() && (targetType !== 'user' || selectedUsers.length > 0);

  return (
    <main className="admin-shell min-h-screen text-white">
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-none"
          >
            <div className={`px-4 py-2 rounded-lg border shadow-xl text-sm font-semibold ${
              flash.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}>{flash.message}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="admin-container max-w-4xl space-y-6">
        <div className="admin-page-header">
          <div className="flex items-center gap-3">
          <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="admin-page-title">Mesaj Yönetimi</h1>
            <p className="admin-page-subtitle">Hedef kitleyi seçin, bildirimi hazırlayın ve gönderilen mesajları takip edin.</p>
          </div>
          </div>
        </div>

        {/* Compose */}
        <section className="admin-card p-5 sm:p-6 space-y-5">
          <h2 className="admin-section-title">Yeni Bildirim</h2>

          {/* Target selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {TARGET_OPTIONS.map((opt) => {
              const c = COLOR_CLASSES[opt.color];
              const active = targetType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { setTargetType(opt.value); setSelectedUsers([]); setUserSearch(''); }}
                  className={`flex items-center gap-3 p-4 rounded-2xl border transition-all text-left
                    ${active ? `${c.border} ${c.bg}` : 'border-slate-700 bg-slate-800/40 hover:border-slate-600'}`}
                >
                  <span className={active ? c.icon : 'text-slate-500'}>{opt.icon}</span>
                  <div>
                    <p className={`text-xs font-bold ${active ? c.text : 'text-slate-300'}`}>{opt.label}</p>
                    <p className="text-[10px] text-slate-500">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Multi-user selector */}
          {targetType === 'user' && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                Kullanıcı Seç <span className="text-purple-400 normal-case font-normal">({selectedUsers.length} seçili)</span>
              </label>

              {/* Seçili kullanıcılar chips */}
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-2 p-3 rounded-2xl bg-slate-950/45 border border-slate-700">
                  {selectedUsers.map((u) => (
                    <span key={u.id} className="flex items-center gap-1 px-2 py-1 rounded-md bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-medium">
                      {u.name}
                      {u.role === 'admin' && <span className="text-[9px] text-yellow-400 ml-0.5">(admin)</span>}
                      <button type="button" onClick={() => removeUser(u.id)} className="ml-1 text-purple-400 hover:text-white transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Arama kutusu */}
              <div className="relative">
                <div className="flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/60 border border-slate-700 focus-within:border-purple-500/60 transition-colors">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Kullanıcı adı ara ve + ile ekle..."
                    className="flex-1 bg-transparent text-white text-sm outline-none placeholder:text-slate-500"
                  />
                  {searching && <Loader2 className="w-4 h-4 text-slate-400 animate-spin shrink-0" />}
                </div>

                {searchResults.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
                    {searchResults.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => addUser(u)}
                        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 transition-colors text-left group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-white">{u.name}</span>
                          {u.role === 'admin' && <span className="text-[10px] text-yellow-400 border border-yellow-500/40 px-1.5 py-0.5 rounded">admin</span>}
                        </div>
                        <span className="text-xs text-purple-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity">+ Ekle</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Başlık <span className="text-red-400">*</span></label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                placeholder="Bildirim başlığı"
                className="admin-input"
                required
              />
              <p className="text-[10px] text-slate-500 text-right">{title.length}/100</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Mesaj İçeriği <span className="text-red-400">*</span></label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={1000}
                rows={4}
                placeholder="Mesaj içeriği..."
                className="admin-textarea resize-none"
                required
              />
              <p className="text-[10px] text-slate-500 text-right">{body.length}/1000</p>
            </div>

            <button
              type="submit"
              disabled={sending || !canSend}
              className="admin-primary-button w-full"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {sending ? 'Gönderiliyor...' : 'Bildirimi Gönder'}
            </button>
          </form>
        </section>

        {/* Sent list */}
        <section className="admin-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="admin-section-title">Gönderilen Bildirimler</h2>
            <button type="button" onClick={loadSentNotifications} className="admin-secondary-button min-h-9 text-xs">Yenile</button>
          </div>
          {loadingSent ? (
            <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-slate-500" /></div>
          ) : sentList.length === 0 ? (
            <div className="admin-empty-state">Henüz bildirim gönderilmemiş.</div>
          ) : (
            <div className="space-y-2">
              {sentList.map((n) => (
                <div key={n.id} className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{n.title}</p>
                    <span className="shrink-0 text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">{targetLabel(n)}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-slate-600">{new Date(n.created_at).toLocaleString('tr-TR')}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
