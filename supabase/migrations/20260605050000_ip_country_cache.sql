-- KONUM fix: cf-ipcountry header'ı 2026-06-02'den beri gelmiyor; active-user-presence
-- edge fn artık IP'den ülke çözüyor. Tekrarlı dış-API çağrısını önlemek için maskeli
-- IP prefix → ülke cache'i (service_role RLS'i bypass eder; fn adminClient ile yazar).
--
-- NOT: prod'a psql ile DOĞRUDAN uygulandı (history desync; db push DEĞİL).

CREATE TABLE IF NOT EXISTS public.ip_country_cache (
  ip_prefix    text PRIMARY KEY,           -- maskeli prefix, ör. '88.241.27.x'
  country_code text NOT NULL,
  country_name text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ip_country_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ip_country_cache FROM anon, authenticated;
-- Erişim yalnızca service_role (edge fn adminClient) üzerinden; RLS policy gerekmez.
