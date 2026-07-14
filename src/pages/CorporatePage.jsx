import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Building } from 'lucide-react';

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

const CorporatePage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Kurumsal ve Yasal Duruş
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Şeffaflık ve güvenilirlik ilkelerimizle hareket ediyoruz.
        </p>
      </motion.header>

      <motion.section 
        id="kurumsal" 
        className="scroll-mt-20"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 max-w-4xl mx-auto">
           <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg">
              <Building className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-white">Yasal Bilgiler</CardTitle>
              <CardDescription className="text-slate-400">Şeffaflık ve Güvenilirlik İlkelerimiz</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
            <p>AtisticsPicks.com, <strong>Boras Dijital Medya ve Danışmanlık Ticaret Limited Şirketi</strong> çatısı altında faaliyet göstermektedir. Şirketimiz; dijital içerik üretimi, spor verisi analizi ve danışmanlık hizmetleri alanlarında faaliyet göstermekte olup, tüm çalışmalarını yürürlükteki yasal mevzuat ve etik ilkeler doğrultusunda sürdürmektedir.</p>
            <p>Platformumuz, spor analizleri ve veri temelli içerikler sunarak kullanıcıların bilinçli kararlar almasına yardımcı olmayı hedeflemektedir. Faaliyetlerimizin hiçbir aşamasında bahis oynatma, yönlendirme veya garanti kazanç vaadi yer almamaktadır. Tüm içerikler; istatistiksel değerlendirme, teknik analiz ve kullanıcıya bilgi aktarımı amacıyla üretilmektedir.</p>
            <p>AtisticsPicks markası ve logosu resmi olarak marka tescili altındadır. Ayrıca, platform bünyesinde geliştirilen Tuttolig ve AtisticsPicks alt markalarının da tescil süreçleri tamamlanmış olup, resmi onay aşamasına gelinmiştir.</p>
            <p className="font-semibold text-green-300">Bahis sektörü, zaman zaman yanlış algılarla manipüle edilen bir alan olmasına rağmen; biz bu alanda kurumsal ve şeffaf bir duruş sergileyerek, Türkiye'de bu işi yasal ve sorumlu zeminde profesyonel şekilde yürüten ilk platformlardan biri olmanın haklı gururunu taşımaktayız.</p>
            <p>AtisticsPicks olarak, hayal satmadan, güvene dayalı ve analiz odaklı bir yayıncılık anlayışıyla kullanıcılarımıza hizmet veriyor; etik değerlerimizi her koşulda koruyarak ilerlemeye devam ediyoruz.</p>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default CorporatePage;
