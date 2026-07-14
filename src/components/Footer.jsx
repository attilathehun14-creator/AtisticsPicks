import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Instagram, Twitter, AlertTriangle, Briefcase, Info, Users, Shield, FileText, Lock, Gavel, MessageSquare, UserCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="bg-black/50 border-t border-slate-800 mt-auto">
      <div className="container mx-auto py-8 px-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 text-center md:text-left items-start mb-8">
          
          <div className="flex flex-col items-center md:items-start md:col-span-2">
            <Link to="/" className="flex items-center justify-center md:justify-start space-x-2 mb-2">
               <img loading="lazy" src="/logo-footer.webp" alt="AtisticsPicks Logo" className="h-10 w-auto" />
               <span className="text-xl font-bold bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
                AtisticsPicks
               </span>
            </Link>
            <p className="text-xs text-slate-500">
              Tahmin ve analizde yeni bir çağ.
            </p>
            <div className="mt-4 text-center md:text-left">
                <p className="text-xs text-slate-500">&copy; {new Date().getFullYear()} AtisticsPicks. {t('footer.rightsReserved')}</p>
            </div>
          </div>

          <div className="flex flex-col items-center md:items-start">
            <p className="text-sm font-semibold text-slate-300 mb-3">Kurumsal</p>
            <ul className="space-y-2">
              <li>
                <Link to="/hakkimizda" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Info className="h-4 w-4 mr-2" /> Hakkımızda
                </Link>
              </li>
              <li>
                <Link to="/atilla-arda-bora-kimdir" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <UserCircle className="h-4 w-4 mr-2" /> Atilla Arda Bora Kimdir
                </Link>
              </li>
              <li>
                <Link to="/ekibimiz" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Users className="h-4 w-4 mr-2" /> Ekibimiz
                </Link>
              </li>
               <li>
                <Link to="/kurumsal" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Briefcase className="h-4 w-4 mr-2" /> Yasal Bilgiler
                </Link>
              </li>
              <li>
                <Link to="/specialkategorileri" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <MessageSquare className="h-4 w-4 mr-2" /> Atilla Özel İçerikleri
                </Link>
              </li>
            </ul>
          </div>
          
          <div className="flex flex-col items-center md:items-start">
            <p className="text-sm font-semibold text-slate-300 mb-3">Yasal</p>
            <ul className="space-y-2">
              <li>
                <Link to="/kullanim-kosullari" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <FileText className="h-4 w-4 mr-2" /> Kullanım Koşulları
                </Link>
              </li>
              <li>
                <Link to="/gizlilik-politikasi" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Lock className="h-4 w-4 mr-2" /> Gizlilik Politikası
                </Link>
              </li>
               <li>
                <Link to="/yasal-uyari" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Gavel className="h-4 w-4 mr-2" /> Yasal Uyarı
                </Link>
              </li>
              <li>
                <Link to="/kvkk-aydinlatma-metni" className="text-slate-400 hover:text-green-400 transition-colors text-sm flex items-center justify-center md:justify-start">
                  <Shield className="h-4 w-4 mr-2" /> KVKK Metni
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col items-center md:items-start">
            <p className="text-sm font-semibold text-slate-300 mb-3">{t('footer.followUs')}</p>
            <div className="flex items-center justify-center md:justify-start space-x-6">
                <a href="https://x.com/MedyaAtistics" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-green-400 transition-colors">
                    <Twitter className="h-6 w-6" />
                </a>
                <a href="mailto:info@atisticspicks.com" className="text-slate-400 hover:text-green-400 transition-colors">
                  <Mail className="h-6 w-6" />
                </a>
                <a href="https://www.instagram.com/atisticstv/" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-green-400 transition-colors">
                    <Instagram className="h-6 w-6" />
                </a>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 mt-6">
            <div className="flex flex-col md:flex-row justify-between items-center text-center md:text-left">
                <div className="flex flex-col items-center text-center mx-auto max-w-2xl border border-slate-700 rounded-lg p-4 bg-slate-800/60">
                    <div className="flex items-center text-slate-400 mb-1">
                        <AlertTriangle className="h-5 w-5 mr-2 flex-shrink-0 text-yellow-500" />
                        <p className="font-semibold text-sm">{t('footer.disclaimerTitle')}</p>
                    </div>
                    <div>
                        <p className="text-[10px] text-slate-500 whitespace-pre-line">
                            {t('footer.disclaimerText')}
                        </p>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </footer>
  );
}