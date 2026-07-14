import React, { useState, useEffect, Suspense, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient.js';
import { fetchWithTimeout } from '@/lib/fetchWithTimeout.js';
import { fetchWithCache } from '@/lib/performanceOptimizations.js';
import DateTimeline from '@/components/DateTimeline.jsx';
import HomeFilterBar from '@/components/home/HomeFilterBar.jsx';
import { sectionVisibleForHomeFilter, HOME_FILTER_EMPTY_MESSAGES } from '@/lib/homeFilter.js';
import { Users, SearchX } from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { useCleanup } from '@/hooks/useCleanup.js';
import { useAuth } from '@/hooks/useAuth.js';
import { isProfileStale } from '@/lib/validateProfileData.js';

import { safeLazy } from '@/lib/safeLazy.jsx';

const WhatsappRollSection = safeLazy(() => import('@/components/home/WhatsappRollSection.jsx'));
const GununKombinesiSection = safeLazy(() => import('@/components/home/GununKombinesiSection.jsx'));
const DailyMatchesSection = safeLazy(() => import('@/components/home/DailyMatchesSection.jsx'));
const PlayerPredictionsSection = safeLazy(() => import('@/components/home/PlayerPredictionsSection.jsx'));

const AnnouncementBanner = safeLazy(() => import('@/components/AnnouncementBanner.jsx'));
const ServiceCatalogBanner = safeLazy(() => import('@/components/ServiceCatalogBanner.jsx'));
const NewsBanner = safeLazy(() => import('@/components/NewsBanner.jsx'));

const NbaPastResults = safeLazy(() => import('@/components/NbaPastResults.jsx'));
const PastResults = safeLazy(() => import('@/components/PastResults.jsx'));
const DununIstatistikleri = safeLazy(() => import('@/components/DununIstatistikleri.jsx'));
const TopTicketHolders = safeLazy(() => import('@/components/TopTicketHolders.jsx'));
const CommunityPoll = safeLazy(() => import('@/components/CommunityPoll.jsx'));

const SectionSkeleton = ({ height = "200px" }) => (
  <div className={`w-full rounded-xl bg-slate-900/40 animate-pulse border border-slate-800/50`} style={{ minHeight: height }}>
    <div className="p-6 space-y-4">
      <Skeleton className="h-8 w-1/3 bg-slate-800" />
      <Skeleton className="h-40 w-full bg-slate-800" />
    </div>
  </div>
);

const LazySection = ({ children, height = "200px", rootMargin = "300px", className = "" }) => {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef(null);
  const addCleanup = useCleanup();

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin });
    
    if (ref.current) observer.observe(ref.current);
    addCleanup(() => observer.disconnect());
  }, [addCleanup, rootMargin]);

  return (
    <div ref={ref} style={{ minHeight: !isVisible ? height : 'auto' }} className={`w-full block ${className}`}>
      {isVisible ? <Suspense fallback={<SectionSkeleton height={height} />}>{children}</Suspense> : null}
    </div>
  );
};

