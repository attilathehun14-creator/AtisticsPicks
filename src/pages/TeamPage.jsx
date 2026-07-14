import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Users } from 'lucide-react';

const teamMembers = [
  {
    name: 'Atilla Arda Bora',
    role: 'Kurucu, İçerik Üreticisi, Analist, Marka Yöneticisi ve Yüzü',
    description: 'Platformun kurucusu olan Atilla Arda Bora, AtisticsPicks.com’un yayın stratejilerinden marka vizyonuna kadar tüm süreçlerde liderlik etmektedir. Aynı zamanda ekran yüzü ve içerik üreticisi olarak, sektördeki deneyimi ve uzmanlığı ile yayınların hem teknik hem de içerik kalitesini belirlemektedir.',
    avatar: 'AAB',
    img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='
  },
  {
    name: 'Erbil Kutlu',
    role: 'Canlı Futbol Analizleri Kategorisi Yöneticisi',
    description: 'Futbol analizleri ve bahis kategorisindeki canlı grupların genel editörlüğünü üstlenen Erbil Kutlu, platformun istatistiksel analiz temelli içeriklerinin hazırlanmasında aktif rol almakta, kullanıcılarımıza doğru ve güncel bilgi akışını sağlamaktadır.',
    avatar: 'EK',
    img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='
  },
  {
    name: 'Bora Andaç',
    role: 'Kurumsal İletişim, İçerik Üreticisi, Yayıncı & Yayın Yönetmeni',
    description: 'Atistics Medya’nın operasyonel süreçlerinin tümünü yöneten Bora Andaç; genel yönetmenlik, yayın kurgu süreçleri, teknik altyapı ve canlı yayınların içerik planlamasından sorumludur. Platformun vizyonunu sahaya taşıyan stratejik kararların merkezinde yer almaktadır.',
    avatar: 'BA',
    img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='
  },
  {
    name: 'Tuğçe Bora',
    role: 'Kurumsal İletişim, İçerik Üreticisi & Müşteri İlişkileri Yöneticisi',
    description: 'Kullanıcı memnuniyetini esas alarak bireysel ve kurumsal taleplerin yönetimini yürüten Tuğçe Bora, aynı zamanda sponsorluk görüşmeleri ve içerik iş birlikleri konularında kurumlar arası iletişimi organize etmektedir. Sistem içinde karşılaşılan kullanıcı taleplerinin çözüm sürecinde de aktif rol almaktadır. Ayrıca Tuğçe Bora; içeriklerin belirli bir bölümünü de üretmekte ve Atistics Medya içerisinde yayınlamaktadır.',
    avatar: 'TB',
    img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgAAIAAAUAAeImBZsAAAAASUVORK5CYII='
  },
];

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: (i) => ({
    opacity: 1,
    scale: 1,
    transition: {
      delay: i * 0.1,
      duration: 0.5,
      ease: 'easeOut'
    },
  }),
};

const TeamPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Başarının Arkasındaki Güç: Ekibimiz
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Uzmanlıklarıyla birbirini tamamlayan ve alana tutkuyla bağlı bir ekip.
        </p>
      </motion.header>

      <motion.section 
        id="ekibimiz" 
        className="scroll-mt-20"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {teamMembers.map((member, index) => (
            <motion.div key={member.name} custom={index} variants={cardVariants} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <Card className="bg-slate-900/50 border-slate-800 hover:border-green-400/50 transition-all duration-300 h-full flex flex-col">
                <CardHeader className="flex flex-row items-center gap-4">
                  <Avatar className="h-16 w-16 border-2 border-green-400">
                    <AvatarImage src={member.img} alt={member.name} />
                    <AvatarFallback className="bg-slate-700 text-white font-bold">{member.avatar}</AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-xl text-white">{member.name}</CardTitle>
                    <CardDescription className="text-green-400">{member.role}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="text-slate-400 flex-grow">
                  <p>{member.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.section>
    </div>
  );
};

export default TeamPage;
