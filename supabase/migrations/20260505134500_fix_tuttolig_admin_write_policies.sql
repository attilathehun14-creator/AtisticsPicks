drop policy if exists tl_write_admin on public.tuttolig_leaderboard;
drop policy if exists ts_write_admin on public.tuttolig_settings;

create policy tl_insert_admin
on public.tuttolig_leaderboard
for insert
to authenticated
with check (public.is_admin());

create policy tl_update_admin
on public.tuttolig_leaderboard
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy tl_delete_admin
on public.tuttolig_leaderboard
for delete
to authenticated
using (public.is_admin());

create policy ts_insert_admin
on public.tuttolig_settings
for insert
to authenticated
with check (public.is_admin());

create policy ts_update_admin
on public.tuttolig_settings
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy ts_delete_admin
on public.tuttolig_settings
for delete
to authenticated
using (public.is_admin());

notify pgrst, 'reload schema';
