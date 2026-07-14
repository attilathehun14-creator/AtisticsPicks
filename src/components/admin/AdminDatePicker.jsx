import React, { useMemo, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.jsx';

const toDate = (value) => {
  if (!value) return undefined;
  const [year, month, day] = String(value).split('-').map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
};

const toIsoDate = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (value) => {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

export default function AdminDatePicker({
  value,
  onChange,
  className,
  required = false,
  allowClear = false,
}) {
  const [open, setOpen] = useState(false);
  const selectedDate = useMemo(() => toDate(value), [value]);
  const displayValue = useMemo(() => formatDisplayDate(value), [value]);
  const today = useMemo(() => new Date(), []);

  const handleSelect = (nextDate) => {
    if (!nextDate) return;
    onChange(toIsoDate(nextDate));
    setOpen(false);
  };

  const handleSelectToday = () => {
    onChange(toIsoDate(today));
    setOpen(false);
  };

  return (
    <>
      <div className={cn('flex items-center gap-2', className)}>
        <div className="relative flex-1">
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-blue-400" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  'admin-input flex min-h-[44px] w-full items-center pl-10 pr-3 text-left transition-colors',
                  displayValue ? 'text-white' : 'text-slate-500',
                  'cursor-pointer'
                )}
                aria-label="Tarih seç"
                aria-haspopup="dialog"
                aria-expanded={open}
              >
                {displayValue || 'Tarih seçin'}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              side="bottom"
              sideOffset={14}
              avoidCollisions={false}
              className="z-[220] w-[calc(100vw-1.5rem)] max-w-[22.5rem] border-slate-700 bg-slate-900 p-0 text-white sm:max-w-[28rem]"
            >
              <div className="border-b border-slate-800 px-3 py-2">
                <h3 className="text-lg font-bold text-white">Tarih Seç</h3>
                <p className="text-sm text-slate-400">
                  Takvimden bir gün seçin. Seçimden sonra pencere otomatik kapanır.
                </p>
              </div>
              <div className="flex justify-center px-0.5 py-1 sm:px-1 sm:py-1.5">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={handleSelect}
                  captionLayout="dropdown"
                  fromYear={2020}
                  toYear={2035}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-1 sm:p-1.5 [--cell-size:2.5rem] sm:[--cell-size:2.85rem]"
                  classNames={{
                    month_caption: 'flex h-[--cell-size] w-full items-center justify-center px-[--cell-size] text-base font-semibold text-white',
                    dropdowns: 'flex h-[--cell-size] w-full items-center justify-center gap-2 text-sm font-medium text-white',
                    dropdown_root: 'relative rounded-md border border-slate-700 bg-slate-900/90 px-2 shadow-sm shadow-black/20 transition-colors hover:border-slate-500',
                    caption_label: 'text-sm font-semibold text-white',
                    weekdays: 'mt-3 mb-2 flex',
                    weekday: 'flex-1 select-none rounded-md text-[0.82rem] font-medium text-slate-400',
                    week: 'mt-3 flex w-full',
                    outside: 'text-slate-600 opacity-30 aria-selected:text-slate-500',
                    today: 'rounded-md border border-cyan-400/70 bg-transparent font-bold text-cyan-300 underline underline-offset-4 data-[selected=true]:border-blue-400 data-[selected=true]:bg-blue-600 data-[selected=true]:text-white data-[selected=true]:no-underline',
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-800 px-2 py-1.5 sm:px-2.5">
                <div className="text-xs text-slate-400">
                  {selectedDate ? (
                    <>Seçili tarih: <span className="font-medium text-slate-200">{formatDisplayDate(value)}</span></>
                  ) : (
                    <>Henüz tarih seçilmedi</>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSelectToday}
                  className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800 hover:text-white"
                >
                  Bugüne Git
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <input
            tabIndex={-1}
            readOnly
            value={value || ''}
            required={required}
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
            aria-hidden="true"
          />
        </div>
        {allowClear && value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="Tarihi temizle"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </>
  );
}
