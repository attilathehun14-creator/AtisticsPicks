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
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        pp.id, pp.player_name,
        CASE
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
