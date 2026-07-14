import React from 'react';
import { ShieldAlert, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const InsufficientBalanceUI = ({ requiredTickets, currentBalance }) => {
  return (
    <div className="flex flex-col items-center justify-center p-5 mt-2 w-full bg-red-950/20 rounded-xl border border-red-500/30">
        <ShieldAlert className="h-6 w-6 text-red-400 mb-2" />
        <span className="text-sm font-bold tracking-wider text-red-400 uppercase mb-3">Bakiyeniz Yetersiz</span>
        
        <div className="flex flex-wrap items-center justify-center gap-3 mb-4 text-xs font-semibold">
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/80 rounded-md border border-slate-700/50 text-amber-500">
             <Ticket className="w-3.5 h-3.5" /> {requiredTickets} Ticket Gerekli
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/80 rounded-md border border-slate-700/50 text-slate-400">
             Mevcut: {currentBalance || 0} Ticket
          </span>
        </div>
        
        <Button 
          asChild
          className="w-full sm:w-auto h-9 px-6 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg"
        >
          <a href="https://atisticspicks.com/ticket-paketleri" target="_blank" rel="noopener noreferrer">
            <Ticket className="w-3.5 h-3.5 mr-1.5" /> TİCKET AL
          </a>
        </Button>
    </div>
  );
};