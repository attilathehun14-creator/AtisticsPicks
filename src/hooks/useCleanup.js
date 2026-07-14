// Task 9: Memory leak prevention and cleanup
import { useEffect, useRef, useCallback } from 'react';

export const useCleanup = () => {
  const cleanupCallbacks = useRef([]);

  const addCleanup = useCallback((callback) => {
    cleanupCallbacks.current.push(callback);
  }, []);

  useEffect(() => {
    const currentCleanups = cleanupCallbacks.current;
    return () => {
      currentCleanups.forEach(cb => {
        try {
          cb();
        } catch (e) {
          console.error('Cleanup error:', e);
        }
      });
    };
  }, []);

  return addCleanup;
};