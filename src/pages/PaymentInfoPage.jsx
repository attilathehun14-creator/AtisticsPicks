import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { CreditCard, Send, FileText, Landmark, Copy, AlertCircle } from 'lucide-react';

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

const PaymentInfoPage = () => {
  const { toast } = useToast();
  const iban = "TR28 0006 4000 0013 4270 3886 14";

  const copyToClipboard = () => {
    navigator.clipboard.writeText(iban);
    toast({
      title: "Başarılı!",
      description: "IBAN panoya kopyalandı.",
      className: "bg-green-500 text-white",
    });
  };

  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <motion.header 
        className="text-center mb-16"
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-4">
          Ödeme & Fatura Bilgileri
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto">
          Ödeme sürecimiz ve faturalandırma politikamız hakkında detaylar.
        </p>
      </motion.header>

      <motion.section 
        className="max-w-4xl mx-auto space-y-8"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-start gap-4">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg">
              <Send className="h-6 w-6 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl text-white">Ödeme Süreci</CardTitle>
              <CardDescription>Havale/EFT ile kolay ve hızlı ödeme.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-slate-300 pl-16">
            <ul className="list-disc space-y-3">
              <li>Kullanıcılarımız, ilgili üyelik veya ticket bedelini tarafımıza havale/EFT yoluyla ödedikten sonra dekont iletmektedir.</li>
              <li>Dekontun bize ulaşmasının ardından, en geç 1 saat içerisinde sistem üzerinden ticket yüklemesi gerçekleştirilir.</li>
              <li>Aylık üyeliklerde (örneğin Atilla Özel, Katıl üzerinden alınan Delux paketleri vb.) bu işlemler tek seferde yapılır, tekrar ticket alımına gerek kalmaz.</li>
            </ul>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-start gap-4">
            <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg">
              <Landmark className="h-6 w-6 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl text-white">Banka Bilgileri</CardTitle>
              <CardDescription>Havale/EFT için hesap detayları.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-slate-300 pl-16 space-y-4">
            <div>
              <p className="font-semibold text-slate-100">İŞ BANKASI</p>
              <p className="text-sm">Alıcı Şirket İsmi: <span className="font-medium text-slate-200">Boras Dijital Medya ve Danışmanlık Ticaret Limited Şirketi</span></p>
            </div>
            <div className="relative">
              <p className="text-sm">IBAN:</p>
              <div className="flex items-center gap-2">
                <p className="font-mono text-lg text-green-400 tracking-wider">{iban}</p>
                <Button variant="ghost" size="icon" onClick={copyToClipboard} className="text-slate-400 hover:text-white">
                  <Copy className="h-5 w-5" />
                </Button>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs text-yellow-400/80 p-3 bg-yellow-900/20 rounded-lg border border-yellow-400/30">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <p>VakıfBank'dan gönderimlerde hata almanız halinde Alıcı Şirket İsmini <span className="font-semibold">Boras Dijital Medya ve Danışmanlık Ticaret Limited Şirketi</span> yazabilirsiniz.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-start gap-4">
            <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl text-white">Fatura Süreci</CardTitle>
              <CardDescription>Şeffaf ve yasal faturalandırma.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="text-slate-300 pl-16">
             <ul className="list-disc space-y-3">
              <li>Hizmet alımı gerçekleştikten sonra, 7 gün içinde fatura, hizmeti alan kullanıcıya iletilir.</li>
              <li>Bu fatura, alınan hizmetin kapsamını (analiz, yorum, istatistik, veri değerlendirmesi vb.) detaylandırır.</li>
              <li>Kurumsal taleplerde özel fatura formatı sunulabilir.</li>
            </ul>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default PaymentInfoPage;
