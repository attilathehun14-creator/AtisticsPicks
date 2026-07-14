import React from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

const PageLoader = () => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="flex items-center justify-center h-full min-h-[calc(100vh-200px)]"
    >
      <Loader2 className="h-12 w-12 text-slate-400 animate-spin" />
    </motion.div>
  );
};

export default PageLoader;