
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient.js';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, Eye, Save, Rocket, AlertCircle } from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { validateText } from '@/lib/inputValidation';
import { sanitizeInput, sanitizeArticleContent } from '@/lib/xssProtection.jsx';
import { SecureHTML } from '@/lib/xssProtection.jsx';
import { buildSessionDraftKey, clearSessionDraft, readSessionDraft, writeSessionDraft } from '@/lib/sessionDraft.js';
import { saveArticle } from '@/infrastructure/api/articles.api.js';

export default function AdminArticleEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { profile, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    author: '',
    is_active: false
  });
  const draftKey = buildSessionDraftKey(`admin-article-edit-${id}`, user?.id);

  useEffect(() => {
    let isMounted = true;
    const draft = user?.id ? readSessionDraft(draftKey, null) : null;

    if (draft) {
      setFormData({
        title: draft.title || '',
        content: draft.content || '',
        author: draft.author || '',
        is_active: !!draft.is_active,
      });
    }

    if (id && id !== 'new') {
      (async () => {
        try {
          const { data, error } = await supabase
            .rpc('admin_get_weekly_article_for_edit', { p_article_id: Number(id) });
          if (!isMounted) return;
          if (error) throw error;
          const article = Array.isArray(data) ? data[0] : data;
          if (article && !draft) {
            setFormData({
              title: article.title || '',
              content: article.content || '',
              author: article.author || '',
              is_active: article.is_active || false,
            });
          }
        } catch (err) {
          if (!isMounted) return;
          toast({ title: 'Hata', description: 'Makale yüklenemedi.', variant: 'destructive' });
        } finally {
          if (isMounted) setLoading(false);
        }
      })();
    } else {
      setLoading(false);
    }

    return () => { isMounted = false; };
  }, [draftKey, id, toast, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    writeSessionDraft(draftKey, formData);
  }, [draftKey, formData, user?.id]);

  const validateForm = () => {
    const errors = {};
    
    const titleValidation = validateText(formData.title, { minLength: 4, maxLength: 200 });
    if (!titleValidation.isValid) {
      errors.title = titleValidation.error;
    }
    
    const contentValidation = validateText(formData.content, { minLength: 11, maxLength: 50000, allowHTML: true });
    if (!contentValidation.isValid) {
      errors.content = contentValidation.error;
    }
    
    if (formData.author) {
      const authorValidation = validateText(formData.author, { minLength: 2, maxLength: 100 });
      if (!authorValidation.isValid) {
        errors.author = authorValidation.error;
      }
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (publish = false) => {
    if (!validateForm()) {
      toast({ 
        title: 'Validasyon Hatası', 
        description: 'Lütfen form hatalarını düzeltin.', 
        variant: 'destructive' 
      });
      return;
    }
    
    if (!['admin', 'moderator'].includes(profile?.role || '')) {
      toast({ title: 'Yetki Hatası', description: 'Bu işlem için admin veya moderator yetkisi gereklidir.', variant: 'destructive' });
      return;
    }
    
    setSaving(true);
    try {
      // Sanitize all inputs before saving
      const sanitizedTitle = sanitizeInput(formData.title);
      const sanitizedContent = sanitizeArticleContent(formData.content);
      const sanitizedAuthor = formData.author ? sanitizeInput(formData.author) : '';
      
      const payload = { 
        title: sanitizedTitle,
        content: sanitizedContent,
        author: sanitizedAuthor,
        is_active: publish || formData.is_active 
      };
      
      if (id === 'new') {
        const { error } = await saveArticle(payload);
        if (error) throw error;
        clearSessionDraft(draftKey);
        toast({ title: 'Başarılı', description: 'Makale başarıyla oluşturuldu.' });
        navigate('/admin/articles');
      } else {
        const { error } = await saveArticle({ id, ...payload });
        if (error) throw error;
        clearSessionDraft(draftKey);
        toast({ 
          title: 'Başarılı', 
          description: publish ? 'Makale başarıyla yayınlandı!' : 'Taslak değişiklikler kaydedildi.' 
        });
      }
    } catch (err) {
      toast({ title: 'Kayıt Hatası', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
      return (
          <div className="flex h-screen items-center justify-center bg-slate-950">
              <Loader2 className="animate-spin w-10 h-10 text-blue-500" />
          </div>
      );
  }

  const isValid = Object.keys(validationErrors).length === 0 && formData.title.trim().length > 3 && formData.content.trim().length > 10;

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-5xl min-h-screen bg-slate-950 text-slate-200">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="hover:bg-slate-800" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Geri
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              {id === 'new' ? 'Yeni Makale Oluştur' : 'Makaleyi Düzenle'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={() => handleSave(false)} 
            disabled={!isValid || saving}
            className="border-slate-700 bg-slate-900 hover:bg-slate-800 text-white"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Taslak Kaydet
          </Button>
          <Button 
            onClick={() => handleSave(true)} 
            disabled={!isValid || saving} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white disabled:bg-slate-800 disabled:text-slate-500 transition-all shadow-lg"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
            Yayınla (Deploy)
          </Button>
        </div>
      </div>

      {!isValid && (
          <div className="mb-6 p-4 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-orange-400 mt-0.5" />
              <div>
                  <h3 className="font-semibold text-orange-400">Validasyon Uyarıları</h3>
                  <ul className="text-sm text-orange-300/80 mt-1 list-disc list-inside ml-1">
                      {validationErrors.title && <li>{validationErrors.title}</li>}
                      {validationErrors.content && <li>{validationErrors.content}</li>}
                      {validationErrors.author && <li>{validationErrors.author}</li>}
                  </ul>
              </div>
          </div>
      )}

      <Tabs defaultValue="edit" className="w-full">
        <TabsList className="mb-6 bg-slate-900 border border-slate-800 p-1 rounded-xl inline-flex">
          <TabsTrigger value="edit" className="rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white px-6">
              Düzenle
          </TabsTrigger>
          <TabsTrigger value="preview" disabled={!isValid} className="rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white px-6">
              <Eye className="w-4 h-4 mr-2"/> Önizleme (Preview)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="space-y-5 bg-slate-900/40 p-6 md:p-8 rounded-2xl border border-slate-800/50 shadow-xl">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-300 flex items-center justify-between">
                Makale Başlığı
                <span className="text-xs font-normal text-slate-500">{formData.title.length} karakter</span>
            </label>
            <Input 
                value={formData.title} 
                onChange={e => {
                    setFormData({...formData, title: e.target.value});
                    setValidationErrors({...validationErrors, title: null});
                }}
                placeholder="Çarpıcı bir başlık girin..." 
                className="bg-slate-950 border-slate-700 text-white text-lg py-6 focus-visible:ring-blue-500" 
            />
            {validationErrors.title && (
                <p className="text-xs text-red-400 mt-1">{validationErrors.title}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-300">Yazar Adı</label>
            <Input 
                value={formData.author} 
                onChange={e => {
                    setFormData({...formData, author: e.target.value});
                    setValidationErrors({...validationErrors, author: null});
                }}
                placeholder="Yazarın adını girin (opsiyonel)..." 
                className="bg-slate-950 border-slate-700 text-white focus-visible:ring-blue-500 max-w-md" 
            />
            {validationErrors.author && (
                <p className="text-xs text-red-400 mt-1">{validationErrors.author}</p>
            )}
          </div>
          
          <div className="space-y-2 pt-2">
            <label className="text-sm font-semibold text-slate-300 flex items-center justify-between">
                Makale İçeriği
                <span className="text-xs font-normal text-slate-500">{formData.content.length} karakter</span>
            </label>
            <Textarea 
                value={formData.content} 
                onChange={e => {
                    setFormData({...formData, content: e.target.value});
                    setValidationErrors({...validationErrors, content: null});
                }}
                placeholder="Okuyucularınız için harika bir içerik oluşturun..." 
                className="min-h-[400px] bg-slate-950 border-slate-700 text-white resize-y focus-visible:ring-blue-500 p-4 text-base leading-relaxed" 
            />
            {validationErrors.content && (
                <p className="text-xs text-red-400 mt-1">{validationErrors.content}</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="preview" className="mt-0">
          <ErrorBoundary>
            <div className="bg-slate-900/60 rounded-2xl p-6 md:p-10 border border-slate-700 shadow-2xl min-h-[500px]">
              <div className="max-w-3xl mx-auto">
                  <div className="mb-8 border-b border-slate-800 pb-6">
                      <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-4 leading-tight">
                          {formData.title || 'Başlıksız Makale'}
                      </h1>
                      <div className="flex items-center gap-4 text-sm text-slate-400">
                          {formData.author && (
                              <span className="flex items-center gap-1.5 font-medium text-blue-400">
                                  {formData.author}
                              </span>
                          )}
                          <span className="text-slate-600">•</span>
                          <span>Önizleme Modu Aktif</span>
                      </div>
                  </div>
                  <SecureHTML 
                    content={formData.content || 'İçerik bulunmuyor.'} 
                    className="prose prose-invert prose-lg max-w-none text-slate-300 leading-loose"
                  />
              </div>
            </div>
          </ErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}
