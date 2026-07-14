import React from 'react';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { UserCircle, BarChart3, Building2, Scale } from 'lucide-react';

const sectionVariants = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

const PAGE_URL = 'https://atisticspicks.com/atilla-arda-bora-kimdir';
const META_DESCRIPTION =
  'Atilla Arda Bora kimdir? 13+ yıllık futbol analisti, spor medyası yayıncısı ve medya girişimcisi. Atistics TV, AtisticsPicks ve Atistics Medya markalarının kurucusu.';

// Person schema so Google / ChatGPT can index a clean, structured bio.
const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Atilla Arda Bora',
  jobTitle: ['Futbol Analisti', 'Yayıncı', 'Medya Girişimcisi'],
  description: META_DESCRIPTION,
  url: PAGE_URL,
  image: 'https://atisticspicks.com/atilla-arda-bora.jpg',
  nationality: 'Türk',
  alumniOf: [
    { '@type': 'CollegeOrUniversity', name: 'Yaşar Üniversitesi (İngilizce İşletme)' },
    { '@type': 'HighSchool', name: 'İzmir Özel Türk Koleji' },
  ],
  worksFor: [
    { '@type': 'Organization', name: 'Atistics TV' },
    { '@type': 'Organization', name: 'AtisticsPicks' },
    { '@type': 'Organization', name: 'Atistics Medya' },
    { '@type': 'Organization', name: 'Boras Dijital Medya Danışmanlık ve Ticaret Limited Şirketi' },
  ],
  knowsAbout: [
    'Futbol Analizi',
    'İstatistiksel Maç Analizi',
    'İddaa Analizi',
    'Veri Odaklı Futbol Yorumları',
    'Spor Medyası ve Yayıncılık',
    'Dijital Medya Yönetimi',
    'Dış Ticaret ve Lojistik',
    'E-Ticaret',
  ],
};

