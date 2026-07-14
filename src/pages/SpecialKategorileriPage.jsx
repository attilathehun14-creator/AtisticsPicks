import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { List, MessageSquare, Send, Globe } from 'lucide-react';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      type: 'spring',
      stiffness: 100,
    },
  },
};

const categories = [
  {
    title: 'İmza Maçı',
    platform: 'Atilla Özel',
    type: 'Ana Faaliyet',
    description: 'Haftada en fazla 2 kez yüksek stake ile oynanan ana faaliyet.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-red-500/20 text-red-300 border-red-500/30'
  },
  {
    title: 'Tek Roll',
    platform: 'Atilla Özel',
    type: 'Ana Faaliyet',
    description: '%40–%60 güven, 0.07x–0.25x stake aralığında önerilen ana faaliyet.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-red-500/20 text-red-300 border-red-500/30'
  },
  {
    title: 'Unique (Tek Maç)',
    platform: 'Atilla Özel',
    type: 'Ana Faaliyet',
    description: '%50 güven bandında eşsiz tekli seçim.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-red-500/20 text-red-300 border-red-500/30'
  },
  {
    title: 'Atilla Spesiyal',
    platform: 'Atilla Özel',
    type: 'Opsiyonel',
    description: '2’li veya 3’lü kombine, 2.5+ oranlar, %30–%35 güven.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
  },
  {
    title: 'Spor Toto Atistics Özel Grubu',
    platform: 'WhatsApp',
    type: 'Opsiyonel / Bilgilendirme',
    description: 'İddaa veya bahis içermez; 15 maçlık sürpriz program, Special üyelerine ücretsiz.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30'
  },
  {
    title: 'Chat Grubu (Sohbet)',
    platform: 'Atilla Özel',
    type: 'Opsiyonel',
    description: 'Üyelerin sohbet edip fikir alışverişi yaptığı grup, katılım zorunlu değil.',
    platformIcon: <MessageSquare className="h-5 w-5 text-green-400" />,
    typeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
  },
  {
    title: 'Delux Kanalı',
    platform: 'Telegram',
    type: 'Opsiyonel',
    description: 'Global skor beklentileri, sepet içerik, misli içermeyen içerikler.',
    platformIcon: <Send className="h-5 w-5 text-blue-400" />,
    typeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
  },
  {
    title: 'Canlı Oda – Türkiye',
    platform: 'Telegram',
    type: 'Opsiyonel',
    description: 'Türkiye’deki üyeler için canlı denemeler.',
    platformIcon: <Send className="h-5 w-5 text-blue-400" />,
    typeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
  },
  {
    title: 'Canlı Oda – Yurt Dışı',
    platform: 'Telegram',
    type: 'Opsiyonel',
    description: 'Yurt dışındaki üyeler için canlı denemeler.',
    platformIcon: <Send className="h-5 w-5 text-blue-400" />,
    typeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
  },
  {
    title: 'AtisticsPicks.com (PDF)',
    platform: 'Web',
    type: 'Opsiyonel Sermaye',
    description: 'Günlük tekli ve player içerikleri web üzerinden takip edilir.',
    platformIcon: <Globe className="h-5 w-5 text-purple-400" />,
    typeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30'
  }
];

export default function SpecialKategorileriPage() {
  return (
    <motion.div
      className="container mx-auto px-4 py-8 md:py-12"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-sky-500 shining-text">
          İçerikler ve Platformlar
        </h1>
        <p className="text-lg text-slate-300 max-w-3xl mx-auto">
          Sunduğumuz tüm içeriklerin detaylı listesi ve hangi platformda yer aldıklarına dair kılavuz.
        </p>
      </motion.div>

      <motion.div 
        variants={containerVariants}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {categories.map((category, index) => (
          <motion.div variants={itemVariants} key={index}>
            <Card className="h-full bg-slate-900/60 border-slate-800 hover:border-sky-500/50 transition-all duration-300 flex flex-col transform hover:-translate-y-1">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-xl font-bold text-slate-100">{category.title}</CardTitle>
                  <div className="p-2 bg-slate-800/70 rounded-full">
                    {category.platformIcon}
                  </div>
                </div>
                <div className="flex items-center space-x-2 pt-2">
                  <Badge variant="outline" className={`text-xs ${category.typeColor}`}>
                    {category.type}
                  </Badge>
                  <Badge variant="secondary" className="text-xs">{category.platform}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-slate-400">{category.description}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
