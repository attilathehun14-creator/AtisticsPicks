
        import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
        import { buildCorsHeaders } from './cors.ts';

        // Cost of chat access in tickets
        const CHAT_ACCESS_COST = 5;

        Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
          // Handle CORS preflight requests
          if (req.method === 'OPTIONS') {
            return new Response('ok', { headers: corsHeaders });
          }

          try {
            // Verify caller identity
            const authHeader = req.headers.get('Authorization');
            if (!authHeader) {
              return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401,
              });
            }

            const callerClient = createClient(
              Deno.env.get('SUPABASE_URL') ?? '',
              Deno.env.get('SUPABASE_ANON_KEY') ?? '',
              { global: { headers: { Authorization: authHeader } } }
            );
            const { data: { user }, error: authError } = await callerClient.auth.getUser();
            if (authError || !user) {
              return new Response(JSON.stringify({ error: 'Unauthorized' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401,
              });
            }

            const { userId } = await req.json();
            if (!userId) {
              return new Response(JSON.stringify({ error: 'User ID is required' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
              });
            }

            // Only allow purchasing for own account
            if (userId !== user.id) {
              return new Response(JSON.stringify({ error: 'Forbidden' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403,
              });
            }
            
            // Create a Supabase client with the Service Role Key
            const supabaseAdmin = createClient(
              Deno.env.get('SUPABASE_URL') ?? '',
              Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
            );

            // Rate limit: 5 purchase attempts per user per minute.
            const { data: rlAllowed, error: rlError } = await supabaseAdmin.rpc('check_rate_limit', {
              p_bucket_key: `purchase-chat-access:${user.id}`,
              p_window_seconds: 60,
              p_max_hits: 5,
            });
            if (!rlError && rlAllowed === false) {
              return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
                status: 429,
                headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': '60' },
              });
            }

            // Use a database transaction to ensure atomicity
            const { data, error } = await supabaseAdmin.rpc('purchase_vip_chat_access', {
              p_user_id: userId,
              p_cost: CHAT_ACCESS_COST,
            });

            if (error) {
              console.error('RPC Error:', error.message);
               // Check for specific error message from the function
              if (error.message.includes('Insufficient tickets')) {
                return new Response(JSON.stringify({ error: 'Insufficient tickets' }), {
                  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                  status: 400,
                });
              }
              throw error;
            }

            return new Response(JSON.stringify({ success: true, message: 'Chat access granted.', data }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 200,
            });

          } catch (error) {
            console.error('Function Error:', error.message);
            return new Response(JSON.stringify({ error: error.message }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 500,
            });
          }
        });
      