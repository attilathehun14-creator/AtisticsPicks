import React from 'react';
import { ShieldBan } from 'lucide-react';
import { motion } from 'framer-motion';

const AccessDeniedPage = () => {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-slate-900 border border-red-900/30 rounded-2xl p-8 text-center shadow-2xl"
      >
        <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/20">
          <ShieldBan className="w-10 h-10 text-red-500" />
        </div>
        
        <h1 className="text-2xl font-bold text-white mb-4">Erişim Reddedildi</h1>
        
        <div className="space-y-4 text-slate-400">
          <p className="text-lg">
            Bu platform yalnızca 18 yaş ve üzeri kullanıcılara açıktır.
          </p>
          <p className="text-sm">
            This platform is only available for users 18 and older.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default AccessDeniedPage;