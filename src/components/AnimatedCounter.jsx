import React, { useEffect, memo } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';

// Task 2 & 3: Memoized component with optimized animation
export const AnimatedCounter = memo(({ from = 0, to }) => {
  const count = useMotionValue(from);
  const rounded = useTransform(count, (latest) => latest.toFixed(2));

  useEffect(() => {
    // Task 2: Optimized animation using Framer Motion's animate function
    // This runs outside the React render cycle for better performance
    const controls = animate(count, to, {
      duration: 1.5,
      ease: "easeOut",
    });
    return controls.stop;
  }, [to, count]);

  return <motion.span>{rounded}</motion.span>;
});

AnimatedCounter.displayName = 'AnimatedCounter';