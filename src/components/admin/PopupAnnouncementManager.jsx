import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ImageIcon, Loader2, Send, Trash2, Edit, Search, User, Globe, X, LayoutPanelTop, Terminal, AlertCircle, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/components/ui/use-toast';
import { supabase, checkSupabaseConnection } from '@/lib/supabaseClient';
import {
  createPopupAnnouncement,
  deletePopupAnnouncement,
  getAllPopupAnnouncements,
  updatePopupAnnouncement,
} from '@/lib/popupAnnouncementService';

const POPUP_ANNOUNCEMENT_DRAFT_KEY = 'popup_announcement_manager_draft_v1';

const emptyForm = {
  title: '',
  content: '',
  imageUrl: '',
  displaySeconds: 10,
  targetType: 'all',
  targetUser: null,
};

export default function PopupAnnouncementManager() {
  const [popups, setPopups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [debugInfo, setDebugInfo] = useState({
    connectionStatus: 'checking',
    lastError: null,
    authStatus: 'unknown',
  });
  const { toast } = useToast();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(POPUP_ANNOUNCEMENT_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);

      if (draft?.createForm) {
        setCreateForm((prev) => ({ ...prev, ...draft.createForm }));
      }

      if (draft?.editForm) {
        setEditForm((prev) => ({ ...prev, ...draft.editForm }));
      }

      if (typeof draft?.editingId === 'string' || draft?.editingId === null) {
        setEditingId(draft.editingId);
      }

      if (typeof draft?.userSearch === 'string') {
        setUserSearch(draft.userSearch);
      }
    } catch (error) {
      console.error('[PopupAnnouncementManager] draft restore failed:', error);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        POPUP_ANNOUNCEMENT_DRAFT_KEY,
        JSON.stringify({
          createForm,
          editForm,
          editingId,
          userSearch,
        })
      );
    } catch (error) {
      console.error('[PopupAnnouncementManager] draft save failed:', error);
    }
  }, [createForm, editForm, editingId, userSearch]);

  const fetchPopups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllPopupAnnouncements();
      setPopups(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    fetchPopups();
  }, [fetchPopups]);

  const checkHealth = useCallback(async () => {
    const conn = await checkSupabaseConnection();
    const { data: { session } } = await supabase.auth.getSession();
    setDebugInfo({
      connectionStatus: conn.success ? 'connected' : 'error',
      lastError: conn.error ? conn.error.message : null,
      authStatus: session ? 'authenticated' : 'unauthenticated',
    });
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const searchUsers = useCallback(async (q) => {
    if (!q || q.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const { data, error } = await supabase.rpc('admin_search_users_for_notify', { p_search: q.trim() });
      if (error) throw error;
      setSearchResults(data || []);
    } catch (error) {
      console.error(error);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchUsers(userSearch), 300);
    return () => clearTimeout(timer);
  }, [searchUsers, userSearch]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const result = await createPopupAnnouncement(createForm.title, createForm.content, {
        imageUrl: createForm.imageUrl,
        displaySeconds: createForm.displaySeconds,
        targetType: createForm.targetType,
        targetUserId: createForm.targetType === 'user' ? createForm.targetUser?.id : null,
      });
      if (!result.success) {
        toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      setCreateForm(emptyForm);
      setUserSearch('');
      setSearchResults([]);
      localStorage.removeItem(POPUP_ANNOUNCEMENT_DRAFT_KEY);
      await fetchPopups();
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (id) => {
    const result = await updatePopupAnnouncement(id, editForm.title, editForm.content, {
      imageUrl: editForm.imageUrl,
      displaySeconds: editForm.displaySeconds,
      targetType: editForm.targetType,
      targetUserId: editForm.targetType === 'user' ? editForm.targetUser?.id : null,
    });
    if (!result.success) {
      toast({ title: 'Hata', description: result.error, variant: 'destructive' });
      return;
    }
    toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
    setEditingId(null);
    setEditForm(emptyForm);
    setUserSearch('');
    setSearchResults([]);
    localStorage.removeItem(POPUP_ANNOUNCEMENT_DRAFT_KEY);
    await fetchPopups();
  };

  const handleDelete = async (id) => {
    setDeleting(id);
    try {
      const result = await deletePopupAnnouncement(id);
      if (!result.success) {
        toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      await fetchPopups();
    } finally {
      setDeleting(null);
    }
  };

  const startEdit = (popup) => {
    setEditingId(popup.id);
    setEditForm({
      title: popup.title || '',
      content: popup.content || '',
      imageUrl: popup.image_url || '',
      displaySeconds: popup.display_seconds || 10,
      targetType: popup.target_type || 'all',
      targetUser: popup.target_type === 'user' && popup.target_user_id
        ? {
            id: popup.target_user_id,
            name: popup.target_user_name || popup.target_user_email || 'Seçili Kullanıcı',
            email: popup.target_user_email || '',
          }
        : null,
    });
  };

  const renderUserPicker = (mode) => {
    const form = mode === 'create' ? createForm : editForm;
    const setForm = mode === 'create' ? setCreateForm : setEditForm;
    if (form.targetType !== 'user') return null;

    return (
      <div className="space-y-2">
        <label className="ml-1 text-sm font-medium text-slate-300">Kullanıcı Seç</label>
        {form.targetUser && (
          <div className="flex items-center justify-between rounded-xl border border-purple-500/40 bg-purple-500/10 px-3 py-2 text-sm text-purple-200">
            <span>
              {form.targetUser.name}
              {form.targetUser.email ? ` (${form.targetUser.email})` : ''}
            </span>
            <button type="button" onClick={() => setForm((prev) => ({ ...prev, targetUser: null }))} className="text-purple-300 transition hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="relative">
          <div className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 transition-colors focus-within:border-purple-500/60">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Kullanıcı ara..."
              className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
            {searching && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
          </div>
          {searchResults.length > 0 && (
            <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-700 bg-slate-800 shadow-xl">
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, targetUser: u }));
                    setUserSearch('');
                    setSearchResults([]);
                  }}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left transition-colors hover:bg-slate-700"
                >
                  <span className="text-sm text-white">{u.name}</span>
                  <span className="text-[10px] text-purple-300">Seç</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-6xl space-y-6">
        <motion.header className="admin-page-header" initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}>
          <div className="flex items-center gap-3">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900">
              <LayoutPanelTop className="h-5 w-5 text-purple-300" />
            </div>
            <div>
              <h1 className="admin-page-title">Pop-up Duyuru Modulu</h1>
              <p className="admin-page-subtitle">Banner sisteminden tamamen bağımsız pop-up akışı burada yönetilir.</p>
            </div>
          </div>
          <Link to="/admin/duyurular" className="admin-secondary-button">
            Banner Duyurular
          </Link>
        </motion.header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <motion.div className="lg:col-span-2" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <Card className="admin-card">
              <CardHeader>
                <CardTitle className="text-xl text-slate-100">Yeni Pop-up Oluştur</CardTitle>
                <CardDescription className="text-slate-400">Bu modül sadece popup kayıtları üretir; klasik duyurularla veri paylaşmaz.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <label className="ml-1 text-sm font-medium text-slate-300">Başlık</label>
                  <Input value={createForm.title} onChange={(e) => setCreateForm((prev) => ({ ...prev, title: e.target.value }))} className="admin-input" maxLength={255} />
                </div>
                <div className="space-y-2">
                  <label className="ml-1 text-sm font-medium text-slate-300">İçerik</label>
                  <Textarea value={createForm.content} onChange={(e) => setCreateForm((prev) => ({ ...prev, content: e.target.value }))} className="admin-textarea min-h-[150px] resize-none" maxLength={5000} />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="ml-1 text-sm font-medium text-slate-300">Hedef</label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button type="button" onClick={() => setCreateForm((prev) => ({ ...prev, targetType: 'all', targetUser: null }))} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm transition ${createForm.targetType === 'all' ? 'border-blue-500/60 bg-blue-500/10 text-blue-300' : 'border-slate-700 bg-slate-800/40 text-slate-300'}`}>
                        <Globe className="h-4 w-4" />
                        Herkese
                      </button>
                      <button type="button" onClick={() => setCreateForm((prev) => ({ ...prev, targetType: 'user' }))} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm transition ${createForm.targetType === 'user' ? 'border-purple-500/60 bg-purple-500/10 text-purple-300' : 'border-slate-700 bg-slate-800/40 text-slate-300'}`}>
                        <User className="h-4 w-4" />
                        Seçili Kullanıcı
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="ml-1 text-sm font-medium text-slate-300">Ekranda Kalma Süresi (sn)</label>
                    <Input type="number" min={1} max={60} value={createForm.displaySeconds} onChange={(e) => setCreateForm((prev) => ({ ...prev, displaySeconds: Number(e.target.value || 10) }))} className="admin-input" />
                  </div>
                </div>
                {renderUserPicker('create')}
                <div className="space-y-2">
                  <label className="ml-1 text-sm font-medium text-slate-300">1080x1080 Görsel URL</label>
                  <Input value={createForm.imageUrl} onChange={(e) => setCreateForm((prev) => ({ ...prev, imageUrl: e.target.value }))} className="admin-input" maxLength={2048} />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="button" onClick={handleCreate} disabled={creating} className="h-12 w-full bg-gradient-to-r from-purple-600 to-pink-600 text-base font-semibold hover:from-purple-500 hover:to-pink-500">
                  {creating ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Send className="mr-2 h-5 w-5" />}
                  {creating ? 'Yayınlanıyor...' : 'Pop-up Yayınla'}
                </Button>
              </CardFooter>
            </Card>
          </motion.div>

          <Card className="bg-slate-950 border-slate-800/80">
            <CardHeader className="pb-3 border-b border-slate-800/80">
              <CardTitle className="flex items-center gap-2 text-sm font-mono text-slate-400">
                <Terminal className="w-4 h-4" />
                System Diagnostics
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm gap-4">
                  <span className="text-slate-500">Supabase Connection</span>
                  <span className={`flex items-center gap-1.5 font-medium ${debugInfo.connectionStatus === 'connected' ? 'text-green-400' : 'text-red-400'}`}>
                    {debugInfo.connectionStatus === 'connected' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {debugInfo.connectionStatus.toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm gap-4">
                  <span className="text-slate-500">Auth Status</span>
                  <span className={`flex items-center gap-1.5 font-medium ${debugInfo.authStatus === 'authenticated' ? 'text-green-400' : 'text-yellow-400'}`}>
                    {debugInfo.authStatus === 'authenticated' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {debugInfo.authStatus.toUpperCase()}
                  </span>
                </div>
              </div>
              {debugInfo.lastError && (
                <div className="rounded border border-red-900/50 bg-red-950/30 p-3">
                  <p className="break-all font-mono text-xs text-red-400">Error: {debugInfo.lastError}</p>
                </div>
              )}
              <Alert className="bg-yellow-900/20 border-yellow-800/30 text-yellow-200">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Duyuru modülü sadece banner içerikleri yönetir. Pop-up akışı ayrı modüldedir.
                </AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs h-8 border-slate-700 bg-slate-900 hover:bg-slate-800"
                onClick={checkHealth}
              >
                Durumu Yenile
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-white">Mevcut Pop-up Duyuruları</h2>
          {loading ? (
            [...Array(3)].map((_, i) => <Skeleton key={i} className="h-56 w-full bg-slate-800" />)
          ) : popups.length === 0 ? (
            <Card className="border-slate-800 bg-slate-900/80">
              <CardContent className="p-12 text-center text-slate-400">
                <ImageIcon className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p>Henüz pop-up duyuru bulunmuyor.</p>
              </CardContent>
            </Card>
          ) : (
            popups.map((popup) => (
              <motion.div key={popup.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                <Card className="border-slate-800 bg-slate-900/80">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">ID: {popup.id}</Badge>
                        <Badge variant="secondary">{popup.target_type === 'user' ? 'Seçili Kullanıcı' : 'Herkes'}</Badge>
                        <span className="text-sm text-slate-400">{new Date(popup.created_at).toLocaleString('tr-TR')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {editingId !== popup.id && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => startEdit(popup)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="outline" size="sm" className="text-red-400 hover:text-red-300">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="border-slate-800 bg-slate-900">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Pop-up duyurusunu sil</AlertDialogTitle>
                                  <AlertDialogDescription>Bu işlem geri alınamaz.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>İptal</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(popup.id)} className="bg-red-600 hover:bg-red-700">
                                    {deleting === popup.id ? 'Siliniyor...' : 'Sil'}
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {editingId === popup.id ? (
                      <>
                        <Input value={editForm.title} onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))} className="border-slate-700 bg-slate-950 text-white" maxLength={255} />
                        <Textarea value={editForm.content} onChange={(e) => setEditForm((prev) => ({ ...prev, content: e.target.value }))} className="min-h-[120px] border-slate-700 bg-slate-950 text-white" maxLength={5000} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <select value={editForm.targetType} onChange={(e) => setEditForm((prev) => ({ ...prev, targetType: e.target.value, targetUser: e.target.value === 'user' ? prev.targetUser : null }))} className="admin-input">
                            <option value="all">Herkese</option>
                            <option value="user">Seçili Kullanıcı</option>
                          </select>
                          <Input type="number" min={1} max={60} value={editForm.displaySeconds} onChange={(e) => setEditForm((prev) => ({ ...prev, displaySeconds: Number(e.target.value || 10) }))} className="border-slate-700 bg-slate-950 text-white" />
                        </div>
                        {renderUserPicker('edit')}
                        <Input value={editForm.imageUrl} onChange={(e) => setEditForm((prev) => ({ ...prev, imageUrl: e.target.value }))} className="border-slate-700 bg-slate-950 text-white" maxLength={2048} />
                        <div className="flex gap-2">
                          <Button onClick={() => handleUpdate(popup.id)} className="bg-blue-600 hover:bg-blue-700">Kaydet</Button>
                          <Button variant="outline" onClick={() => { setEditingId(null); setEditForm(emptyForm); }}>İptal</Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <h3 className="text-lg font-semibold text-white">{popup.title}</h3>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                          <span>
                            Hedef: {popup.target_type === 'user'
                              ? (popup.target_user_name || popup.target_user_email || 'Seçili Kullanıcı')
                              : 'Herkes'}
                          </span>
                          {popup.target_type === 'user' && popup.target_user_email && (
                            <span>E-posta: {popup.target_user_email}</span>
                          )}
                          <span>Süre: {popup.display_seconds || 10} sn</span>
                        </div>
                        {popup.image_url && (
                          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                            <img loading="lazy" src={popup.image_url} alt={popup.title} className="aspect-square w-full object-cover" />
                          </div>
                        )}
                        <p className="whitespace-pre-wrap text-slate-300">{popup.content}</p>
                      </>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
