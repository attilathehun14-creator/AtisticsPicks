import React, { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  Clock, 
  Share2, 
  Bookmark, 
  Newspaper, 
  AlertCircle, 
  RefreshCw, 
  Trophy,
  Bug,
  User,
  Lock,
  LogIn
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { OptimizedImage } from '@/components/OptimizedImage';
import { Helmet } from 'react-helmet';
import ArticleViewCounter from '@/components/ArticleViewCounter';
import ArticleLikeSection from '@/components/ArticleLikeSection';
import { useAuth } from '@/hooks/useAuth.js';

const ArticleDetailPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, showLogin } = useAuth();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState(null);

  const validateArticleData = (data) => {
    const issues = [];
    const required = ['id', 'title', 'author', 'created_at'];
    
    required.forEach(field => {
      if (!data[field]) issues.push(`Missing required field: ${field}`);
    });

    if (data.match_team1 && (data.match_score1 === null || data.match_score1 === undefined)) {
      issues.push('Match Team 1 exists but score is missing');
    }

    if (issues.length > 0) {
      console.warn('Article Data Validation Issues:', issues);
    }
    return issues;
  };

  const getInitials = (name) => {
    if (!name) return '??';
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const fetchArticle = async () => {
    if (import.meta.env.DEV) console.group('Article Fetch Debug');
    
    setLoading(true);
    setError(null);
    setDebugInfo(null);

    try {
      if (!slug) {
        throw new Error('URL parametresi (slug) eksik.');
      }

      const rpcName = user ? 'get_weekly_article_authenticated' : 'get_weekly_article_public';
      const { data, error: queryError } = await supabase
        .rpc(rpcName, { p_slug: slug });

      if (queryError) {
        if (import.meta.env.DEV) console.error('Supabase Query Error:', queryError);
        if (queryError.code === 'PGRST116') {
          throw new Error('Aradığınız makale bulunamadı veya yayından kaldırılmış olabilir.');
        }
        throw new Error(`Veritabanı hatası: ${queryError.message}`);
      }

      const articleData = Array.isArray(data) ? data[0] : data;

      if (!articleData) {
        throw new Error('Veri boş döndü.');
      }

      if (import.meta.env.DEV) console.log('Fetched Data:', articleData);
      
      const validationIssues = validateArticleData(articleData);
      setDebugInfo({ rawData: { ...articleData, content: articleData.content ? '[redacted]' : null }, validationIssues });

      setArticle(articleData);
    } catch (err) {
      if (import.meta.env.DEV) console.error('Fetch Operation Failed:', err);
      setError(err.message || 'Bilinmeyen bir hata oluştu.');
    } finally {
      setLoading(false);
      if (import.meta.env.DEV) console.groupEnd();
    }
  };

  useEffect(() => {
    if (slug) {
      fetchArticle();
    } else {
      setError('Geçersiz makale bağlantısı.');
      setLoading(false);
    }
  }, [slug, user]);

  const handleGoBack = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-8 md:py-12">
        <Button variant="ghost" className="mb-6 pl-0 hover:bg-transparent hover:text-indigo-400" disabled>
          <ArrowLeft className="mr-2 h-4 w-4" /> Geri Dön
        </Button>
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-800 rounded w-3/4 mb-4" />
          <div className="flex items-center gap-4 mb-8">
            <Skeleton className="h-12 w-12 rounded-full bg-slate-800" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32 bg-slate-800" />
              <Skeleton className="h-3 w-24 bg-slate-800" />
            </div>
          </div>
          <Skeleton className="h-64 w-full rounded-xl bg-slate-800" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-full bg-slate-800" />
            <Skeleton className="h-4 w-full bg-slate-800" />
            <Skeleton className="h-4 w-5/6 bg-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container max-w-md mx-auto px-4 py-20 flex flex-col items-center justify-center text-center">
        <div className="h-16 w-16 bg-red-500/10 rounded-full flex items-center justify-center mb-4 border border-red-500/20">
          <AlertCircle className="h-8 w-8 text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Makale Yüklenemedi</h2>
        <p className="text-slate-400 mb-6 text-sm leading-relaxed">{error}</p>
        
        <div className="flex gap-4">
          <Button variant="outline" onClick={handleGoBack} className="border-slate-700 hover:bg-slate-800">
            <ArrowLeft className="mr-2 h-4 w-4" /> Geri Dön
          </Button>
          <Button onClick={fetchArticle} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
            <RefreshCw className="h-4 w-4" /> Tekrar Dene
          </Button>
        </div>

        {slug && import.meta.env.DEV && (
           <div className="mt-8 p-4 bg-slate-950/50 rounded-lg border border-slate-800 text-left w-full max-w-sm">
             <p className="text-[10px] text-slate-500 font-mono mb-1">DEBUG INFO:</p>
             <p className="text-xs text-slate-400 font-mono break-all">Slug: {slug}</p>
           </div>
        )}
      </div>
    );
  }

  if (!article) return null;

  const isLockedForVisitor = !user && article.is_content_locked;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="container max-w-5xl mx-auto px-4 py-8 md:py-12"
    >
      <Helmet>
        <title>{`${article.title || 'Makale'} | Atistics`}</title>
        <meta name="description" content={article.content ? article.content.substring(0, 160) : 'Makale detayları'} />
      </Helmet>

      {/* Match Score Banner - Fixed at top */}
      {article.match_team1 && article.match_team2 && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-8 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-4 md:p-6 border border-slate-700/50 shadow-2xl relative overflow-hidden"
        >
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-4 md:gap-12">
            <div className="text-lg md:text-2xl font-bold text-white text-center md:text-right flex-1 tracking-tight w-full md:w-auto">
              {article.match_team1}
            </div>
            
            <div className="flex items-center gap-4 bg-slate-950/50 px-6 py-3 rounded-xl border border-white/5 backdrop-blur-sm shadow-inner shrink-0">
              <span className="text-2xl md:text-4xl font-black text-indigo-400 font-mono">
                {article.match_score1 !== null && article.match_score1 !== undefined ? article.match_score1 : '-'}
              </span>
              <span className="text-slate-500 text-lg md:text-xl font-light">-</span>
              <span className="text-2xl md:text-4xl font-black text-purple-400 font-mono">
                {article.match_score2 !== null && article.match_score2 !== undefined ? article.match_score2 : '-'}
              </span>
            </div>
            
            <div className="text-lg md:text-2xl font-bold text-white text-center md:text-left flex-1 tracking-tight w-full md:w-auto">
              {article.match_team2}
            </div>
          </div>
          
          <div className="absolute top-2 left-0 w-full flex justify-center opacity-30 pointer-events-none">
            <Badge variant="outline" className="bg-slate-950/50 border-white/10 text-[9px] tracking-widest uppercase">
              <Trophy className="w-3 h-3 mr-1 text-yellow-500" />
              Maç Sonucu
            </Badge>
          </div>
        </motion.div>
      )}

      <Button 
        variant="ghost" 
        onClick={handleGoBack}
        className="mb-6 text-slate-400 hover:text-white hover:bg-slate-800/50 -ml-2 transition-colors"
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Geri Dön
      </Button>

      <article className="bg-slate-900/40 backdrop-blur-sm rounded-3xl border border-white/5 p-6 md:p-10 shadow-xl relative overflow-hidden">
        
        {/* Background Accent */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/2" />

        {/* Header Section: Profile + Title */}
        <header className="flex flex-col md:flex-row gap-6 mb-8 border-b border-white/5 pb-8 relative z-10">
          {/* Profile Image - Left */}
          <div className="flex-shrink-0 flex md:block justify-center">
            <div className="relative group">
              <div className="h-[72px] w-[72px] rounded-full overflow-hidden border-2 border-indigo-500/30 shadow-lg shadow-indigo-500/20 ring-4 ring-indigo-500/5 bg-slate-900">
                {article.author_image ? (
                   <OptimizedImage 
                    src={article.author_image}
                    alt={article.author || "Yazar"} 
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                   />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-indigo-600 to-purple-700 text-white font-bold text-xl">
                    {getInitials(article.author)}
                  </div>
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-slate-950 rounded-full p-1.5 border border-slate-700 shadow-md z-10">
                <Newspaper className="w-3 h-3 text-indigo-400" />
              </div>
            </div>
          </div>

          {/* Title & Info - Right */}
          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
              <div>
                <h3 className="font-bold text-base text-indigo-400 mb-1 flex items-center justify-center md:justify-start gap-2">
                  {article.author || 'Anonim Yazar'}
                  <Badge variant="secondary" className="bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 text-[9px] px-2 py-0.5 h-5 border border-indigo-500/20">Yazar</Badge>
                </h3>
                <div className="flex items-center justify-center md:justify-start gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    {article.created_at ? formatDistanceToNow(new Date(article.created_at), { addSuffix: true, locale: tr }) : 'Tarih yok'}
                  </span>
                </div>
              </div>
              
              <div className="flex justify-center md:justify-end gap-2">
                <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800/50">
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Paylaş</span>
                </Button>
                <Button variant="ghost" size="sm" className="h-8 text-xs gap-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800/50">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Kaydet</span>
                </Button>
              </div>
            </div>

            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white leading-tight tracking-tight mt-3">
              {article.title || 'Başlıksız Makale'}
            </h1>
          </div>
        </header>

        {/* Content Section - 2 Column Newspaper Layout */}
        <div className="relative z-10">
          <div className="prose prose-invert max-w-none">
            {isLockedForVisitor ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-6 py-10 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-slate-800 bg-slate-900">
                  <Lock className="h-6 w-6 text-amber-400" />
                </div>
                <h2 className="text-xl font-bold text-white">Bu köşe yazısını okumak için giriş yapman gerek</h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-400 max-w-md mx-auto">
                  Köşe yazılarının detay içeriği sadece oturum açmış kullanıcılara gösteriliyor.
                </p>
                <Button
                  onClick={() => showLogin('login')}
                  className="mt-6 bg-blue-600 hover:bg-blue-500 text-white"
                >
                  <LogIn className="w-4 h-4 mr-2" />
                  Giriş Yap
                </Button>
              </div>
            ) : (
              <div 
                className="text-slate-300 leading-relaxed text-[10px] md:text-xs tracking-wide columns-1 md:columns-2 gap-10 text-justify"
                style={{ lineHeight: '1.8' }}
                dangerouslySetInnerHTML={{
                  __html: article.content
                    ? DOMPurify.sanitize(article.content.replace(/\n/g, '<br />'), { USE_PROFILES: { html: true } })
                    : '<p>Bu makale içeriği şu an kullanılamıyor.</p>'
                }}
              />
            )}
          </div>
          
          {/* View Counter */}
          <ArticleViewCounter articleId={article.id} />
          
          {/* Like Section */}
          <ArticleLikeSection articleId={article.id} />
          
          {/* Disclaimer / Footer */}
          <div className="mt-8 pt-4 border-t border-dashed border-slate-800 text-[9px] text-slate-600 italic text-center md:text-left">
            * Bu makaledeki görüşler yazara aittir ve yatırım tavsiyesi niteliği taşımaz.
          </div>
        </div>
      </article>

      {/* Developer Debug Panel */}
      <div className="mt-12 border-t border-slate-800 pt-6 opacity-30 hover:opacity-100 transition-opacity duration-300">
        <details className="group">
          <summary className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer hover:text-slate-400 select-none w-fit">
            <Bug className="w-3 h-3" />
            <span>Developer Debug Panel</span>
          </summary>
          <div className="mt-4 bg-slate-950 rounded-lg p-4 border border-slate-800 overflow-hidden">
            <h4 className="text-xs font-bold text-indigo-400 mb-2">Supabase Raw Response:</h4>
            <pre className="text-[10px] text-slate-400 font-mono overflow-auto max-h-60 custom-scrollbar">
              {JSON.stringify(debugInfo, null, 2)}
            </pre>
          </div>
        </details>
      </div>
    </motion.div>
  );
};

export default ArticleDetailPage;
