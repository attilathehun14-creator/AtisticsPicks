// Task 7: Lazy loading images
import { useState, useEffect, useRef } from 'react';

export const useImageOptimization = (src) => {
  const [isIntersecting, setIntersecting] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    if (!src || !imgRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIntersecting(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' } // Load slightly before it comes into view
    );

    observer.observe(imgRef.current);

    return () => {
      observer.disconnect();
    };
  }, [src]);

  return { imgRef, isIntersecting, isLoaded, setIsLoaded, error, setError };
};