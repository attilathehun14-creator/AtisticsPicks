import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import DOMPurify from 'dompurify';
import {
  ArrowLeft, Mail, Terminal, AlertCircle, AlertTriangle, CheckCircle2,
  Loader2, Send, History, Edit, Trash2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getAllAnnouncements,
  getAnnouncementAuditLogs,
} from '@/lib/announcementService';
import { supabase, checkSupabaseConnection } from '@/lib/supabaseClient';

const emptyForm = { title: '', content: '' };

export default function AnnouncementManager() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [showHistory, setShowHistory] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [debugInfo, setDebugInfo] = useState({
    connectionStatus: 'checking',
    lastError: null,
    authStatus: 'unknown',
  });
  const { toast } = useToast();

  const sanitizeHTML = (html) => DOMPurify.sanitize(html, { ALLOWED_TAGS: [], KEEP_CONTENT: true });

  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllAnnouncements();
      setAnnouncements(data);
    } catch (error) {
      console.error('Failed to fetch announcements:', error);
      toast({ title: 'Hata', description: 'Duyurular yüklenemedi', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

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
    fetchAnnouncements();
    checkHealth();
  }, [fetchAnnouncements, checkHealth]);

  const handleCreate = async () => {
    if (!createForm.title.trim() || !createForm.content.trim()) {
      toast({ title: 'Hata', description: 'Başlık ve içerik boş olamaz', variant: 'destructive' });
      return;
    }

    setCreating(true);
    try {
      const result = await createAnnouncement(createForm.title, createForm.content);
      if (!result.success) {
        setDebugInfo((prev) => ({ ...prev, lastError: result.error }));
        toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      setCreateForm(emptyForm);
      await fetchAnnouncements();
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (id) => {
    if (!editForm.title.trim() || !editForm.content.trim()) {
      toast({ title: 'Hata', description: 'Başlık ve içerik boş olamaz', variant: 'destructive' });
      return;
    }

    setSavingId(id);
    try {
      const result = await updateAnnouncement(id, editForm.title, editForm.content);
      if (!result.success) {
        toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      setEditingId(null);
      setEditForm(emptyForm);
      await fetchAnnouncements();
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id) => {
    setDeleting(id);
    try {
      const result = await deleteAnnouncement(id);
      if (!result.success) {
        toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      await fetchAnnouncements();
    } finally {
      setDeleting(null);
    }
  };

  const handleShowHistory = async (announcementId) => {
    if (showHistory === announcementId) {
      setShowHistory(null);
      return;
    }
    setShowHistory(announcementId);
    setLoadingHistory(true);
    try {
      const logs = await getAnnouncementAuditLogs(announcementId);
      setAuditLogs(logs);
    } catch {
      toast({ title: 'Hata', description: 'Geçmiş kayıtlar yüklenemedi', variant: 'destructive' });
    } finally {
      setLoadingHistory(false);
    }
  };

  const startEdit = (announcement) => {
    setEditingId(announcement.id);
    setEditForm({
      title: announcement.title || '',
      content: announcement.content || '',
    });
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
              <Mail className="h-5 w-5 text-blue-300" />
            </div>
            <div>
              <h1 className="admin-page-title">Duyuru Yönetimi</h1>
              <p className="admin-page-subtitle">Klasik banner duyuruları bu modülden bağımsız olarak yönetilir.</p>
            </div>
          </div>
          <Link to="/admin/popup-duyurular" className="admin-secondary-button">
            Pop-up Modulu
          </Link>
        </motion.header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <motion.div className="lg:col-span-2" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <Card className="admin-card">
              <CardHeader>
                <CardTitle className="text-xl text-slate-100">Yeni Duyuru Oluştur</CardTitle>
                <CardDescription className="text-slate-400">Mevcut banner duyuruları bu alandan yönetilir.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <label className="ml-1 text-sm font-medium text-slate-300">Duyuru Başlığı</label>
                  <Input value={createForm.title} onChange={(e) => setCreateForm((prev) => ({ ...prev, title: e.target.value }))} className="admin-input" maxLength={255} />
                </div>
                <div className="space-y-2">
                  <label className="ml-1 text-sm font-medium text-slate-300">Duyuru Mesajı</label>
                  <Textarea value={createForm.content} onChange={(e) => setCreateForm((prev) => ({ ...prev, content: e.target.value }))} className="admin-textarea min-h-[150px] resize-none" maxLength={5000} />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="button" onClick={handleCreate} disabled={creating} className="h-12 w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-base font-semibold hover:from-blue-500 hover:to-cyan-500">
                  {creating ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Send className="mr-2 h-5 w-5" />}
                  {creating ? 'Yayınlanıyor...' : 'Duyuruyu Yayınla'}
                </Button>
              </CardFooter>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <Card className="bg-slate-950 border-slate-800/80">
              <CardHeader className="border-b border-slate-800/80 pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-mono text-slate-400">
                  <Terminal className="h-4 w-4" />
                  System Diagnostics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-slate-500">Supabase Connection</span>
                    <span className={`flex items-center gap-1.5 font-medium ${debugInfo.connectionStatus === 'connected' ? 'text-green-400' : 'text-red-400'}`}>
                      {debugInfo.connectionStatus === 'connected' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                      {debugInfo.connectionStatus.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-slate-500">Auth Status</span>
                    <span className={`flex items-center gap-1.5 font-medium ${debugInfo.authStatus === 'authenticated' ? 'text-green-400' : 'text-yellow-400'}`}>
                      {debugInfo.authStatus === 'authenticated' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                      {debugInfo.authStatus.toUpperCase()}
                    </span>
                  </div>
                </div>
                {debugInfo.lastError && (
                  <div className="rounded border border-red-900/50 bg-red-950/30 p-3">
                    <p className="break-all font-mono text-xs text-red-400">Error: {debugInfo.lastError}</p>
                  </div>
                )}
                <Alert className="border-yellow-800/30 bg-yellow-900/20 text-yellow-200">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>Duyuru modülü sadece banner içerikleri yönetir. Pop-up akışı ayrı modüldedir.</AlertDescription>
                </Alert>
                <Button variant="outline" size="sm" className="h-8 w-full border-slate-700 bg-slate-900 text-xs hover:bg-slate-800" onClick={checkHealth}>
                  Durumu Yenile
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-white">Mevcut Duyurular</h2>
          {loading ? (
            [...Array(3)].map((_, i) => <Skeleton key={i} className="h-48 w-full bg-slate-800" />)
          ) : announcements.length === 0 ? (
            <Card className="border-slate-800 bg-slate-900/80">
              <CardContent className="p-12 text-center text-slate-400">
                <AlertTriangle className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p>Henüz duyuru bulunmuyor.</p>
              </CardContent>
            </Card>
          ) : (
            announcements.map((announcement) => (
              <motion.div key={announcement.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                <Card className="border-slate-800 bg-slate-900/80">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Badge variant="outline">ID: {announcement.id}</Badge>
                        <span className="text-sm text-slate-400">{new Date(announcement.created_at).toLocaleString('tr-TR')}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm" onClick={() => handleShowHistory(announcement.id)} className="text-xs">
                          <History className="mr-1 h-4 w-4" />
                          Geçmiş
                        </Button>
                        {editingId !== announcement.id && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => startEdit(announcement)}>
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
                                  <AlertDialogTitle>Duyuruyu Sil</AlertDialogTitle>
                                  <AlertDialogDescription>Bu duyuruyu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>İptal</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(announcement.id)} className="bg-red-600 hover:bg-red-700">
                                    {deleting === announcement.id ? 'Siliniyor...' : 'Sil'}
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
                    {editingId === announcement.id ? (
                      <>
                        <Input value={editForm.title} onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))} className="border-slate-700 bg-slate-950 text-white" maxLength={255} />
                        <Textarea value={editForm.content} onChange={(e) => setEditForm((prev) => ({ ...prev, content: e.target.value }))} className="min-h-[120px] border-slate-700 bg-slate-950 text-white" maxLength={5000} />
                        <div className="flex space-x-2">
                          <Button onClick={() => handleUpdate(announcement.id)} disabled={savingId === announcement.id} className="bg-blue-600 hover:bg-blue-700">
                            {savingId === announcement.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                            {savingId === announcement.id ? 'Kaydediliyor...' : 'Kaydet'}
                          </Button>
                          <Button variant="outline" disabled={savingId === announcement.id} onClick={() => { setEditingId(null); setEditForm(emptyForm); }}>
                            İptal
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <h3 className="text-lg font-semibold text-white">{sanitizeHTML(announcement.title)}</h3>
                        <p className="whitespace-pre-wrap text-slate-300">{sanitizeHTML(announcement.content)}</p>
                      </>
                    )}

                    <AnimatePresence>
                      {showHistory === announcement.id && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
                          <h4 className="mb-3 flex items-center text-sm font-semibold text-slate-300">
                            <History className="mr-2 h-4 w-4" />
                            Değişiklik Geçmişi
                          </h4>
                          {loadingHistory ? (
                            <Skeleton className="h-24 w-full bg-slate-800" />
                          ) : auditLogs.length === 0 ? (
                            <div className="text-xs text-slate-500">Geçmiş kaydı bulunamadı.</div>
                          ) : (
                            <div className="space-y-2">
                              {auditLogs.map((log, index) => (
                                <div key={`${log.changed_at}-${index}`} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-400">
                                  <div>{new Date(log.changed_at).toLocaleString('tr-TR')}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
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
