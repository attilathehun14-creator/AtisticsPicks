import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';
import './i18n';
import { initPerformanceMonitoring } from './lib/performanceMonitoring';
import { initErrorTracking } from './lib/errorTracking';

initPerformanceMonitoring();
initErrorTracking();

// Suppress noisy logs in production, but keep warn/error so real failures
// surface in the browser console and in error tracking.
if (import.meta.env.PROD) {
  console.log = () => {};
  console.debug = () => {};
}

// Service Worker temizliği — mevcut kullanıcılarda kayıtlı SW'yi kaldırır.
// Yeni kayıt YAPMAYIZ (SW agresif cache yüzünden deploy sonrası eski bundle servis
// edilmesi sorun yarattı). public/service-worker.js artık self-unregister yapan
// geçici bir cleanup script. Bir-iki hafta sonra dosya tamamen silinebilir.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((reg) => { reg.unregister().catch(() => {}); });
  }).catch(() => {});
  if (window.caches) {
    caches.keys().then((names) => names.forEach((name) => caches.delete(name).catch(() => {}))).catch(() => {});
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
    </BrowserRouter>
  </>,
);