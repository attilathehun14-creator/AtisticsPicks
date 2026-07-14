import React from 'react';

// Safe lazy loader — eliminates "module/export undefined" build & runtime crashes
// and adds stale-chunk auto-recovery: when a deploy changes chunk hashes while the
// user holds an old bundle, dynamic import() 404s; we do a one-shot reload (guarded
// against loops) so the browser pulls fresh index.html + new chunk hashes.
//
// Single source of truth — previously duplicated in App.jsx and HomePage.jsx.

const isChunkLoadError = (err) => {
  if (!err) return false;
  const message = String(err.message || err);
  return /(ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|dynamically imported module)/i.test(message);
};

const RELOAD_GUARD_KEY = '__atisticspicks_chunk_reload';

const handleChunkLoadFailure = () => {
  try {
    const already = sessionStorage.getItem(RELOAD_GUARD_KEY);
    const now = Date.now();
    if (!already || now - Number(already) > 30_000) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
      window.location.reload();
      // Return a never-resolving stub so React doesn't render the error UI during reload.
      return new Promise(() => {});
    }
  } catch { /* sessionStorage unavailable — fall through to error UI */ }
  return null;
};

export const safeLazy = (importFunc) => React.lazy(() => importFunc()
  .then(module => {
    if (module.default) return { default: module.default };
    const firstExport = Object.values(module)[0];
    if (firstExport) return { default: firstExport };
    return { default: () => <div className="p-8 text-center text-red-400 bg-slate-900 border border-red-900 rounded-xl m-4">Bileşen Yüklenemedi (Eksik İçe Aktarma)</div> };
  })
  .catch(err => {
    console.error('Dynamic import error:', err);
    if (isChunkLoadError(err)) {
      const recovery = handleChunkLoadFailure();
      if (recovery) return recovery; // never-resolving Promise → reload in progress
    }
    return { default: () => (
      <div className="p-8 text-center text-red-400 bg-slate-900 border border-red-900 rounded-xl m-4">
        Sayfa yüklenemedi.{' '}
        <button onClick={() => { try { sessionStorage.removeItem(RELOAD_GUARD_KEY); } catch {} window.location.reload(); }} className="underline hover:text-white">
          Yeniden yükle
        </button>
      </div>
    ) };
  })
);

export default safeLazy;
