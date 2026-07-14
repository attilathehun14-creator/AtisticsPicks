import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Plus, Save, Trophy, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/supabaseClient.js';

const createEmptyEntry = () => ({
  id: null,
  youtube_username: '',
  points: 0,
  season: 3,
});

export default function AdminTuttoLigPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState({
    id: null,
    season: 3,
    current_week_title: '',
    update_info_text: '',
  });
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingBoard, setSavingBoard] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const activeSeason = useMemo(() => Number(settings.season || 3), [settings.season]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, boardRes] = await Promise.all([
        supabase
          .from('tuttolig_settings')
          .select('*')
          .eq('season', activeSeason)
          .maybeSingle(),
        supabase
          .from('tuttolig_leaderboard')
          .select('*')
          .eq('season', activeSeason)
          .order('points', { ascending: false })
          .order('last_updated_at', { ascending: false }),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (boardRes.error) throw boardRes.error;

      if (settingsRes.data) {
        setSettings({
          id: settingsRes.data.id,
          season: settingsRes.data.season,
          current_week_title: settingsRes.data.current_week_title || '',
          update_info_text: settingsRes.data.update_info_text || '',
        });
      }

      setEntries((boardRes.data || []).map((entry) => ({
        id: entry.id,
        youtube_username: entry.youtube_username || '',
        points: Number(entry.points || 0),
        season: entry.season,
      })));
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'TuttoLig verileri yüklenemedi', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [activeSeason, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async () => {
    if (!settings.current_week_title.trim()) {
      toast({ title: 'Hata', description: 'Hafta başlığı boş olamaz', variant: 'destructive' });
      return;
    }

    setSavingSettings(true);
    try {
      if (settings.id) {
        const { error } = await supabase.rpc('admin_save_tuttolig_settings', {
          p_id: settings.id,
          p_season: activeSeason,
          p_current_week_title: settings.current_week_title.trim(),
          p_update_info_text: settings.update_info_text.trim() || null,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .rpc('admin_save_tuttolig_settings', {
            p_id: null,
            p_season: activeSeason,
            p_current_week_title: settings.current_week_title.trim(),
            p_update_info_text: settings.update_info_text.trim() || null,
          })
          .single();
        if (error) throw error;
        setSettings((prev) => ({ ...prev, id: data.id }));
      }

      toast({ title: 'Başarılı', description: 'TuttoLig ayarları kaydedildi', className: 'bg-green-600 text-white' });
      await loadData();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Ayarlar kaydedilemedi', variant: 'destructive' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleEntryChange = (index, key, value) => {
    setEntries((prev) => prev.map((entry, entryIndex) => (
      entryIndex === index
        ? { ...entry, [key]: key === 'points' || key === 'season' ? Number(value || 0) : value }
        : entry
    )));
  };

  const handleAddEntry = () => {
    setEntries((prev) => [...prev, { ...createEmptyEntry(), season: activeSeason }]);
  };

  const handleSaveBoard = async () => {
    const cleaned = entries
      .map((entry) => ({
        ...entry,
        youtube_username: entry.youtube_username.trim(),
        points: Number(entry.points || 0),
        season: Number(entry.season || activeSeason),
      }))
      .filter((entry) => entry.youtube_username);

    setSavingBoard(true);
    try {
      // Tüm satırları paralel kaydet ve başarısızları satır bazında raporla.
      // (Tek atomik bulk RPC yok; en azından kısmi-yazımda HANGİ satırların
      //  kaydedilmediğini bildiriyoruz ve loadData ile gerçek DB durumunu geri yüklüyoruz.)
      const results = await Promise.allSettled(
        cleaned.map((entry) =>
          supabase.rpc('admin_save_tuttolig_leaderboard', {
            p_id: entry.id || null,
            p_youtube_username: entry.youtube_username,
            p_points: entry.points,
            p_season: entry.season,
          }).then(({ error }) => { if (error) throw error; })
        )
      );
      const failed = results
        .map((r, i) => ({ r, name: cleaned[i].youtube_username }))
        .filter(({ r }) => r.status === 'rejected');
      if (failed.length) {
        toast({
          title: 'Kısmi hata',
          description: `${failed.length} satır kaydedilemedi: ${failed.map((f) => f.name).join(', ')}`,
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Başarılı', description: 'Puan durumu kaydedildi', className: 'bg-green-600 text-white' });
      }
      await loadData();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Puan durumu kaydedilemedi', variant: 'destructive' });
    } finally {
      setSavingBoard(false);
    }
  };

  const handleDeleteEntry = async (entryId, index) => {
    if (!entryId) {
      setEntries((prev) => prev.filter((_, entryIndex) => entryIndex !== index));
      return;
    }

    setDeletingId(entryId);
    try {
      const { error } = await supabase
        .from('tuttolig_leaderboard')
        .delete()
        .eq('id', entryId);
      if (error) throw error;
      toast({ title: 'Silindi', description: 'Sıralama kaydı silindi', className: 'bg-green-600 text-white' });
      await loadData();
    } catch (error) {
      toast({ title: 'Hata', description: error.message || 'Kayıt silinemedi', variant: 'destructive' });
    } finally {
      setDeletingId(null);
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
              <Trophy className="h-5 w-5 text-yellow-300" />
            </div>
            <div>
              <h1 className="admin-page-title">Tuttolig Kontrol Menüsü</h1>
              <p className="admin-page-subtitle">Sezon başlığını, bilgi metnini ve puan tablosunu yönet.</p>
            </div>
          </div>
        </motion.header>

        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.45fr]">
          <Card className="admin-card">
            <CardHeader>
              <CardTitle className="text-xl text-slate-100">Tuttolig Ayarları</CardTitle>
              <CardDescription className="text-slate-400">Ana sayfadaki sezon başlığı ve son güncelleme bilgisini buradan yönet.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="ml-1 text-sm font-medium text-slate-300">Sezon</label>
                <Input type="number" value={settings.season} onChange={(e) => setSettings((prev) => ({ ...prev, season: Number(e.target.value || 0) }))} className="admin-input" />
              </div>
              <div className="space-y-2">
                <label className="ml-1 text-sm font-medium text-slate-300">Hafta Başlığı</label>
                <Input value={settings.current_week_title} onChange={(e) => setSettings((prev) => ({ ...prev, current_week_title: e.target.value }))} className="admin-input" />
              </div>
              <div className="space-y-2">
                <label className="ml-1 text-sm font-medium text-slate-300">Güncelleme Bilgisi</label>
                <Input value={settings.update_info_text} onChange={(e) => setSettings((prev) => ({ ...prev, update_info_text: e.target.value }))} className="admin-input" placeholder="Örn: Son güncelleme: Pazartesi 19:00" />
              </div>
              <Button type="button" onClick={handleSaveSettings} disabled={savingSettings} className="w-full bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500">
                {savingSettings ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {savingSettings ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
              </Button>
            </CardContent>
          </Card>

          <Card className="admin-card">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-xl text-slate-100">Puan Durumu</CardTitle>
                  <CardDescription className="text-slate-400">YouTube kullanıcı adı ve puanları düzenle. Sayfa puana göre sıralar.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" onClick={handleSaveBoard} disabled={savingBoard} className="bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500">
                    {savingBoard ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    {savingBoard ? 'Kaydediliyor...' : 'Kaydet'}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleAddEntry} className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800">
                    <Plus className="mr-2 h-4 w-4" />
                    Satır Ekle
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="flex items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-10 text-slate-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  TuttoLig verileri yükleniyor...
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-4">
                    <div className="grid gap-3 md:grid-cols-[1fr_120px_110px_88px]">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">YouTube Kullanıcı Adı</div>
                        <div className="mt-1 text-xs text-slate-500">Puan tablosunda görünecek isim.</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Puan</div>
                        <div className="mt-1 text-xs text-slate-500">Sıralamayı belirleyen toplam skor.</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Sezon</div>
                        <div className="mt-1 text-xs text-slate-500">Kaydın ait olduğu sezon numarası.</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Sil</div>
                        <div className="mt-1 text-xs text-slate-500">Satırı kaldırır.</div>
                      </div>
                    </div>
                  </div>
                  {entries.map((entry, index) => (
                    <div key={entry.id ?? `new-${index}`} className="grid gap-2 rounded-2xl border border-slate-800 bg-slate-950/50 p-3 md:grid-cols-[1fr_120px_110px_auto]">
                      <Input
                        value={entry.youtube_username}
                        onChange={(e) => handleEntryChange(index, 'youtube_username', e.target.value)}
                        className="admin-input"
                        placeholder="YouTube kullanıcı adı"
                      />
                      <Input
                        type="number"
                        value={entry.points}
                        onChange={(e) => handleEntryChange(index, 'points', e.target.value)}
                        className="admin-input"
                        placeholder="Puan"
                      />
                      <Input
                        type="number"
                        value={entry.season}
                        onChange={(e) => handleEntryChange(index, 'season', e.target.value)}
                        className="admin-input"
                        placeholder="Sezon"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deletingId === entry.id}
                        onClick={() => handleDeleteEntry(entry.id, index)}
                        className="border-red-900/50 bg-red-950/20 text-red-300 hover:bg-red-950/40 hover:text-red-200"
                      >
                        {deletingId === entry.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
