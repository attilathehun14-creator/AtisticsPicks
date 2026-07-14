export const validateEnv = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const missing = [];

  if (!url || url === 'https://placeholder.supabase.co') {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!key || key === 'placeholder') {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missing.length > 0) {
    console.error(`[Env Validation] Eksik ortam değişkenleri: ${missing.join(', ')}`);
    return { isValid: false, missing };
  }

  return { isValid: true, missing: [] };
};