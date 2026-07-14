import React from 'react';
import { AlertTriangle, BadgeCheck, Ban, Scale, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import { ScrollArea } from '@/components/ui/scroll-area';

export const AgeVerificationModal = ({ onVerify, onDeny }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/96 backdrop-blur-md px-4 py-8">
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative bg-slate-950/95 backdrop-blur-2xl border border-amber-500/25 ring-1 ring-white/5 rounded-2xl flex flex-col max-w-lg w-full max-h-[92vh] overflow-hidden"
      >
        {/* Tek uyarı rozeti — amber pulse */}
        <div className="px-5 pt-5 pb-3 border-b border-amber-500/15">
          <div className="flex items-center justify-center max-w-sm mx-auto">
            <div className="age-badge-glow-amber flex items-center justify-center gap-1.5 h-8 px-4 rounded-lg bg-amber-500/15 border border-amber-500/50 text-amber-200">
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={2.6} />
              <span className="text-[10px] font-black uppercase tracking-[0.16em]">18+ İçerik</span>
            </div>
          </div>
        </div>

        {/* Hero header */}
        <div className="flex flex-col items-center text-center px-5 pt-5 pb-4 space-y-3 shrink-0">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-amber-400" strokeWidth={2.4} />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-[1.4rem] md:text-2xl font-black text-white tracking-tight leading-none">
              Yaş Doğrulaması Gerekli
            </h2>
            <p className="text-slate-300 text-[12px] md:text-[13px] leading-relaxed max-w-md mx-auto">
              Bu platformdaki içerikler <span className="text-white font-bold">yalnızca 18 yaş ve üzeri</span> kullanıcılar içindir. Yaşınızı dürüstçe beyan etmeniz <span className="text-white font-bold">yasal yükümlülüğünüzdür</span>.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row w-full gap-2 pt-1">
            <button
              onClick={onVerify}
              className="group relative flex-1 overflow-hidden rounded-xl py-2.5 px-4 font-bold text-[13px] text-slate-950 transition-all active:scale-[0.98]"
            >
              <span className="absolute inset-0 bg-amber-400 transition-colors group-hover:bg-amber-300" />
              <span className="relative flex items-center justify-center gap-1.5">
                <BadgeCheck className="w-4 h-4" />
                18 yaş ve üzerindeyim
              </span>
            </button>
            <button
              onClick={onDeny}
              className="flex-1 flex items-center justify-center gap-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 font-semibold py-2.5 px-4 rounded-xl border border-slate-700 hover:border-slate-500 transition-all text-[13px] active:scale-[0.98]"
            >
              <Ban className="w-3.5 h-3.5" />
              18 yaş altındayım
            </button>
          </div>
        </div>

        {/* Legal body */}
        <div className="flex-1 overflow-hidden border-t border-slate-800/60 bg-slate-950/40 min-h-0">
          <div className="px-5 py-2 flex items-center justify-center gap-1.5 border-b border-slate-800/40 bg-slate-900/40">
            <Scale className="w-3 h-3 text-amber-400/80" />
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-amber-200/80">
              Resmî Gazete · 32812 · Yasal Bilgilendirme
            </span>
          </div>
          <ScrollArea className="h-full max-h-[200px] px-5 py-3">
            <div className="space-y-2.5 text-slate-400 text-[11px] md:text-[12px] leading-relaxed text-justify">
              <p>
                <strong className="text-slate-300">AtisticsPicks</strong> platformunda yer alan tüm içerikler; istatistiksel analiz, veri değerlendirmesi ve spor yorumculuğu kapsamında hazırlanmakta olup, <strong className="text-slate-300">yalnızca bilgilendirme amacı</strong> taşımaktadır.
              </p>
              <p>
                Platformda sunulan hiçbir içerik; kullanıcıları herhangi bir bahis, şans oyunu veya benzeri işlem yapmaya <strong className="text-slate-300">yönlendirme, teşvik etme veya aracılık etme amacı taşımaz</strong>. Tüm analizler genel nitelikte olup, kişiye özel danışmanlık hizmeti sunulmamaktadır.
              </p>
              <p>
                AtisticsPicks içerisinde yer alan marka ve ticari unsurlar; yalnızca sponsorluk ve tanıtım kapsamında gösterilmekte olup, herhangi bir yönlendirici veya teşvik edici nitelik taşımamaktadır.
              </p>
              <p>
                <strong className="text-slate-300">13 Şubat 2026 tarihli ve 32812 sayılı Resmî Gazete</strong>'de yayımlanan düzenlemeler doğrultusunda; bahis ve şans oyunlarına ilişkin içeriklerde teşvik edici, yönlendirici ifadelerden kaçınılması esastır. Bu platform söz konusu mevzuata <strong className="text-slate-300">tam uyumla</strong> hazırlanmaktadır.
              </p>
              <p>
                18 yaşından küçük bireylerin bahis ve şans oyunlarına katılması <strong className="text-slate-300">yasal olarak yasaktır</strong>. Bu platform yalnızca yetişkin kullanıcılara yöneliktir.
              </p>
            </div>
          </ScrollArea>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-slate-950/80 border-t border-amber-500/15 text-center shrink-0">
          <p className="text-[9px] text-slate-500 uppercase tracking-[0.18em] font-bold mb-0">
            © 2026 ATISTICSPICKS · GÜVENLİ ERİŞİM
          </p>
        </div>
      </motion.div>
    </div>
  );
};