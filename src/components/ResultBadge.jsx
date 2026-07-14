import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, AlertCircle, Hourglass, AlertTriangle, MinusCircle, PlayCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export const ResultBadge = ({ status, type = 'default', className }) => {
  if (!status) return null;

  const normalizedStatus = status.toLowerCase();
  const isWon = normalizedStatus === 'kazandı' || normalizedStatus === 'won';
  const isLost = normalizedStatus === 'kaybetti' || normalizedStatus === 'lost';
  const isPartial = normalizedStatus === 'kısmi kazandı' || normalizedStatus === 'kısmı kazandı' || normalizedStatus === 'partial win';
  const isOngoing = normalizedStatus === 'devam ediyor' || normalizedStatus === 'ongoing';
  const isPending = normalizedStatus === 'bekleniyor' || normalizedStatus === 'pending' || (!isWon && !isLost && !isPartial && !isOngoing && !normalizedStatus.includes('iptal') && !normalizedStatus.includes('ertelendi'));
  const isCanceled = normalizedStatus === 'iptal edildi' || normalizedStatus === 'ertelendi' || normalizedStatus === 'canceled';

  const isSignature = type === 'signature' || type === 'imza_maci';

  let Icon = AlertCircle;
  let iconClass = '';
  let containerClass = "bg-slate-800 text-slate-300 border-slate-700"; // Default

  if (isSignature) {
      containerClass = "bg-yellow-400 text-black border-yellow-500/50";
      if (isWon) {
          Icon = CheckCircle2;
          containerClass = "badge-won-neon border-2";
          iconClass = ""; // Handled by CSS class styling
      }
      else if (isLost) { Icon = XCircle; iconClass = "text-black"; }
      else if (isPartial) { Icon = MinusCircle; iconClass = "text-black"; }
      else if (isOngoing) { Icon = PlayCircle; iconClass = "text-black"; }
      else if (isPending) { Icon = Hourglass; iconClass = "text-black"; }
      else if (isCanceled) { Icon = AlertTriangle; iconClass = "text-black"; }
      
  } else {
      if (isWon) {
        Icon = CheckCircle2;
        iconClass = ""; // Handled by CSS class styling
        containerClass = "badge-won-neon border-2";
      } else if (isLost) {
        Icon = XCircle;
        iconClass = "text-red-600 dark:text-red-400";
        containerClass = "bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-400 border-red-500 shadow-red-900/20";
      } else if (isPartial) {
        Icon = MinusCircle;
        iconClass = "text-orange-600 dark:text-orange-400";
        containerClass = "bg-orange-50 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 border-orange-500 shadow-orange-900/20";
      } else if (isOngoing) {
        Icon = PlayCircle;
        iconClass = "text-blue-600 dark:text-blue-400 animate-pulse";
        containerClass = "bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 border-blue-500 shadow-blue-900/20";
      } else if (isPending) {
        Icon = Hourglass;
        iconClass = "text-amber-500";
        containerClass = "bg-slate-800 text-amber-500 border-amber-500/30 status-bekleniyor";
      } else if (isCanceled) {
        Icon = AlertTriangle;
        iconClass = "text-yellow-500";
        containerClass = "bg-slate-800 text-yellow-500 border-yellow-500/30";
      }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "relative isolate flex items-center gap-1.5 px-2.5 py-0.5 rounded-md shadow-sm transition-all duration-300 uppercase tracking-wide text-[10px] sm:text-[11px] whitespace-nowrap overflow-hidden",
        containerClass,
        !isWon && "border", // keep the standard 1px border default for others
        className
      )}
    >
      <Icon className={cn("w-3.5 h-3.5", iconClass)} />
      <span className="font-bold">{status || 'Bekleniyor'}</span>
    </motion.div>
  );
};

export default ResultBadge;
