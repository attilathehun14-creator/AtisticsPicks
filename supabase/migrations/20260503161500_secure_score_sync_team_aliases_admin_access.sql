grant insert(alias_name, canonical_name, is_active, notes, updated_at)
on table public.score_sync_team_aliases to authenticated, service_role;

grant update(alias_name, canonical_name, is_active, notes, updated_at)
on table public.score_sync_team_aliases to authenticated, service_role;

grant delete
on table public.score_sync_team_aliases to service_role;

alter table public.score_sync_team_aliases enable row level security;

drop policy if exists score_sync_team_aliases_admin_read on public.score_sync_team_aliases;
create policy score_sync_team_aliases_admin_read
on public.score_sync_team_aliases
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
);

drop policy if exists score_sync_team_aliases_admin_insert on public.score_sync_team_aliases;
create policy score_sync_team_aliases_admin_insert
on public.score_sync_team_aliases
for insert
to authenticated
with check (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
);

drop policy if exists score_sync_team_aliases_admin_update on public.score_sync_team_aliases;
create policy score_sync_team_aliases_admin_update
on public.score_sync_team_aliases
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
)
with check (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
);
