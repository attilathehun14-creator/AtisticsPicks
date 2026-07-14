import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { BookMarked, Calculator, Layers, Share2, ShieldCheck, Scale, HelpCircle, AlertTriangle } from 'lucide-react';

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

const rules = [
  {
    icon: <BookMarked className="h-6 w-6 text-cyan-400" />,
    title: "Ana Faaliyetlere Öncelik Verin",
    content: "İmza Maçı, Tek Roll ve Unique (Tek Maç) içerikleri ana faaliyetlerdir. Ana faaliyetlerde verilen stake oranına (% veya x cinsinden) sadık kalın. Örneğin 100.000 TL kasanız varsa ve İmza Maçı için 0.27x stake önerildiyse, 27.000 TL oynayın."
  },
  {
    icon: <Calculator className="h-6 w-6 text-green-400" />,
    title: "Kalan Matrahı Doğru Hesaplayın",
    content: "İmza Maçı oynandıktan sonra kalan kasa üzerinden Tek Roll veya Unique oynayın. Örneğin 100.000 TL’den 27.000 TL İmza Maçı’na ayırdıysanız kalan 73.000 TL üzerinden Tek Roll için stake hesaplayın. Bu kuralı tüm ana faaliyet ve opsiyonel içeriklerde uygulayın."
  },
  {
    icon: <Layers className="h-6 w-6 text-yellow-400" />,
    title: "Opsiyonel İçerikleri Destek Olarak Kullanın",
    content: "Atilla Spesiyal, Delux, Canlı Odalar ve AtisticsPicks.com gibi içerikler opsiyoneldir. Ana faaliyet oynandıktan sonra küçük stake’lerle (%3–%5) opsiyonel içerikleri değerlendirin. Bu içeriklerle sermaye çıkarmayı hedefleyebilirsiniz ama ana kasayı riske atmayın."
  },
  {
    icon: <Share2 className="h-6 w-6 text-purple-400" />,
    title: "Platformlara Göre Hareket Edin",
    content: "Atilla Özel’deki İmza, Tek Roll ve Unique ana faaliyet içerikleridir; bunları öncelikli değerlendirin. Telegram’daki Delux ve Canlı Odalar sadece opsiyoneldir; ana faaliyet yerine geçmez. AtisticsPicks.com’daki PDF içerikler günlük tekli / player içerikleri için kullanılabilir, fakat yine opsiyoneldir."
  },
  {
    icon: <ShieldCheck className="h-6 w-6 text-rose-400" />,
    title: "Stake Oranlarını Aşmayın",
    content: "Güven yüzdesi düşükse stake’i küçültün. Yüksek güven verilmiş olsa bile sistemin önerdiği x oranlarını aşmayın."
  },
  {
    icon: <Scale className="h-6 w-6 text-orange-400" />,
    title: "Sisteme Sadık Kalın",
    content: "Planlı ve sistemli oynayan üyeler kasasını büyütebilir. Sisteme sadık kalmayan ve kafasına göre yüksek basan üyeler büyük zarar edebilir."
  }
];

const faq = [
  {
    question: "İmza maçına %27 oynadıktan sonra Tek Roll’u kalan matrahtan mı hesaplamalıyım?",
    answer: "Evet. Örneğin 100.000 TL kasanın 27.000 TL’si İmza Maçı’na oynandıysa Tek Roll kalan 73.000 TL üzerinden stake edilir."
  },
  {
    question: "Atilla Spesiyal veya Delux içeriği ana faaliyet yerine geçer mi?",
    answer: "Hayır. Bunlar opsiyonel içeriklerdir, ana kasayı riske atmadan küçük stake’lerle denenmelidir."
  },
  {
    question: "Sisteme sadık kalmazsam ne olur?",
    answer: "Sisteme sadık bir üye kasasını 3’e katlayabilirken, plan yapmadan yüksek basan bir üye ay sonunda 5–10 kat zarar edebilir."
  },
  {
    question: "Canlı Odalar’da veya AtisticsPicks.com’da tüm maçları mı oynamalıyım?",
    answer: "Hayır. Güven seviyesi yüksek olan veya kendi analizinizle örtüşen maçları seçerek, küçük stake’lerle oynayın."
  }
];

export default function UyeRehberiPage() {
  return (
    <motion.div 
      className="container mx-auto px-4 py-8 md:py-12"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600 shining-text">
          Üyeler İçin Oynama Rehberi
        </h1>
        <p className="text-lg text-slate-300 max-w-3xl mx-auto">
          Başarılı bir deneyim için sistemimize sadık kalarak kasınızı nasıl yöneteceğinize dair kılavuz.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
        {rules.map((rule, index) => (
          <Card key={index} className="bg-slate-900/50 border-slate-800 hover:border-cyan-500/50 transition-all duration-300 transform hover:-translate-y-1">
            <CardHeader className="flex flex-row items-center gap-4 space-y-0 pb-2">
              <div className="p-3 bg-slate-800 rounded-lg">{rule.icon}</div>
              <CardTitle className="text-lg font-bold text-slate-100">{rule.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400">{rule.content}</p>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      <motion.div variants={itemVariants} className="mb-12">
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader>
            <CardTitle className="flex items-center text-2xl font-bold text-slate-100">
              <HelpCircle className="h-6 w-6 mr-3 text-purple-400"/>
              Sıkça Sorulan Sorular
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {faq.map((item, index) => (
                <AccordionItem key={index} value={`item-${index}`} className="border-b-slate-800">
                  <AccordionTrigger className="text-base font-semibold text-slate-200 hover:no-underline hover:text-purple-300">{item.question}</AccordionTrigger>
                  <AccordionContent className="text-sm text-slate-400 pt-2">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="bg-red-900/20 border-red-500/30">
          <CardHeader>
            <CardTitle className="flex items-center text-xl font-bold text-red-400">
              <AlertTriangle className="h-6 w-6 mr-3" />
              Yasal Uyarı
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-red-300/90 leading-relaxed">
              Bu rehberde yer alan içerikler ve yönlendirmeler bilgilendirme ve danışmanlık amaçlıdır. Türkiye Cumhuriyeti yasalarına göre İddaa dışında bahis oynanması yasaktır ve suç teşkil edebilir. Yurt dışı içerikler yalnızca yurt dışında ikamet eden üyelerimiz için geçerlidir. Bu rehberdeki tavsiyeler bir yatırım veya kazanç garantisi içermez. Tüm kararlar üyelerimizin kendi iradeleri ve sorumlulukları kapsamındadır. Şirketimiz, üyelerimizin bahis kararlarından veya bunların sonuçlarından doğacak maddi veya manevi sorumluluk kabul etmez.
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
