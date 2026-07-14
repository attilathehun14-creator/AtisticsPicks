-- create_imza_match path'ında v_entry_id (bigint) UUID'i alamıyor — hata:
-- "invalid input syntax for type bigint".
-- Çözüm: admin_manage_entry'ye lokal UUID değişkeni eklenir, return id::text döndürülür.
-- Diğer create_* path'ları ve update/delete path'ları aynı kalır.

-- 1) RPC'yi mevcut definition üzerine SADECE create_imza_match bloğu için 'replace':
-- Tek tx: önce mevcut function'ı al, sonra create_imza_match'i değiştir.

-- Pragmatic full overwrite — sadece create_imza_match bloğu değişiyor (return id::text)
-- ve declare'a v_entry_uuid uuid eklendi.

do $$
declare
  current_body text;
  patched text;
begin
  select pg_get_functiondef('public.admin_manage_entry(text,jsonb)'::regprocedure) into current_body;

  -- declare'a v_entry_uuid ekle (eğer yoksa)
  if current_body not like '%v_entry_uuid uuid%' then
    patched := replace(
      current_body,
      'v_entry_id bigint;',
      'v_entry_id bigint;' || E'\n  v_entry_uuid uuid;'
    );
  else
    patched := current_body;
  end if;

  -- create_imza_match bloğunu güncelle — returning id into v_entry_id yerine v_entry_uuid kullan
  patched := replace(
    patched,
    'if v_action = ''create_imza_match'' then',
    'if v_action = ''create_imza_match'' then'
  );

  -- En tehlikesiz yol: insert returning id'ye v_entry_uuid assignment
  -- Aşağıdaki blok ile değiştir
  patched := regexp_replace(
    patched,
    'if v_action = ''create_imza_match'' then.*?returning id into v_entry_id;\s*return jsonb_build_object\(''success'', true, ''id'', v_entry_id\);\s*end if;',
    $repl$if v_action = 'create_imza_match' then
    insert into public.imza_maci_tavsiyesi (
      display_date,
      match_info,
      prediction,
      odds,
      status
    )
    values (
      nullif(trim(coalesce(v_payload->>'display_date', '')), '')::date,
      nullif(trim(coalesce(v_payload->>'match_info', '')), ''),
      nullif(trim(coalesce(v_payload->>'prediction', '')), ''),
      nullif(trim(coalesce(v_payload->>'odds', '')), '')::numeric,
      nullif(trim(coalesce(v_payload->>'status', '')), '')
    )
    returning id into v_entry_uuid;
    return jsonb_build_object('success', true, 'id', v_entry_uuid::text);
  end if;$repl$,
    's'
  );

  -- 'CREATE OR REPLACE FUNCTION ' prefix'ini koru, function'ı yeniden yarat
  execute patched;
end $$;
