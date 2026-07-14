import React, { useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Crown, Check, X, Hourglass, Clock } from 'lucide-react';

export const MatchCardWrapper = ({
    children,
    result_status,
    is_signature_match,
    is_live,
    live_minute_label,
    mobileStatusTitle,
    desktopStatusTitle,
    desktop_match_time,
    desktop_category_label,
    desktop_category_icon,
    desktop_category_class,
    desktop_is_free,
    className
}) => {
    const won = result_status === 'Kazandı' || result_status === 'Won';
    const lost = result_status === 'Kaybetti' || result_status === 'Lost';
    const live = !!is_live && !won && !lost;
    const pending = !won && !lost && !live;

    const cardRef = useRef(null);

    const handleMouseMove = useCallback((e) => {
        const el = cardRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty('--mouse-x', `${x}%`);
        el.style.setProperty('--mouse-y', `${y}%`);
    }, []);

    const handleMouseLeave = useCallback(() => {
        const el = cardRef.current;
        if (!el) return;
        el.style.setProperty('--mouse-x', '50%');
        el.style.setProperty('--mouse-y', '50%');
    }, []);

    const depthShadow = is_signature_match
        ? '0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.4), 0 12px 28px rgba(234,179,8,0.18)'
        : won
        ? '0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.4), 0 12px 28px rgba(34,197,94,0.22)'
        : lost
        ? '0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.4), 0 12px 28px rgba(239,68,68,0.20)'
        : live
        ? '0 1px 2px rgba(0,0,0,0.5), 0 4px 14px rgba(0,0,0,0.45), 0 14px 32px rgba(59,130,246,0.28)'
        : '0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.35), 0 10px 24px rgba(0,0,0,0.25)';

    return (
        <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
                transition: 'box-shadow 0.3s ease',
                boxShadow: depthShadow,
                ['--mouse-x']: '50%',
                ['--mouse-y']: '50%',
            }}
            className={cn(
                "relative flex flex-col rounded-xl overflow-hidden mb-4",
                is_signature_match ? "border-2 border-yellow-400" :
                won ? "border-2 border-green-500 bg-green-900/10" :
                lost ? "border-2 border-red-500 bg-red-900/10" :
                live ? "border-2 border-blue-500/60 bg-blue-950/10" :
                "border border-slate-700/80 bg-slate-900/40",
                live && "live-pulse-glow",
                className
            )}>
            {/* Mouse-tracking spotlight overlay */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-70 mix-blend-soft-light transition-opacity duration-200"
                style={{
                    background: 'radial-gradient(circle 280px at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255,255,255,0.18), transparent 60%)',
                }}
            />
            {/* Glass top highlight */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24"
                style={{
                    background: 'linear-gradient(to bottom, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 40%, transparent 100%)',
                }}
            />
            {/* Subtle bottom shadow gradient for depth */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20"
                style={{
                    background: 'linear-gradient(to top, rgba(0,0,0,0.25) 0%, transparent 100%)',
                }}
            />
            {/* Top Status Bar */}
            <div className={cn(
                "relative z-20 px-4 py-3 border-b backdrop-blur-sm",
                "flex items-center justify-between gap-4 md:grid md:grid-cols-3",
                is_signature_match ? "border-yellow-400/40 bg-yellow-500/15" :
                won ? "border-green-500/40 bg-green-500/15" :
                lost ? "border-red-500/40 bg-red-500/15" :
                live ? "border-blue-500/40 bg-blue-500/10" :
                "border-slate-700/80 bg-slate-800/60"
            )}>
                {/* Mobile-only legacy layout (status text + signature badge stays on the left as before) */}
                <div className="md:hidden relative flex w-full min-w-0 flex-col gap-1">
                    <div className="flex w-full min-w-0 items-center justify-between gap-2">
                        {is_signature_match && (
                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-yellow-400 uppercase tracking-widest bg-yellow-400/10 px-2.5 py-1 rounded-md border border-yellow-400/20 shadow-sm">
                                <Crown className="w-3.5 h-3.5" /> İmza Maçı
                            </span>
                        )}
                        <span className={cn(
                            "shrink-0 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5",
                            won ? "text-green-400 drop-shadow-md" :
                            lost ? "text-red-400" :
                            live ? "text-blue-400" :
                            "text-amber-500"
                        )}>
                            {won && <Check className="w-4 h-4" />}
                            {lost && (
                                <motion.span
                                    className="flex items-center"
                                    animate={{ scale: [1, 1.12, 1], opacity: [0.8, 1, 0.8] }}
                                    transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                                >
                                    <X className="w-4 h-4" />
                                </motion.span>
                            )}
                            {live && (
                                <span className="relative flex h-2.5 w-2.5">
                                    <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping"></span>
                                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500"></span>
                                </span>
                            )}
                            {pending && <Hourglass className="w-4 h-4 animate-pulse" />}
                        </span>
                    </div>
                    {mobileStatusTitle ? (
                        <span className="block w-full truncate whitespace-nowrap text-center text-[8.9px] font-bold uppercase tracking-[0.01em] text-white">
                            {mobileStatusTitle}
                        </span>
                    ) : null}
                </div>

                {/* Desktop LEFT column: signature badge + status chip */}
                <div className="hidden md:flex items-center gap-2 justify-self-start">
                    {is_signature_match && (
                        <span className="flex items-center gap-1.5 text-xs font-bold text-yellow-400 uppercase tracking-widest bg-yellow-400/10 px-2.5 py-1 h-7 rounded border border-yellow-400/20 shadow-sm">
                            <Crown className="w-3.5 h-3.5" /> İmza Maçı
                        </span>
                    )}

                    {/* Status chip (Bekleniyor / Kazandı / Kaybetti / Canlı 62') */}
                    <span className={cn(
                        "flex items-center gap-1.5 text-[12.5px] leading-none font-bold uppercase tracking-wider px-2.5 py-1 h-7 rounded border shadow-sm",
                        won ? "text-green-300 bg-green-500/15 border-green-500/30" :
                        lost ? "text-red-300 bg-red-500/15 border-red-500/30" :
                        live ? "text-blue-300 bg-blue-500/15 border-blue-500/40" :
                        "text-amber-300 bg-amber-500/10 border-amber-500/30"
                    )}>
                        {won && <Check className="w-3.5 h-3.5" />}
                        {lost && (
                            <motion.span
                                className="flex items-center"
                                animate={{ scale: [1, 1.12, 1], opacity: [0.8, 1, 0.8] }}
                                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                            >
                                <X className="w-3.5 h-3.5" />
                            </motion.span>
                        )}
                        {live && (
                            <span className="relative flex h-2.5 w-2.5">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping"></span>
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500"></span>
                            </span>
                        )}
                        {pending && <Hourglass className="w-3.5 h-3.5 animate-pulse" />}
                        {won ? "Kazandı" :
                         lost ? "Kaybetti" :
                         live ? (live_minute_label ? `Canlı ${live_minute_label}` : 'Canlı') :
                         "Bekleniyor"}
                    </span>
                </div>

                {/* Desktop CENTER column: time + category chips */}
                <div className="hidden md:flex items-center gap-2 justify-self-center">
                    {desktop_match_time && (
                        <div className="px-2.5 py-1 h-7 rounded bg-slate-800/50 border border-slate-700/50 text-slate-100 font-mono text-[15px] leading-none font-bold flex items-center gap-1.5 shadow-sm">
                            <Clock className={cn("w-3.5 h-3.5", desktop_is_free ? "text-[#FF8C00]" : "text-blue-300")} />
                            {desktop_match_time}
                        </div>
                    )}
                    {desktop_category_label && (
                        <div className={cn(desktop_category_class, "h-7 whitespace-nowrap text-[9px] tracking-wider")}>
                            {desktop_category_icon}
                            {desktop_category_label}
                        </div>
                    )}
                </div>

                {/* Desktop RIGHT column: title — `min-w-0` on the cell so a
                    long title actually truncates with ellipsis instead of
                    expanding the column and shoving the centre badges. */}
                <div className="hidden md:flex items-center justify-self-end min-w-0 w-full justify-end">
                    {desktopStatusTitle ? (
                        <span className="min-w-0 truncate whitespace-nowrap text-right text-[0.85rem] font-bold uppercase tracking-[0.01em] text-white" title={desktopStatusTitle}>
                            {desktopStatusTitle}
                        </span>
                    ) : null}
                </div>
            </div>

            {/* Content Area */}
            <div className="relative z-20 w-full h-full">
                {children}
            </div>
        </div>
    );
};

export default MatchCardWrapper;
