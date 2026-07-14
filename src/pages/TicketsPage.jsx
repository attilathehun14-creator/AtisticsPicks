import React, { useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Ticket, Zap, Percent, Home, Info, PackageCheck, MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const ticketPackages = [
  { id: '3_tickets', name: 'Mini Paket', tickets: 3, price: '119.00 TL', popular: false, discount: 0, descriptionKey: null, isMonthly: false },
  { id: '5_tickets', name: 'Başlangıç Paketi', tickets: 5, price: '199.00 TL', popular: false, discount: 0, descriptionKey: null, isMonthly: false },
  { id: '10_tickets', name: 'Pro Paket', tickets: 10, price: '399.00 TL', popular: true, discount: 0, descriptionKey: null, campaign: true, isMonthly: false },
  { id: '25_tickets', name: 'Uzman Paket', tickets: 25, price: '899.00 TL', originalPrice: '999.00 TL', popular: true, discount: 10, descriptionKey: null, isMonthly: false },
  { id: '50_tickets', name: 'Efsane Paket', tickets: 50, price: '1599.00 TL', originalPrice: '1999.00 TL', popular: false, discount: 20, descriptionKey: null, isMonthly: false },
  { 
    id: 'whatsapp_full_pack', 
    name: 'Atilla Özel FULL PACK',
    tickets: null, 
    price: '5000.00 TL', 
    popular: false, 
    discount: 0, 
    descriptionKey: "whatsappPackDesc",
    icon: <PackageCheck className="h-10 w-10 text-purple-400" />,
    isMonthly: true
  },
];

export default function TicketsPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handlePurchase = useCallback((pkg) => {
    if (pkg.id === 'whatsapp_full_pack') {
      window.open('https://api.whatsapp.com/send/?phone=905330473583&text&type=phone_number&app_absent=0', '_blank');
    } else {
      const { icon, ...serializablePkg } = pkg;
      navigate('/payment', { state: { selectedPackage: serializablePkg } });
    }
  }, [navigate]);

  return (
    <main className="container mx-auto p-6 space-y-12">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
          <h1 className="text-3xl font-bold text-white bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-2 sm:mb-0">
            {t('ticketsPage.title')}
          </h1>
          <Button onClick={() => navigate('/')} variant="outline" className="text-yellow-400 border-yellow-500/50 hover:bg-yellow-500/10 self-start sm:self-center">
            <Home className="mr-2 h-4 w-4" /> {t('ticketsPage.backToHome')}
          </Button>
        </div>

        <div className="mb-8 text-left">
          <div className="flex items-start text-slate-400 text-xs leading-tight space-x-1.5 px-3 py-2 rounded bg-slate-800/50 border border-slate-700/50 max-w-md">
            <Info className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <span>{t('ticketsPage.kdvInfo')}</span>
          </div>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {ticketPackages.map((pkg, index) => (
            <motion.div key={pkg.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.2, delay: index * 0.05 }} className="flex">
              <Card className={`flex flex-col w-full bg-gradient-to-br from-slate-900 to-slate-800 ${pkg.popular ? 'border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.15)]' : pkg.id === 'whatsapp_full_pack' ? 'border-purple-500' : 'border-slate-800'} relative overflow-hidden transition-all hover:-translate-y-1`}>
                {pkg.popular && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 transform px-4 py-1 bg-yellow-500 text-slate-900 text-[10px] font-bold rounded-b-lg shadow-lg z-10 uppercase tracking-wider">
                    {pkg.campaign ? t('ticketsPage.campaignPrice') : t('ticketsPage.mostPopular')}
                  </div>
                )}
                {pkg.discount > 0 && (
                  <div className="absolute top-2 right-2 bg-red-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center shadow-md">
                    <Percent className="h-3 w-3 mr-0.5" /> {pkg.discount}% {t('ticketsPage.discount')}
                  </div>
                )}
                <CardHeader className="pt-8 pb-4">
                  <CardTitle className={`text-center text-lg ${pkg.id === 'whatsapp_full_pack' ? 'text-purple-400' : 'text-yellow-400'}`}>{pkg.name}</CardTitle>
                </CardHeader>
                <CardContent className="text-center space-y-3 flex-grow">
                  <div className="flex items-center justify-center space-x-2">
                    {pkg.icon ? pkg.icon : <Ticket className="h-8 w-8 text-blue-400/80" />}
                    {pkg.tickets !== null && <span className="text-4xl font-bold text-white">{pkg.tickets}</span>}
                  </div>
                  {pkg.originalPrice && <p className="text-xs text-slate-500 line-through mb-0">{pkg.originalPrice}</p>}
                  <p className="text-xl font-semibold text-white tracking-tight">{pkg.price}</p>
                </CardContent>
                <CardFooter>
                  <Button onClick={() => handlePurchase(pkg)} className={`w-full h-10 ${pkg.id === 'whatsapp_full_pack' ? 'bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800' : 'bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-500 hover:to-blue-500'} border-0`}>
                    {pkg.id === 'whatsapp_full_pack' ? <MessageCircle className="mr-2 h-4 w-4" /> : <Zap className="mr-2 h-4 w-4" />}
                    <span className="text-sm font-semibold">{pkg.id === 'whatsapp_full_pack' ? t('ticketsPage.registerWithWhatsapp') : t('ticketsPage.purchase')}</span>
                  </Button>
                </CardFooter>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </main>
  );
}