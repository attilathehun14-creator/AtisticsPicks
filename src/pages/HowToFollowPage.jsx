import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Eye, Ticket, Users, MessageSquare } from 'lucide-react';

const sectionVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      staggerChildren: 0.2,
      duration: 0.6,
      ease: "easeOut"
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
};


const HowToFollowPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Analizler Nasıl Takip Edilir?
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          İçeriklerimize erişim yöntemleri ve interaktif takip seçenekleri.
        </p>
      </motion.header>

      <motion.section 
        className="space-y-8 max-w-4xl mx-auto"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.1 }}
      >
        <motion.div variants={itemVariants}>
          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader className="flex flex-row items-center gap-4">
              <Ticket className="h-8 w-8 text-yellow-400 flex-shrink-0" />
              <div>
                <CardTitle className="text-2xl text-white">Günlük Ticket Alımları İle</CardTitle>
                <CardDescription>Anlık ve hedefe yönelik erişim.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-slate-300">
              <p>Site üzerindeki analizleri, satın aldığınız ticket’lar ile anında görüntüleyebilirsiniz. Her analiz içeriği, ticket sistemiyle tekil olarak erişilebilir durumdadır.</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader className="flex flex-row items-center gap-4">
              <Users className="h-8 w-8 text-green-400 flex-shrink-0" />
              <div>
                <CardTitle className="text-2xl text-white">Aylık Üyelik İle (WhatsApp & Katıl)</CardTitle>
                <CardDescription>Kesintisiz ve kapsamlı erişim.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-slate-300">
              <p>Atilla Özel grubu veya Atistics TV Katıl aboneliğiniz varsa, ticket ile uğraşmadan tüm özel içeriklere erişim sağlayabilirsiniz. Bu model, zaman tasarrufu ve daha geniş içerik erişimi sunar.</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader className="flex flex-row items-center gap-4">
              <MessageSquare className="h-8 w-8 text-blue-400 flex-shrink-0" />
              <div>
                <CardTitle className="text-2xl text-white">Forum Sistemi İle Canlı Takip</CardTitle>
                <CardDescription>İnteraktif ve anlık heyecan.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-slate-300 space-y-3">
              <p>Özellikle Delux içerikleri ve ticket kullanıcıları için maçlar sırasında interaktif bir forum deneyimi sunmaktayız. Kullanıcılar, chat tabanlı canlı yorumlarla diğer VIP üyelerle maç takibini gerçekleştirebilir, fikir alışverişinde bulunabilir ve heyecana ortak olabilir.</p>
              <p>Forum sistemimiz hızlıdır, anlık tepkilerle aksiyonu birlikte yaşama imkanı sunar.</p>
              <p className="text-yellow-400/80 text-sm">⚠ Forum kullanımında, tüm kullanıcıların belirlenen etik kurallara ve saygı çerçevesine uyması zorunludur.</p>
            </CardContent>
          </Card>
        </motion.div>
      </motion.section>
    </div>
  );
};

export default HowToFollowPage;
