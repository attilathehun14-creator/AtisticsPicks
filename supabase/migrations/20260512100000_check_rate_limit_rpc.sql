-- Generic cross-instance rate-limit table + RPC used by edge functions.
-- In-memory Map rate-limit doesn't survive Supabase Edge Runtime instance recycles
-- nor scale across multiple concurrent instances. This DB-backed sliding window
-- gives correct limits regardless of how many edge function instances are warm.

create table if not exists public.api_rate_limits (
  bucket_key text not null,
  hit_at timestamptz not null default now(),
  primary key (bucket_key, hit_at)
);

create index if not exists idx_api_rate_limits_bucket_hit
  on public.api_rate_limits (bucket_key, hit_at desc);

-- RLS hardening: only service_role can read/write.
alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;
grant all on table public.api_rate_limits to service_role;

-- Returns true if the request is within limits AND records the hit.
-- Returns false if over the limit; caller should respond with 429.
create or replace function public.check_rate_limit(
  p_bucket_key text,
  p_window_seconds int,
  p_max_hits int
) returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_count int;
begin
  if p_bucket_key is null or length(trim(p_bucket_key)) = 0 then
    raise exception 'check_rate_limit: bucket_key required';
  end if;
  if coalesce(p_window_seconds, 0) <= 0 or coalesce(p_max_hits, 0) <= 0 then
    raise exception 'check_rate_limit: window and max must be > 0';
  end if;

  -- Janitor: prune anything outside 2x the window for this bucket
  delete from public.api_rate_limits
    where bucket_key = p_bucket_key
      and hit_at < now() - make_interval(secs => p_window_seconds * 2);

  select count(*) into v_count
    from public.api_rate_limits
    where bucket_key = p_bucket_key
      and hit_at > now() - make_interval(secs => p_window_seconds);

  if v_count >= p_max_hits then
    return false;
  end if;

  insert into public.api_rate_limits(bucket_key, hit_at) values (p_bucket_key, now());
  return true;
end
$$;

revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

comment on function public.check_rate_limit(text, int, int) is
  'Sliding-window rate limit. Returns true (and records hit) if under p_max_hits in last p_window_seconds, else false.';

-- Background cleanup: nightly prune of all very-old rows.
-- (No pg_cron schedule here — it can be added later if needed; trigger-side prune above is sufficient for hot keys.)
