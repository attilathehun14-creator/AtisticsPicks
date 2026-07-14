import { useEffect, useMemo, useState } from 'react';

// Kombine/Roll için "maç başladıktan sonra unlock'a izin verme" kuralı.
// startTime ('HH:MM' veya 'HH:MM:SS') ve date ('YYYY-MM-DD') Türkiye yerel
// saati varsayılır (UTC+3) — admin maç saatlerini bu zaman diliminde girer.
// 1 dakikalık grace window: kickoff + 60s'den sonra unlock blocked.
//
// State 30 saniyede bir yenilenir; user kart açıkken kickoff gerçekleştiğinde
// 30s içinde UI lock'a düşer.
export function useUnlockKickoffGate(startTime, date) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const kickoffMs = useMemo(() => {
    if (!startTime || !date) return null;
    // Date.parse anlar `YYYY-MM-DDTHH:MM:SS+03:00`. Türkiye yerel saati
    // explicit offset ile parse edilir; user'ın browser TZ'i ne olursa olsun
    // her cihazda aynı epoch ms döner.
    const iso = `${date}T${String(startTime).slice(0, 8)}+03:00`;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : null;
  }, [startTime, date]);

  return {
    unlockBlocked: kickoffMs != null && nowMs > kickoffMs + 60_000,
    kickoffMs,
  };
}
