import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { cn } from '@/lib/utils';

const DEFAULT_CONFIDENCE_BAR_HEIGHT = 'h-[1.3125rem]';

const ConfidenceBar = ({
  value,
  height = DEFAULT_CONFIDENCE_BAR_HEIGHT,
  className = '',
  labelClassName = '',
  showLabel = false,
  label = null,
}) => {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { amount: 0.6 });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const syncMobile = () => setIsMobile(mediaQuery.matches);

    syncMobile();
    mediaQuery.addEventListener('change', syncMobile);
    return () => mediaQuery.removeEventListener('change', syncMobile);
  }, []);

  if (value === null || value === undefined) {
    return null;
  }

  const normalizedValue = Math.min(100, Math.max(0, Number(value)));
  const displayLabel = label || `%${normalizedValue} Güven`;

  let colorClass = "from-red-500 via-red-500 to-red-700";
  if (normalizedValue >= 70) {
      colorClass = "from-emerald-400 via-green-400 to-emerald-700";
  } else if (normalizedValue >= 40) {
      colorClass = "from-amber-200 via-amber-400 to-orange-500";
  }

  return (
    <div ref={containerRef} className={cn("w-full group select-none", className)}>
      {showLabel ? (
        <div className={cn("mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400", labelClassName)}>
          {displayLabel}
        </div>
      ) : null}
      <div className={cn("relative w-full bg-slate-800/80 rounded-full overflow-hidden shadow-inner border border-slate-700/50", height)}>
        <motion.div
          className={cn(
              "h-full absolute left-0 top-0 bottom-0 bg-gradient-to-r shadow-lg rounded-full",
              colorClass
          )}
          initial={{ width: 0 }}
          animate={{ width: isMobile ? (isInView ? `${normalizedValue}%` : 0) : `${normalizedValue}%` }}
          transition={{ duration: 1.5, ease: "easeOut" }}
        >
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.28)_0%,rgba(255,255,255,0.08)_28%,rgba(255,255,255,0)_52%)]"></div>
        </motion.div>
        <div className="absolute inset-0 flex items-center justify-center px-3 pointer-events-none">
          <span className="flex h-full items-center justify-center text-[12px] leading-none font-black tracking-[0.16em] uppercase text-white drop-shadow-[0_1px_2px_rgba(2,6,23,0.9)] text-center whitespace-nowrap md:h-auto md:leading-none">
            {displayLabel}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ConfidenceBar;
