import { buildCorsHeaders } from './cors.ts';

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.47.10');

    const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await callerClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const pollId = Number(body?.pollId);
    const optionId = Number(body?.optionId);

    if (!Number.isFinite(pollId) || !Number.isFinite(optionId)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid parameters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Rate limit: 10 vote attempts per user per minute.
    const { data: rlAllowed, error: rlError } = await supabase.rpc('check_rate_limit', {
      p_bucket_key: `submit-poll-vote:${user.id}`,
      p_window_seconds: 60,
      p_max_hits: 10,
    });
    if (!rlError && rlAllowed === false) {
      return new Response(JSON.stringify({ success: false, error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': '60' },
      });
    }

    const { data: poll, error: pollError } = await supabase
      .from('polls')
      .select('id, is_active')
      .eq('id', pollId)
      .maybeSingle();

    if (pollError) {
      throw pollError;
    }

    if (!poll?.is_active) {
      return new Response(JSON.stringify({ success: false, error: 'Active poll not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: option, error: optionError } = await supabase
      .from('poll_options')
      .select('id, poll_id, votes')
      .eq('id', optionId)
      .eq('poll_id', pollId)
      .maybeSingle();

    if (optionError) {
      throw optionError;
    }

    if (!option) {
      return new Response(JSON.stringify({ success: false, error: 'Poll option not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: existingVote, error: existingVoteError } = await supabase
      .from('poll_votes')
      .select('id')
      .eq('poll_id', pollId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingVoteError) {
      throw existingVoteError;
    }

    if (existingVote) {
      return new Response(JSON.stringify({ success: false, error: 'User has already voted in this poll' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: insertVoteError } = await supabase
      .from('poll_votes')
      .insert({
        poll_id: pollId,
        poll_option_id: optionId,
        user_id: user.id,
      });

    if (insertVoteError) {
      throw insertVoteError;
    }

    const { error: updateOptionError } = await supabase
      .from('poll_options')
      .update({ votes: Number(option.votes || 0) + 1 })
      .eq('id', optionId)
      .eq('poll_id', pollId);

    if (updateOptionError) {
      throw updateOptionError;
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return new Response(JSON.stringify({ success: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
