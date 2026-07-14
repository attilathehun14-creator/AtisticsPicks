-- protect_sensitive_columns(): muted_until şu an KOŞULSUZ bloklu olduğundan kolon
-- hiç yazılamıyordu (dekoratif). admin_set_user_muted'ın çalışabilmesi için, tickets
-- ile aynı kalıbı uyguluyoruz: muted_until değişimine YALNIZCA çağıran admin ise izin.
-- (SECURITY DEFINER admin_set_user_muted içinde auth.uid() yine çağıran admin'dir.)
-- Diğer korumalar (email, daily_comment_count, tickets) BİREBİR korunur.
--
-- NOT: prod'a psql ile doğrudan uygulandı (db push DEĞİL). Gövde prod'un
-- pg_get_functiondef çıktısından alınmıştır.

CREATE OR REPLACE FUNCTION public.protect_sensitive_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  if new.tickets is distinct from old.tickets then
    if not exists (
      select 1
      from public.profiles_private
      where id = auth.uid() and role = 'admin'
    ) and coalesce(current_setting('app.allow_ticket_update', true), '') <> '1' then
      raise exception 'tickets kolonu dogrudan degistirilemez';
    end if;
  end if;

  if new.email is distinct from old.email then
    raise exception 'email kolonu dogrudan degistirilemez';
  end if;

  if new.muted_until is distinct from old.muted_until then
    if not exists (
      select 1
      from public.profiles_private
      where id = auth.uid() and role = 'admin'
    ) then
      raise exception 'muted_until kolonu dogrudan degistirilemez';
    end if;
  end if;

  if new.daily_comment_count is distinct from old.daily_comment_count then
    raise exception 'daily_comment_count kolonu dogrudan degistirilemez';
  end if;

  return new;
end;
$function$;
