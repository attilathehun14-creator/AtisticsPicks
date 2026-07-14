
import React, { useEffect, Suspense, useState } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import ProtectedRoute from '@/components/ProtectedRoute.jsx';
import { Header } from '@/components/Header.jsx';
import { Footer } from '@/components/Footer.jsx';
import { Toaster } from '@/components/ui/toaster.jsx';
import { AuthProvider } from '@/contexts/AuthContext.jsx';
import PageLoader from '@/components/PageLoader.jsx';
import AdminRoute from '@/components/AdminRoute.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { validateEnv } from '@/lib/validateEnv.js';
import { AlertTriangle } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient.js';
import { AgeVerificationModal } from '@/components/AgeVerificationModal.jsx';
import AccessDeniedPage from '@/pages/AccessDeniedPage.jsx';
import ScrollToTop from '@/components/ScrollToTop.jsx';
import AnnouncementPopup from '@/components/AnnouncementPopup.jsx';
import GoalNotificationManager from '@/components/goal-popup/GoalNotificationManager.jsx';
import ActiveUserPresenceTracker from '@/components/ActiveUserPresenceTracker.jsx';
import { useAuth } from '@/hooks/useAuth';

import { safeLazy } from '@/lib/safeLazy.jsx';

// Standard import for HomePage to avoid dynamic import chunk errors
import HomePage from '@/pages/HomePage.jsx';

