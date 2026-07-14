import React from 'react';
import { motion } from 'framer-motion';
import { 
  Shield, 
  TrendingUp, 
  AlertTriangle, 
  Info, 
  ArrowRight,
  PieChart,
  Layers,
  Star,
  Target,
  ArrowDown,
  Check
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0
  }
};

export default function XStakeSystemPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 py-12 px-4 md:px-8">
      <motion.div 
        className="max-w-6xl mx-auto space-y-8"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Header */}
        <div className="text-center space-y-4 mb-12">
          <motion.h1 
            className="text-3xl sm:text-4xl md:text-5xl font-black bg-gradient-to-r from-emerald-400 to-cyan-500 bg-clip-text text-transparent"
            variants={itemVariants}
          >
            X Stake Sistemi Rehberi
          </motion.h1>
          <motion.p className="text-slate-400 text-lg" variants={itemVariants}>
            Atistics'in özel üyeleri için geliştirdiği Amerikan stili risk yönetim modeli.
          </motion.p>
        </div>

        {/* KASALAR AYRIDIR BÖLÜMÜ */}
        <motion.div variants={itemVariants}>
            <Card className="bg-slate-900/50 border-orange-500/30 overflow-hidden shadow-2xl">
                <CardHeader className="bg-gradient-to-r from-orange-900/20 to-slate-900 border-b border-orange-500/20 p-6">
                    <div className="flex items-center space-x-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg">
                             <Layers className="w-8 h-8 text-orange-400" />
                        </div>
                        <div>
                            <CardTitle className="text-2xl text-orange-400 font-bold uppercase tracking-wide">Roll ve Standart Special Kasaları Tamamen Ayrıdır</CardTitle>
                            <p className="text-slate-400 text-sm mt-1">İki sistem birbirinden tamamen bağımsız yönetilir ve farklı kurallara sahiptir.</p>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
                    
                    {/* SOL SÜTUN: ROLL KASASI */}
                    <div className="p-6 md:p-8 space-y-6 bg-gradient-to-b from-slate-900/50 to-blue-950/10">
                         <div className="flex items-center space-x-3 mb-4">
                             <Target className="w-8 h-8 text-blue-400" />
                             <h3 className="text-xl font-bold text-blue-400">Roll Kasası (Katlama)</h3>
                         </div>
                         
                         <div className="space-y-4 text-sm text-slate-300">
                             <p>
                                 Sadece yurt dışı imkanlarına sahip üyelerimiz için tasarlanmış, bakiyeyi seri şekilde katlamayı hedefleyen özel bir sistemdir.
                             </p>
                             <div className="bg-blue-900/20 border border-blue-500/20 p-4 rounded-lg">
                                 <h4 className="font-bold text-blue-300 mb-2 flex items-center"><TrendingUp className="w-4 h-4 mr-2"/>Çalışma Prensibi</h4>
                                 <p className="mb-3">
                                     Roll kasası, her bir içerik için <strong>günlük 100 birimlik ayrı bir kasa</strong> olarak kabul edilir. Oynanan her bahis, bu ana kasadan <strong>düşülür</strong>.
                                 </p>
                             </div>
                         </div>
                    </div>

                    {/* SAĞ SÜTUN: STANDART SPECIAL KASASI */}
                    <div className="p-6 md:p-8 space-y-6 bg-gradient-to-b from-slate-900/50 to-emerald-950/10">
                        <div className="flex items-center space-x-3 mb-4">
                             <Shield className="w-8 h-8 text-emerald-400" />
                             <h3 className="text-xl font-bold text-emerald-400">Standart Special Kasası</h3>
                         </div>

                         <div className="space-y-4 text-sm text-slate-300">
                             <p>
                                 Hem Türkiye'den hem yurt dışından takip eden tüm üyelerimizin ortak oynadığı ana içerik grubudur. Standart Special içeriği; İmza Maçı, Unique (tek maç önerisi) ve Atilla Spesiyal (kombine önerisi) kategorilerinden oluşur.
                             </p>
                             
                             <div className="bg-emerald-900/20 border border-emerald-500/20 p-4 rounded-lg">
                                 <h4 className="font-bold text-emerald-300 mb-2 flex items-center"><Star className="w-4 h-4 mr-2"/>Kategori Bazlı Kasa Mantığı</h4>
                                 <p className="mb-3">
                                     Standart Special dünyasında her kategori (İmza Maçı, Atilla Spesiyal, Unique vb.) kendi performansını takip eden <strong>bağımsız 100 birimlik kasalar</strong> olarak kabul edilir ve <strong>aylık</strong> olarak yönetilir.
                                 </p>
                             </div>
                         </div>
                    </div>

                </CardContent>
            </Card>
        </motion.div>

        {/* YENİ EKLENEN ŞEMA BÖLÜMÜ */}
        <motion.div variants={itemVariants}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* SOL ŞEMA: TEK ROLL (DÜŞÜMLÜ) */}
                <Card className="bg-slate-900 border-slate-800 h-full overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl -z-10"></div>
                    <CardHeader className="bg-slate-900 border-b border-slate-800 pb-4">
                        <CardTitle className="text-xl text-blue-400 font-bold flex items-center">
                            <Target className="w-5 h-5 mr-2" />
                            TEK ROLL (Düşümlü Sistem)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-8 sm:p-6 sm:pt-10 lg:p-8">
                        <div className="flex flex-col items-center relative">
                            {/* ADIM 1: BAŞLANGIÇ */}
                            <div className="w-full max-w-sm bg-slate-800 rounded-lg p-4 border border-slate-700 relative z-10">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-slate-400 font-bold">BAŞLANGIÇ KASASI</span>
                                    <span className="text-lg font-bold text-white">100 Birim</span>
                                </div>
                                <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div className="bg-blue-500 h-full w-full"></div>
                                </div>
                            </div>

                            {/* OK VE İŞLEM 1 */}
                            <div className="h-12 w-0.5 bg-slate-700 my-1 relative">
                                <div className="absolute top-1/2 left-4 -translate-y-1/2 max-w-[calc(100vw-7rem)] whitespace-normal text-xs text-red-400 font-bold bg-slate-950 px-2 py-1 rounded border border-red-900/30 sm:max-w-none sm:whitespace-nowrap">
                                    - 20 Birim Oynandı
                                </div>
                            </div>
                            <ArrowDown className="w-5 h-5 text-slate-600 -mt-2 mb-2" />

                            {/* ADIM 2: KALAN */}
                            <div className="w-full max-w-sm bg-slate-800 rounded-lg p-4 border border-slate-700 relative z-10">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-slate-400 font-bold">KALAN KASA</span>
                                    <span className="text-lg font-bold text-blue-300">80 Birim</span>
                                </div>
                                <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div className="bg-blue-500 h-full w-[80%]"></div>
                                </div>
                            </div>

                            {/* OK VE İŞLEM 2 */}
                            <div className="h-12 w-0.5 bg-slate-700 my-1 relative">
                                <div className="absolute top-1/2 left-4 -translate-y-1/2 max-w-[calc(100vw-7rem)] whitespace-normal text-xs text-red-400 font-bold bg-slate-950 px-2 py-1 rounded border border-red-900/30 sm:max-w-none sm:whitespace-nowrap">
                                    - 12 Birim (Roll Ekstra)
                                </div>
                            </div>
                            <ArrowDown className="w-5 h-5 text-slate-600 -mt-2 mb-2" />

                            {/* ADIM 3: SON DURUM */}
                            <div className="w-full max-w-sm bg-slate-800/50 rounded-lg p-4 border border-slate-700 border-dashed relative z-10">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-slate-500 font-bold">GÜNCEL KALAN</span>
                                    <span className="text-lg font-bold text-yellow-500">68 Birim</span>
                                </div>
                                <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div className="bg-yellow-500 h-full w-[68%]"></div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* SAĞ ŞEMA: STANDART SPECIAL (BAĞIMSIZ KATEGORİLER) */}
                <Card className="bg-slate-900 border-slate-800 h-full overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl -z-10"></div>
                    <CardHeader className="bg-slate-900 border-b border-slate-800 pb-4">
                        <CardTitle className="text-xl text-emerald-400 font-bold flex items-center">
                            <Shield className="w-5 h-5 mr-2" />
                            STANDART SPECIAL (Bağımsız)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 space-y-4 sm:p-6 sm:space-y-6 lg:p-8">
                        
                        {/* KATEGORİ 1: İMZA MAÇI */}
                        <div className="bg-slate-800/50 rounded-lg p-4 border border-yellow-500/20 relative">
                            <div className="absolute -left-3 top-1/2 -translate-y-1/2 bg-yellow-500 w-1 h-12 rounded-full"></div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                    <Star className="w-4 h-4 text-yellow-500" />
                                    <span className="text-sm font-bold text-yellow-500">İMZA MAÇI</span>
                                </div>
                                <span className="text-xs text-slate-500 bg-slate-900 px-2 py-1 rounded">Kendi 100 Birimlik Kasası</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
                                <span className="text-slate-400">Başlangıç: 100</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-red-400 font-bold">-15 Birim</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-emerald-400 font-bold">Kalan: 85</span>
                            </div>
                            <div className="mt-3 w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                                <div className="bg-yellow-500 h-full w-[85%]"></div>
                            </div>
                        </div>

                        {/* KATEGORİ 2: UNIQUE */}
                        <div className="bg-slate-800/50 rounded-lg p-4 border border-purple-500/20 relative">
                            <div className="absolute -left-3 top-1/2 -translate-y-1/2 bg-purple-500 w-1 h-12 rounded-full"></div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                    <Target className="w-4 h-4 text-purple-500" />
                                    <span className="text-sm font-bold text-purple-500">UNIQUE (Tek Maç)</span>
                                </div>
                                <span className="text-xs text-slate-500 bg-slate-900 px-2 py-1 rounded">Kendi 100 Birimlik Kasası</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
                                <span className="text-slate-400">Başlangıç: 100</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-red-400 font-bold">-10 Birim</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-emerald-400 font-bold">Kalan: 90</span>
                            </div>
                            <div className="mt-3 w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                                <div className="bg-purple-500 h-full w-[90%]"></div>
                            </div>
                        </div>

                        {/* KATEGORİ 3: ATILLA SPESİYAL */}
                        <div className="bg-slate-800/50 rounded-lg p-4 border border-orange-500/20 relative">
                            <div className="absolute -left-3 top-1/2 -translate-y-1/2 bg-orange-500 w-1 h-12 rounded-full"></div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                    <Shield className="w-4 h-4 text-orange-500" />
                                    <span className="text-sm font-bold text-orange-500">ATILLA SPESİYAL</span>
                                </div>
                                <span className="text-xs text-slate-500 bg-slate-900 px-2 py-1 rounded">Kendi 100 Birimlik Kasası</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
                                <span className="text-slate-400">Başlangıç: 100</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-red-400 font-bold">-25 Birim</span>
                                <ArrowRight className="w-4 h-4 text-slate-600" />
                                <span className="text-emerald-400 font-bold">Kalan: 75</span>
                            </div>
                            <div className="mt-3 w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                                <div className="bg-orange-500 h-full w-[75%]"></div>
                            </div>
                        </div>

                    </CardContent>
                </Card>
            </div>
        </motion.div>


        {/* TABLOLAR */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Tablo 1: Roll */}
            <motion.div variants={itemVariants}>
                <Card className="bg-slate-900 border-slate-800 h-full">
                    <CardHeader className="pb-3 border-b border-slate-800">
                        <CardTitle className="flex items-center text-lg text-blue-400">
                            <TrendingUp className="w-5 h-5 mr-2" />
                            Tablo 1: Roll Sistemi Tipik Stake Aralıkları (Günlük 100 Birim Kasa İçin)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                        <table className="w-full min-w-[420px] text-sm text-left">
                            <thead className="text-xs text-slate-500 uppercase bg-slate-950/50">
                                <tr>
                                    <th className="px-6 py-3">Risk Seviyesi</th>
                                    <th className="px-6 py-3">Tipik Stake (Birim)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-slate-300">Başlangıç / Düşük</td>
                                    <td className="px-6 py-4 text-blue-300 font-bold">10 – 20 Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-slate-300">Orta Seviye</td>
                                    <td className="px-6 py-4 text-blue-300 font-bold">20 – 35 Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-slate-300">Yüksek / Agresif</td>
                                    <td className="px-6 py-4 text-blue-300 font-bold">35 – 50+ Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-white bg-blue-900/10">All-in (Nadir)</td>
                                    <td className="px-6 py-4 text-white font-bold bg-blue-900/10">Tüm Kasa</td>
                                </tr>
                            </tbody>
                        </table>
                        </div>
                        <div className="p-4 text-xs text-slate-500 bg-slate-950/30">
                            *Roll sisteminde birimler her içerik için ayrı kabul edilen 100 birimlik ana kasadan anlık düşülerek hesaplanır.
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Tablo 2: Standart Special */}
            <motion.div variants={itemVariants}>
                <Card className="bg-slate-900 border-slate-800 h-full">
                    <CardHeader className="pb-3 border-b border-slate-800">
                        <CardTitle className="flex items-center text-lg text-emerald-400">
                            <Shield className="w-5 h-5 mr-2" />
                            Tablo 2: Standart Special Tipik Stake Aralıkları (Her Kategori İçin Aylık 100 Birim Kasa)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                        <table className="w-full min-w-[460px] text-sm text-left">
                            <thead className="text-xs text-slate-500 uppercase bg-slate-950/50">
                                <tr>
                                    <th className="px-6 py-3">Kategori</th>
                                    <th className="px-6 py-3">Tipik Stake (Birim)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-yellow-400">İmza Maçı</td>
                                    <td className="px-6 py-4 text-emerald-300 font-bold">20 – 30 Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-purple-400">Unique (Tek Maç Önerisi)</td>
                                    <td className="px-6 py-4 text-emerald-300 font-bold">10 – 15 Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-orange-400">Atilla Spesiyal (Kombine Önerisi)</td>
                                    <td className="px-6 py-4 text-emerald-300 font-bold">5 – 10 Birim</td>
                                </tr>
                                <tr className="bg-slate-900/50">
                                    <td className="px-6 py-4 font-medium text-slate-300">Global Piyasa</td>
                                    <td className="px-6 py-4 text-emerald-300 font-bold">5 – 10 Birim</td>
                                </tr>
                            </tbody>
                        </table>
                        </div>
                        <div className="p-4 text-xs text-slate-500 bg-slate-950/30">
                            *Her kategori, kendi aylık 100 birimlik kasasından bağımsız olarak yönetilir.
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>

        {/* What is X Stake */}
        <motion.div variants={itemVariants}>
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="flex items-center text-xl text-white">
                <Info className="w-6 h-6 mr-2 text-cyan-400" />
                Genel Bilgilendirme: X Stake Sistemi Nedir?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-slate-400">
              <p>
                X Stake Sistemi, Atistics'in özel üyelerine günlük bütçelerini planlı ve kontrollü şekilde yönetmeleri için geliştirdiği Amerikan stili risk yönetim modelidir.
              </p>
              <p>
                Biz her gün 100 birimlik sanal kasa üzerinden yüzdeleri hesaplar ve paylaşırız. Her üye kendi kasasına (ister 20.000 TL ister 2 milyon TL olsun) bu yüzdeleri uygular. Böylece herkes kendi bütçesine göre aynı sistemi kullanır.
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Dropping System Explanation */}
        <motion.div variants={itemVariants}>
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="flex items-center text-xl text-white">
                <PieChart className="w-6 h-6 mr-2 text-purple-400" />
                Düşümlü Sistem (Özellikle Roll İçin)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-slate-400">
                Roll sisteminde "düşümlü" mantık esastır. Yani kasada para olduğu sürece yeni bahis alınabilir, ancak alınan her bahis o anki ana kasadan eksiltilir.
              </p>
              
              <div className="bg-slate-950 p-6 rounded-xl border border-slate-800">
                <h4 className="text-center font-bold text-white mb-6">Örnek Senaryo – 100 Birim Roll Kasası</h4>
                
                <div className="flex flex-col items-center space-y-4">
                   <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white font-bold text-sm">1</div>
                   <div className="text-center">
                     <div className="text-white font-semibold">Başlangıç</div>
                     <div className="text-sm text-slate-400">Kasa: <strong className="text-white">100 birim</strong></div>
                   </div>
                   <div className="text-xs text-cyan-400 font-mono">30 birim bahis alındı</div>
                   
                   <div className="flex w-full max-w-md gap-4">
                     <div className="flex-1 bg-red-900/30 border border-red-500/30 rounded p-3 text-center">
                       <div className="text-xs text-red-400">Oynandı (Risk)</div>
                       <div className="font-bold text-white">30 birim</div>
                     </div>
                     <div className="flex-1 bg-green-900/30 border border-green-500/30 rounded p-3 text-center">
                       <div className="text-xs text-green-400">Kalan (Güvende)</div>
                       <div className="font-bold text-white">70 birim</div>
                     </div>
                   </div>
                   
                   <ArrowRight className="w-5 h-5 text-slate-600 rotate-90 my-2" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Purpose */}
        <motion.div variants={itemVariants}>
           <div className="bg-slate-900 border border-slate-800 rounded-lg p-6">
              <h3 className="flex items-center text-lg font-bold text-orange-400 mb-4">
                 <AlertTriangle className="w-5 h-5 mr-2" />
                 Bu Sistemin Amacı – Neden Bu Şekilde?
              </h3>
              <div className="text-slate-400 text-sm space-y-3">
                 <p>Genelde bahisçiler, birkaç gün üst üste zarar ettikten sonra yüksek güvenle oynanan içeriklere kasasının çok büyük kısmını yükler ve bu da bir anda tüm kasanın erimesine yol açar. X Stake Sistemi tam olarak bunun önüne geçmek için geliştirilmiştir.</p>
                 <ul className="list-disc list-inside ml-2 space-y-1">
                    <li>Kaybettiğinizde kasanıza gelen hasar, normal bir "tamamını yükleme" yaklaşımına göre neredeyse <strong className="text-green-400">4-5 kat daha az</strong> olur.</li>
                    <li>Kazandığınızda bir anda 4-5 katı gibi devasa kazançlar yerine, <strong className="text-green-400">istikrarlı bir büyüme</strong> sağlanır.</li>
                    <li>Ciddi bir başarı serisi yakalandığında kasanın geneli çok ciddi artar, ancak kayıplarda <strong className="text-red-400">büyük yıkım yaşanmaz</strong>.</li>
                 </ul>
              </div>
           </div>
        </motion.div>

        {/* Legal Disclaimer */}
        <motion.div variants={itemVariants} className="bg-red-950/20 border border-red-900/30 p-4 rounded-lg">
           <div className="flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="space-y-2">
                 <h4 className="text-red-400 font-bold text-sm">Yasal Çerçeve</h4>
                 <p className="text-xs text-red-300/70">
                   Bu sistem tamamen analiz ve planlama amacıyla geliştirilmiştir. Üyelerimizin kendi karar ve iradeleri dışında herhangi bir zorunluluk veya yönlendirme içermez.
                 </p>
                 <p className="text-xs text-red-300/70">
                   Her öneri ve içerik yasal çerçevede tavsiye niteliğindedir; bahis veya kumar oynanması teşvik edilmez. Maddi veya manevi tüm sonuçlar üyemizin kendi sorumluluğundadır.
                 </p>
              </div>
           </div>
        </motion.div>

      </motion.div>
    </div>
  );
}
