import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { ArrowLeft, Copy, Check, MessageSquare, AlertTriangle, CreditCard, Info } from 'lucide-react';
import { motion } from 'framer-motion';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/hooks/useAuth';

export default function PaymentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  
  // Default fallback if no package is selected (though usually one is passed via state)
  const defaultPackage = { name: 'Paket Seçilmedi', price: '0.00 TL' };
  const selectedPackage = location.state?.selectedPackage || defaultPackage;

  const [copiedField, setCopiedField] = useState(null);

  const bankDetails = {
    bankName: "Türkiye İş Bankası", 
    recipient: "Boras Dijital Medya ve Danışmanlık Ticaret Limited Şirketi", 
    iban: "TR28 0006 4000 0013 4270 3886 14" 
  };

  const handleCopy = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast({
      description: `${field === 'iban' ? 'IBAN' : 'Alıcı Adı'} kopyalandı.`,
      duration: 2000,
    });
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleWhatsappSupport = () => {
    const message = `Merhaba, ${selectedPackage.name} (${selectedPackage.price}) satın almak istiyorum. Ödeme işlemini gerçekleştirdim. Kullanıcı adım: ${user?.user_metadata?.name || 'Belirtilmemiş'}`;
    const url = `https://wa.me/905330473583?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-3xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Button 
          onClick={() => navigate('/ticket-paketleri')} 
          variant="outline" 
          className="mb-8 border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Paketlere Geri Dön
        </Button>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Ödeme İşlemi</h1>
          <p className="text-slate-400">
            Seçilen Paket: <span className="text-yellow-400 font-bold">{selectedPackage.name}</span> - Tutar: <span className="text-green-400 font-bold text-lg">{selectedPackage.price}</span>
          </p>
        </div>

        <Card className="bg-slate-900/50 border border-slate-800 shadow-xl overflow-hidden">
          <CardHeader className="text-center border-b border-slate-800 bg-slate-900/80 pb-6">
            <CardTitle className="text-xl text-yellow-400 flex items-center justify-center gap-2">
              <CreditCard className="h-6 w-6" />
              Banka Havale/EFT Bilgileri
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            
            {/* Bank Name */}
            <div className="space-y-1">
              <label className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Banka Adı</label>
              <div className="text-lg font-medium text-white">{bankDetails.bankName}</div>
            </div>

            {/* Recipient */}
            <div className="space-y-1">
              <label className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Alıcı Adı (Ünvan)</label>
              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-md border border-slate-800 group hover:border-slate-700 transition-colors">
                <span className="text-slate-200 text-sm md:text-base font-medium break-all pr-2">{bankDetails.recipient}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                  onClick={() => handleCopy(bankDetails.recipient, 'recipient')}
                >
                  {copiedField === 'recipient' ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-[10px] text-slate-500 italic mt-1">
                *Lütfen alıcı adını eksiksiz ve tam olarak kopyalayınız.
              </p>
            </div>

            {/* IBAN */}
            <div className="space-y-1">
              <label className="text-xs text-slate-500 font-semibold uppercase tracking-wider">IBAN Numarası</label>
              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-md border border-slate-800 group hover:border-slate-700 transition-colors">
                <span className="text-slate-200 text-sm md:text-xl font-mono tracking-wider break-all pr-2">{bankDetails.iban}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 hover:text-white hover:bg-slate-800"
                  onClick={() => handleCopy(bankDetails.iban, 'iban')}
                >
                  {copiedField === 'iban' ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="border-t border-slate-800 my-4"></div>

            {/* Description Warning */}
            <div className="bg-yellow-900/10 border border-yellow-500/20 rounded-lg p-4">
              <h4 className="flex items-center text-yellow-500 font-bold mb-2 text-sm">
                <AlertTriangle className="h-4 w-4 mr-2" />
                ÖNEMLİ: Açıklama Kısmı
              </h4>
              <p className="text-sm text-slate-300 mb-2">
                Havale veya EFT yaparken açıklama kısmına: Adınız ve soyadınız (Sitedeki kullanıcı adınızı da yazabilirsiniz.), örneğin: '{selectedPackage.name} Aboneliği alımı için ücret' şeklinde açıklama ekleyiniz.
              </p>
              <p className="text-xs text-slate-400 italic">
                Örnek: {user?.user_metadata?.name || 'Adınız Soyadınız'}
              </p>
            </div>

            {/* Warning Box */}
            <div className="bg-red-900/10 border border-red-500/20 rounded-lg p-4">
               <h4 className="flex items-center text-red-400 font-bold mb-2 text-sm">
                <Info className="h-4 w-4 mr-2" />
                DİKKAT
              </h4>
              <p className="text-xs text-red-300/90 leading-relaxed">
                Lütfen ödeme yapmadan önce seçtiğiniz paketin tutarını kontrol ediniz. Eksik veya hatalı gönderimlerde işleminiz onaylanmayabilir.
              </p>
            </div>

            <p className="text-center text-xs text-slate-500 mt-4">
              Ödeme işleminizi tamamladıktan sonra, dekontunuzu aşağıdaki butona tıklayarak WhatsApp hattımıza iletiniz.
            </p>
            <p className="text-center text-[10px] text-slate-600">
              İşleminiz operatörlerimiz tarafından kontrol edildikten sonra ticketlarınız hesabınıza tanımlanacaktır.
            </p>

          </CardContent>
          
          <CardFooter className="flex flex-col gap-4 pb-8 pt-2">
            <Button 
              onClick={handleWhatsappSupport}
              className="w-full h-14 bg-green-600 hover:bg-green-700 text-white font-bold text-lg shadow-lg shadow-green-900/20 transition-all hover:scale-[1.02]"
            >
              <MessageSquare className="mr-2 h-6 w-6" />
              Ödeme Sonrası WhatsApp'tan Canlı İletişim İçin Tıkla!
            </Button>
            
            <div className="flex items-center justify-center gap-2 text-xs text-red-400/80 bg-red-950/30 px-3 py-2 rounded-full border border-red-900/50">
               <AlertTriangle className="h-3 w-3" />
               <span>Lütfen dekont göndermeyi unutmayınız!</span>
            </div>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}