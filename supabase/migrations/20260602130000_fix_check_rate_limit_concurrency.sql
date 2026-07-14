-- Fix (audit 2026-06-01, MEDIUM): check_rate_limit's hit-recording INSERT had no
-- ON CONFLICT clause. The api_rate_limits PK is (bucket_key, hit_at); two concurrent
-- requests for the same bucket whose now() resolves to the same microsecond raise a
-- unique_violation. The edge-function callers (submit-poll-vote, purchase-chat-access,
-- verify-ticket-payment) treat an RPC error as fail-OPEN (request allowed), so the
-- collision silently BYPASSES the rate limit precisely under burst/DoS load — the one
-- scenario the limiter exists for.
--
-- Minimal fix: ON CONFLICT DO NOTHING. A colliding same-microsecond double-hit is
-- dropped (negligible for the sliding-window count) and the exception can no longer
-- fire. Schema, index and counting logic are unchanged. Body is otherwise identical
-- to the prod definition (verified via pg_get_functiondef).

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

  insert into public.api_rate_limits(bucket_key, hit_at) values (p_bucket_key, now())
    on conflict (bucket_key, hit_at) do nothing;
  return true;
end
$$;
