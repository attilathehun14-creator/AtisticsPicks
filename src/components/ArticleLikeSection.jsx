import React from 'react';
import { Heart, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useArticleLikes } from '@/hooks/useArticleLikes';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

const ArticleLikeSection = ({ articleId }) => {
  const { likesCount, hasLiked, toggleLike, loading, processing } = useArticleLikes(articleId);

  // Ensure likesCount is a number
  const safeLikesCount = typeof likesCount === 'number' ? likesCount : 0;

  return (
    <div className="flex flex-col items-center justify-center gap-3 mt-4 mb-8">
      <span className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">
        Köşe yazısını beğendin mi?
      </span>
      
      <Button
        variant="outline"
        size="lg"
        onClick={toggleLike}
        disabled={loading || processing || hasLiked}
        className={cn(
          "relative h-14 min-w-[140px] gap-3 rounded-full border-2 transition-all duration-300",
          hasLiked 
            ? "border-red-500/50 bg-red-500/10 text-red-500 hover:bg-red-500/20 hover:text-red-600" 
            : "border-slate-700 bg-slate-900/50 text-slate-300 hover:border-red-500/50 hover:text-red-400 hover:bg-slate-800"
        )}
      >
        {loading ? (
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        ) : (
          <>
            <motion.div
              whileTap={{ scale: 0.8 }}
              animate={hasLiked ? { scale: [1, 1.2, 1] } : {}}
              transition={{ duration: 0.4 }}
            >
              <Heart 
                className={cn(
                  "h-6 w-6 transition-colors", 
                  hasLiked ? "fill-current text-red-500" : "text-current"
                )} 
              />
            </motion.div>
            <span className="text-lg font-bold font-mono">
              {safeLikesCount}
            </span>
          </>
        )}
      </Button>
      
      {hasLiked && (
        <motion.span 
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[9px] text-green-500 font-medium"
        >
          Teşekkürler!
        </motion.span>
      )}
    </div>
  );
};

export default ArticleLikeSection;