const bioParagraphs = [
  'Atilla Arda Bora, yaklaşık 13 yılı aşkın süredir futbol analizi, spor medyası ve dijital yayıncılık alanlarında çalışmalar yürüten medya girişimcisi, futbol analisti ve yayıncıdır.',
  'Futbol karşılaşmalarını yalnızca klasik yorumculuk perspektifiyle değil; veri, istatistik, oyun dinamiği, form eğrisi, tempo ve olasılık analizleri üzerinden değerlendiren bir yaklaşım benimsemektedir. Uzun yıllara dayanan saha tecrübesi doğrultusunda futbol verilerinin yorumlanması, maç senaryolarının değerlendirilmesi ve istatistiksel analiz sistemleri üzerine çalışmalarını sürdürmektedir.',
  'İzmir’de eğitim hayatını tamamlayan Atilla Arda Bora, lise eğitimini yabancı dil ağırlıklı eğitim veren İzmir Özel Türk Koleji’nde, üniversite eğitimini ise Yaşar Üniversitesi İngilizce İşletme Bölümü’nde tamamlamıştır.',
  '2011 yılında girişimcilik ve uluslararası iş deneyimi kapsamında Amerika Birleşik Devletleri’nin Wisconsin Dells bölgesine gitmiş; yaklaşık bir yıl süreyle burada bulunmuştur. Bu süreçte yabancı dil gelişimi üzerine eğitim almış, aynı zamanda çalışma hayatında yer alarak uluslararası iş kültürü, farklı ticari modeller ve profesyonel iş yapıları üzerine deneyim kazanmıştır.',
  'Futbol medyası ve spor yayıncılığına genç yaşlarda adım atan Atilla Arda Bora, kariyerinin ilk dönemlerinde birçok futbol veri platformu, analiz sitesi ve tahmin odaklı dijital mecrada editörlük ve içerik üretimi faaliyetlerinde bulunmuştur. Özellikle maç analizleri, futbol verileri, istatistiksel değerlendirmeler ve karşılaşma yorumları üzerine çalışmalar gerçekleştirmiştir.',
  'Medya kariyerinin ilk yıllarında spor medyası ve yazılı basında görev alan Atilla Arda Bora, birçok önemli ulusal gazete ve spor mecrasında futbol içerikleri üretmiş; aynı dönemde ulusal radyo yayıncılığı tarafında da aktif rol üstlenmiştir.',
  'Yaklaşık 12–13 yıl önce spor medyasında yayıncılık kariyerine başlayan Atilla Arda Bora, bir dönem NTV Spor bünyesinde yayınlanan Radyo Skoreboard programında yer almış; yaklaşık bir ila bir buçuk yıl boyunca futbol üzerine yorum ve değerlendirmelerde bulunmuştur.',
  'Bu sürecin ardından yaklaşık sekiz yıla yakın süre boyunca Radyospor bünyesinde düzenli olarak futbol yorumculuğu ve analiz yayınlarına katılmış; farklı dönemlerde program konuğu, yorumcu ve yayın destekçisi olarak spor kamuoyuna görüşlerini aktarmıştır.',
  'Dijital yayıncılık ve spor medyası alanında yürüttüğü çalışmalar kapsamında Atilla Arda Bora, kurucusu olduğu Atistics TV ile kendi yayın kategorisinde Türkiye’de dikkat çeken dijital spor kanallarından birini oluşturmuştur. Kanal, yıllar içerisinde YouTube Partner Programı onayı almış ve doğrulanmış kanal yapısına ulaşmıştır.',
  'Mayıs 2026 itibarıyla 150 bin aboneye ulaşan Atistics TV, futbol analizi, canlı yayınlar, istatistiksel değerlendirmeler ve özel spor içerikleriyle kendi yayın kategorisinde Türkiye’de erken dönem büyüme gösteren futbol analiz ve spor yorumculuğu kanalları arasında yer almıştır.',
  'Spor medyasındaki faaliyetlerinin yanında geçmiş yıllarda dış ticaret, lojistik, gümrük süreçleri ve e-ticaret alanlarında da aktif olarak görev almıştır. Yaklaşık yedi yıl boyunca aile şirketleri bünyesinde dış ticaret, lojistik ve operasyon departmanlarının yönetim süreçlerinde yer almış; ithalat, ihracat, gümrük operasyonları ve tedarik zinciri yönetimi alanlarında çalışmalar yürütmüştür.',
  'Bu süreçte uluslararası ticaret operasyonları, lojistik planlama, ürün tedariki ve gümrük süreçleri üzerine uzmanlaşmış; dış ticaret ve gümrük mevzuatı alanlarında çeşitli eğitim, sertifika ve yetkinlik programlarını tamamlamıştır. Aynı dönemde uluslararası lojistik, operasyon yönetimi ve ticaret süreçleri kapsamında profesyonel deneyim edinmiştir.',
  'Türkiye’nin önde gelen sanayi ve demir-çelik kuruluşlarıyla ticari süreçlerde bulunan Atilla Arda Bora; yurt içi ve yurt dışı fuar organizasyonlarında yer almış, farklı sektörlerde tedarik ve iş geliştirme süreçlerine katkı sağlamıştır. Aile yapısında ihracat ve ticaret faaliyetleri içerisinde bulunan kişi ve şirketlerin yer alması sebebiyle, genç yaşlardan itibaren uluslararası ticaret ve girişimcilik kültürü içerisinde yetişmiştir.',
  'Yaklaşık 13 yılı aşkın süredir futbol analizi, spor verileri ve karşılaşma dinamikleri üzerine çalışmalar gerçekleştiren Atilla Arda Bora; futbol karşılaşmalarına yönelik istatistiksel iddaa analizleri, maç tahmin değerlendirmeleri ve veri odaklı futbol yorumları üzerine çalışmalar gerçekleştirmektedir. Bu çalışmalar; takım form durumları, oyun yapıları, karşılaşma senaryoları ve istatistiksel veriler ışığında analiz edilmekte olup, yalnızca bilgilendirme ve yorumlama amacı taşımaktadır.',
  'Atilla Arda Bora; AtisticsPicks, Atistics TV ve Atistics Medya markalarının kurucusudur. Aynı zamanda medya, danışmanlık ve dijital içerik faaliyetleri alanında hizmet veren Boras Dijital Medya Danışmanlık ve Ticaret Limited Şirketi’nin yüzde yüz hissedarı ve kurucusudur.',
  'Boras Dijital Medya çatısı altında; dijital medya yönetimi, sosyal medya görünürlüğü, marka bilinirliği çalışmaları, sponsorluk ve iş birliği projeleri ile dijital tanıtım faaliyetleri yürütülmektedir. Şirket bünyesinde iş ortaklığı yapılan markalar için medya görünürlüğü, dijital tanıtım ve içerik destekleri sağlanmaktadır.',
  'Spor medyası ve futbol alanında faaliyet gösteren projeler kapsamında; futbol verileri, istatistiksel değerlendirmeler, karşılaşma analizleri, dijital spor içerikleri ve üyelik bazlı analiz hizmetleri sunulmaktadır. Veri odaklı futbol yorumları, özel analiz içerikleri ve karşılaşmalara ilişkin istatistiksel değerlendirme sistemleri geliştirilmekte; dijital platformlar üzerinden kullanıcılara sunulmaktadır.',
  'İzmir’de amatör futbolun ve genç sporcuların gelişimine katkı sağlayan projelerde de yer alan Atilla Arda Bora, teknik ekip ve spor insanlarıyla birlikte altyapı odaklı futbol çalışmalarına destek vermektedir. Bu kapsamda, futbol insanı ve antrenör Fikret Yalçın ile birlikte İzmir’de faaliyet gösteren Karabağlar Adaspor’un kuruluş sürecinde destek veren isimler arasında yer almış; kulübün gelişim sürecinde altyapı organizasyonları, genç oyuncuların yetiştirilmesi ve spor kültürünün geliştirilmesine katkı sunmaktadır. Özellikle alt yaş kategorilerindeki sporcuların gelişimine destek olmaya devam etmektedir.',
  'Bugün çalışmalarını ağırlıklı olarak futbol analizi, spor medyası, dijital yayıncılık ve medya yatırımları üzerine sürdürmekte; veri odaklı futbol analizleri, canlı yayın programları, istatistiksel değerlendirmeler ve dijital medya projeleri geliştirmeye devam etmektedir.',
];

