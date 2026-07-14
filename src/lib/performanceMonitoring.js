export const getStoredMetrics = () => {
  try {
    const data = localStorage.getItem('perf_metrics');
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

let metricBuffer = [];
let flushTimer = null;
let clsSessionValue = 0;

const flushMetrics = () => {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }

  if (metricBuffer.length === 0) return;

  try {
    const metrics = getStoredMetrics();
    metrics.push(...metricBuffer);
    metricBuffer = [];
    localStorage.setItem('perf_metrics', JSON.stringify(metrics.slice(-100)));
  } catch (e) {
    metricBuffer = [];
    console.error('Failed to save metric', e);
  }
};

const scheduleMetricFlush = () => {
  if (flushTimer) return;

  const run = () => {
    flushTimer = null;
    flushMetrics();
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    flushTimer = window.setTimeout(() => {
      window.requestIdleCallback(run, { timeout: 1000 });
    }, 250);
    return;
  }

  flushTimer = setTimeout(run, 250);
};

const saveMetric = (metric) => {
  try {
    metricBuffer.push({ ...metric, timestamp: new Date().toISOString() });
    scheduleMetricFlush();
  } catch (e) {
    console.error('Failed to save metric', e);
  }
};

export const initPerformanceMonitoring = () => {
  if (typeof window === 'undefined' || !window.PerformanceObserver) return;

  try {
    // Largest Contentful Paint (LCP)
    new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        saveMetric({ name: 'LCP', value: entry.startTime });
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });

    // First Input Delay (FID) / Time to Interactive approximation
    new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        saveMetric({ name: 'FID', value: entry.processingStart - entry.startTime });
      }
    }).observe({ type: 'first-input', buffered: true });

    // Cumulative Layout Shift (CLS) — only if supported
    if (PerformanceObserver.supportedEntryTypes?.includes('layout-shift')) {
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          if (!entry.hadRecentInput) clsSessionValue += entry.value;
        }
        saveMetric({ name: 'CLS', value: clsSessionValue });
      }).observe({ type: 'layout-shift', buffered: true });
    }

    // Initial Load Time
    window.addEventListener('load', () => {
      setTimeout(() => {
        const navEntry = performance.getEntriesByType('navigation')[0];
        if (navEntry) {
          saveMetric({ name: 'LoadTime', value: navEntry.loadEventEnd - navEntry.startTime });
        }
        flushMetrics();
      }, 0);
    });

  } catch (e) {
    console.error('PerformanceObserver setup failed:', e);
  }
};
