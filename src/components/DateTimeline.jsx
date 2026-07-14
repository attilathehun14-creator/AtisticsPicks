import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Helper to reliably get YYYY-MM-DD from a date object in local time
const toLocalISOString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const DateTimeline = ({ selectedDate, onDateChange, baseDate }) => {
  const [offset, setOffset] = useState(0);

  const systemToday = new Date(baseDate);
  systemToday.setHours(0, 0, 0, 0);

  const windowStart = new Date(systemToday);
  windowStart.setDate(systemToday.getDate() + offset);

  // Create 3 tabs starting from windowStart
  const dates = Array.from({ length: 3 }, (_, i) => {
    const date = new Date(windowStart);
    date.setDate(windowStart.getDate() + i);
    return date;
  });

  const formatDate = (dateToCheck) => {
    const checkTime = new Date(dateToCheck).setHours(0, 0, 0, 0);
    const todayTime = new Date(systemToday).setHours(0, 0, 0, 0);
    const diff = Math.round((checkTime - todayTime) / 86400000);

    if (diff === 0) return 'Bugün';
    if (diff === 1) return 'Yarın';
    if (diff === -1) return 'Dün';
    return dateToCheck.toLocaleDateString('tr-TR', { weekday: 'long' });
  };
  
  const formatSubDate = (date) => {
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  };

  const handleValueChange = (value) => {
    // value is YYYY-MM-DD
    const [year, month, day] = value.split('-').map(Number);
    
    // Create new date set to Noon (12:00:00) to avoid timezone offsets causing 
    // the date to shift to the previous day when converted to UTC/ISO strings 
    // during API calls.
    const newDate = new Date(year, month - 1, day, 12, 0, 0);
    
    onDateChange(newDate);
  };

  return (
    <motion.div
      className="mb-8 flex items-center gap-2"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <button
        type="button"
        onClick={() => setOffset(o => o - 1)}
        className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg bg-slate-800/50 border border-slate-700 text-slate-300 hover:bg-slate-700 transition-colors"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <Tabs
        value={toLocalISOString(selectedDate)}
        onValueChange={handleValueChange}
        className="flex-1"
      >
        <TabsList className="grid w-full grid-cols-3 bg-slate-800/50 border border-slate-700 h-auto p-1">
          {dates.map((date) => (
            <TabsTrigger
              key={toLocalISOString(date)}
              value={toLocalISOString(date)}
              className="flex flex-col items-center justify-center h-16 p-2 rounded-md transition-all duration-300 ease-in-out
                         data-[state=active]:bg-gradient-to-br data-[state=active]:from-blue-500 data-[state=active]:to-purple-600
                         data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-purple-500/20
                         text-slate-300 hover:bg-slate-700/50"
            >
              <span className="text-sm sm:text-base font-bold tracking-wide">{formatDate(date)}</span>
              <span className="text-xs sm:text-sm opacity-80">{formatSubDate(date)}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <button
        type="button"
        onClick={() => setOffset(o => o + 1)}
        className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg bg-slate-800/50 border border-slate-700 text-slate-300 hover:bg-slate-700 transition-colors"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </motion.div>
  );
};

export default DateTimeline;