const expertise = [
  'Futbol Analizi',
  'İstatistiksel Maç Analizleri',
  'İddaa Analiz Çalışmaları',
  'Veri Odaklı Futbol Yorumları',
  'Spor Medyası ve Yayıncılık',
  'Dijital Medya Yönetimi',
  'Marka Bilinirliği ve Medya İş Birlikleri',
  'Dış Ticaret & Lojistik Yönetimi',
  'Uluslararası Ticaret Operasyonları',
  'E-Ticaret ve Dijital Ticaret Sistemleri',
];

const brands = [
  'Atistics Medya',
  'Atistics TV',
  'AtisticsPicks',
  'Boras Dijital Medya Danışmanlık ve Ticaret Limited Şirketi',
];

const AtillaArdaBoraKimdirPage = () => {
  return (
    <div className="container mx-auto px-4 py-12 text-white">
      <Helmet>
        <title>Atilla Arda Bora Kimdir? | Futbol Analisti & Medya Girişimcisi</title>
        {/* content literal: build-time generate-llms.js Helmet içinde literal
            string arar; {META_DESCRIPTION} değişkenini okuyamaz. Bu metin
            yukarıdaki META_DESCRIPTION ile birebir AYNI kalmalı. */}
        <meta name="description" content="Atilla Arda Bora kimdir? 13+ yıllık futbol analisti, spor medyası yayıncısı ve medya girişimcisi. Atistics TV, AtisticsPicks ve Atistics Medya markalarının kurucusu." />
        <link rel="canonical" href={PAGE_URL} />
        <meta property="og:type" content="profile" />
        <meta property="og:title" content="Atilla Arda Bora Kimdir?" />
        <meta property="og:description" content={META_DESCRIPTION} />
        <meta property="og:url" content={PAGE_URL} />
        <script type="application/ld+json">{JSON.stringify(personSchema)}</script>
      </Helmet>

      <motion.header
        className="text-center mb-14"
        initial={{ opacity: 0, y: -40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      >
        <img
          src="/atilla-arda-bora.jpg"
          alt="Atilla Arda Bora — Futbol Analisti, Yayıncı ve Medya Girişimcisi portre fotoğrafı"
          width="621"
          height="626"
          className="w-40 sm:w-48 h-auto mx-auto mb-6 rounded-2xl border border-slate-700 shadow-xl"
        />
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent mb-3">
          Atilla Arda Bora
        </h1>
        <p className="text-lg sm:text-xl font-semibold text-slate-200 mb-2">
          Futbol Analisti • Yayıncı • Medya Girişimcisi
        </p>
        <p className="text-sm sm:text-base text-slate-400 max-w-3xl mx-auto">
          13+ Yıllık Spor Medyası, Futbol Analizi ve Dijital Yayıncılık Deneyimi
        </p>
      </motion.header>

      <motion.section
        className="scroll-mt-20 mb-8"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.1 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 overflow-hidden max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg shrink-0">
              <UserCircle className="h-8 w-8 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl sm:text-3xl font-bold text-white">Atilla Arda Bora Kimdir?</CardTitle>
              <CardDescription className="text-slate-400">Kariyer, deneyim ve faaliyet alanları</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-300 text-base leading-relaxed space-y-4">
            {bioParagraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </CardContent>
        </Card>
      </motion.section>

      <motion.figure
        className="max-w-4xl mx-auto mb-8"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <img
          src="/atistics-team.jpeg"
          alt="Atilla Arda Bora ve Atistics Medya'nın desteklediği İzmir altyapı futbol takımı"
          loading="lazy"
          width="1284"
          height="1262"
          className="w-full h-auto rounded-xl border border-slate-800 shadow-lg"
        />
        <figcaption className="mt-3 text-center text-sm text-slate-400">
          Atilla Arda Bora’nın katkı sağladığı, Atistics Medya destekli İzmir altyapı futbol takımı.
        </figcaption>
      </motion.figure>

      <motion.section
        className="mb-8"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg shrink-0">
              <BarChart3 className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">Uzmanlık Alanları</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-0">
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-slate-300">
              {expertise.map((item) => (
                <li key={item} className="flex items-start">
                  <span className="mr-2 text-green-400">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </motion.section>

      <motion.section
        className="mb-8"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/50 border-slate-800 max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-4 p-6">
            <div className="p-3 bg-gradient-to-br from-green-500 to-blue-600 rounded-lg shrink-0">
              <Building2 className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">Kurucusu Olduğu Markalar ve Yapılar</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-0">
            <ul className="space-y-2 text-slate-300">
              {brands.map((item) => (
                <li key={item} className="flex items-start">
                  <span className="mr-2 text-green-400">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </motion.section>

      <motion.section
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <Card className="bg-slate-900/40 border-slate-800 max-w-4xl mx-auto">
          <CardHeader className="flex flex-row items-center gap-3 p-6 pb-3">
            <Scale className="h-5 w-5 text-slate-400 shrink-0" />
            <CardTitle className="text-lg font-semibold text-slate-300">Yasal Bilgilendirme</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-0 text-slate-400 text-sm leading-relaxed">
            <p>
              Bu platformda yer alan analiz, yorum ve istatistiksel değerlendirmeler yalnızca bilgilendirme amacı
              taşımaktadır. Atilla Arda Bora ve bağlı medya markaları herhangi bir kazanç taahhüdünde bulunmaz. Tüm
              değerlendirmeler kişisel analiz ve veri yorumlama çalışmaları kapsamında sunulmaktadır. Türkiye Cumhuriyeti
              yasalarına aykırı faaliyetler desteklenmemekte olup, yalnızca yasal çerçevede sunulan spor içerikleri
              değerlendirilmektedir.
            </p>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
};

export default AtillaArdaBoraKimdirPage;
