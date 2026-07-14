import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Globe2,
  Instagram,
  Mail,
  MonitorPlay,
  Radio,
  Target,
  Twitter,
  Users,
  Youtube,
} from 'lucide-react';

const statistics = [
  {
    value: '45M+',
    label: 'Instagram Görüntülenme',
    description: 'Son 30 günlük yaz dönemi ortalaması',
    icon: Instagram,
  },
  {
    value: '5M+',
    label: 'X Görüntülenme',
    description: 'Aylık ortalama erişim',
    icon: Twitter,
  },
  {
    value: '150K+',
    label: 'YouTube Abonesi',
    description: 'Doğrulanmış ve partner kanal',
    icon: Youtube,
  },
  {
    value: '40K+',
    label: 'Instagram Takipçisi',
    description: 'Tamamen organik topluluk',
    icon: Users,
  },
  {
    value: '7.5K+',
    label: 'X Takipçisi',
    description: 'Aktif futbol gündemi kitlesi',
    icon: Radio,
  },
];

const platforms = [
  {
    title: 'Instagram',
    icon: Instagram,
    highlight: '40.000+ Organik Takipçi',
    text: 'Yaz döneminde içeriklerimiz son 30 günde ortalama 45 milyon görüntülenmeye ulaşmaktadır.',
    items: [
      'Organik büyüme',
      'Yüksek erişim',
      'Güçlü etkileşim oranı',
      'Günlük aktif futbol topluluğu',
    ],
  },
  {
    title: 'X (Twitter)',
    icon: Twitter,
    highlight: '7.500+ Organik Takipçi',
    text: 'Aylık ortalama 5 milyon görüntülenme ile Türkiye’nin aktif futbol haber topluluklarından biri.',
    items: [
      'Transfer haberleri',
      'Son dakika gelişmeleri',
      'Gündem içerikleri',
      'Canlı maç paylaşımları',
    ],
  },
  {
    title: 'YouTube',
    icon: Youtube,
    highlight: '150.000+ Abone',
    text: 'YouTube Partner Programı üyesi ve doğrulanmış ATISTICS TV kanalımızla düzenli futbol içerikleri üretiyoruz.',
    items: [
      'Transfer ve panorama programları',
      'Maç önü ve maç sonu yayınları',
      'Taktik analiz ve tactical board içerikleri',
      'Scout dosyaları ve oyuncu tanıtımları',
      'İddaa ve Spor Toto analizleri',
      'Canlı yayınlar, Shorts ve röportajlar',
    ],
  },
  {
    title: 'Web Platformu',
    icon: Globe2,
    highlight: 'ATISTICSPICKS.COM',
    text: 'Premium futbol analiz platformumuz üzerinden kullanıcılarımıza veri odaklı ve özel içerikler sunuyoruz.',
    items: [
      'Günlük analizler',
      'Premium üyelik hizmetleri',
      'Özel istatistik çalışmaları',
      'Veri odaklı futbol içerikleri',
      'Analiz sistemleri',
    ],
  },
];

const collaborationModels = [
  {
    title: 'Instagram',
    icon: Instagram,
    items: [
      'Sponsorlu Reels',
      'Sponsorlu gönderiler',
      'Story kampanyaları',
      'Ürün tanıtımları',
      'Marka lansmanları',
      'Özel içerik serileri',
    ],
  },
  {
    title: 'X (Twitter)',
    icon: Twitter,
    items: [
      'Sponsorlu haber paylaşımları',
      'Gündem çalışmaları',
      'Lansman duyuruları',
      'Etkileşim kampanyaları',
    ],
  },
  {
    title: 'YouTube',
    icon: Youtube,
    items: [
      'Canlı yayın sponsorluğu',
      'Video sponsorluğu',
      'Açılış ve kapanış sponsorluğu',
      'Ürün yerleştirme',
      'Marka entegrasyonları',
      'Özel video serileri',
    ],
  },
  {
    title: 'Web Platformu',
    icon: MonitorPlay,
    items: [
      'Ana sayfa sponsorluğu',
      'Banner reklam alanları',
      'Native içerikler',
      'Marka sayfaları',
      'Kampanya tanıtımları',
    ],
  },
  {
    title: 'Özel Projeler',
    icon: Target,
    items: [
      'Turnuva sponsorluğu',
      'Marka iş birlikleri',
      'Lansman kampanyaları',
      'Özel içerik serileri',
      'Uzun dönem medya partnerliği',
    ],
  },
];

