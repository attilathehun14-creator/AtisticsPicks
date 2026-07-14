grant insert, update, delete on table public.tuttolig_leaderboard to authenticated;
grant insert, update, delete on table public.tuttolig_settings to authenticated;

notify pgrst, 'reload schema';
