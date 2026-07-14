-- article_views abuse koruması:
-- 1) Aynı (article_id, ip_address) için 1 saat içinde sadece 1 view say (dedup).
-- 2) Aynı ip_address için 1 dakika içinde max 60 farklı view insert (DoS).
-- 3) ip_address null/boş ise reddet.

create or replace function public.enforce_article_views_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_recent int;
  v_burst int;
begin
  -- IP zorunlu (anon insert için bile bir fingerprint gerek)
  if NEW.ip_address is null or trim(NEW.ip_address) = '' then
    raise exception 'article_views_ip_required';
  end if;

  -- 1) Dedup: son 1 saat içinde aynı (article, ip) varsa sessizce skip
  select count(*) into v_recent
  from public.article_views
  where article_id = NEW.article_id
    and ip_address = NEW.ip_address
    and created_at > now() - interval '1 hour';
  if v_recent > 0 then
    return null;  -- skip insert, no error
  end if;

  -- 2) Burst protection: aynı IP'den son 1 dakika içinde >60 insert → reddet
  select count(*) into v_burst
  from public.article_views
  where ip_address = NEW.ip_address
    and created_at > now() - interval '1 minute';
  if v_burst > 60 then
    raise exception 'article_views_rate_limit_exceeded';
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_enforce_article_views_rate_limit on public.article_views;
create trigger trg_enforce_article_views_rate_limit
  before insert on public.article_views
  for each row
  execute function public.enforce_article_views_rate_limit();

-- Yardımcı index'ler — trigger sorgularını hızlandırır
create index if not exists idx_article_views_ip_created on public.article_views (ip_address, created_at desc);
create index if not exists idx_article_views_article_ip_created on public.article_views (article_id, ip_address, created_at desc);
