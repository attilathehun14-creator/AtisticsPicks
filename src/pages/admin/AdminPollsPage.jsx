import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BarChart3, CheckCircle2, Loader2, Plus, Trash2, Vote, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { deleteAdminPoll, getAdminPolls, saveAdminPoll, setAdminPollActive } from '@/lib/pollAdminService.js';

const createEmptyOption = () => ({ option_text: '', votes: 0 });
const POLL_MANAGER_DRAFT_KEY = 'admin_polls_manager_draft_v1';

export default function AdminPollsPage() {
  const { toast } = useToast();
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    question: '',
    isActive: false,
    options: [createEmptyOption(), createEmptyOption()],
  });

  const activePollId = useMemo(() => polls.find((poll) => poll.is_active)?.id ?? null, [polls]);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(POLL_MANAGER_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft?.form) {
        setForm({
          question: draft.form.question || '',
          isActive: !!draft.form.isActive,
          options: Array.isArray(draft.form.options) && draft.form.options.length > 0
            ? draft.form.options.map((option) => ({
                option_text: option.option_text || '',
                votes: Number(option.votes || 0),
              }))
            : [createEmptyOption(), createEmptyOption()],
        });
      }
      if (typeof draft?.editingId === 'number' || draft?.editingId === null) {
        setEditingId(draft.editingId);
      }
    } catch (error) {
      console.error('[AdminPollsPage] draft restore failed:', error);
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(POLL_MANAGER_DRAFT_KEY, JSON.stringify({
        editingId,
        form,
      }));
    } catch (error) {
      console.error('[AdminPollsPage] draft save failed:', error);
    }
  }, [editingId, form]);

  const loadPolls = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAdminPolls();
      setPolls(data);
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Anketler yüklenemedi', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPolls();
  }, [loadPolls]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      question: '',
      isActive: false,
      options: [createEmptyOption(), createEmptyOption()],
    });
    try {
      window.sessionStorage.removeItem(POLL_MANAGER_DRAFT_KEY);
    } catch (error) {
      console.error('[AdminPollsPage] draft clear failed:', error);
    }
  };

  const handleOptionChange = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((option, optionIndex) => (
        optionIndex === index
          ? { ...option, [key]: key === 'votes' ? Number(value || 0) : value }
          : option
      )),
    }));
  };

  const addOption = () => {
    setForm((prev) => ({
      ...prev,
      options: [...prev.options, createEmptyOption()],
    }));
  };

  const removeOption = (index) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.filter((_, optionIndex) => optionIndex !== index),
    }));
  };

  const startEdit = (poll) => {
    setEditingId(poll.id);
    setForm({
      question: poll.question || '',
      isActive: !!poll.is_active,
      options: (poll.options || []).map((option) => ({
        option_text: option.option_text || '',
        votes: Number(option.votes || 0),
      })),
    });
  };

  const handleSave = async () => {
    const cleanedOptions = form.options
      .map((option) => ({
        option_text: option.option_text.trim(),
        votes: Number(option.votes || 0),
      }))
      .filter((option) => option.option_text);

    if (!form.question.trim()) {
      toast({ title: 'Hata', description: 'Anket sorusu boş olamaz', variant: 'destructive' });
      return;
    }

    if (cleanedOptions.length < 2) {
      toast({ title: 'Hata', description: 'En az iki seçenek gerekli', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const result = await saveAdminPoll({
        pollId: editingId,
        question: form.question.trim(),
        isActive: form.isActive,
        options: cleanedOptions,
      });

      if (!result.success) {
        toast({ title: 'Hata', description: result.message || 'Anket kaydedilemedi', variant: 'destructive' });
        return;
      }

      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      resetForm();
      await loadPolls();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Anket kaydedilemedi', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pollId) => {
    setDeletingId(pollId);
    try {
      const result = await deleteAdminPoll(pollId);
      if (!result.success) {
        toast({ title: 'Hata', description: result.message || 'Anket silinemedi', variant: 'destructive' });
        return;
      }
      toast({ title: 'Silindi', description: result.message, className: 'bg-green-600 text-white' });
      if (editingId === pollId) resetForm();
      await loadPolls();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Anket silinemedi', variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (pollId, nextState) => {
    setTogglingId(pollId);
    try {
      const result = await setAdminPollActive(pollId, nextState);
      if (!result.success) {
        toast({ title: 'Hata', description: result.message || 'Aktiflik durumu güncellenemedi', variant: 'destructive' });
        return;
      }
      toast({ title: 'Başarılı', description: result.message, className: 'bg-green-600 text-white' });
      await loadPolls();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Aktiflik durumu güncellenemedi', variant: 'destructive' });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-6xl space-y-6">
        <motion.header className="admin-page-header" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="flex items-center gap-3">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900">
              <Vote className="h-5 w-5 text-pink-300" />
            </div>
            <div>
              <h1 className="admin-page-title">Anket Yönetimi</h1>
              <p className="admin-page-subtitle">Topluluk anketlerini oluştur, düzenle ve aktif anketi seç.</p>
            </div>
          </div>
        </motion.header>

        <div className="grid gap-6 lg:grid-cols-[1.05fr_1.45fr]">
          <Card className="admin-card">
            <CardHeader>
              <CardTitle className="text-xl text-slate-100">{editingId ? 'Anketi Düzenle' : 'Yeni Anket Oluştur'}</CardTitle>
              <CardDescription className="text-slate-400">Bir anket aktif yapıldığında diğer aktif anketler otomatik kapanır.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="ml-1 text-sm font-medium text-slate-300">Soru</label>
                <Input
                  value={form.question}
                  onChange={(e) => setForm((prev) => ({ ...prev, question: e.target.value }))}
                  className="admin-input"
                  maxLength={500}
                />
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-200">Bu anket aktif olsun</div>
                  <div className="text-xs text-slate-400">Ana sayfada gösterilen anket olur.</div>
                </div>
                <Switch checked={form.isActive} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isActive: checked }))} />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="ml-1 text-sm font-medium text-slate-300">Seçenekler</label>
                  <Button type="button" variant="outline" size="sm" className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" onClick={addOption}>
                    <Plus className="mr-1 h-4 w-4" />
                    Seçenek Ekle
                  </Button>
                </div>

                {form.options.map((option, index) => (
                  <div key={index} className="grid gap-2 rounded-2xl border border-slate-800 bg-slate-950/50 p-3 md:grid-cols-[1fr_110px_auto]">
                    <Input
                      value={option.option_text}
                      onChange={(e) => handleOptionChange(index, 'option_text', e.target.value)}
                      className="admin-input"
                      placeholder={`Seçenek ${index + 1}`}
                    />
                    <Input
                      type="number"
                      min="0"
                      value={option.votes}
                      onChange={(e) => handleOptionChange(index, 'votes', e.target.value)}
                      className="admin-input"
                      placeholder="Oy"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={form.options.length <= 2}
                      onClick={() => removeOption(index)}
                      className="border-slate-700 bg-slate-900 text-red-300 hover:bg-red-950/30 hover:text-red-200"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <Button type="button" onClick={handleSave} disabled={saving} className="flex-1 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500">
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                  {saving ? 'Kaydediliyor...' : editingId ? 'Anketi Güncelle' : 'Anketi Oluştur'}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm} className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800">
                    İptal
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="admin-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl text-slate-100">
                <BarChart3 className="h-5 w-5 text-pink-300" />
                Mevcut Anketler
              </CardTitle>
              <CardDescription className="text-slate-400">Aktif anket ana sayfada yayınlanır. Düzenleme mevcut oyları sıfırlar.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="flex items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-10 text-slate-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Anketler yükleniyor...
                </div>
              ) : polls.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-10 text-center text-slate-400">
                  Henüz anket yok.
                </div>
              ) : (
                polls.map((poll) => (
                  <div key={poll.id} className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">ID: {poll.id}</Badge>
                          {poll.is_active ? (
                            <Badge className="bg-green-600/20 text-green-300 border border-green-500/30">Aktif</Badge>
                          ) : (
                            <Badge className="bg-slate-700/50 text-slate-300 border border-slate-600/40">Pasif</Badge>
                          )}
                          <Badge className="bg-pink-600/10 text-pink-200 border border-pink-500/20">{poll.total_votes} oy</Badge>
                        </div>
                        <h3 className="text-base font-semibold text-slate-100">{poll.question}</h3>
                        <div className="space-y-1">
                          {(poll.options || []).map((option) => (
                            <div key={option.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-sm">
                              <span className="text-slate-200">{option.option_text}</span>
                              <span className="font-semibold text-slate-300">{option.votes} oy</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <Button type="button" variant="outline" onClick={() => startEdit(poll)} className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800">
                          Düzenle
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={togglingId === poll.id}
                          onClick={() => handleToggleActive(poll.id, !poll.is_active)}
                          className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                        >
                          {togglingId === poll.id ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : poll.is_active ? (
                            <XCircle className="mr-2 h-4 w-4" />
                          ) : (
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                          )}
                          {poll.is_active ? 'Pasif Et' : 'Aktif Et'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deletingId === poll.id}
                          onClick={() => handleDelete(poll.id)}
                          className="border-red-900/50 bg-red-950/20 text-red-300 hover:bg-red-950/40 hover:text-red-200"
                        >
                          {deletingId === poll.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                          Sil
                        </Button>
                      </div>
                    </div>
                    {activePollId === poll.id && (
                      <div className="mt-3 text-xs text-green-300">Bu anket şu an ana sayfada yayınlanıyor.</div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
