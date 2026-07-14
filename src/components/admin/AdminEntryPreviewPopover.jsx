import React, { useState } from 'react';
import { CalendarDays, ChevronDown, Clock } from 'lucide-react';
import { formatHHmm as formatTime } from '@/lib/timeFormatters';

const formatDisplayDate = (dateString) => {
  if (!dateString) return '-';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
};

const formatOdd = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  const parsed = Number.parseFloat(String(value).replace(/[+\-\s]/g, ''));
  return Number.isNaN(parsed) ? '-' : parsed.toFixed(2);
};

const formatStatus = (status) => status || 'Bekleniyor';

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-sm text-right font-medium text-slate-100">{value}</span>
    </div>
  );
}

function AnalysisDropdown({ text }) {
  const [open, setOpen] = useState(false);

  if (!text) return null;

  return (
    <div className="border-t border-slate-800 pt-2">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between py-1 text-left"
      >
        <span className="text-xs text-slate-500">Yorum</span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? <p className="pt-1.5 text-xs leading-5 text-slate-300">{text}</p> : null}
    </div>
  );
}

function Header({ title, status, metaLine }) {
  return (
    <div className="border-b border-slate-800 pb-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[15px] font-medium leading-tight text-white">{title}</div>
          <div className="mt-1 text-xs text-slate-500">{status}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">{metaLine}</div>
        </div>
      </div>
    </div>
  );
}

function DailyMatchPreview({ entry }) {
  return (
    <div className="w-[300px] max-w-[calc(100vw-3rem)] rounded-lg border border-slate-800 bg-slate-950 p-3 shadow-lg shadow-black/15">
      <Header
        title={`${entry.home_team} - ${entry.away_team}`}
        status={formatStatus(entry.result_status)}
        metaLine={
          <>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
              {entry.match_date || '-'}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {formatTime(entry.match_time)}
            </span>
            <span>•</span>
            <span>{entry.required_tickets ?? 0} ticket</span>
          </>
        }
      />

      <div className="pt-2">
        <DetailRow label="Kategori" value={entry.category || '-'} />
        <DetailRow label="Oran" value={formatOdd(entry.base_odd)} />
        <DetailRow label="Güven" value={`${entry.confidence || 0}%`} />
        <DetailRow label="Tahmin" value={entry.prediction || '-'} />
      </div>

      <AnalysisDropdown text={entry.analysis} />
    </div>
  );
}

function TicketStylePreview({ entry, typeLabel }) {
  const displayDate = entry.display_date || entry.kombine_date || entry.roll_date;
  const childMatches = entry.matches || [];

  return (
    <div className="w-[320px] max-w-[calc(100vw-3rem)] rounded-lg border border-slate-800 bg-slate-950 p-3 shadow-lg shadow-black/15">
      <Header
        title={entry.title || typeLabel}
        status={formatStatus(entry.result_status)}
        metaLine={
          <>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
              {formatDisplayDate(displayDate)}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {formatTime(entry.start_time)}
            </span>
            <span>•</span>
            <span>{entry.required_tickets ?? 0} ticket</span>
          </>
        }
      />

      <div className="pt-2">
        <DetailRow label="Kategori" value={entry.category || typeLabel} />
        <DetailRow label="İddaa" value={formatOdd(entry.total_odd_iddaa)} />
        <DetailRow label="Yurt dışı" value={formatOdd(entry.total_odd_abroad)} />
        <DetailRow label="Güven" value={`${entry.confidence || 0}%`} />
      </div>

      <div className="border-t border-slate-800 pt-2">
        <div className="pb-1 text-xs text-slate-500">İçerik</div>
        {childMatches.length > 0 ? (
          <div className="space-y-1 text-sm text-slate-200">
            {childMatches.map((matchItem, index) => (
              <div key={matchItem.id || `${entry.id}_${index}`} className="flex items-start justify-between gap-3">
                <span className="min-w-0 truncate">
                  {(matchItem.home_team || matchItem.homeTeam) || 'Ev Sahibi'} - {(matchItem.away_team || matchItem.awayTeam) || 'Deplasman'}
                </span>
                <span className="shrink-0 text-xs text-slate-500">{formatTime(matchItem.match_time || matchItem.matchTime)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500">Alt maç verisi bulunamadı.</div>
        )}
      </div>
    </div>
  );
}

export default function AdminEntryPreviewPopover({ entry }) {
  const entryType = entry?.entry_type || 'daily_match';

  if (!entry) return null;
  if (entryType === 'daily_match') return <DailyMatchPreview entry={entry} />;
  if (entryType === 'gunun_kombinesi') return <TicketStylePreview entry={entry} typeLabel="Kombine" />;
  return <TicketStylePreview entry={entry} typeLabel="Roll" />;
}
