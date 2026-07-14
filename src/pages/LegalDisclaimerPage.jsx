import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Gavel, AlertTriangle } from 'lucide-react';

const sectionVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: "easeOut"
    }
  }
};

const LegalDisclaimerPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Yasal Uyarı Metni
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Platformumuzun yasal çerçevesi ve sorumluluk sınırları.
        </p>
      </motion.header>

      <motion.section 
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 overflow-hidden max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-lg">
              <AlertTriangle className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-white">YASAL UYARI</CardTitle>
              <CardDescription className="text-slate-400">Lütfen aşağıdaki metni dikkatlice okuyunuz.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
            <ul className="space-y-4 list-disc pl-5">
              <li>Bu platformda paylaşılan tüm içerikler yalnızca genel spor analizi ve istatistiksel değerlendirme amacı taşımaktadır.</li>
              <li>Sunulan hiçbir içerik kesinlik veya kazanç taahhüdü içermez.</li>
              <li>Bahis ve şans oyunları yüksek risk barındırır ve sonuçları öngörülemez.</li>
              <li>Yapılan analizler doğrultusunda alınacak tüm kararlar tamamen kullanıcının kendi sorumluluğundadır.</li>
              <li>Bu içeriklerin kullanımı sonucu doğabilecek maddi veya manevi kayıplardan platformumuz ve bağlı şirketler sorumlu tutulamaz.</li>
              <li>Bahis faaliyetleri, kontrolsüz oynandığında ekonomik, psikolojik ve sosyal zararlara yol açabilir.</li>
              <li>Kullanıcıların yalnızca kaybetmeyi göze alabilecekleri tutarlarla işlem yapmaları önemle tavsiye edilir.</li>
              <li>Reşit olmayan kişilerin bahis ve şans oyunlarına katılması kesinlikle yasaktır.</li>
              <li>Bu içerikler hiçbir şekilde yatırım, mali danışmanlık veya garanti niteliği taşımaz.</li>
            </ul>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default LegalDisclaimerPage;
