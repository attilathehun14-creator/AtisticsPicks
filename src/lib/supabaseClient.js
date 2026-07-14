import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('CRITICAL: Missing Supabase environment variables. Please check your .env file.');
}

let clientInstance;

try {
  clientInstance = createClient(
    supabaseUrl || 'https://placeholder.supabase.co', 
    supabaseAnonKey || 'placeholder', 
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: { 'x-application-name': 'web-app' },
      },
      db: {
        schema: 'public',
      },
    }
  );
} catch (error) {
  console.error("Supabase client initialization failed:", error);
  // Provide a dummy object to prevent immediate app crashes if initialization fails
  clientInstance = {
    from: () => ({ select: () => ({ eq: () => ({ single: () => ({ data: null, error: error }) }) }) }),
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) }
  };
}

export const supabase = clientInstance;

export const checkSupabaseConnection = async () => {
  try {
    const start = performance.now();
    
    // Create a promise for the db check
    const dbCheckPromise = supabase.from('profiles').select('id', { count: 'exact', head: true });
    
    // Add a strict 5 second timeout to the connection check
    let timeoutHandle;
    const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error('Connection check timed out')), 5000);
    });

    const { error } = await Promise.race([dbCheckPromise, timeoutPromise]);
    clearTimeout(timeoutHandle);
        
    const end = performance.now();
    
    if (error && error.code !== 'PGRST116') {
       console.error('Supabase connection failed:', error);
       return { success: false, error, latency: end - start };
    }
    
    return { success: true, latency: end - start };
  } catch (err) {
    console.error('Supabase connection exception:', err);
    return { success: false, error: err };
  }
};