// Safely lazy load all other pages
const TicketsPage = safeLazy(() => import('@/pages/TicketsPage.jsx'));
const PaymentPage = safeLazy(() => import('@/pages/PaymentPage.jsx'));
const TicketInfoPage = safeLazy(() => import('@/pages/TicketInfoPage.jsx'));
const TuttoLigPage = safeLazy(() => import('@/pages/TuttoLigPage.jsx'));
const UpdatePasswordPage = safeLazy(() => import('@/pages/UpdatePasswordPage.jsx'));
const PasswordChangePage = safeLazy(() => import('@/pages/PasswordChangePage.jsx'));
const AboutUsPage = safeLazy(() => import('@/pages/AboutUsPage.jsx'));
const AtillaArdaBoraKimdirPage = safeLazy(() => import('@/pages/AtillaArdaBoraKimdirPage.jsx'));
const TeamPage = safeLazy(() => import('@/pages/TeamPage.jsx'));
const CorporatePage = safeLazy(() => import('@/pages/CorporatePage.jsx'));
const TermsOfUsePage = safeLazy(() => import('@/pages/TermsOfUsePage.jsx'));
const PrivacyPolicyPage = safeLazy(() => import('@/pages/PrivacyPolicyPage.jsx'));
const LegalDisclaimerPage = safeLazy(() => import('@/pages/LegalDisclaimerPage.jsx'));
const KvkkPage = safeLazy(() => import('@/pages/KvkkPage.jsx'));
const HowToRegisterPage = safeLazy(() => import('@/pages/HowToRegisterPage.jsx'));
const HowToFollowPage = safeLazy(() => import('@/pages/HowToFollowPage.jsx'));
const PaymentInfoPage = safeLazy(() => import('@/pages/PaymentInfoPage.jsx'));
const AnnouncementManager = safeLazy(() => import('@/components/admin/AnnouncementManager.jsx'));
const PopupAnnouncementManager = safeLazy(() => import('@/components/admin/PopupAnnouncementManager.jsx'));
const LeaderboardPage = safeLazy(() => import('@/pages/LeaderboardPage.jsx'));
const AdminTicketReportPage = safeLazy(() => import('@/pages/admin/AdminTicketReportPage.jsx'));
const PerformanceMetricsPage = safeLazy(() => import('@/pages/admin/PerformanceMetricsPage.jsx'));
const GlobalIndexPage = safeLazy(() => import('@/pages/GlobalIndexPage.jsx'));
const UyeRehberiPage = safeLazy(() => import('@/pages/UyeRehberiPage.jsx'));
const SpecialKategorileriPage = safeLazy(() => import('@/pages/SpecialKategorileriPage.jsx'));
const XStakeSystemPage = safeLazy(() => import('@/pages/XStakeSystemPage.jsx'));
const SponsorshipPage = safeLazy(() => import('@/pages/SponsorshipPage.jsx'));
const PackageContentsPage = safeLazy(() => import('@/pages/PackageContentsPage.jsx'));
const ArticleDetailPage = safeLazy(() => import('@/pages/ArticleDetailPage.jsx'));
const ArticlesPage = safeLazy(() => import('@/pages/ArticlesPage.jsx'));
const AdminArticlesPage = safeLazy(() => import('@/pages/admin/AdminArticlesPage.jsx'));
const AdminArticleEditPage = safeLazy(() => import('@/pages/admin/AdminArticleEditPage.jsx'));
const ForumPage = safeLazy(() => import('@/pages/ForumPage.jsx'));
const CreateThreadPage = safeLazy(() => import('@/pages/CreateThreadPage.jsx'));
const ForumThreadPage = safeLazy(() => import('@/pages/ForumThreadPage.jsx'));
const ServiceCatalogPage = safeLazy(() => import('@/pages/ServiceCatalogPage.jsx'));
const DateTimelinePage = safeLazy(() => import('@/pages/DateTimelinePage.jsx'));
const AdminPasswordManagementPage = safeLazy(() => import('@/pages/admin/AdminPasswordManagementPage.jsx'));
const AdminMatchResultPage = safeLazy(() => import('@/pages/admin/AdminMatchResultPage.jsx'));
const EmailSecurityTestPage = safeLazy(() => import('@/pages/admin/EmailSecurityTestPage.jsx'));
const AdminDashboardPage = safeLazy(() => import('@/pages/admin/AdminDashboardPage.jsx'));
const AdminTicketIslemleriPage = safeLazy(() => import('@/pages/admin/AdminTicketIslemleriPage.jsx'));
const AdminMacGirisiPage = safeLazy(() => import('@/pages/admin/AdminMacGirisiPage.jsx'));
const AdminBultenPage = safeLazy(() => import('@/pages/admin/AdminBultenPage.jsx'));
const AdminMesajYonetimiPage = safeLazy(() => import('@/pages/admin/AdminMesajYonetimiPage.jsx'));
const AdminRoleManagementPage = safeLazy(() => import('@/pages/admin/AdminRoleManagementPage.jsx'));
const AdminActiveUsersPage = safeLazy(() => import('@/pages/admin/AdminActiveUsersPage.jsx'));
const AdminUserProfilePage = safeLazy(() => import('@/pages/admin/AdminUserProfilePage.jsx'));
const AdminAuditLogPage = safeLazy(() => import('@/pages/admin/AdminAuditLogPage.jsx'));
const AdminSecurityEventsPage = safeLazy(() => import('@/pages/admin/AdminSecurityEventsPage.jsx'));
const AdminAnalyticsPage = safeLazy(() => import('@/pages/admin/AdminAnalyticsPage.jsx'));
const AdminUyelerPage = safeLazy(() => import('@/pages/admin/AdminUyelerPage.jsx'));
const AdminPollsPage = safeLazy(() => import('@/pages/admin/AdminPollsPage.jsx'));
const AdminTuttoLigPage = safeLazy(() => import('@/pages/admin/AdminTuttoLigPage.jsx'));
const UserProfilePage = safeLazy(() => import('@/pages/UserProfilePage.jsx'));
const NotFoundPage = safeLazy(() => import('@/pages/NotFoundPage.jsx'));

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth() || {};
  const { profile } = auth;

  useEffect(() => {
    const isAdmin = profile?.role === 'admin';

    const handleContextMenu = (event) => {
      if (isAdmin) return;
      event.preventDefault();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [profile?.role]);

  useEffect(() => {
    if (location.hash.includes('access_token') && location.hash.includes('type=recovery')) {
      navigate('/update-password', { replace: true });
    } else if (location.hash.includes('access_token')) {
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  return (
    <div className="min-h-screen gradient-bg flex flex-col">
      <ScrollToTop />
      <AnnouncementPopup />
      <GoalNotificationManager />
      <ActiveUserPresenceTracker />
      <Header />
      <main className="flex-grow relative">
        <AnimatePresence mode="wait">
          <Suspense fallback={<PageLoader />}>
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<HomePage />} />
              <Route path="/tuttolig" element={<TuttoLigPage />} />
              <Route path="/ticket-paketleri" element={<TicketsPage />} />
              <Route path="/payment" element={<PaymentPage />} />
              <Route path="/ticket-nedir" element={<TicketInfoPage />} />
              <Route path="/hizmet-katalogu" element={<ServiceCatalogPage />} />
              <Route path="/hakkimizda" element={<AboutUsPage />} />
              <Route path="/atilla-arda-bora-kimdir" element={<AtillaArdaBoraKimdirPage />} />
              <Route path="/ekibimiz" element={<TeamPage />} />
              <Route path="/kurumsal" element={<CorporatePage />} />
              <Route path="/kullanim-kosullari" element={<TermsOfUsePage />} />
              <Route path="/gizlilik-politikasi" element={<PrivacyPolicyPage />} />
              <Route path="/yasal-uyari" element={<LegalDisclaimerPage />} />
              <Route path="/kvkk-aydinlatma-metni" element={<KvkkPage />} />
              <Route path="/nasil-uye-olunur" element={<HowToRegisterPage />} />
              <Route path="/analiz-takibi" element={<HowToFollowPage />} />
              <Route path="/odeme-bilgileri" element={<PaymentInfoPage />} />
              <Route path="/liderlik-tablosu" element={<LeaderboardPage />} />
              <Route path="/global-index" element={<GlobalIndexPage />} />
              <Route path="/uyerehberi" element={<UyeRehberiPage />} />
              <Route path="/specialkategorileri" element={<SpecialKategorileriPage />} />
              <Route path="/xstakesistemi" element={<XStakeSystemPage />} />
              <Route path="/sponsorluk" element={<SponsorshipPage />} />
              <Route path="/paketiceriklerimiz" element={<PackageContentsPage />} />
              <Route path="/kose-yazilari" element={<ArticlesPage />} />
              <Route path="/articles/:slug" element={<ArticleDetailPage />} />
              <Route path="/belirli-tarihler" element={<DateTimelinePage />} />

              {/* Protected Routes */}
              <Route path="/update-password" element={<UpdatePasswordPage />} />
              <Route path="/sifre-degistir" element={<ProtectedRoute><PasswordChangePage /></ProtectedRoute>} />
              <Route path="/profil" element={<ProtectedRoute><UserProfilePage /></ProtectedRoute>} />
              <Route path="/forum" element={<ProtectedRoute><ForumPage /></ProtectedRoute>} />
              <Route path="/forum/create" element={<ProtectedRoute><CreateThreadPage /></ProtectedRoute>} />
              <Route path="/forum/thread/:id" element={<ProtectedRoute><ForumThreadPage /></ProtectedRoute>} />
              
              {/* Admin Routes */}
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/duyurular" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AnnouncementManager /></AdminRoute>} />
              <Route path="/admin/popup-duyurular" element={<AdminRoute><PopupAnnouncementManager /></AdminRoute>} />
              <Route path="/admin/raporlar" element={<AdminRoute><AdminTicketReportPage /></AdminRoute>} />
              <Route path="/admin/articles" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminArticlesPage /></AdminRoute>} />
              <Route path="/admin/articles/:id" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminArticleEditPage /></AdminRoute>} />
              <Route path="/admin/performance" element={<AdminRoute><PerformanceMetricsPage /></AdminRoute>} />
              <Route path="/admin/password-management" element={<AdminRoute><AdminPasswordManagementPage /></AdminRoute>} />
              <Route path="/admin/yetki-ayarlari" element={<AdminRoute><AdminRoleManagementPage /></AdminRoute>} />
              <Route path="/admin/email-security-test" element={<AdminRoute><EmailSecurityTestPage /></AdminRoute>} />
              <Route path="/admin/mac-sonuclari" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminMatchResultPage /></AdminRoute>} />
              <Route path="/admin/ticket-islemleri" element={<AdminRoute><AdminTicketIslemleriPage /></AdminRoute>} />
              <Route path="/admin/mac-girisi" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminMacGirisiPage /></AdminRoute>} />
              <Route path="/admin/bulten" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminBultenPage /></AdminRoute>} />
              <Route path="/admin/mesaj-yonetimi" element={<AdminRoute><AdminMesajYonetimiPage /></AdminRoute>} />
              <Route path="/admin/canli-kullanicilar" element={<AdminRoute><AdminActiveUsersPage /></AdminRoute>} />
              <Route path="/admin/uye/:userId" element={<AdminRoute><AdminUserProfilePage /></AdminRoute>} />
              <Route path="/admin/denetim-gunlugu" element={<AdminRoute><AdminAuditLogPage /></AdminRoute>} />
              <Route path="/admin/guvenlik-olaylari" element={<AdminRoute><AdminSecurityEventsPage /></AdminRoute>} />
              <Route path="/admin/analitik" element={<AdminRoute><AdminAnalyticsPage /></AdminRoute>} />
              <Route path="/admin/uyeler" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminUyelerPage /></AdminRoute>} />
              <Route path="/admin/anketler" element={<AdminRoute><AdminPollsPage /></AdminRoute>} />
              <Route path="/admin/tuttolig" element={<AdminRoute allowedRoles={['admin', 'moderator']}><AdminTuttoLigPage /></AdminRoute>} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </main>
      <Toaster />
      <Footer />
    </div>
  );
}

