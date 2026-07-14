import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Lock } from 'lucide-react';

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

const PrivacyPolicyPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Gizlilik Politikası
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Verilerinizin güvenliği ve gizliliği bizim için önemlidir.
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
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg">
              <Lock className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-white">Gizlilik Politikası</CardTitle>
              <CardDescription className="text-slate-400">Verilerinizi nasıl koruduğumuzu açıklıyoruz.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
             <p>AtisticsPicks.com, kullanıcılarının gizliliğine saygı duyar ve kişisel verilerin korunmasına büyük önem verir.</p>
             <ul className="list-disc list-inside space-y-3 pl-4">
                <li>Kullanıcılarımızdan alınan e-posta, isim, telefon numarası gibi bilgiler; sadece üyelik işlemleri, içerik erişimi ve teknik destek hizmetleri amacıyla kullanılır.</li>
                <li>Bu bilgiler hiçbir şekilde üçüncü kişilerle paylaşılmaz, satılmaz veya ticari amaçla devredilmez.</li>
                <li>Site içi güvenliği sağlamak adına çerezler (cookies) kullanılabilir. Bu çerezler yalnızca kullanıcı deneyimini iyileştirmek için kullanılır.</li>
                <li>Üçüncü taraf reklam hizmetleri kullanılmaz.</li>
                <li>Tüm veriler, güvenli sunucularda ve yasal sürelere uygun şekilde saklanır.</li>
             </ul>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default PrivacyPolicyPage;
