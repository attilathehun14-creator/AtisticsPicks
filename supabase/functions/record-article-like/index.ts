import { buildCorsHeaders } from './cors.ts';

async function sha256(input: string) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function getClientIp(req: Request) {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  return null;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const articleId = Number(body?.articleId);

    if (!Number.isFinite(articleId)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid article id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const directIp = getClientIp(req);
    const userAgent = req.headers.get('user-agent')?.trim() || 'unknown-agent';
    const acceptLanguage = req.headers.get('accept-language')?.trim() || 'unknown-lang';
    const origin = req.headers.get('origin')?.trim() || 'unknown-origin';
    const fallbackFingerprint = `anon:${await sha256(`${origin}|${userAgent}|${acceptLanguage}`)}`;
    const ipAddress = directIp || fallbackFingerprint;

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.47.10');

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabase.rpc('record_article_like', {
      p_article_id: articleId,
      p_ip_address: ipAddress,
    });

    if (error) {
      return new Response(JSON.stringify({ success: false, error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const result = Array.isArray(data) ? data[0] : data;

    return new Response(JSON.stringify({
      success: true,
      likesCount: result?.likes_count ?? 0,
      inserted: result?.inserted ?? false,
    }), {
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
