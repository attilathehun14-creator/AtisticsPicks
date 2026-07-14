// Task 7: Optimized Image component using the new hook
import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2, ImageOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { useImageOptimization } from '@/hooks/useImageOptimization';
import { getOptimizedImageUrl } from '@/lib/performanceOptimizations';

export const OptimizedImage = React.memo(({ 
  src, 
  alt, 
  className, 
  containerClassName,
  width, 
  height, 
  priority = false 
}) => {
  const { imgRef, isIntersecting, isLoaded, setIsLoaded, error, setError } = useImageOptimization(src);

  const shouldLoad = priority || isIntersecting;
  const optimizedSrc = shouldLoad ? getOptimizedImageUrl(src, width) : null;

  return (
    <div ref={imgRef} className={cn("relative overflow-hidden bg-slate-800/50", containerClassName)} style={{ width, height }}>
      {!isLoaded && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/20 backdrop-blur-sm z-10">
          <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
        </div>
      )}
      
      {error ? (
        <div className="flex flex-col items-center justify-center w-full h-full min-h-[100px] bg-slate-900 text-slate-500 p-4">
          <ImageOff className="w-6 h-6 mb-1 opacity-50" />
          <span className="text-[10px] text-center opacity-70">Görsel yüklenemedi</span>
        </div>
      ) : (
        shouldLoad && (
          <img
            src={optimizedSrc}
            alt={alt || ""}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            width={width}
            height={height}
            onLoad={() => setIsLoaded(true)}
            onError={() => {
              setIsLoaded(true);
              setError(true);
            }}
            className={cn(
              "w-full h-full object-cover transition-opacity duration-300",
              !isLoaded ? "opacity-0" : "opacity-100",
              className
            )}
            srcSet={width ? `${optimizedSrc} 1x, ${getOptimizedImageUrl(src, width * 2)} 2x` : undefined}
          />
        )
      )}
    </div>
  );
});

OptimizedImage.displayName = 'OptimizedImage';