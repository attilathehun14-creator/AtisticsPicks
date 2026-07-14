create or replace function public.admin_manage_entry_v2(
  p_action text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.admin_manage_entry(p_action, p_payload);
end;
$$;

revoke all on function public.admin_manage_entry_v2(text, jsonb) from public;
grant execute on function public.admin_manage_entry_v2(text, jsonb) to authenticated;
