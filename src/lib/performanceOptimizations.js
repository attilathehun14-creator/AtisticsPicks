export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

const requestCache = new Map();
const inFlightRequests = new Map();

// Deduplicated and cached fetch
export const fetchWithCache = async (cacheKey, fetcher, ttl = 60000) => {
  if (requestCache.has(cacheKey)) {
    const cached = requestCache.get(cacheKey);
    if (Date.now() - cached.timestamp < ttl) {
      return cached.data;
    }
    requestCache.delete(cacheKey);
  }

  // Deduplication: if a request for this key is already in progress, return its promise
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const requestPromise = (async () => {
    try {
      const data = await fetcher();
      requestCache.set(cacheKey, { data, timestamp: Date.now() });
      return data;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
};

// Clear specific or all cache
export const clearCache = (cacheKey = null) => {
  if (cacheKey) {
    requestCache.delete(cacheKey);
  } else {
    requestCache.clear();
  }
};

export const getOptimizedImageUrl = (url, width = 800) => {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('supabase')) {
      parsed.searchParams.set('width', String(width));
      parsed.searchParams.set('quality', '80');
      return parsed.toString();
    }
    return url;
  } catch {
    return url;
  }
};
