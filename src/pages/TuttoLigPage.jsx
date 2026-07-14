import React, { useState, useEffect, useCallback } from 'react';
        import { motion, AnimatePresence } from 'framer-motion';
        import { supabase } from '@/lib/supabaseClient';
        import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
        import { Button } from '@/components/ui/button';
        import { Trophy, Gift, Info, Star, Users, CalendarClock, ChevronDown, ChevronUp } from 'lucide-react';
        import { cn } from '@/lib/utils';
        
        const PrizesCard = () => (
          <Card className="bg-gradient-to-br from-slate-900 to-slate-800 border-yellow-500/30">
            <CardHeader>
              <CardTitle className="flex items-center text-yellow-400">
                <Trophy className="mr-2" />
                Sezon Ödülleri
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-slate-300">
              <div className="flex items-start">
                <span className="text-lg font-bold text-yellow-300 mr-3">1.</span>
                <div>
                  <p className="font-semibold">Laptop</p>
                  <p className="text-xs text-slate-400">(Markası belirtilmemiştir.)</p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-lg font-bold text-slate-300 mr-3">2.</span>
                <div>
                  <p className="font-semibold">2 Adet Forma</p>
                  <p className="text-xs text-slate-400">(Türkiye'den herhangi bir takımın forması)</p>
                </div>
              </div>
              <div className="flex items-start">
                <span className="text-lg font-bold text-cyan-400 mr-3">3-5.</span>
                <div>
                  <p className="font-semibold">Atistics Toto Özel Paketi</p>
                  <p className="text-xs text-slate-400">(Bir sezon boyunca hediye)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
        
        const InfoCard = () => (
          <Card className="bg-slate-800/50 border-blue-500/20">
            <CardHeader>
              <CardTitle className="flex items-center text-blue-300 text-base">
                <Info className="mr-2 h-5 w-5" />
                Yarışma Hakkında Bilgilendirme
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400">
                Bu bir bilgi yarışmasıdır. Çekiliş ve kura olmadan, yasalar çerçevesinde izleyenlerimize hediye vermek maksadıyla düzenlenmektedir.
              </p>
            </CardContent>
          </Card>
        );
        
        const getRankStarColor = (rankIndex) => {
          if (rankIndex === 0) return 'text-yellow-300';
          if (rankIndex === 1) return 'text-slate-200';
          if (rankIndex === 2) return 'text-cyan-300';
          return null;
        };

        const LeaderboardTable = ({ leaderboard, weekTitle, updateInfo, showAll, onToggleShowAll }) => {
          const displayedLeaderboard = showAll ? leaderboard : leaderboard.slice(0, 10);
        
          return (
            <Card className="bg-slate-900/80 border-slate-700/50 overflow-hidden">
              <CardHeader>
                <CardTitle className="flex items-center text-green-400">
                  <Users className="mr-2" />
                  Puan Durumu
                </CardTitle>
                <CardDescription>{weekTitle || 'Güncel Sonuçlar'}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-400 uppercase bg-slate-800/50">
                      <tr>
                        <th scope="col" className="px-4 py-3 w-16 text-center">Sıra</th>
                        <th scope="col" className="px-6 py-3">Youtube Kullanıcı Adı</th>
                        <th scope="col" className="px-6 py-3 text-right">Puan</th>
                      </tr>
                    </thead>
                    <motion.tbody>
                      <AnimatePresence>
                        {displayedLeaderboard.map((user, index) => {
                          const starColor = getRankStarColor(index);
          
                          return (
                            <motion.tr
                              key={user.id}
                              layout
                              className="border-b border-slate-800 hover:bg-slate-800/40"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.3, delay: index * 0.05 }}
                            >
                              <td className="px-4 py-4 font-medium text-center text-slate-300">{index + 1}</td>
                              <td className="px-6 py-4 font-semibold text-white flex items-center">
                                {user.youtube_username}
                                {starColor && <Star className={cn('ml-2 h-4 w-4 fill-current', starColor)} />}
                              </td>
                              <td className="px-6 py-4 font-bold text-right text-green-400">{user.points}</td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </motion.tbody>
                  </table>
                </div>
              </CardContent>
              <CardFooter className="flex-col p-4">
                 {updateInfo && (
                    <div className="flex items-center justify-end w-full mb-4">
                        <CalendarClock className="h-3 w-3 mr-1.5 text-slate-500" />
                        <p className="text-slate-500" style={{ fontSize: '11px' }}>{updateInfo}</p>
                    </div>
                )}
                {leaderboard.length > 10 && (
                   <Button variant="outline" className="w-full" onClick={onToggleShowAll}>
                     {showAll ? 'Daha Az Göster' : `Listenin Devamını Gör (${leaderboard.length - 10} kişi daha)`}
                     {showAll ? <ChevronUp className="ml-2 h-4 w-4" /> : <ChevronDown className="ml-2 h-4 w-4" />}
                   </Button>
                )}
              </CardFooter>
            </Card>
          );
        };
        
        const LoadingSkeleton = () => (
            <div className="space-y-4 animate-pulse">
                <div className="h-24 bg-slate-800 rounded-lg"></div>
                <div className="h-48 bg-slate-800 rounded-lg"></div>
            </div>
        );
        
        export default function TuttoLigPage() {
          const [leaderboard, setLeaderboard] = useState([]);
          const [settings, setSettings] = useState(null);
          const [loading, setLoading] = useState(true);
          const [error, setError] = useState(null);
          const [showAll, setShowAll] = useState(false);
        
          const fetchData = useCallback(async () => {
            setLoading(true);
            try {
              // Aktif sezonu en güncel settings satırından türet (hardcoded 3 yerine),
              // böylece admin sezonu ilerletince public sayfa otomatik takip eder ve
              // season-3 satırı yoksa .single() ile çökmez.
              const { data: settingsData, error: settingsErr } = await supabase
                .from('tuttolig_settings')
                .select('*')
                .order('season', { ascending: false })
                .limit(1)
                .maybeSingle();
              if (settingsErr) throw settingsErr;

              const activeSeason = settingsData?.season ?? 3;

              const { data: boardData, error: boardErr } = await supabase
                .from('tuttolig_leaderboard')
                .select('*')
                .eq('season', activeSeason)
                .order('points', { ascending: false });
              if (boardErr) throw boardErr;

              setLeaderboard(boardData || []);
              setSettings(settingsData);
            } catch (e) {
              console.error("Error fetching data:", e);
              setError("Veriler yüklenirken bir hata oluştu.");
            } finally {
              setLoading(false);
            }
          }, []);
        
          useEffect(() => {
            fetchData();
        
            const channel = supabase.channel('public:tuttolig')
              .on('postgres_changes', { event: '*', schema: 'public', table: 'tuttolig_leaderboard' }, () => fetchData())
              .on('postgres_changes', { event: '*', schema: 'public', table: 'tuttolig_settings' }, () => fetchData())
              .subscribe();
        
            return () => {
              supabase.removeChannel(channel);
            };
          }, [fetchData]);
        
          return (
            <main className="container mx-auto p-4 md:p-6">
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="space-y-8"
              >
                <div className="text-center">
                  <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 bg-clip-text text-transparent">
                    TuttoLig {settings?.season ?? 3}. Sezon
                  </h1>
                  <p className="mt-2 text-lg text-slate-400">Haftalık puan durumu ve sezon ödülleri</p>
                </div>
        
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                    <InfoCard />
                    {loading ? <LoadingSkeleton /> : 
                     error ? <p className="text-red-500">{error}</p> :
                     leaderboard.length > 0 ? (
                        <LeaderboardTable 
                            leaderboard={leaderboard} 
                            weekTitle={settings?.current_week_title}
                            updateInfo={settings?.update_info_text}
                            showAll={showAll}
                            onToggleShowAll={() => setShowAll(!showAll)}
                        />
                     ) :
                     <p className="text-slate-500 text-center py-8">Puan durumu henüz boş.</p>
                    }
                  </div>
                  <div className="lg:col-span-1">
                    <PrizesCard />
                  </div>
                </div>
              </motion.div>
            </main>
          );
        }
