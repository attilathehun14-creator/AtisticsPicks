export const fetchWithTimeout = async (request, timeoutMs = 30000) => {
  let timeoutHandle;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error('TIMEOUT_ERROR'));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([request, timeoutPromise]);
    clearTimeout(timeoutHandle);
    return result || { data: null, error: null };
  } catch (error) {
    clearTimeout(timeoutHandle);
    
    // Distinguish between timeout and other network errors
    const isTimeout = error?.message === 'TIMEOUT_ERROR';
    const errorMessage = isTimeout 
      ? 'Bağlantı zaman aşımına uğradı, lütfen sayfayı yenileyin.' 
      : 'Veri yüklenemedi. Ağ bağlantınızı kontrol edin.';

    // Silent fail pattern: return an error object instead of throwing
    return { 
      data: null, 
      error: { 
        message: errorMessage,
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        details: error?.message 
      } 
    };
  }
};