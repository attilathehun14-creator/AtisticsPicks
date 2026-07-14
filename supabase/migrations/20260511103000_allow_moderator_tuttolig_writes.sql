drop policy if exists tl_insert_admin on public.tuttolig_leaderboard;
drop policy if exists tl_update_admin on public.tuttolig_leaderboard;
drop policy if exists tl_delete_admin on public.tuttolig_leaderboard;

drop policy if exists ts_insert_admin on public.tuttolig_settings;
drop policy if exists ts_update_admin on public.tuttolig_settings;
drop policy if exists ts_delete_admin on public.tuttolig_settings;

create policy tl_insert_admin
on public.tuttolig_leaderboard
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

create policy tl_update_admin
on public.tuttolig_leaderboard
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

create policy tl_delete_admin
on public.tuttolig_leaderboard
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
);

create policy ts_insert_admin
on public.tuttolig_settings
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

create policy ts_update_admin
on public.tuttolig_settings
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

create policy ts_delete_admin
on public.tuttolig_settings
for delete
to authenticated
using (
  exists (
    select 1
    from public.profiles_private pp
    where pp.id = auth.uid()
      and pp.role in ('admin', 'moderator')
  )
);

notify pgrst, 'reload schema';
