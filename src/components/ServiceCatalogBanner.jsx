import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen } from 'lucide-react';

const ServiceCatalogBanner = () => {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="cursor-pointer group h-full"
      onClick={() => navigate('/paketiceriklerimiz')}
    >
      <div className="relative h-full overflow-hidden rounded-lg bg-gradient-to-r from-blue-900/80 via-slate-900 to-blue-900/80 border border-blue-500/30 shadow-lg hover:shadow-blue-500/20 transition-all duration-300">
        <div className="absolute inset-0 bg-grid-white/5 [mask-image:linear-gradient(to_bottom,white,transparent)]"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-blue-500/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>

        <div className="relative z-10 flex h-full flex-col md:flex-row items-center justify-center gap-1 md:gap-4 px-3 py-2 md:p-5 text-center">
          <div className="hidden md:flex flex-shrink-0 bg-blue-500/20 p-2.5 rounded-full ring-1 ring-blue-500/50 group-hover:bg-blue-500/30 transition-colors">
            <BookOpen className="h-5 w-5 text-blue-300" />
          </div>
          <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
            <h3 className="text-xs md:text-base font-bold text-slate-100 tracking-wide group-hover:text-blue-200 transition-colors">
              Atistics TV İçerik Hizmetleri Katalog
            </h3>
            <p className="text-[10px] md:text-[11px] text-blue-300/70 hidden md:block leading-snug">
              Size özel hazırladığımız paketlerimizi ve avantajlarını incelemek için tıklayın.
            </p>
          </div>
          <div className="flex-shrink-0 flex items-center text-blue-400 text-[10px] md:text-xs font-medium group-hover:translate-x-1 transition-transform">
            <span>İncele</span>
            <ArrowRight className="h-3 w-3 md:h-4 md:w-4 ml-1" />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ServiceCatalogBanner;