import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Feather } from 'lucide-react';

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

const AboutUsPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Hikayemiz
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Analiz odaklı, şeffaf ve güvenilir bir yayıncılık anlayışıyla sektörde fark yaratıyoruz.
        </p>
      </motion.header>

      <motion.section 
        id="hakkimizda" 
        className="scroll-mt-20"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 overflow-hidden max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg">
              <Feather className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-white">Hakkımızda</CardTitle>
              <CardDescription className="text-slate-400">Yenilikçi bir başlangıcın öyküsü</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
            <p>AtisticsPicks.com, spor analizi ve istatistik temelli içerikler sunan yenilikçi bir platformdur. Kurucumuz Atilla Arda Bora, 2013 yılından itibaren Türkiye’de futbol ve iddaa analizleri alanında aktif olarak faaliyet göstermeye başlamıştır.</p>
            <p>Sektöre ilk adımını, NTVSpor Radyo – Skorbord programıyla atan Atilla Arda Bora, Maç Merkezi, Sanal Maç gibi platformlarda; ayrıca çeşitli yerel ve ulusal gazetelerde köşe yazarlığı ve editörlük görevlerinde bulunmuştur.</p>
            <p>2018 yılı itibarıyla kurduğu ekip ile birlikte dijital yayıncılığa odaklanarak Atistics TV markası altında YouTube üzerinden düzenli analiz ve yorum programlarına başlamıştır. Bugün itibarıyla Atistics TV, kendi branşında Türkiye’nin önde gelen YouTube kanallarından biri haline gelmiştir.</p>
            <p>Kurucumuz, aynı zamanda ulusal yayın yapan RadyoSpor başta olmak üzere çeşitli medya kanallarında ve sosyal medya platformlarında aktif olarak içerik üretmeye devam etmektedir. AtisticsPicks.com, edindiği bu tecrübe ve birikimle birlikte üyelerine doğru, şeffaf ve analiz odaklı içerikler sunarak sektörde fark yaratmayı amaçlamaktadır.</p>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default AboutUsPage;
