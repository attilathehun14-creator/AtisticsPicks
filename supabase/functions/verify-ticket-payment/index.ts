
import { buildCorsHeaders } from './cors.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.47.10";

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_SECONDS = 60;

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
        throw new Error("Server configuration error");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const authHeader = req.headers.get('Authorization');
    
    if (!authHeader) {
        return new Response(JSON.stringify({ authorized: false, message: "Missing auth header" }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
        return new Response(JSON.stringify({ authorized: false, message: "Invalid session" }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Rate limiting — DB-backed, correct across edge function instances.
    const { data: rlAllowed, error: rlError } = await supabase.rpc('check_rate_limit', {
      p_bucket_key: `verify-ticket-payment:${user.id}`,
      p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
      p_max_hits: RATE_LIMIT_MAX,
    });
    if (rlError) {
      console.error('verify-ticket-payment rate_limit_rpc_error');
    } else if (rlAllowed === false) {
      return new Response(JSON.stringify({ authorized: false, message: "Rate limit exceeded" }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(RATE_LIMIT_WINDOW_SECONDS) },
      });
    }

    const body = await req.json();
    const { ticket_id, type } = body;

    if (!ticket_id || !type) {
        return new Response(JSON.stringify({ authorized: false, message: "Missing parameters" }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const validTypes = new Set(['daily_match', 'imza_maci', 'whatsapp_roll', 'gunun_kombinesi', 'player_prediction']);
    if (typeof ticket_id !== 'string' || typeof type !== 'string' || !validTypes.has(type)) {
       return new Response(JSON.stringify({ authorized: false, message: "Invalid parameters" }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Security Check: Verify if the user has actually paid/unlocked this exact content type.
    const { data: unlockRecord, error: unlockError } = await supabase
      .from('unlocked_analyses')
      .select('id')
      .eq('user_id', user.id)
      .eq('match_id', ticket_id)
      .eq('analysis_type', type)
      .maybeSingle();

    if (unlockError || !unlockRecord) {
       // Log unauthorized access attempt
       await supabase.from('security_violations').insert({ 
           user_id: user.id, 
           violation_type: 'unauthorized_content_access', 
           details: { ticket_id, type } 
       });
       return new Response(JSON.stringify({ authorized: false, message: "Payment required" }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Fetch the actual sensitive content based on analysis type
    let content = {};
    const numericId = ticket_id.replace(/[^0-9]/g, '');

    if (type === 'daily_match' || type === 'imza_maci') {
       const { data } = await supabase.from('daily_matches').select('prediction, analysis, match_score').eq('id', numericId).single();
       content = data || {};
    } else if (type === 'whatsapp_roll') {
       const { data } = await supabase.from('whatsapp_roll_matches').select('prediction, match_time, home_team, away_team').eq('roll_id', numericId);
       content = { matches: data || [] };
    } else if (type === 'gunun_kombinesi') {
       const { data } = await supabase.from('gunun_kombinesi_matches').select('prediction, match_time, home_team, away_team').eq('kombine_id', numericId);
       content = { matches: data || [] };
    } else if (type === 'player_prediction') {
       const { data } = await supabase.from('player_predictions').select('prediction, analysis').eq('id', numericId).single();
       content = data || {};
    } else {
       return new Response(JSON.stringify({ authorized: false, message: "Invalid type" }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ authorized: true, content }), { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error("Verification error:", error);
    return new Response(JSON.stringify({ authorized: false, message: "Internal server error" }), { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
