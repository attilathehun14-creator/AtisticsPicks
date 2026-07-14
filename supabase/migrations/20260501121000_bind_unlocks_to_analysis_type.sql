-- Bind premium-content authorization to both content id and content type.
-- Without this, a valid unlock row for one type can be replayed with another
-- client-supplied type when calling get_premium_content.

CREATE OR REPLACE FUNCTION public.get_premium_content(
    p_analysis_id   text,
    p_analysis_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid        uuid;
    v_numeric_id integer;
    v_result     jsonb;
BEGIN
    v_uid := auth.uid();
    IF v_uid IS NULL THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.unlocked_analyses ua
        WHERE ua.user_id = v_uid
          AND ua.analysis_type = p_analysis_type
          AND ua.match_id IN (
              p_analysis_id,
              regexp_replace(p_analysis_id, '[^0-9]', '', 'g')
          )
    ) THEN
        INSERT INTO public.security_violations (user_id, violation_type, details)
        VALUES (v_uid, 'unauthorized_content_access',
                jsonb_build_object('analysis_id', p_analysis_id, 'analysis_type', p_analysis_type));
        RETURN NULL;
    END IF;

    BEGIN
        v_numeric_id := (regexp_replace(p_analysis_id, '[^0-9]', '', 'g'))::integer;
    EXCEPTION WHEN others THEN
        RETURN NULL;
    END;

    IF p_analysis_type IN ('daily_match', 'imza_maci') THEN
        SELECT jsonb_build_object(
            'prediction',  dm.prediction,
            'analysis',    dm.analysis,
            'match_score', dm.match_score
        )
        INTO v_result
        FROM public.daily_matches dm
        WHERE dm.id = v_numeric_id;

    ELSIF p_analysis_type = 'gunun_kombinesi' THEN
        SELECT jsonb_build_object(
            'matches', COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id',         gm.id,
                        'home_team',  gm.home_team,
                        'away_team',  gm.away_team,
                        'match_time', gm.match_time,
                        'prediction', gm.prediction
                    ) ORDER BY gm.match_time
                ),
                '[]'::jsonb
            )
        )
        INTO v_result
        FROM public.gunun_kombinesi_matches gm
        WHERE gm.kombine_id = v_numeric_id;

    ELSIF p_analysis_type = 'whatsapp_roll' THEN
        SELECT jsonb_build_object(
            'matches', COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'id',         wm.id,
                        'home_team',  wm.home_team,
                        'away_team', wm.away_team,
                        'match_time', wm.match_time,
                        'prediction', wm.prediction
                    ) ORDER BY wm.match_time
                ),
                '[]'::jsonb
            )
        )
        INTO v_result
        FROM public.whatsapp_roll_matches wm
        WHERE wm.roll_id = v_numeric_id;

    ELSIF p_analysis_type = 'player_prediction' THEN
        SELECT jsonb_build_object(
            'prediction', pp.prediction,
            'analysis',   pp.analysis
        )
        INTO v_result
        FROM public.player_predictions pp
        WHERE pp.id = v_numeric_id;

    ELSE
        RETURN NULL;
    END IF;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_premium_content(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_premium_content(text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
