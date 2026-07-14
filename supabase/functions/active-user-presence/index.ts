import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';
import { buildCorsHeaders } from './cors.ts';

const COUNTRY_NAMES: Record<string, string> = {
  TR: 'Türkiye',
  DE: 'Almanya',
  NL: 'Hollanda',
  BE: 'Belçika',
  FR: 'Fransa',
  IT: 'İtalya',
  ES: 'İspanya',
  GB: 'Birleşik Krallık',
  US: 'ABD',
  AT: 'Avusturya',
  CH: 'İsviçre',
};

function firstHeader(req: Request, keys: string[]) {
  for (const key of keys) {
    const value = req.headers.get(key);
    if (value) return value;
  }
  return null;
}

function maskIp(rawIp: string | null) {
  if (!rawIp) return null;
  const first = rawIp.split(',')[0]?.trim();
  if (!first) return null;

  if (first.includes('.')) {
    const parts = first.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
  }

  if (first.includes(':')) {
    const parts = first.split(':');
    if (parts.length >= 4) return `${parts.slice(0, 4).join(':')}:*`;
  }

  return 'masked';
}

function readCountryCode(req: Request) {
  const value = firstHeader(req, [
    'x-country-code',
    'cf-ipcountry',
    'x-vercel-ip-country',
    'x-country',
  ]);
  return value ? value.trim().toUpperCase().slice(0, 2) : null;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  const jsonResponse = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    let user: { id: string } | null = null;

    if (authHeader) {
      const callerClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: authHeader } } },
      );

      const { data: authData, error: authError } = await callerClient.auth.getUser();
      if (!authError && authData?.user) {
        user = { id: authData.user.id };
      }
    }

    const adminClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const body = await req.json().catch(() => ({}));
    const sessionId = String(body?.sessionId ?? '').trim().slice(0, 120);
    const visitorKey = String(body?.visitorKey ?? '').trim().slice(0, 120);
    const currentPath = String(body?.currentPath ?? '/').trim().slice(0, 512) || '/';
    const pageTitle = String(body?.pageTitle ?? '').trim().slice(0, 160) || null;
    const browserLabel = String(body?.browserLabel ?? '').trim().slice(0, 80) || null;
    const deviceLabel = String(body?.deviceLabel ?? '').trim().slice(0, 80) || null;
    const clientLocale = String(body?.clientLocale ?? '').trim().slice(0, 32) || null;
    const clientTimezone = String(body?.clientTimezone ?? '').trim().slice(0, 64) || null;

    if (!sessionId) {
      return jsonResponse({ error: 'Session id required' }, 400);
    }

    if (!user && !visitorKey) {
      return jsonResponse({ error: 'Visitor key required' }, 400);
    }

    const actorKey = user ? `user:${user.id}` : `guest:${visitorKey}`;

    const ipMasked = maskIp(firstHeader(req, ['x-forwarded-for', 'cf-connecting-ip', 'x-real-ip']));
    const countryCode = readCountryCode(req);
    const countryName = countryCode ? (COUNTRY_NAMES[countryCode] ?? countryCode) : null;
    const userAgent = firstHeader(req, ['user-agent'])?.slice(0, 1024) ?? null;

    const { error } = await adminClient
      .from('active_user_presence')
      .upsert({
        actor_key: actorKey,
        user_id: user?.id ?? null,
        session_id: sessionId,
        current_path: currentPath,
        page_title: pageTitle,
        user_agent: userAgent,
        browser_label: browserLabel,
        device_label: deviceLabel,
        client_locale: clientLocale,
        client_timezone: clientTimezone,
        ip_address_masked: ipMasked,
        country_code: countryCode,
        country_name: countryName,
        last_seen_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'actor_key,session_id',
      });

    if (error) return jsonResponse({ error: error.message }, 400);

    return jsonResponse({ success: true });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'Unknown error' }, 400);
  }
});
