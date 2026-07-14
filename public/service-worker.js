// SELF-UNREGISTERING SERVICE WORKER
// Önceki sürüm `stale-while-revalidate` ile /index.html cache'liyordu — yeni deploy
// sonrası eski bundle servis ediliyor + Chrome'da kararsızlık. SW tamamen kaldırılıyor.
// Mevcut kullanıcı bir kez sayfa yüklediğinde bu SW devralır, tüm cache'leri siler,
// kendini kaldırır. Sonraki yüklemelerde SW olmadan çalışır.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      // 1) Tüm cache'leri sil
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((name) => caches.delete(name)));
    } catch (_) { /* ignore */ }
    try {
      // 2) Kendi registration'ını kaldır
      await self.registration.unregister();
    } catch (_) { /* ignore */ }
    try {
      // 3) Açık tüm tab'lara fresh reload zorla — yeni bundle yüklensin
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        try { client.navigate(client.url); } catch (_) { /* some browsers block */ }
      }
    } catch (_) { /* ignore */ }
  })());
});

// Fetch handler yok — tüm istekler ağ üstünden geçer (bypass).
