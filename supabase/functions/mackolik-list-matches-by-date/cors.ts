// Note: '*' origin is used for backwards compatibility.
// For proper per-origin pinning, migrate handlers to use buildCorsHeaders(req).
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, x-application-name, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Vary': 'Origin',
};

const ALLOWED_ORIGINS = new Set([
  'https://atisticspicks.com',
  'https://www.atisticspicks.com',
]);

// Localhost (any port) for local dev. http://localhost:3000, :3001, :4173, :5173, etc.
const LOCALHOST_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function isOriginAllowed(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (LOCALHOST_RE.test(origin)) return true;
  return false;
}

// Use this in new functions for strict origin allowlist:
//   Deno.serve(async (req) => {
//     const corsHeaders = buildCorsHeaders(req);
//     ...
//   });
export function buildCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowed = isOriginAllowed(origin) ? origin : '';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, x-application-name, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Vary': 'Origin',
  };
}
