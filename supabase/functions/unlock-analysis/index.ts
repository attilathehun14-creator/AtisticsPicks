import { buildCorsHeaders } from './cors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_MS = 60000;

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) rateLimitStore.delete(key);
  }
}, 300000);

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;

    // Rate limiting
    const now = Date.now();
    const userRateLimit = rateLimitStore.get(userId);
    if (userRateLimit) {
      if (now < userRateLimit.resetTime) {
        if (userRateLimit.count >= RATE_LIMIT_MAX_REQUESTS) {
          return new Response(
            JSON.stringify({ success: false, error: 'Rate limit exceeded: Maximum 10 unlock requests per minute' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        userRateLimit.count++;
      } else {
        rateLimitStore.set(userId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
      }
    } else {
      rateLimitStore.set(userId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    }

    // Only analysisId and analysisType from client — ticketCost is read from DB in RPC
    const body = await req.json();
    const { analysisId, analysisType } = body;

    if (!analysisId || !analysisType || typeof analysisId !== 'string' || typeof analysisType !== 'string') {
      return new Response(
        JSON.stringify({ success: false, error: 'Bad request: Missing or invalid analysisId / analysisType' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Kickoff cut-off for kombine + roll: maç saatinden 1 dakika sonra
    // unlock'a izin verilmez. Türkiye yerel saati (UTC+3) varsayılır —
    // admin maç saatlerini bu zaman diliminde giriyor.
    if (analysisType === 'gunun_kombinesi' || analysisType === 'whatsapp_roll') {
      const numericId = parseInt(analysisId.replace(/[^0-9]/g, ''), 10);
      if (Number.isFinite(numericId)) {
        const parentTable = analysisType === 'gunun_kombinesi'
          ? 'gunun_kombinesi'
          : 'whatsapp_special_rolls';
        const dateCol = analysisType === 'gunun_kombinesi' ? 'kombine_date' : 'roll_date';
        const displayCol = 'display_date';

        const { data: parent } = await supabase
          .from(parentTable)
          .select(`start_time, ${dateCol}, ${displayCol}`)
          .eq('id', numericId)
          .single();

        const kickoffDate = parent?.[dateCol] || parent?.[displayCol];
        const startTime = parent?.start_time;

        if (kickoffDate && startTime) {
          const kickoffMs = Date.parse(`${kickoffDate}T${startTime}+03:00`);
          if (Number.isFinite(kickoffMs) && Date.now() > kickoffMs + 60_000) {
            return new Response(
              JSON.stringify({
                success: false,
                error: 'Maç başladı, artık açılamaz.',
                code: 'MATCH_STARTED',
              }),
              { status: 410, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
      }
    }

    const { data, error } = await supabase.rpc('unlock_analysis_and_decrement_tickets_v2', {
      p_user_id: userId,
      p_analysis_id: analysisId.trim(),
      p_analysis_type: analysisType.trim(),
    });

    if (error) {
      console.error('[unlock-analysis] RPC error:', error);
      return new Response(
        JSON.stringify({ success: false, error: `Database error: ${error.message}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const result = data?.[0];
    if (!result) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unlock operation failed: No result' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { new_ticket_balance, unlocked_at, success } = result;

    if (!success) {
      return new Response(
        JSON.stringify({ success: false, error: 'Insufficient tickets', currentBalance: new_ticket_balance }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, newTicketBalance: new_ticket_balance, unlockedAt: unlocked_at }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[unlock-analysis] Unexpected error:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