const audiences = [
  'Futbolseverler',
  'Spor gündemini aktif takip eden kullanıcılar',
  '18–44 yaş arası dijital kitle',
  'Süper Lig takipçileri',
  'Avrupa futbolu takipçileri',
  'Transfer dönemi içerik tüketicileri',
  'Veri ve analiz odaklı futbol izleyicileri',
];

const sectors = [
  'Teknoloji',
  'Yapay zekâ',
  'Bilgisayar donanımları',
  'Yayın ekipmanları',
  'Yazılım ve dijital servisler',
  'Finans ve FinTech',
  'Otomotiv',
  'Spor giyim ve spor teknolojileri',
  'E-ticaret',
  'Mobil uygulamalar',
  'Telekomünikasyon',
  'Tüketici elektroniği',
  'Eğitim teknolojileri',
];

const processSteps = [
  'İlk iletişim',
  'Marka hedeflerinin belirlenmesi',
  'Stratejik planlama',
  'İçerik üretimi',
  'Onay süreci',
  'Yayın',
  'Performans raporlaması',
];

function SectionTitle({ eyebrow, title, description }) {
  return (
    <div className="mx-auto mb-10 max-w-3xl text-center">
      {eyebrow && (
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-emerald-400">
          {eyebrow}
        </p>
      )}

      <h2 className="text-3xl font-black tracking-tight text-white md:text-4xl">
        {title}
      </h2>

      {description && (
        <p className="mt-4 text-base leading-7 text-slate-400 md:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}

export default function SponsorshipPage() {
  return (
    <div className="overflow-hidden bg-slate-950 text-white">
      {/* Hero */}
      <section className="relative isolate min-h-[88vh] overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.22),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.18),transparent_40%)]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/30 via-slate-950/80 to-slate-950" />

        <div className="mx-auto flex min-h-[88vh] w-full max-w-7xl flex-col justify-center px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm font-bold text-emerald-300">
              <BarChart3 className="h-4 w-4" />
              ATISTICS MEDYA × ATISTICSPICKS
            </div>

            <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
              Futbolun Dijital
              <span className="block bg-gradient-to-r from-emerald-300 via-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                Medya Partneri
              </span>
            </h1>

            <p className="mx-auto mt-7 max-w-3xl text-base leading-8 text-slate-300 sm:text-lg md:text-xl">
              Markanızı futbol odaklı, organik ve yüksek etkileşimli dijital
              topluluğumuzla buluşturuyoruz.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <a
                href="mailto:info@atisticspicks.com?subject=İş Birliği ve Sponsorluk Talebi"
                className="inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-4 text-base font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:-translate-y-0.5 hover:bg-emerald-400"
              >
                İş Birliği Talebi Gönder
                <ArrowRight className="h-5 w-5" />
              </a>

              <a
                href="#dijital-gucumuz"
                className="inline-flex min-h-13 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-7 py-4 text-base font-bold text-white backdrop-blur transition hover:border-white/30 hover:bg-white/10"
              >
                Dijital Gücümüzü İnceleyin
              </a>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statistics.map(({ value, label, description, icon: Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/10 bg-white/[0.055] p-5 text-center backdrop-blur-md transition hover:-translate-y-1 hover:border-emerald-400/30 hover:bg-white/[0.08]"
              >
                <Icon className="mx-auto mb-4 h-6 w-6 text-emerald-400" />
                <p className="text-3xl font-black text-white">{value}</p>
                <p className="mt-2 text-sm font-bold text-slate-200">{label}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="border-b border-white/10 py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.28em] text-emerald-400">
              Sponsorluk ve İş Birliği
            </p>

            <h2 className="text-3xl font-black leading-tight text-white md:text-5xl">
              Futbolun dijital dünyasında güçlü bir medya ekosistemi
            </h2>

            <div className="mt-7 space-y-5 text-base leading-8 text-slate-300 md:text-lg">
              <p>
                ATISTICS Medya ve ATISTICSPICKS; futbol odaklı dijital
                yayıncılık, veri analizi ve premium içerik üretimi alanında
                faaliyet gösteren bağımsız bir medya ekosistemidir.
              </p>

              <p>
                Transfer gündemi, futbol haberleri, taktik analizler, scout
                içerikleri, maç önü ve maç sonu programları, canlı yayınlar,
                Spor Toto ve iddaa analizleriyle geniş bir futbol topluluğuna
                düzenli olarak ulaşıyoruz.
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/15 to-slate-900 p-8">
            <Target className="mb-6 h-10 w-10 text-emerald-400" />

            <h3 className="text-2xl font-black text-white">
              Markanızın hedef kitlesi futbolseverler ise doğru yerdesiniz.
            </h3>

            <p className="mt-5 leading-7 text-slate-300">
              Markanıza özel, doğal ve sürdürülebilir iletişim modelleri
              geliştiriyoruz. Amacımız yalnızca görünürlük sağlamak değil,
              markanız ile hedef kitleniz arasında güçlü bir bağ kurmaktır.
            </p>
          </div>
        </div>
      </section>

      {/* Platforms */}
      <section id="dijital-gucumuz" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Dijital Gücümüz"
            title="Birden fazla platformda aktif ve organik erişim"
            description="ATISTICS ekosistemi, futbol içeriklerini farklı format ve platformlarla geniş bir dijital kitleye ulaştırır."
          />

          <div className="grid gap-6 md:grid-cols-2">
            {platforms.map(({ title, icon: Icon, highlight, text, items }) => (
              <article
                key={title}
                className="rounded-3xl border border-white/10 bg-slate-900/65 p-7 shadow-xl shadow-black/10"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                    <Icon className="h-6 w-6" />
                  </div>

                  <div>
                    <h3 className="text-xl font-black text-white">{title}</h3>
                    <p className="mt-1 text-sm font-bold text-emerald-400">
                      {highlight}
                    </p>
                  </div>
                </div>

                <p className="mt-6 leading-7 text-slate-400">{text}</p>

                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm leading-6 text-slate-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Why Atistics */}
      <section className="border-y border-white/10 bg-slate-900/35 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Neden ATISTICS?"
            title="Yalnızca içerik değil, güçlü bir futbol topluluğu"
            description="Birden fazla platformda faaliyet gösteren, kendi kitlesini oluşturan ve futbol odaklı dijital yayıncılık yapan bağımsız bir medya markasıyız."
          />

          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              'Instagram',
              'X (Twitter)',
              'YouTube',
              'Web Platformu',
              'Telegram',
              'WhatsApp',
            ].map((channel) => (
              <div
                key={channel}
                className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-5 text-center text-sm font-bold text-slate-200"
              >
                {channel}
              </div>
            ))}
          </div>

          <p className="mx-auto mt-10 max-w-4xl text-center text-base leading-8 text-slate-400 md:text-lg">
            Tamamen organik büyüyen topluluğumuz sayesinde markalar için yüksek
            görünürlük, güvenilir iletişim ve sürdürülebilir medya partnerliği
            fırsatları sunuyoruz.
          </p>
        </div>
      </section>

      {/* Collaboration Models */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="İş Birliği Modelleri"
            title="Markanızın ihtiyacına özel çözümler"
            description="Her iş birliği markanın hedeflerine, iletişim diline ve kampanya planına göre özel olarak hazırlanır."
          />

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {collaborationModels.map(({ title, icon: Icon, items }) => (
              <article
                key={title}
                className="rounded-3xl border border-white/10 bg-slate-900/65 p-7 transition hover:border-emerald-400/25"
              >
                <Icon className="h-8 w-8 text-emerald-400" />
                <h3 className="mt-5 text-xl font-black text-white">{title}</h3>

                <ul className="mt-6 space-y-3">
                  {items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm leading-6 text-slate-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Audience + Value */}
      <section className="border-y border-white/10 bg-slate-900/35 py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-3xl border border-white/10 bg-slate-950/65 p-8">
            <Users className="h-9 w-9 text-emerald-400" />
            <h2 className="mt-5 text-3xl font-black text-white">Hedef Kitle</h2>

            <ul className="mt-7 space-y-4">
              {audiences.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-slate-300"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/10 to-slate-950 p-8">
            <BarChart3 className="h-9 w-9 text-emerald-400" />
            <h2 className="mt-5 text-3xl font-black text-white">
              Markanıza Nasıl Değer Katıyoruz?
            </h2>

            <p className="mt-6 leading-7 text-slate-300">
              Her iş birliği markanın hedeflerine ve iletişim stratejisine uygun
              şekilde özel olarak planlanmaktadır.
            </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {[
                'Doğal iletişim',
                'Güvenilir yayın anlayışı',
                'Organik erişim',
                'Premium prodüksiyon',
                'Marka değerini koruyan içerikler',
                'Sürdürülebilir iletişim',
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-bold text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Sectors */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Sektörler"
            title="Birlikte çalışmak istediğimiz markalar"
            description="Futbol ve dijital medya kitlesiyle güçlü bir kesişim oluşturan sektörlerle yaratıcı projeler geliştirmeyi hedefliyoruz."
          />

          <div className="flex flex-wrap justify-center gap-3">
            {sectors.map((sector) => (
              <span
                key={sector}
                className="rounded-full border border-white/10 bg-slate-900 px-5 py-3 text-sm font-bold text-slate-300"
              >
                {sector}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="border-y border-white/10 bg-slate-900/35 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="İş Birliği Süreci"
            title="Şeffaf ve profesyonel çalışma modeli"
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
            {processSteps.map((step, index) => (
              <div
                key={step}
                className="rounded-2xl border border-white/10 bg-slate-950/65 p-5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-sm font-black text-slate-950">
                  {index + 1}
                </div>

                <p className="mt-4 text-sm font-bold leading-6 text-white">
                  {step}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2rem] border border-emerald-400/20 bg-gradient-to-br from-emerald-500/20 via-slate-900 to-cyan-500/10 p-8 text-center shadow-2xl md:p-14">
            <Mail className="mx-auto h-11 w-11 text-emerald-400" />

            <p className="mt-6 text-xs font-bold uppercase tracking-[0.28em] text-emerald-400">
              Business & Sponsorship
            </p>

            <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-black text-white md:text-5xl">
              Futbolun dijital dünyasında markanızı milyonlarla buluşturalım.
            </h2>

            <p className="mx-auto mt-6 max-w-2xl leading-8 text-slate-300">
              ATISTICS Medya olarak uzun vadeli, güvenilir ve profesyonel iş
              birlikleri geliştirmekten memnuniyet duyarız.
            </p>

            <a
              href="mailto:info@atisticspicks.com?subject=İş Birliği ve Sponsorluk Talebi"
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-4 font-black text-slate-950 transition hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              İş Birliği Talebi Gönder
              <ArrowRight className="h-5 w-5" />
            </a>

            <a
              href="mailto:info@atisticspicks.com"
              className="mt-5 block text-sm font-bold text-slate-300 transition hover:text-white"
            >
              info@atisticspicks.com
            </a>

            <div className="mt-10 border-t border-white/10 pt-8">
              <p className="text-lg font-black text-white">
                ATISTICS MEDYA × ATISTICSPICKS
              </p>

              <p className="mt-2 font-bold text-emerald-400">
                Veri • Analiz • Güven
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}