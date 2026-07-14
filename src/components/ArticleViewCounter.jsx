import React from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { useArticleViews } from '@/hooks/useArticleViews';

const ArticleViewCounter = ({ articleId }) => {
  const { viewCount, loading } = useArticleViews(articleId);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-4 mt-8 opacity-50">
        <Loader2 className="w-3 h-3 animate-spin mr-2 text-slate-500" />
        <span className="text-[8px] text-slate-500">Görüntülenme yükleniyor...</span>
      </div>
    );
  }

  // Ensure viewCount is a number to prevent rendering errors
  const safeViewCount = typeof viewCount === 'number' ? viewCount : 0;

  return (
    <div className="flex justify-center items-center py-2 mt-8">
      <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-800/30 rounded-full border border-slate-800">
        <Eye className="w-3 h-3 text-slate-500" />
        <span className="text-[8px] text-slate-400 font-medium tracking-wide">
          Bu yazı {safeViewCount.toLocaleString()} kişi tarafından okundu.
        </span>
      </div>
    </div>
  );
};

export default ArticleViewCounter;