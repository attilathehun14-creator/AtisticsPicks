import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, FilePlus2, Loader2, Pencil, Trash2 } from 'lucide-react';
import { deleteArticle, fetchAllArticles } from '@/infrastructure/api/articles.api.js';
import { useToast } from '@/components/ui/use-toast';

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const { data, error } = await fetchAllArticles();
        if (error) throw error;
        if (!cancelled) {
          setArticles(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          toast({
            title: 'Hata',
            description: error.message || 'Köşe yazıları yüklenemedi',
            variant: 'destructive',
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const handleDelete = async (article) => {
    const confirmed = window.confirm(`"${article.title || 'Başlıksız Yazı'}" silinsin mi?`);
    if (!confirmed) return;

    setDeletingId(article.id);
    try {
      const { error } = await deleteArticle(article.id);
      if (error) throw error;

      setArticles((current) => current.filter((item) => item.id !== article.id));
      toast({
        title: 'Silindi',
        description: 'Köşe yazısı kaldırıldı.',
      });
    } catch (error) {
      toast({
        title: 'Hata',
        description: error.message || 'Köşe yazısı silinemedi',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="admin-shell min-h-screen text-white">
      <div className="admin-container max-w-5xl space-y-5">
        <div className="admin-page-header">
          <div className="flex items-center gap-2.5">
            <Link to="/admin" className="admin-back-button" aria-label="Admin paneline dön">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="admin-page-title">Köşe Yazıları</h1>
              <p className="admin-page-subtitle">Yeni köşe yazısı oluşturun veya mevcut yazıları düzenleyin.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <Link
            to="/admin/articles/new"
            className="group rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-5 transition-all duration-200 hover:border-cyan-400/40 hover:bg-slate-900"
          >
            <div className="mb-4 inline-flex rounded-xl bg-cyan-500/10 p-3 text-cyan-300">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Köşe Yazısı Ekle</h2>
                <p className="mt-1 text-sm text-slate-400">Yeni makale oluştur, taslak kaydet veya yayına al.</p>
              </div>
            </div>
          </Link>
        </div>

        <div className="admin-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-white">Mevcut Köşe Yazıları</h2>
          </div>

          {loading ? (
            <div className="admin-empty-compact flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
              Yükleniyor
            </div>
          ) : articles.length === 0 ? (
            <div className="admin-empty-compact">Henüz oluşturulmuş köşe yazısı yok.</div>
          ) : (
            <div className="space-y-2">
              {articles.map((article) => (
                <div
                  key={article.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-3 transition-colors hover:border-slate-700 hover:bg-slate-900/80"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{article.title || 'Başlıksız Yazı'}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span>ID: {article.id}</span>
                      <span>{article.author || 'Anonim Yazar'}</span>
                      <span>{article.is_active ? 'Yayında' : 'Taslak'}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      to={`/admin/articles/${article.id}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
                      aria-label={`Yazıyı düzenle: ${article.title || article.id}`}
                      title="Düzenle"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(article)}
                      disabled={deletingId === article.id}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 transition-colors hover:border-red-500/40 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-60"
                      aria-label={`Yazıyı sil: ${article.title || article.id}`}
                      title="Sil"
                    >
                      {deletingId === article.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
