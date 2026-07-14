import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Star, Shield, Zap, Info, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

const PackageCard = ({ title, features, type, delay, logoAlt, logoUrl }) => {
    const getGradient = () => {
        switch (type) {
            case 'delux': return 'from-red-900/40 to-slate-900';
            case 'deluxFull': return 'from-purple-900/40 to-slate-900';
            case 'special': return 'from-green-900/40 to-slate-900';
            case 'super': return 'from-yellow-900/40 to-slate-900';
            default: return 'from-slate-800 to-slate-900';
        }
    };

    const getBorderColor = () => {
        switch (type) {
            case 'delux': return 'border-red-500/30';
            case 'deluxFull': return 'border-purple-500/30';
            case 'special': return 'border-green-500/30';
            case 'super': return 'border-yellow-500/30';
            default: return 'border-slate-700';
        }
    };

    const getIcon = () => {
        switch (type) {
            case 'delux': return <Star className="h-24 w-24 text-red-500/10" />;
            case 'deluxFull': return <Zap className="h-24 w-24 text-purple-500/10" />;
            case 'special': return <Shield className="h-24 w-24 text-green-500/10" />;
            case 'super': return <Star className="h-24 w-24 text-yellow-500/10" />;
            default: return <Info className="h-24 w-24 text-slate-500/10" />;
        }
    };

    const getFooterContent = () => {
        // Updated legal disclaimer text as requested
        const legalDisclaimer = (
            <span className="block mb-2">
                Bu platformda paylaşılan tüm içerikler yalnızca genel spor analizi ve istatistiksel değerlendirme amacı taşımaktadır.
                Sunulan hiçbir içerik kesinlik veya kazanç taahhüdü içermez.
                Bahis ve şans oyunları yüksek risk barındırır ve sonuçları öngörülemez.
                Yapılan analizler doğrultusunda alınacak tüm kararlar tamamen kullanıcının kendi sorumluluğundadır.
                Bu içeriklerin kullanımı sonucu doğabilecek maddi veya manevi kayıplardan platformumuz ve bağlı şirketler sorumlu tutulamaz.
                Bahis faaliyetleri, kontrolsüz oynandığında ekonomik, psikolojik ve sosyal zararlara yol açabilir.
                Kullanıcıların yalnızca kaybetmeyi göze alabilecekleri tutarlarla işlem yapmaları önemle tavsiye edilir.
                Reşit olmayan kişilerin bahis ve şans oyunlarına katılması kesinlikle yasaktır.
            </span>
        );

        return (
             <>
                <span className="block text-slate-400 font-semibold mb-1">⚠️ Yasal Uyarı:</span>
                <span className="block text-[10px] text-slate-500 leading-tight italic">
                    {legalDisclaimer}
                </span>
             </>
        );
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay }}
            className="h-full relative"
        >
            {type === 'delux' && (
                <div className="absolute -top-3 -right-3 z-20">
                    <span className="relative inline-flex items-center justify-center px-3 py-1 text-xs font-bold text-white bg-red-600 rounded-full shadow-lg transform rotate-6 -translate-y-1/2 translate-x-1/2 transition-all duration-300 group-hover:rotate-12 group-hover:scale-110">
                        POPÜLER
                    </span>
                </div>
            )}
            {type === 'special' && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20">
                    <span className="relative inline-flex items-center justify-center px-3 py-1 text-xs font-bold text-green-50 bg-green-700 rounded-full shadow-lg transition-all duration-300 group-hover:-translate-y-1 group-hover:scale-105">
                        (EN KAPSAMLI)
                    </span>
                </div>
            )}

            <Card className={`h-full flex flex-col bg-gradient-to-br ${getGradient()} border ${getBorderColor()} shadow-xl overflow-hidden group hover:shadow-2xl hover:shadow-${type === 'delux' ? 'red' : type === 'deluxFull' ? 'purple' : type === 'special' ? 'green' : 'yellow'}-900/20 transition-all duration-300`}>
                <CardHeader className="pb-4 relative z-10">
                    <div className="absolute top-0 right-0 p-2 pointer-events-none">
                         {getIcon()}
                    </div>
                    
                    <div className="flex flex-col items-center text-center xl:items-start xl:text-left xl:flex-row gap-4">
                         <div className="w-24 h-24 rounded-full bg-slate-950/50 border-2 border-slate-700/50 flex items-center justify-center overflow-hidden flex-shrink-0 shadow-lg group-hover:scale-105 transition-transform duration-300">
                            <img loading="lazy" alt={logoAlt} className="w-full h-full object-cover" src={logoUrl} />
                         </div>
                         <div className="flex flex-col mt-2 z-10">
                            <CardTitle className="text-xl font-bold text-white tracking-wide min-h-[3rem] flex items-center justify-center xl:justify-start">
                                {title}
                            </CardTitle>
                         </div>
                    </div>
                    
                </CardHeader>
                <CardContent className="flex-grow space-y-4 relative z-10">
                    <ul className="space-y-3">
                        {features.map((feature, idx) => (
                            <li key={idx} className="flex items-start text-sm text-slate-300">
                                <div className={`mt-0.5 mr-2 flex-shrink-0 rounded-full p-0.5 ${type === 'delux' ? 'bg-red-500/20 text-red-400' : type === 'deluxFull' ? 'bg-purple-500/20 text-purple-400' : type === 'special' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                                    <Check className="h-3 w-3" />
                                </div>
                                <span className="leading-tight">{feature}</span>
                            </li>
                        ))}
                    </ul>
                </CardContent>
                <CardFooter className="flex flex-col space-y-3 pt-4 border-t border-slate-800/50 bg-slate-950/30 relative z-10">
                    {['delux', 'deluxFull'].includes(type) && (
                        <p className="text-[11px] text-slate-400 font-medium -mt-2">
                            Stopaj ve KDV dahil
                        </p>
                    )}
                    <div className="text-[10px] text-slate-500 leading-tight italic">
                        {getFooterContent()}
                    </div>
                </CardFooter>
            </Card>
        </motion.div>
    );
};

const PackageContentsPage = () => {
    const packages = [
        {
            type: 'delux',
            title: 'Delux Paket',
            logoAlt: 'Delux Paket Logosu - 25/26 Season Gold Coin',
            logoUrl: 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/9d6076239bf5c404cc9ce8d92199f319.png',
            features: [
                'YouTube katıl butonu ile kolay üyelik',
                'Temel başlangıç paketi',
                'İddaa şans oyunları üzerine analizler',
                'Spor Toto analiz ve tahminleri', 
                'Atilla Özel ikili kombinesi (Her gün)',
                'Index listesi (1-4 adet tekli maç)',
                'Kış döneminde NBA opsiyonel',
                'Günlük Z raporları paylaşımı',
                'Orta seviye güven aralığı',
                'Unique %60-70 güven (Haftada 1 gün)'
            ]
        },
        {
            type: 'deluxFull',
            title: 'Delux Full Pack',
            logoAlt: 'Delux Full Pack Logosu - Shield with Golden Ball',
            logoUrl: 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/58300fc63da9cf1decd3a944397e90bf.png',
            features: [
                'Delux paketinin tüm özelliklerini kapsar ve ekstra olarak Türkiye İddaa Canlı odamıza giriş hakkı bulunmaktadır. Bu canlı oda Telegram üzerindedir.',
                'Spor Toto tahminlerini de içerir.',
                'Bu paketin ekstrası; Spor Toto ve Delux içeriklerine ilave olarak İddaa\'dan canlı oynayabilmek içindir.'
            ]
        },
        {
            type: 'special',
            title: 'Atistics Atilla Özel Grubu',
            logoAlt: 'Atistics Special Logo - Golden Coin',
            logoUrl: 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/8e7c78f7b02849273911efdc323b9f60.png',
            features: [
                'Delux full paket dahil, Delux, Spor Toto ve tüm canlı odaların hizmetlerini de kapsar.',
                'En kapsamlı ve tam sürüm hizmet paketimizdir.',
                'Üyelerimiz istedikleri zaman ekibimiz ve analistimiz ile günün belirli saatlerinde istediği gibi iletişim hakkına sahiplerdir.',
                'Yurt dışı ve Türkiye İddaa canlı Telegram odaları, ikisi birlikte bu seviyede bulunmaktadır.',
                'Unique tahminler (Haftada 4+ gün)',
                'Atilla Spesiyal tahminler (Haftada 5+ gün)',
                'Süper Canlı tahminler (Haftada 1-2 gün)',
                'Profesyonel kasa yönetimi desteği',
                'X stake sistemi ile disiplinli bahis',
                'Detaylı günlük Z raporları',
                'Roll yüksek güven tahminleri'
            ]
        },
        {
            type: 'super',
            title: 'Super Special',
            logoAlt: 'Super Special Logo - Golden Coin with Pitch',
            logoUrl: 'https://ksyklydaapcnucqxanam.supabase.co/storage/v1/object/public/assets/dcda969858781dcd1c56bf09378a49df.png',
            features: [
                'Atistics Special üyesi olunması gereklidir',
                'Atilla Bora\'dan haftalık İmza Maçı tavsiyesi',
                'Tüm alt paket hizmetlerini kapsar',
                'Ultra yüksek kasaya sahip üyelere özel strateji',
                'VIP iletişim desteği'
            ]
        }
    ];

    return (
        <div className="container mx-auto px-4 py-8 md:py-12">
            <div className="text-center mb-12">
                <motion.h1 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 mb-4"
                >
                    Atistics TV Paket İçerikleri
                </motion.h1>
                <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="text-slate-400 max-w-2xl mx-auto"
                >
                    Size en uygun paketi seçin, profesyonel analizlerin ayrıcalığını yaşamaya başlayın. 
                    Tüm paketlerimizde şeffaflık ve güven önceliğimizdir.
                </motion.p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 auto-rows-fr">
                {packages.map((pkg, index) => (
                    <PackageCard 
                        key={index} 
                        {...pkg} 
                        delay={index * 0.1} 
                    />
                ))}
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: packages.length * 0.1 + 0.3 }}
                className="text-center mt-12 px-4"
            >
                <a 
                    href="https://wa.me/905330473583" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="inline-flex items-center justify-center gap-2 text-green-400 hover:text-green-300 text-lg font-semibold transition-colors duration-300 hover:underline"
                >
                    <MessageSquare className="h-5 w-5" />
                    <span>WhatsApp'tan Ulaşın: +90 533 047 35 83</span>
                </a>
            </motion.div>
        </div>
    );
};

export default PackageContentsPage;