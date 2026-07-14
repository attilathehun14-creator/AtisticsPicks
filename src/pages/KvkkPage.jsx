import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Shield } from 'lucide-react';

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

const KvkkPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          KVKK Aydınlatma Metni
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Kişisel Verilerin Korunması Kanunu kapsamındaki haklarınız ve politikalarımız.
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
              <Shield className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-white">KVKK Aydınlatma Metni</CardTitle>
              <CardDescription className="text-slate-400">6698 Sayılı Kişisel Verilerin Korunması Kanunu uyarınca bilgilendirme.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
            <p>6698 Sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) kapsamında, AtisticsPicks.com olarak kullanıcılarımızın kişisel verilerinin korunmasına büyük önem veriyoruz.</p>
            <ul className="list-disc list-inside space-y-3 pl-4">
              <li>Toplanan kişisel veriler (isim, e-posta, telefon vb.), yalnızca hizmet sunumu, kullanıcı desteği ve üyelik yönetimi süreçlerinde kullanılmaktadır.</li>
              <li>Bu veriler, kullanıcı onayı olmaksızın üçüncü taraflarla paylaşılmaz.</li>
              <li>Kullanıcılarımız, KVKK kapsamında verilerinin işlenip işlenmediğini öğrenme, silinmesini veya düzeltilmesini talep etme hakkına sahiptir.</li>
              <li>Kişisel veri talepleri, <a href="mailto:info@atisticspicks.com" className="text-green-400 hover:underline">info@atisticspicks.com</a> adresine yazılı olarak iletilebilir.</li>
            </ul>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default KvkkPage;
