export const initErrorTracking = () => {
  if (typeof window === 'undefined') return;

  let lastErrorSignature = '';
  let lastErrorAt = 0;
  const DUPLICATE_WINDOW_MS = 2000;

  const logError = (type, errorDetails) => {
    try {
      const signature = JSON.stringify({
        type,
        message: errorDetails?.message || errorDetails?.reason || '',
        filename: errorDetails?.filename || '',
        lineno: errorDetails?.lineno || '',
        colno: errorDetails?.colno || ''
      });
      const now = Date.now();

      if (signature === lastErrorSignature && now - lastErrorAt < DUPLICATE_WINDOW_MS) {
        return;
      }

      lastErrorSignature = signature;
      lastErrorAt = now;

      const errors = JSON.parse(localStorage.getItem('app_errors') || '[]');
      errors.push({
        type,
        details: errorDetails,
        url: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString()
      });
      if (errors.length > 50) errors.shift(); // keep last 50
      localStorage.setItem('app_errors', JSON.stringify(errors));
    } catch (e) {
      // Silently fail if localStorage is unavailable
    }
  };

  window.addEventListener('error', (event) => {
    logError('Uncaught Error', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      stack: event.error?.stack
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    logError('Unhandled Promise Rejection', {
      reason: event.reason?.message || String(event.reason),
      stack: event.reason?.stack
    });
  });
};

export const getStoredErrors = () => {
  try {
    return JSON.parse(localStorage.getItem('app_errors') || '[]');
  } catch {
    return [];
  }
};
