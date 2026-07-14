import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { UserPlus, Ticket, Video, MessageCircle } from 'lucide-react';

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

const HowToRegisterPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Nasıl Üye Olunur?
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Platformumuza katılarak analizlere erişmenin yolları.
        </p>
      </motion.header>

      <motion.section 
        className="grid md:grid-cols-2 gap-8 max-w-6xl mx-auto"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader>
            <div className="flex items-center gap-4">
              <Ticket className="h-10 w-10 text-yellow-400"/>
              <div>
                <CardTitle className="text-2xl text-white">Hızlı Giriş – Ticket Sistemi</CardTitle>
                <CardDescription>Esnek ve anlık erişim.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="text-slate-300">
            <p>Günlük olarak site içinden ticket satın alarak içeriklere anında erişim sağlayabilirsiniz. Bu model, belirli analizleri takip etmek isteyen kullanıcılarımız için mükemmel bir esneklik sunar.</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader>
             <div className="flex items-center gap-4">
              <UserPlus className="h-10 w-10 text-green-400"/>
              <div>
                <CardTitle className="text-2xl text-white">Aylık Üyelik – Özel Erişim</CardTitle>
                <CardDescription>Sınırsız ve doğrudan erişim.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="text-slate-300 space-y-3">
            <p>Dilerseniz bizimle WhatsApp üzerinden iletişime geçerek, aylık üyelik sistemimize dahil olabilirsiniz. Bu modelde ticket satın alma zorunluluğu ortadan kalkar ve tüm içeriklere doğrudan erişim sağlanır.</p>
             <p>Ayrıca, Atistics TV üzerindeki "Katıl" butonu aracılığıyla da abone olabilir, farklı üyelik paketlerinden (örneğin: Spor Toto Özel Yeni, Delux 25/26 gibi) faydalanabilirsiniz.</p>
          </CardContent>
        </Card>
      </motion.section>

      <motion.div
        className="text-center mt-16"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <h2 className="text-2xl font-bold text-slate-200 mb-4">Bilgilendirme ve Başvuru İçin</h2>
        <div className="flex flex-col md:flex-row justify-center items-center gap-4 md:gap-6">
          <a href="https://atistics.org" target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline flex items-center gap-2">
            <Video className="h-5 w-5"/> Web Katalog Sitemiz: atistics.org
          </a>
          <a href="https://wa.me/905330473583" target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline flex items-center gap-2">
            <MessageCircle className="h-5 w-5"/> WhatsApp Destek Hattı: +90 533 047 35 83
          </a>
        </div>
      </motion.div>
    </div>
  );
};

export default HowToRegisterPage;
