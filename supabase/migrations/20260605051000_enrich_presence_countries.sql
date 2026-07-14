-- KONUM fix (TOKEN'SIZ, DB-only): cf-ipcountry 2026-06-02'den beri gelmiyor.
-- Edge function deploy'u için geçerli access token yok; bunun yerine presence
-- ülkesini DB'de maskeli IP'den çözüyoruz. `http` extension senkron çağrı yapar,
-- ipwho.is (ücretsiz, anahtarsız) ülke döndürür, ip_country_cache tekrar çağrıyı
-- önler, pg_cron 2 dk'da bir boş ülkeleri doldurur.
--
-- NOT: prod'a psql ile DOĞRUDAN uygulandı (history desync; db push DEĞİL).
-- `http` extension `extensions` şemasına kuruldu (CREATE EXTENSION http).

-- Ülke kodu → Türkçe ad (yaygınlar; yoksa NULL → API'nin İngilizce adına düşülür)
CREATE OR REPLACE FUNCTION public.country_code_to_tr(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT CASE upper(coalesce(p_code,''))
    WHEN 'TR' THEN 'Türkiye'        WHEN 'DE' THEN 'Almanya'    WHEN 'NL' THEN 'Hollanda'
    WHEN 'BE' THEN 'Belçika'        WHEN 'FR' THEN 'Fransa'     WHEN 'IT' THEN 'İtalya'
    WHEN 'ES' THEN 'İspanya'        WHEN 'GB' THEN 'Birleşik Krallık' WHEN 'US' THEN 'ABD'
    WHEN 'AT' THEN 'Avusturya'      WHEN 'CH' THEN 'İsviçre'    WHEN 'BG' THEN 'Bulgaristan'
    WHEN 'RO' THEN 'Romanya'        WHEN 'AZ' THEN 'Azerbaycan' WHEN 'RU' THEN 'Rusya'
    WHEN 'UA' THEN 'Ukrayna'        WHEN 'SE' THEN 'İsveç'      WHEN 'NO' THEN 'Norveç'
    WHEN 'DK' THEN 'Danimarka'      WHEN 'PL' THEN 'Polonya'    WHEN 'CZ' THEN 'Çekya'
    WHEN 'GR' THEN 'Yunanistan'     WHEN 'CY' THEN 'Kıbrıs'     WHEN 'SA' THEN 'Suudi Arabistan'
    WHEN 'AE' THEN 'BAE'            WHEN 'QA' THEN 'Katar'      WHEN 'KW' THEN 'Kuveyt'
    WHEN 'IR' THEN 'İran'           WHEN 'IQ' THEN 'Irak'       WHEN 'EG' THEN 'Mısır'
    WHEN 'CA' THEN 'Kanada'         WHEN 'AU' THEN 'Avustralya' WHEN 'GE' THEN 'Gürcistan'
    WHEN 'MK' THEN 'Kuzey Makedonya' WHEN 'XK' THEN 'Kosova'    WHEN 'BA' THEN 'Bosna-Hersek'
    ELSE NULL END;
$function$;

-- Boş ülkeleri maskeli IP'den çözüp doldurur. Senkron http, batch limitli, fail-safe.
CREATE OR REPLACE FUNCTION public.enrich_presence_countries()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  r record;
  v_body jsonb;
  v_code text;
  v_name text;
  n int := 0;
BEGIN
  FOR r IN
    SELECT DISTINCT p.ip_address_masked AS prefix
    FROM public.active_user_presence p
    WHERE p.country_code IS NULL
      AND p.ip_address_masked ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.x$'   -- güvenli IPv4 prefix
      AND NOT EXISTS (SELECT 1 FROM public.ip_country_cache c WHERE c.ip_prefix = p.ip_address_masked)
    LIMIT 30
  LOOP
    BEGIN
      SELECT (extensions.http_get(
                'https://ipwho.is/' || replace(r.prefix, '.x', '.0') || '?fields=success,country_code,country'
              )).content::jsonb
      INTO v_body;

      IF coalesce((v_body->>'success')::boolean, false) AND (v_body->>'country_code') ~ '^[A-Za-z]{2}$' THEN
        v_code := upper(v_body->>'country_code');
        v_name := coalesce(public.country_code_to_tr(v_code), nullif(v_body->>'country',''), v_code);
        INSERT INTO public.ip_country_cache (ip_prefix, country_code, country_name)
        VALUES (r.prefix, v_code, v_name)
        ON CONFLICT (ip_prefix) DO NOTHING;
        n := n + 1;
      ELSE
        -- çözülemedi: 'XX' ile işaretle, sürekli tekrar denenmesin (presence NULL kalır)
        INSERT INTO public.ip_country_cache (ip_prefix, country_code, country_name)
        VALUES (r.prefix, 'XX', NULL) ON CONFLICT (ip_prefix) DO NOTHING;
      END IF;
    EXCEPTION WHEN others THEN
      CONTINUE;  -- tek IP patlarsa atla, döngü devam
    END;
  END LOOP;

  -- Cache'ten presence'ı doldur ('XX' = bilinmiyor, NULL bırak)
  UPDATE public.active_user_presence p
  SET country_code = c.country_code, country_name = c.country_name
  FROM public.ip_country_cache c
  WHERE p.ip_address_masked = c.ip_prefix
    AND p.country_code IS NULL
    AND c.country_code <> 'XX';

  RETURN n;
END;
$function$;

REVOKE ALL ON FUNCTION public.enrich_presence_countries() FROM PUBLIC;

-- pg_cron: 2 dakikada bir (analytics; live-score ile ilgisiz, yeni iş — çakışma yok)
SELECT cron.schedule('enrich-presence-countries', '*/2 * * * *', $$ SELECT public.enrich_presence_countries(); $$);
