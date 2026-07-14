// Reuse the same allow-list as mackolik-live-sync. This function is only
// ever invoked by pg_cron via net.http_post, so origin matters only if
// someone hits it from a browser (allowed for parity, not required).
const ALLOWED_ORIGINS = new Set([
  'https://atisticspicks.com',
  'https://www.atisticspicks.com',
]);
const LOCALHOST_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function isOriginAllowed(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (LOCALHOST_RE.test(origin)) return true;
  return false;
}

export function buildCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowed = isOriginAllowed(origin) ? origin : '';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, x-application-name, apikey, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Vary': 'Origin',
  };
}