export default function HomePage() {
  const [activeMemberCount, setActiveMemberCount] = useState(null);
  const [baseDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [homeFilter, setHomeFilter] = useState('all');
  const showRoll = sectionVisibleForHomeFilter('kombine', homeFilter);
  const showKombine = sectionVisibleForHomeFilter('kombine', homeFilter);
  const showDaily = sectionVisibleForHomeFilter('tekli', homeFilter);

  // Each section reports its "status" via onStatus(status): 'loading' | 'empty' | 'has-data'.
  // Reset useEffect is intentionally absent — it would clobber section onStatus calls that fire
  // in the same React commit cycle, leaving the parent stuck on 'loading'.
  const [sectionStatus, setSectionStatus] = useState({ roll: 'loading', kombine: 'loading', daily: 'loading' });
  const onRollStatus = useCallback((status) => setSectionStatus((p) => p.roll === status ? p : { ...p, roll: status }), []);
  const onKombineStatus = useCallback((status) => setSectionStatus((p) => p.kombine === status ? p : { ...p, kombine: status }), []);
  const onDailyStatus = useCallback((status) => setSectionStatus((p) => p.daily === status ? p : { ...p, daily: status }), []);

  const visibleKeys = [showRoll && 'roll', showKombine && 'kombine', showDaily && 'daily'].filter(Boolean);
  const allResolved = visibleKeys.length > 0 && visibleKeys.every((k) => sectionStatus[k] !== 'loading');
  const allEmpty = visibleKeys.length > 0 && visibleKeys.every((k) => sectionStatus[k] === 'empty');
  const showFilterEmptyState = homeFilter !== 'all' && allResolved && allEmpty;
  const { user, refreshProfile, lastProfileFetch } = useAuth();
  const addCleanup = useCleanup();

  useEffect(() => {
      if (user && isProfileStale(lastProfileFetch)) {
          refreshProfile();
      }
  }, [user, lastProfileFetch, refreshProfile]);

  useEffect(() => {
    let isMounted = true;
    addCleanup(() => { isMounted = false; });
    
    const fetchMemberCount = async () => {
      const fetcher = async () => {
        const { data, error: rpcError } = await fetchWithTimeout(supabase.rpc('get_active_member_count'));
        if (rpcError) throw rpcError;
        return data;
      };
      
      try {
        const count = await fetchWithCache('active_member_count', fetcher, 300000); 
        if (isMounted && count !== null) {
            setActiveMemberCount(count);
        }
      } catch (e) {
        console.error('Exception fetching member count', e);
      }
    };
    fetchMemberCount();
  }, [addCleanup]);

  return (
    <main className="container mx-auto px-4 md:px-6 lg:px-8 py-4 md:space-y-6 relative min-h-screen">
      
      <section className="space-y-4 block w-full py-2 mb-4">
        <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/60 border border-blue-900/30 backdrop-blur-sm shadow-sm transition-all hover:bg-slate-900/80">
                <div className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </div>
                <Users className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-bold text-slate-200 uppercase tracking-widest">
                  Aktif Üye: <span className="text-white font-mono ml-1">{activeMemberCount !== null ? activeMemberCount.toLocaleString() : '...'}</span>
                </span>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          <LazySection height="160px" rootMargin="50px" className="h-full">
            <ErrorBoundary><AnnouncementBanner className="h-full" /></ErrorBoundary>
          </LazySection>
          <LazySection height="160px" rootMargin="200px" className="h-full">
            <ErrorBoundary><ServiceCatalogBanner /></ErrorBoundary>
          </LazySection>
        </div>
      </section>
      
      <div className="py-2 mb-3">
        <DateTimeline selectedDate={selectedDate} onDateChange={setSelectedDate} baseDate={baseDate} />
      </div>

      {/* Goal score-update bar lands here (desktop only) — filled by
          GoalNotificationManager via a portal when a live goal happens. */}
      <div id="goal-bar-slot" className="hidden md:block" />

      <LazySection height="0px" rootMargin="200px" className="mb-2">
        <ErrorBoundary><NewsBanner /></ErrorBoundary>
      </LazySection>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-2">
        <div className="lg:col-span-2 flex justify-center">
          <HomeFilterBar value={homeFilter} onChange={setHomeFilter} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full block lg:items-start">
        {/* Main Content Column */}
        <div className="lg:col-span-2 space-y-6 px-4 py-3 md:px-6 md:py-4 lg:px-8 lg:py-5 corporate-card-bg rounded-2xl shadow-2xl w-full border border-blue-900/20 ring-1 ring-white/5 self-start">

          {showFilterEmptyState ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/40 px-6 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 ring-1 ring-indigo-400/20">
                <SearchX className="h-6 w-6 text-indigo-300" />
              </div>
              <p className="text-base font-semibold text-white">{HOME_FILTER_EMPTY_MESSAGES[homeFilter] || 'Bu filtreye uygun bahis yok'}</p>
              <p className="mt-1 text-xs text-slate-400">Farklı bir filtre seçerek tekrar deneyin.</p>
            </div>
          ) : null}

          {showRoll ? (
            <ErrorBoundary>
              <Suspense fallback={<SectionSkeleton height="220px" />}>
                <WhatsappRollSection selectedDate={selectedDate} homeFilter={homeFilter} onStatus={onRollStatus} />
              </Suspense>
            </ErrorBoundary>
          ) : null}

          {showKombine ? (
            <ErrorBoundary>
              <Suspense fallback={<SectionSkeleton height="220px" />}>
                <GununKombinesiSection selectedDate={selectedDate} homeFilter={homeFilter} onStatus={onKombineStatus} />
              </Suspense>
            </ErrorBoundary>
          ) : null}

          {showDaily ? (
            <ErrorBoundary>
              <Suspense fallback={<SectionSkeleton height="320px" />}>
                <DailyMatchesSection selectedDate={selectedDate} homeFilter={homeFilter} onStatus={onDailyStatus} />
              </Suspense>
            </ErrorBoundary>
          ) : null}

          {/* Conditional Player Predictions without imposing an empty gap if no data */}
          <Suspense fallback={null}>
            <ErrorBoundary>
              <PlayerPredictionsSection selectedDate={selectedDate} />
            </ErrorBoundary>
          </Suspense>

        </div>

        {/* Sidebar Column */}
        <div className="lg:col-span-1 space-y-6 w-full block">
          <ErrorBoundary>
            <Suspense fallback={<SectionSkeleton height="300px" />}>
              <PastResults baseDate={baseDate} />
            </Suspense>
          </ErrorBoundary>
          <LazySection height="300px" rootMargin="400px" className="py-2"><ErrorBoundary><NbaPastResults baseDate={baseDate} /></ErrorBoundary></LazySection>
          <LazySection height="250px" rootMargin="400px" className="py-2"><ErrorBoundary><DununIstatistikleri /></ErrorBoundary></LazySection>
          <LazySection height="350px" rootMargin="400px" className="py-2"><ErrorBoundary><TopTicketHolders /></ErrorBoundary></LazySection>
          <LazySection height="300px" rootMargin="400px" className="py-2"><ErrorBoundary><CommunityPoll /></ErrorBoundary></LazySection>
        </div>
      </div>
    </main>
  );
}
