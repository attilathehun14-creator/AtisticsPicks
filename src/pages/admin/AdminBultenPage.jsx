import React, { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, FileDown, Loader2, RefreshCw, FileText, CalendarDays } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar.jsx';
import { fetchBultenData, downloadBultenPdf } from '@/lib/bultenPdf';

const todayISO = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};

const isoToDate = (iso) => {
  if (!iso) return undefined;
  const [y, m, d] = String(iso).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : undefined;
};

const dateToIso = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const formatDisplayDate = (iso) => {
  const d = isoToDate(iso);
  return d ? d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Tarih seçin';
};

const confColorClass = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'text-slate-400';
  if (n >= 70) return 'text-emerald-400';
  if (n >= 40) return 'text-amber-400';
  return 'text-red-400';
};

const SinglePreview = ({ title, rows, firstHead }) => (
  <div className="mt-4">
    <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-blue-400">{title}</h3>
    <div className="overflow-x-auto rounded-lg border border-slate-800">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-900/60 text-slate-400">
          <tr>
            <th className="px-3 py-2 font-semibold">Saat</th>
            <th className="px-3 py-2 font-semibold">{firstHead}</th>
            <th className="px-3 py-2 font-semibold">Tahmin</th>
            <th className="px-3 py-2 text-center font-semibold">Oran</th>
            <th className="px-3 py-2 text-center font-semibold">Güven</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-800/70">
              <td className="px-3 py-2 text-slate-300">{r.time}</td>
              <td className="px-3 py-2 font-semibold text-white">{r.label}</td>
              <td className="px-3 py-2 text-slate-200">{r.prediction || '—'}</td>
              <td className="px-3 py-2 text-center text-slate-300">{r.odd}</td>
              <td className={`px-3 py-2 text-center font-semibold ${confColorClass(r.confidence)}`}>
                {Number.isFinite(Number(r.confidence)) ? `%${Math.round(Number(r.confidence))}` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const BundlePreview = ({ title, bundles }) => (
  <div className="mt-4">
    <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-blue-400">{title}</h3>
    <div className="space-y-3">
      {bundles.map((b, i) => (
        <div key={i} className="rounded-lg border border-slate-800 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold text-white">{b.title}</span>
            <span className="text-xs text-slate-400">Toplam Oran: {b.totalOdd}</span>
          </div>
          <table className="w-full text-left text-sm">
            <tbody>
              {b.legs.map((l, j) => (
                <tr key={j} className="border-t border-slate-800/70">
                  <td className="px-2 py-1.5 text-slate-300">{l.time}</td>
                  <td className="px-2 py-1.5 font-semibold text-white">{l.label}</td>
                  <td className="px-2 py-1.5 text-slate-200">{l.prediction || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  </div>
);

export default function AdminBultenPage() {
  const { toast } = useToast();
  const [date, setDate] = useState(todayISO());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!date) return null;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchBultenData(date);
      setData(result);
      return result;
    } catch (err) {
      setError(err?.message || 'Bülten verisi alınamadı.');
      setData(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [date]);

  // Auto-fetch whenever the selected date changes (and on first mount).
  useEffect(() => {
    load();
  }, [load]);

  const handleDownload = useCallback(async () => {
    setDownloading(true);
    try {
      // Always pull fresh so the PDF reflects the latest entries.
      const result = await load();
      if (!result) return;
      if (result.total === 0) {
        toast({ title: 'Bu tarihte içerik yok', description: 'Seçilen güne ait paylaşılmış maç bulunamadı.', variant: 'destructive' });
        return;
      }
      await downloadBultenPdf(result);
      toast({ title: 'PDF indirildi', description: `${result.total} maç bültene eklendi.` });
    } catch (err) {
      toast({ title: 'PDF oluşturulamadı', description: err?.message || 'Bilinmeyen hata.', variant: 'destructive' });
    } finally {
      setDownloading(false);
    }
  }, [load, toast]);

  const busy = loading || downloading;
  const hasContent = data && data.total > 0;

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 text-white">
      <div className="mx-auto max-w-3xl">
        <Link to="/admin" className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Panele dön
        </Link>

        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <Card className="border-slate-800 bg-slate-900/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl text-white">
                <FileText className="h-5 w-5 text-blue-400" /> Günün Bülteni (PDF)
              </CardTitle>
              <p className="text-sm text-slate-400">
                Seçtiğiniz tarihin tüm maçlarını (tahminler açık) site dışı üyeler için tek sayfa bülten PDF olarak indirin.
              </p>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="admin-input flex min-h-[44px] w-full items-center gap-2 px-3 text-left text-white sm:w-72"
                >
                  <CalendarDays className="h-4 w-4 shrink-0 text-blue-400" />
                  <span>{formatDisplayDate(date)}</span>
                </button>
                <div className="flex gap-2">
                  <Button onClick={load} disabled={busy} variant="outline" className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800">
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    Yenile
                  </Button>
                  <Button onClick={handleDownload} disabled={busy} className="bg-blue-600 text-white hover:bg-blue-500">
                    {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                    PDF İndir
                  </Button>
                </div>
              </div>

              {/* Centered modal date picker — never cropped, always screen-centered. */}
              <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
                <DialogContent className="w-auto max-w-[22rem] border-slate-700 bg-slate-900 text-white">
                  <DialogHeader>
                    <DialogTitle className="text-white">Tarih Seç</DialogTitle>
                    <DialogDescription className="text-slate-400">
                      Takvimden bir gün seçin; bülten otomatik gelir.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex justify-center">
                    <Calendar
                      mode="single"
                      selected={isoToDate(date)}
                      onSelect={(d) => { if (d) { setDate(dateToIso(d)); setPickerOpen(false); } }}
                      captionLayout="dropdown"
                      fromYear={2020}
                      toYear={2035}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-2 [--cell-size:2.5rem]"
                      classNames={{
                        month_caption: 'flex h-[--cell-size] w-full items-center justify-center px-[--cell-size] text-base font-semibold text-white',
                        dropdowns: 'flex h-[--cell-size] w-full items-center justify-center gap-2 text-sm font-medium text-white',
                        dropdown_root: 'relative rounded-md border border-slate-700 bg-slate-900/90 px-2 shadow-sm shadow-black/20 transition-colors hover:border-slate-500',
                        caption_label: 'text-sm font-semibold text-white',
                        weekdays: 'mt-3 mb-2 flex',
                        weekday: 'flex-1 select-none rounded-md text-[0.82rem] font-medium text-slate-400',
                        week: 'mt-2 flex w-full',
                        outside: 'text-slate-600 opacity-30 aria-selected:text-slate-500',
                        today: 'rounded-md border border-cyan-400/70 bg-transparent font-bold text-cyan-300 underline underline-offset-4 data-[selected=true]:border-blue-400 data-[selected=true]:bg-blue-600 data-[selected=true]:text-white data-[selected=true]:no-underline',
                      }}
                    />
                  </div>
                </DialogContent>
              </Dialog>

              {error ? (
                <Alert variant="destructive" className="mt-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              {data ? (
                data.total === 0 ? (
                  <p className="mt-6 text-center text-sm text-slate-400">Bu tarihte paylaşılmış maç bulunamadı.</p>
                ) : (
                  <div className="mt-2">
                    <p className="mt-4 text-xs text-slate-500">Toplam {data.total} maç</p>
                    {data.sections.daily.length > 0 && (
                      <SinglePreview title="Günlük Analiz" rows={data.sections.daily} firstHead="Maç" />
                    )}
                    {data.sections.kombine.length > 0 && (
                      <BundlePreview title="Günün Kombinesi" bundles={data.sections.kombine} />
                    )}
                    {data.sections.roll.length > 0 && (
                      <BundlePreview title="WhatsApp Roll" bundles={data.sections.roll} />
                    )}
                    {data.sections.player.length > 0 && (
                      <SinglePreview title="Oyuncu Tahminleri" rows={data.sections.player} firstHead="Oyuncu" />
                    )}
                  </div>
                )
              ) : null}

              {!data && !error && !loading ? (
                <p className="mt-6 text-center text-sm text-slate-500">
                  Bir tarih seçip “Bülteni Getir” ile önizleyin, ardından “PDF İndir”e basın.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
