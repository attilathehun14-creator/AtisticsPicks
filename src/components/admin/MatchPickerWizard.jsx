import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, ChevronLeft, Calendar as CalIcon, Globe2, Trophy, Search, AlertTriangle, Clock, Goal, Dribbble } from 'lucide-react';
import AdminDatePicker from '@/components/admin/AdminDatePicker.jsx';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabaseClient';

// 3-step wizard: Tarih → Ülke → Maç.
// onSelect(payload) is invoked once a match is picked. Payload shape:
//   {
//     matchId, sportId,
//     home: { id, name, uniqueKey },
//     away: { id, name, uniqueKey },
//     kickoff: 'HH:mm' | null,
//     date: 'YYYY-MM-DD',
//     mackolikDate: 'DD/MM/YYYY',
//     country: { id, name },
//     league: { id, name },
//     status, statusLabel, liveScore,
//   }
//
// Designed for desktop admin flows. Mobile = not in scope for this card.
export default function MatchPickerWizard({ open, onOpenChange, onSelect, defaultDate }) {
  const today = useMemo(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const [step, setStep] = useState(1); // 1=date, 2=sport, 3=country, 4=match
  const [date, setDate] = useState(defaultDate || today);
  const [sport, setSport] = useState(1); // 1=Futbol, 2=Basketbol — default Futbol
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null); // { countries: [...], totalMatches, sport, ... }
  const [countryId, setCountryId] = useState(null);
  const [countrySearch, setCountrySearch] = useState('');
  const [matchSearch, setMatchSearch] = useState('');

  const reset = useCallback(() => {
    setStep(1);
    setDate(defaultDate || today);
    setSport(1);
    setLoading(false);
    setError(null);
    setData(null);
    setCountryId(null);
    setCountrySearch('');
    setMatchSearch('');
  }, [defaultDate, today]);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  // Fetch when entering step 3 (country) with date + sport set.
  const fetchMatches = useCallback(async (isoDate, sportId) => {
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const { data: payload, error: invokeError } = await supabase.functions.invoke('mackolik-list-matches-by-date', {
        body: { date: isoDate, sport: sportId },
      });
      if (invokeError) {
        let msg = invokeError.message || 'Bağlantı hatası';
        try {
          if (typeof invokeError.context?.json === 'function') {
            const body = await invokeError.context.json();
            if (body?.error) msg = body.error;
          }
        } catch { /* ignore */ }
        throw new Error(msg);
      }
      if (!payload?.success) {
        throw new Error(payload?.error || 'Bilinmeyen hata');
      }
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hata');
    } finally {
      setLoading(false);
    }
  }, []);

  const goToSport = () => {
    if (!date) return;
    setStep(2);
  };

  const goToCountries = () => {
    if (!date || !sport) return;
    setStep(3);
    fetchMatches(date, sport);
  };

  const filteredCountries = useMemo(() => {
    if (!data?.countries) return [];
    const q = countrySearch.trim().toLocaleLowerCase('tr');
    if (!q) return data.countries;
    return data.countries.filter(c => c.name.toLocaleLowerCase('tr').includes(q));
  }, [data, countrySearch]);

  const selectedCountry = useMemo(() => {
    if (!data?.countries || countryId == null) return null;
    return data.countries.find(c => c.id === countryId) || null;
  }, [data, countryId]);

  const filteredLeagues = useMemo(() => {
    if (!selectedCountry) return [];
    const q = matchSearch.trim().toLocaleLowerCase('tr');
    if (!q) return selectedCountry.leagues;
    return selectedCountry.leagues
      .map(lg => ({
        ...lg,
        matches: lg.matches.filter(m =>
          m.home.name.toLocaleLowerCase('tr').includes(q) ||
          m.away.name.toLocaleLowerCase('tr').includes(q) ||
          lg.name.toLocaleLowerCase('tr').includes(q)
        ),
      }))
      .filter(lg => lg.matches.length > 0);
  }, [selectedCountry, matchSearch]);

  const handleMatchPick = (league, match) => {
    onSelect?.({
      matchId: match.matchId,
      sportId: match.sportId,
      home: match.home,
      away: match.away,
      kickoff: match.kickoff,
      date,                          // YYYY-MM-DD
      mackolikDate: data?.date,      // DD/MM/YYYY (server-normalized)
      country: { id: selectedCountry.id, name: selectedCountry.name },
      league: { id: league.id, name: league.name },
      status: match.status,
      statusLabel: match.statusLabel,
      liveScore: match.liveScore,
    });
    onOpenChange?.(false);
  };

  const stepBack = () => {
    if (step === 4) { setStep(3); setMatchSearch(''); return; }
    if (step === 3) { setStep(2); setCountryId(null); setCountrySearch(''); return; }
    if (step === 2) { setStep(1); return; }
  };

  const displayDateTr = useMemo(() => {
    if (!date) return '';
    const [y, m, d] = date.split('-');
    if (!y || !m || !d) return date;
    return `${d}/${m}/${y}`;
  }, [date]);

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="wiz-backdrop"
        className="fixed inset-0 z-[180] bg-slate-950/80 backdrop-blur-sm overflow-y-auto"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="min-h-full flex items-start justify-center p-4 pt-16 pb-8">
          <motion.div
            key="wiz-card"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-3xl rounded-[28px] border border-slate-700 bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(15,23,42,0.92))] shadow-2xl shadow-black/50"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900/95 backdrop-blur rounded-t-2xl">
              <div className="w-20">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={stepBack}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Geri
                  </button>
                )}
              </div>
              <div className="flex-1 flex flex-col items-center">
                <h3 className="text-base font-bold text-white text-center">
                  Mackolik'ten Maç Seç
                </h3>
                <div className="mt-1 flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-400">
                  <StepDot active={step >= 1} done={step > 1} label="Tarih" />
                  <span className="text-slate-600">›</span>
                  <StepDot active={step >= 2} done={step > 2} label="Spor" />
                  <span className="text-slate-600">›</span>
                  <StepDot active={step >= 3} done={step > 3} label="Ülke" />
                  <span className="text-slate-600">›</span>
                  <StepDot active={step >= 4} done={false} label="Maç" />
                </div>
              </div>
              <div className="w-20 flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenChange?.(false)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                  aria-label="Kapat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-5">
              {/* Step 1: Date */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-300">
                    <CalIcon className="h-4 w-4 text-blue-400" />
                    <span className="text-sm font-medium">Maç tarihini seç</span>
                  </div>
                  <AdminDatePicker value={date} onChange={setDate} />
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-slate-500">
                      Mackolik bu tarihteki tüm maçları (geçmiş, bugün, gelecek) listeler.
                    </span>
                    <button
                      type="button"
                      onClick={goToSport}
                      disabled={!date}
                      className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      İleri →
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Sport */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Goal className="h-4 w-4 text-blue-400" />
                    <span className="text-sm font-medium">Spor seç</span>
                    <span className="text-[11px] text-slate-500 ml-auto">{displayDateTr}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <SportCard
                      label="Futbol"
                      icon={<Goal className="h-7 w-7" />}
                      selected={sport === 1}
                      onClick={() => setSport(1)}
                    />
                    <SportCard
                      label="Basketbol"
                      icon={<Dribbble className="h-7 w-7" />}
                      selected={sport === 2}
                      onClick={() => setSport(2)}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-slate-500">
                      {sport === 1 ? 'Futbol — geçmiş + bugün + gelecek tarihler' : 'Basketbol — sadece bugün/gelecek (arşiv yok)'}
                    </span>
                    <button
                      type="button"
                      onClick={goToCountries}
                      disabled={!sport}
                      className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      İleri →
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Country */}
              {step === 3 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Globe2 className="h-4 w-4 text-blue-400" />
                      <span className="text-sm font-medium">Ülke seç</span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {displayDateTr} • {data?.totalMatches ?? '-'} maç • {data?.countryCount ?? '-'} ülke
                    </span>
                  </div>

                  {loading && (
                    <div className="flex items-center justify-center py-12 text-slate-400 text-sm">
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Mackolik'ten maçlar getiriliyor…
                    </div>
                  )}
                  {error && (
                    <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
                      <AlertTriangle className="h-4 w-4" />
                      <span>{error}</span>
                      <button onClick={() => fetchMatches(date, sport)} className="ml-auto text-xs underline hover:text-white">Tekrar dene</button>
                    </div>
                  )}
                  {!loading && !error && data && (
                    <>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <Input
                          placeholder="Ülke ara…"
                          value={countrySearch}
                          onChange={e => setCountrySearch(e.target.value)}
                          className="admin-input pl-9"
                        />
                      </div>
                      {filteredCountries.length === 0 ? (
                        <div className="py-8 text-center text-sm text-slate-500">Eşleşen ülke yok.</div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                          {filteredCountries.map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => { setCountryId(c.id); setStep(4); setMatchSearch(''); }}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2.5 text-left text-sm text-white hover:border-orange-500/60 hover:bg-orange-500/10 transition-colors"
                            >
                              <span className="font-medium">{c.name}</span>
                              <span className="rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] text-slate-300">
                                {c.matchCount}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Step 4: Match */}
              {step === 4 && selectedCountry && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Trophy className="h-4 w-4 text-blue-400" />
                      <span className="text-sm font-medium">{selectedCountry.name}</span>
                    </div>
                    <span className="text-[11px] text-slate-500">{displayDateTr} • {selectedCountry.matchCount} maç</span>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <Input
                      placeholder="Takım veya lig ara…"
                      value={matchSearch}
                      onChange={e => setMatchSearch(e.target.value)}
                      className="admin-input pl-9"
                    />
                  </div>
                  {filteredLeagues.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500">Eşleşen maç yok.</div>
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {filteredLeagues.map(lg => (
                        <div key={`${lg.id}-${lg.name}`} className="rounded-lg border border-slate-800 bg-slate-900/40">
                          <div className="px-3 py-1.5 border-b border-slate-800 bg-slate-900/80 rounded-t-lg">
                            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                              {lg.name}
                            </span>
                          </div>
                          <div className="divide-y divide-slate-800">
                            {lg.matches.map(m => (
                              <button
                                key={m.matchId}
                                type="button"
                                onClick={() => handleMatchPick(lg, m)}
                                className="grid w-full grid-cols-[80px_1fr_72px] items-center gap-3 px-3 py-2.5 text-left hover:bg-orange-500/10 transition-colors group"
                              >
                                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                  <Clock className="h-3 w-3" />
                                  <span className="font-mono">{m.kickoff || '--:--'}</span>
                                </div>
                                <div className="flex items-center justify-center gap-3 text-sm">
                                  <span className="text-white font-medium truncate text-right flex-1">{m.home.name}</span>
                                  <span className="text-[10px] font-bold text-slate-500 shrink-0">VS</span>
                                  <span className="text-white font-medium truncate text-left flex-1">{m.away.name}</span>
                                </div>
                                <div className="text-[10px] uppercase font-semibold text-right">
                                  {m.status === 'live' && <span className="text-red-400">CANLI</span>}
                                  {m.status === 'finished' && <span className="text-emerald-400">{m.liveScore || 'MS'}</span>}
                                  {m.status === 'scheduled' && <span className="text-slate-500 group-hover:text-orange-400 transition-colors">Seç →</span>}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function StepDot({ active, done, label }) {
  return (
    <div className={`flex items-center gap-1 ${active ? 'text-orange-400' : done ? 'text-emerald-400' : 'text-slate-600'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-orange-400' : done ? 'bg-emerald-400' : 'bg-slate-700'}`} />
      <span>{label}</span>
    </div>
  );
}

function SportCard({ label, icon, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-6 transition-all
        ${selected
          ? 'border-orange-500/80 bg-orange-500/15 text-orange-200 shadow-lg shadow-orange-500/10'
          : 'border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-500 hover:bg-slate-800/60'}`}
    >
      <span className={selected ? 'text-orange-300' : 'text-slate-400'}>{icon}</span>
      <span className="text-sm font-semibold">{label}</span>
      {selected && <span className="text-[10px] uppercase tracking-wider text-orange-400">✓ Seçili</span>}
    </button>
  );
}
