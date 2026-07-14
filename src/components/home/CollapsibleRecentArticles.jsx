import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, FileText, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

const CollapsibleRecentArticles = ({ articles, onArticleClick, currentArticleId }) => {
  const [isOpen, setIsOpen] = useState(false);

  // Filter out the current article and take the top 5 recent ones
  const recentArticles = articles
    .filter(a => a.id !== currentArticleId)
    .slice(0, 5);

  if (recentArticles.length === 0) return null;

  return (
    <div className="w-full mt-4 border-t border-white/10 pt-3">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="flex items-center justify-between w-full group"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 group-hover:text-white transition-colors">
          <FileText className="w-3.5 h-3.5 text-indigo-400" />
          <span>Son Köşe Yazıları</span>
        </div>
        <ChevronDown
          className={cn(
            "w-4 h-4 text-slate-500 transition-transform duration-300",
            isOpen && "rotate-180 text-indigo-400"
          )}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-2 pb-1 space-y-1">
              {recentArticles.map((article) => (
                <button
                  key={article.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onArticleClick(article);
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-md hover:bg-white/5 transition-colors group/item text-left"
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <h4 className="text-[11px] text-slate-300 truncate font-medium group-hover/item:text-indigo-300 transition-colors">
                      {article.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[9px] text-slate-500">
                        {format(new Date(article.created_at), 'd MMMM', { locale: tr })}
                      </span>
                      {article.author && (
                        <span className="text-[9px] text-slate-600 border-l border-slate-700 pl-2">
                          {article.author}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-3 h-3 text-slate-600 group-hover/item:text-indigo-400 transition-colors opacity-0 group-hover/item:opacity-100" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CollapsibleRecentArticles;