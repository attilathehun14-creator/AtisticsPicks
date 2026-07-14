import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BookOpen, CalendarDays, ChevronRight, Crown, User, Trophy } from 'lucide-react';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';
import { Helmet } from 'react-helmet';
import { fetchPublishedArticles } from '@/infrastructure/api/articles.api.js';
import { generateSlug } from '@/lib/utils.js';
import { OptimizedImage } from '@/components/OptimizedImage.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { Badge } from '@/components/ui/badge.jsx';

const ArticlesPage = () => {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadArticles = async () => {
      setLoading(true);
      setError(false);

      try {
        const { data, error: fetchError } = await fetchPublishedArticles();

        if (!isMounted) return;

        if (fetchError) {
          console.error('[ArticlesPage] Error fetching articles:', fetchError);
          setError(true);
          setArticles([]);
          return;
        }

        setArticles(data || []);
      } catch (err) {
        console.error('[ArticlesPage] Exception fetching articles:', err);
        if (isMounted) {
          setError(true);
          setArticles([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadArticles();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <motion.main
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="container mx-auto px-4 md:px-6 lg:px-8 py-6 md:py-8 min-h-screen"
    >
      <Helmet>
        <title>Köşe Yazıları | AtisticsPicks</title>
        <meta name="description" content="AtisticsPicks köşe yazılarına tek sayfadan ulaşın." />
      </Helmet>

      <section className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold uppercase tracking-wider">
          <Crown className="w-3.5 h-3.5" />
          Köşe Yazıları
        </div>
        <h1 className="mt-4 text-2xl md:text-4xl font-bold text-white tracking-tight">
          Tüm köşe yazıları tek yerde
        </h1>
        <p className="mt-3 text-sm md:text-base text-slate-400 max-w-2xl leading-relaxed">
          Ana sayfadaki akışı bozmadan, tüm yazıları ayrıca buradan da inceleyebilir ve detay sayfalarına geçebilirsiniz.
        </p>
      </section>

      {loading && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-slate-800/60 bg-slate-900/40 p-5 space-y-4">
              <div className="flex items-center gap-4">
                <Skeleton className="h-14 w-14 rounded-full bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3 bg-slate-800" />
                  <Skeleton className="h-3 w-1/3 bg-slate-800" />
                </div>
              </div>
              <Skeleton className="h-28 w-full rounded-xl bg-slate-800" />
            </div>
          ))}
        </div>
      )}

      {!loading && (error || articles.length === 0) && (
        <div className="rounded-2xl border border-slate-800/60 bg-slate-900/40 p-10 text-center">
          <BookOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-white">Henüz listelenecek yazı yok</h2>
          <p className="mt-2 text-sm text-slate-400">Köşe yazıları yayınlandığında burada görünecek.</p>
        </div>
      )}

      {!loading && articles.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {articles.map((article) => {
            const slug = article.slug || generateSlug(article.title);
            const hasMatchInfo = article.match_team1 && article.match_team2;
            const matchScore = article.match_score1 !== null && article.match_score2 !== null
              ? `${article.match_score1} - ${article.match_score2}`
              : 'vs';

            return (
              <Link
                key={article.id}
                to={`/articles/${slug}`}
                className="group rounded-2xl border border-slate-800/60 bg-slate-900/40 hover:bg-slate-900/70 hover:border-indigo-500/30 transition-all duration-200 shadow-lg overflow-hidden"
              >
                <article className="h-full p-5 md:p-6 flex flex-col gap-5">
                  <div className="flex items-start gap-4">
                    <div className="h-14 w-14 rounded-full overflow-hidden border-2 border-slate-800 bg-slate-900 shrink-0">
                      {article.author_image ? (
                        <OptimizedImage src={article.author_image} alt={article.author || 'Yazar'} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-indigo-700 to-slate-900 text-white text-sm font-bold">
                          {(article.author || '??').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <Badge className="bg-amber-500/10 text-amber-300 border border-amber-500/20 hover:bg-amber-500/10">
                          <Crown className="w-3 h-3 mr-1" />
                          Köşe Yazısı
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <CalendarDays className="w-3 h-3" />
                          {article.created_at ? format(new Date(article.created_at), 'd MMMM yyyy', { locale: tr }) : 'Tarih yok'}
                        </span>
                      </div>

                      <h2 className="text-lg md:text-xl font-bold text-white leading-snug group-hover:text-indigo-300 transition-colors">
                        {article.title}
                      </h2>

                      <div className="mt-2 inline-flex items-center gap-2 text-xs text-slate-400">
                        <User className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{article.author || 'Anonim Yazar'}</span>
                      </div>
                    </div>
                  </div>

                  {article.image_url && (
                    <div className="rounded-xl overflow-hidden border border-slate-800/80 bg-slate-950/50">
                      <OptimizedImage src={article.image_url} alt={article.title} className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3">
                    {hasMatchInfo ? (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2 text-xs text-slate-300">
                        <Trophy className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        <span className="truncate">{article.match_team1} {matchScore} {article.match_team2}</span>
                      </div>
                    ) : (
                      <div />
                    )}

                    <span className="inline-flex items-center gap-1 text-sm font-medium text-indigo-300 group-hover:text-indigo-200">
                      Devamını oku
                      <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      )}
    </motion.main>
  );
};

export default ArticlesPage;