export default function App() {
  const [envStatus, setEnvStatus] = useState({ checked: false, isValid: true, missing: [] });
  const [ageStatus, setAgeStatus] = useState('checking'); // 'checking', 'verified', 'denied', 'pending'

  useEffect(() => {
    try {
      const status = validateEnv();
      setEnvStatus({ checked: true, ...status });
    } catch (error) {
      setEnvStatus({ checked: true, isValid: true, missing: [] });
    }

    // UX-only gate — trivially bypassable, not a security control
    const verified = localStorage.getItem('ageVerified');
    if (verified === 'true') {
      setAgeStatus('verified');
    } else if (verified === 'false') {
      setAgeStatus('denied');
    } else {
      setAgeStatus('pending');
    }
  }, []);

  const handleAgeVerify = () => {
    localStorage.setItem('ageVerified', 'true');
    setAgeStatus('verified');
  };

  const handleAgeDeny = () => {
    localStorage.setItem('ageVerified', 'false');
    setAgeStatus('denied');
  };

  if (!envStatus.checked || ageStatus === 'checking') {
    return null;
  }

  if (!envStatus.isValid) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 p-4 text-center">
        <div className="bg-slate-900 border border-red-900/50 rounded-xl p-8 max-w-md shadow-2xl">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Sistem Yapılandırma Hatası</h2>
          <p className="text-slate-400 text-sm mb-4">
            Uygulama düzgün başlatılamadı çünkü gerekli ortam değişkenleri eksik. Lütfen sistem yöneticisine başvurun.
          </p>
          <div className="bg-slate-950/50 p-3 rounded text-left text-xs font-mono text-red-400 border border-slate-800">
            Eksik: {envStatus.missing.join(', ')}
          </div>
        </div>
      </div>
    );
  }

  if (ageStatus === 'denied') {
    return <AccessDeniedPage />;
  }

  return (
    <ErrorBoundary>
      {ageStatus === 'pending' && (
        <AgeVerificationModal onVerify={handleAgeVerify} onDeny={handleAgeDeny} />
      )}
      {ageStatus === 'verified' && (
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      )}
    </ErrorBoundary>
  );
}
