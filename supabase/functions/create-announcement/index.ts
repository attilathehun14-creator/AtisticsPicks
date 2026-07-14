
import { buildCorsHeaders } from './cors.ts';

// Rate limiting store
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Rate limit configuration
const RATE_LIMIT_MAX_REQUESTS = 100;
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute

// Clean up old rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 300000); // Clean every 5 minutes

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Extract authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.47.10');

    // Caller client — verify identity via JWT (anon key respects RLS)
    const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await callerClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Service-role client for privileged DB operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Admin check via profiles_private (authoritative role source)
    // The user has already been verified via JWT above; use service role here so
    // this authorization check is not blocked by table RLS policies.
    const { data: priv, error: privError } = await supabase
      .from('profiles_private')
      .select('role')
      .eq('id', user.id)
      .single();

    if (privError || !['admin', 'moderator'].includes(priv?.role || '')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Forbidden: Admin or moderator access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;

    // Rate limiting check (per admin user)
    const rateLimitKey = userId;
    const now = Date.now();
    const userRateLimit = rateLimitStore.get(rateLimitKey);

    if (userRateLimit) {
      if (now < userRateLimit.resetTime) {
        if (userRateLimit.count >= RATE_LIMIT_MAX_REQUESTS) {
          return new Response(
            JSON.stringify({ 
              success: false, 
              error: 'Rate limit exceeded: Maximum 100 create requests per minute' 
            }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        userRateLimit.count++;
      } else {
        rateLimitStore.set(rateLimitKey, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
      }
    } else {
      rateLimitStore.set(rateLimitKey, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    }

    // Parse request body
    const body = await req.json();
    const { title, content } = body;

    // Validate required parameters
    if (!title || !content) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Bad request: Missing required parameters (title, content)' 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Call the secure RPC function
    const { data, error } = await supabase.rpc('create_announcement', {
      p_title: title,
      p_content: content,
      p_admin_id: userId,
    });

    if (error) {
      console.error('[create-announcement] RPC error:', error);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Database error: ${error.message}` 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse RPC response
    const result = data?.[0];
    
    if (!result) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Create operation failed: No result' 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { success, message, announcement_id, created_at, error: rpcError } = result;

    if (!success) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: message || rpcError || 'Create failed'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Return success response
    return new Response(
      JSON.stringify({
        success: true,
        message,
        announcementId: announcement_id,
        createdAt: created_at,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[create-announcement] Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: 'Internal server error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
