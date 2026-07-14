-- Oyuncu tahminleri (player_predictions) için staff override: admin + moderator
-- rolündeki kullanıcılar prediction + analysis'i ticket harcamadan görür.
-- Mevcut kurallar AYNEN korunur: (required_tickets = 0) VEYA (concluded) VEYA
-- (unlocked) VEYA (yeni: staff role). Diğer üç tip (daily/kombine/roll) için
-- 20260515030000 + 20260515040000'de eklenen desenin birebir aynısıdır;
-- player_predictions o turda atlanmıştı, bu migration o boşluğu kapatır.
--
-- Staff override server-side enforce edilir: auth.uid() üzerinden
-- profiles_private.role okunur, JWT spoof'a karşı korunaklı. Demote olunca
-- erişim biter (her çağrıda lookup). Non-staff davranışı değişmez.

DROP FUNCTION IF EXISTS public.get_player_predictions_safe(date);

CREATE OR REPLACE FUNCTION public.get_player_predictions_safe(p_date date)
RETURNS TABLE(
    id                  integer,
    player_name         text,
    prediction          text,
    analysis            text,
    confidence          numeric,
    required_tickets    integer,
    display_date        date,
    result_status       text,
    category            text,
    match_time          time,
    odds                numeric,
    analyst_name        text,
    is_content_locked   boolean,
    created_at          timestamptz,
    updated_at          timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
    WITH is_staff AS (
      SELECT coalesce(
        (
          SELECT pp.role IN ('admin', 'moderator')
          FROM public.profiles_private pp
          WHERE pp.id = auth.uid()
        ),
        false
      ) AS yes
    )
    SELECT
        pp.id, pp.player_name,
        CASE
            WHEN (SELECT yes FROM is_staff)                        THEN pp.prediction
            WHEN pp.required_tickets = 0                           THEN pp.prediction
            WHEN pp.result_status <> 'Bekleniyor'                  THEN pp.prediction
            WHEN EXISTS (
                SELECT 1 FROM public.unlocked_analyses ua
                WHERE ua.user_id = auth.uid()
                  AND ua.match_id IN (pp.id::text, 'player_prediction_' || pp.id::text)
            )                                                      THEN pp.prediction
            ELSE NULL
        END AS prediction,
        CASE
            WHEN (SELECT yes FROM is_staff)                        THEN pp.analysis
            WHEN pp.required_tickets = 0                           THEN pp.analysis
            WHEN pp.result_status <> 'Bekleniyor'                  THEN pp.analysis
            WHEN EXISTS (
                SELECT 1 FROM public.unlocked_analyses ua
                WHERE ua.user_id = auth.uid()
                  AND ua.match_id IN (pp.id::text, 'player_prediction_' || pp.id::text)
            )                                                      THEN pp.analysis
            ELSE NULL
        END AS analysis,
        pp.confidence, pp.required_tickets, pp.display_date,
        pp.result_status, pp.category, pp.match_time, pp.odds, pp.analyst_name,
        pp.is_content_locked, pp.created_at, pp.updated_at
    FROM public.player_predictions pp
    WHERE pp.display_date = p_date
    ORDER BY pp.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_player_predictions_safe(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_player_predictions_safe(date) TO anon, authenticated;
