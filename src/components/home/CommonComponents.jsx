import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, UserCircle, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MonthlyStreakTracker from '@/components/MonthlyStreakTracker';
import { Skeleton } from '@/components/ui/skeleton';

export const DisclaimerText = () => {
  return (
    <div className="mt-2 mb-4 text-[10px] text-slate-400/70 leading-tight flex items-start space-x-1.5 px-1 font-medium">
      <AlertTriangle className="h-3 w-3 text-yellow-600 flex-shrink-0 mt-0.5" />
      <span className="whitespace-pre-line">
        ⚠️ YASAL UYARI
        Bu platformda paylaşılan tüm içerikler yalnızca genel spor analizi ve istatistiksel değerlendirme amacı taşımaktadır.
        Sunulan hiçbir içerik kesinlik veya kazanç taahhüdü içermez.
        Bahis ve şans oyunları yüksek risk barındırır ve sonuçları öngörülemez.
        Yapılan analizler doğrultusunda alınacak tüm kararlar tamamen kullanıcının kendi sorumluluğundadır.
        Bu içeriklerin kullanımı sonucu doğabilecek maddi veya manevi kayıplardan platformumuz ve bağlı şirketler sorumlu tutulamaz.
        Bahis faaliyetleri, kontrolsüz oynandığında ekonomik, psikolojik ve sosyal zararlara yol açabilir.
        Kullanıcıların yalnızca kaybetmeyi göze alabilecekleri tutarlarla işlem yapmaları önemle tavsiye edilir.
        Reşit olmayan kişilerin bahis ve şans oyunlarına katılması kesinlikle yasaktır.
        Bu içerikler hiçbir şekilde yatırım, mali danışmanlık veya garanti niteliği taşımaz.
      </span>
    </div>
  );
};

export const UpdateInfoBanner = () => {
  const { t } = useTranslation();
  return (
    <div className="mb-4 text-[9px] text-slate-500 flex items-center justify-center text-center bg-slate-900/40 p-1.5 rounded-md border border-slate-800/50">
      <Info className="h-2.5 w-2.5 mr-1.5 text-blue-500/70" />
      {t('homePage.updateInfo')}
    </div>
  );
};

export const AnalystInfo = ({ analystName, category }) => {
  if (!analystName) return null;

  let colorClass = "text-slate-400";
  if (category === "İmza Maçı") colorClass = "text-yellow-500/90";
  else if (category === "Whatsapp Special Roll") colorClass = "text-orange-500/90";
  else if (category === "Gunun Kombinesi") colorClass = "text-cyan-500/90";

  return (
    <div className={`relative z-10 hidden shrink-0 items-center justify-center whitespace-nowrap text-center text-[10px] font-bold italic ${colorClass} tracking-wide md:flex md:text-left md:text-xs`}>
      <UserCircle className="mr-1 h-3 w-3 md:mr-1.5 md:h-3.5 md:w-3.5" />
      {analystName}
    </div>
  );
};

export const SectionTitle = ({ title, borderColor, analystName, category, streakType, yesterdayResult }) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-1 md:gap-2">
      <div className={`flex h-[30px] items-center justify-center gap-1 px-0.5 py-0 md:h-auto md:min-h-0 md:flex-wrap md:justify-between md:gap-3 md:p-3.5 rounded-lg md:rounded-xl bg-slate-900/50 border ${borderColor} shadow-lg relative overflow-hidden ring-1 ring-slate-800/50`}>
        <div className="relative z-10 flex h-full min-w-0 items-center justify-center gap-1.5 md:h-auto md:min-h-0 md:gap-3">
          <h2 className="flex h-full translate-y-[1px] items-center truncate whitespace-nowrap text-center text-[0.82rem] leading-none md:h-auto md:translate-y-0 md:text-left md:text-lg md:leading-tight font-black tracking-tight text-white">
            {title}
          </h2>
          {streakType && <MonthlyStreakTracker type={streakType} />}
        </div>
        <AnalystInfo analystName={analystName} category={category} />
      </div>
      {yesterdayResult && (
         <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`text-xs font-bold text-center p-2 rounded-lg border ${yesterdayResult.status === 'Kazandı' ? 'bg-green-950/40 border-green-500/20 text-green-400' : 'bg-red-950/40 border-red-500/20 text-red-400'}`}
        >
          {yesterdayResult.status === 'Kazandı'
            ? t('homePage.yesterdayWon', { odd: yesterdayResult.odd.toFixed(2) })
            : t('homePage.yesterdayLost')
          }
        </motion.div>
      )}
    </div>
  );
};

export const LoadingPlaceholder = ({ count = 1 }) => (
  <div className="space-y-4">
    {Array.from({ length: count }).map((_, idx) => (
      <Card key={idx} className="border-slate-800 bg-slate-900/50">
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-6 w-3/4 bg-slate-800/80 rounded-lg" />
          <Skeleton className="h-4 w-1/2 bg-slate-800/80 rounded-lg" />
          <Skeleton className="h-10 w-full bg-slate-800/80 rounded-lg" />
        </CardContent>
      </Card>
    ))}
  </div>
);

// Graceful empty state for errors
export const ErrorPlaceholder = () => (
  <Card className="border-slate-800/50 bg-slate-900/30">
    <CardContent className="p-8 text-center">
      <p className="text-slate-500 text-sm font-medium">Şu an için içerik bulunmuyor.</p>
    </CardContent>
  </Card>
);

export const NoDataPlaceholder = ({ message }) => (
  <Card className="border-slate-800/50 bg-slate-900/30">
    <CardContent className="p-8 text-center">
      <p className="text-slate-500 text-sm font-medium">{message || "Şu an için içerik bulunmuyor."}</p>
    </CardContent>
  </Card>
);

export default {
    DisclaimerText,
    UpdateInfoBanner,
    AnalystInfo,
    SectionTitle,
    LoadingPlaceholder,
    ErrorPlaceholder,
    NoDataPlaceholder
};
