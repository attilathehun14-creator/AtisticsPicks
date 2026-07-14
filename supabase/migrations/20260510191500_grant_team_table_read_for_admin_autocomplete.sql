grant select on table public."TAKIM_ISIMLERI_MACKOLIK" to authenticated, service_role;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'TAKIM_ISIMLERI_MACKOLIK'
      and c.relrowsecurity = true
  ) then
    execute 'drop policy if exists "takim_isimleri_read_authenticated" on public."TAKIM_ISIMLERI_MACKOLIK"';
    execute 'create policy "takim_isimleri_read_authenticated" on public."TAKIM_ISIMLERI_MACKOLIK" for select to authenticated using (true)';
  end if;
end $$;
