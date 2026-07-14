-- Disposable / temporary email engelleme: blocklist tablosu + auth.users trigger + RPC.

-- 1) Blocklist tablosu
create table if not exists public.disposable_email_domains (
  domain text primary key,
  source text default 'manual',
  added_at timestamptz not null default now(),
  notes text
);

comment on table public.disposable_email_domains is 'Lower-cased domain blocklist for disposable/temporary email providers.';

-- RLS: kimse direkt yazamaz; sadece admin SELECT + service_role/admin INSERT/DELETE
alter table public.disposable_email_domains enable row level security;

drop policy if exists "ded_select_admin"  on public.disposable_email_domains;
drop policy if exists "ded_write_admin"   on public.disposable_email_domains;

create policy "ded_select_admin" on public.disposable_email_domains
  for select using (
    auth.role() = 'service_role'
    or exists (select 1 from public.profiles_private pp where pp.id = auth.uid() and pp.role in ('admin','moderator'))
  );

create policy "ded_write_admin" on public.disposable_email_domains
  for all using (
    auth.role() = 'service_role'
    or exists (select 1 from public.profiles_private pp where pp.id = auth.uid() and pp.role = 'admin')
  );

-- anon revoke
revoke all on public.disposable_email_domains from anon;
grant select on public.disposable_email_domains to authenticated;

-- 2) Helper: bir email disposable mı?
create or replace function public.is_disposable_email(p_email text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_domain text;
begin
  if p_email is null then return false; end if;
  v_domain := lower(split_part(trim(p_email), '@', 2));
  if v_domain = '' then return false; end if;
  return exists (select 1 from public.disposable_email_domains where domain = v_domain);
end;
$$;

revoke execute on function public.is_disposable_email(text) from anon;
grant execute on function public.is_disposable_email(text) to authenticated;

-- 3) auth.users BEFORE INSERT trigger — disposable domain'den signup engelle
create or replace function public.block_disposable_email_signup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_domain text;
begin
  if NEW.email is null then return NEW; end if;
  v_domain := lower(split_part(NEW.email, '@', 2));
  if v_domain = '' then return NEW; end if;
  if exists (select 1 from public.disposable_email_domains where domain = v_domain) then
    raise exception 'disposable_email_not_allowed'
      using detail = format('Disposable e-posta sağlayıcıları (%s) ile kayıt yapılamaz.', v_domain),
            errcode = 'P0001';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_block_disposable_email_signup on auth.users;
create trigger trg_block_disposable_email_signup
  before insert on auth.users
  for each row
  execute function public.block_disposable_email_signup();
