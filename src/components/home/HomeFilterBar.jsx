import React from 'react';
import { Filter, Check } from 'lucide-react';
import { HOME_FILTER_KEYS, HOME_FILTER_LABELS } from '@/lib/homeFilter.js';

export default function HomeFilterBar({ value = 'all', onChange }) {
  return (
    <div className="inline-flex max-w-full overflow-visible rounded-2xl border border-white/[0.06] bg-[linear-gradient(135deg,rgba(15,23,42,0.92)_0%,rgba(11,15,28,0.85)_100%)] px-2 py-2 md:px-3 md:pt-3 md:pb-5 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_18px_40px_-30px_rgba(0,0,0,0.7)]">
      <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1.5 md:justify-start md:gap-x-2 md:gap-y-4">
        <div className="hidden md:flex shrink-0 items-center gap-1.5 pl-1 pr-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
          <Filter className="h-3.5 w-3.5" />
          Filtre
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1.5 md:justify-start md:gap-y-4">
          {HOME_FILTER_KEYS.map((key) => {
            const isActive = key === value;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange?.(key)}
                className={`relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] md:px-3.5 md:py-2 md:text-xs font-semibold leading-none transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-br from-indigo-500/25 to-violet-500/15 text-white ring-1 ring-indigo-400/40 shadow-sm shadow-indigo-500/20'
                    : 'border border-white/[0.06] bg-slate-950/40 text-slate-400 hover:border-white/[0.12] hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                {HOME_FILTER_LABELS[key]}
                {isActive ? (
                  <span
                    aria-hidden
                    className="hidden md:inline-flex absolute left-1/2 top-full -translate-x-1/2 translate-y-1.5 h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 text-white shadow-sm shadow-indigo-500/40 ring-1 ring-indigo-300/40"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
