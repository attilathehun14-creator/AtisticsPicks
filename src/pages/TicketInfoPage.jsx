import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ArrowLeft, Ticket, ShoppingCart, HelpCircle, AlertTriangle, MessageSquare, Mail } from 'lucide-react';

const infoSections = [
  {
    icon: <HelpCircle className="h-6 w-6 text-blue-400" />,
    title: "1. Ticket Nedir?",
    content: "Ticket; kullanıcıların web sitemizdeki belirli içeriklere erişim sağlayabilmesi için kullanılan, yalnızca site içi geçerli olan dijital erişim hakkıdır. Her ticket, belirli içerik başlıklarını görüntüleme hakkı sağlar ve içerik sınıfına göre harcanabilir."
  },
  {
    icon: <ShoppingCart className="h-6 w-6 text-green-400" />,
    title: "2. Ticket Satın Alma Süreci",
    content: "Ticket almak isteyen kullanıcılarımız aşağıdaki adımları izleyerek süreci tamamlayabilir:\n\n- Satın alınmak istenen ticket miktarı belirlenir.\n- İlgili ücret, tarafımızdan bildirilen banka hesaplarına havale veya EFT yoluyla yatırılır.\n- Ödeme dekontu, e-posta yoluyla veya WhatsApp iletişim hattımız üzerinden tarafımıza iletilir.\n- Dekontun incelenmesi ve ödemenin teyidi sonrası, ticketlar kullanıcı hesabına tanımlanır.\n\n📌 Ticket yüklemesi yalnızca ödeme ve dekont teyidi sonrası yapılmaktadır."
  },
  {
    icon: <Ticket className="h-6 w-6 text-yellow-400" />,
    title: "3. Ticketların Kullanımı",
    content: "Tanımlanan ticketlar yalnızca www.atisticspicks.com (veya belirlenen resmi domain) üzerinde geçerli olup, şu işlemler için kullanılabilir:\n\n- Maç analizlerine erişim\n- Yorum içeriklerini görüntüleme\n- İstatistiksel verileri okuma\n\nTicketlar:\n- Başka bir platformda geçerli değildir\n- Nakde çevrilemez\n- Bir başkasına devredilemez\n- Satılamaz veya ticareti yapılamaz\n\nHer ticket yalnızca içerik erişim lisansı işlevi görür ve kullanım amacı dışında değerlendirilemez."
  },
  {
    icon: <AlertTriangle className="h-6 w-6 text-red-400" />,
    title: "4. Parasal Değer Taşımayan Bir Sistemdir",
    content: "Ticketlar yalnızca içerik erişimi için kullanılabilir.\n\n- Herhangi bir para birimini temsil etmez\n- Yatırım aracı değildir\n- İadesi veya yeniden satışı mümkün değildir\n\nBu nedenle, ticketlar sadece platformumuzda içerik görüntülemeye yönelik dijital erişim haklarıdır."
  },
  {
    icon: <MessageSquare className="h-6 w-6 text-purple-400" />,
    title: "5. Sorumluluk ve Kullanım Uyarısı",
    content: "Ticket aracılığıyla erişilen tüm içerikler; istatistiksel verilere dayalı olarak hazırlanmış analiz, yorum ve kişisel öngörülerdir.\nBu içerikler hiçbir şekilde kazanç garantisi taşımaz ve kumar veya şans oyunlarına teşvik amacı gütmez.\n\nKullanıcıların bu içerikleri yalnızca bilgilendirme amacıyla ve sorumlu şekilde değerlendirmeleri beklenmektedir."
  }
];

export default function TicketInfoPage() {
  const navigate = useNavigate();

  return (
    <div className="container mx-auto p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Button onClick={() => navigate('/ticket-paketleri')} variant="ghost" className="mb-6 text-slate-300 hover:text-green-400">
          <ArrowLeft className="mr-2 h-4 w-4" /> Paketlere Geri Dön
        </Button>

        <div className="text-center mb-12">
          <h1 className="text-4xl font-extrabold text-white mb-3">
            <span className="text-yellow-400 mr-3">🎫</span>Ticket Sistemi Hakkında Bilgilendirme
          </h1>
          <p className="text-slate-400 max-w-3xl mx-auto">
            Web sitemiz üzerinde sunulan özel içeriklere erişim, ticket adı verilen dijital içerik erişim hakları üzerinden sağlanmaktadır. Bu sistem, yalnızca yetkilendirilmiş kullanıcıların analiz, veri ve yorum içeriklerine ulaşmasına olanak tanır. Aşağıda ticket sisteminin işleyişine dair tüm detaylar yer almaktadır:
          </p>
        </div>

        <div className="space-y-6">
          {infoSections.map((section, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 + index * 0.1 }}
            >
              <Card className="bg-slate-900/50 border border-slate-800 shadow-lg overflow-hidden card-glow-light">
                <CardHeader>
                  <CardTitle className="flex items-center text-xl text-white">
                    {section.icon}
                    <span className="ml-3">{section.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-300 whitespace-pre-line leading-relaxed">
                    {section.content}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
        
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.8 }}
            className="mt-12 text-center"
        >
            <Card className="inline-block bg-slate-900/70 border border-slate-800 p-6 rounded-xl">
                 <h3 className="text-lg font-semibold text-white flex items-center justify-center">
                    <Mail className="h-5 w-5 mr-3 text-green-400" />
                    Destek ve Bilgi İçin
                 </h3>
                 <p className="text-slate-400 mt-2">
                    Tüm ticket işlemleri ve destek talepleriniz için bizimle e-posta veya WhatsApp iletişim kanallarımız üzerinden irtibata geçebilirsiniz.
                 </p>
                 <p className="text-xs text-slate-500 mt-4">
                    Boras Dijital Danışmanlık ve Tic. Limited. Şti. (Atistics Medya)
                 </p>
            </Card>
        </motion.div>

      </motion.div>
    </div>
  );
}