-- Reject unlock attempts for unsupported types, malformed ids, and missing content.
-- Previously a missing row produced NULL required_tickets, which was converted to
-- 1 and allowed users to pre-unlock future/nonexistent content.

CREATE OR REPLACE FUNCTION public.unlock_analysis_and_decrement_tickets_v2(
  p_user_id uuid,
  p_analysis_id text,
  p_analysis_type text
)
RETURNS TABLE(new_ticket_balance integer, unlocked_at timestamptz, success boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_tickets integer;
  v_already_unlocked boolean;
  v_unlock_time timestamptz;
  v_ticket_cost integer;
  v_is_admin boolean;
  v_numeric_id integer;
  v_content_exists boolean := false;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT tickets INTO current_tickets
  FROM public.profiles_private
  WHERE id = p_user_id
  FOR UPDATE;

  IF current_tickets IS NULL THEN
    RETURN QUERY SELECT 0, NULL::timestamptz, false;
    RETURN;
  END IF;

  IF p_analysis_type NOT IN ('daily_match', 'imza_maci', 'gunun_kombinesi', 'whatsapp_roll', 'player_prediction') THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END IF;

  IF p_analysis_id IS NULL OR p_analysis_id !~ ('^' || p_analysis_type || '_[0-9]+$') THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END IF;

  BEGIN
    v_numeric_id := (regexp_match(p_analysis_id, '(\d+)$'))[1]::integer;
  EXCEPTION WHEN others THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END;

  IF p_analysis_type = 'daily_match' THEN
    SELECT dm.required_tickets, true
    INTO v_ticket_cost, v_content_exists
    FROM public.daily_matches dm
    WHERE dm.id = v_numeric_id
      AND COALESCE(dm.is_signature_match, false) = false;
  ELSIF p_analysis_type = 'imza_maci' THEN
    SELECT dm.required_tickets, true
    INTO v_ticket_cost, v_content_exists
    FROM public.daily_matches dm
    WHERE dm.id = v_numeric_id
      AND COALESCE(dm.is_signature_match, false) = true;
  ELSIF p_analysis_type = 'gunun_kombinesi' THEN
    SELECT gk.required_tickets, true
    INTO v_ticket_cost, v_content_exists
    FROM public.gunun_kombinesi gk
    WHERE gk.id = v_numeric_id;
  ELSIF p_analysis_type = 'whatsapp_roll' THEN
    SELECT wr.required_tickets, true
    INTO v_ticket_cost, v_content_exists
    FROM public.whatsapp_special_rolls wr
    WHERE wr.id = v_numeric_id;
  ELSIF p_analysis_type = 'player_prediction' THEN
    SELECT pp.required_tickets, true
    INTO v_ticket_cost, v_content_exists
    FROM public.player_predictions pp
    WHERE pp.id = v_numeric_id;
  END IF;

  IF NOT COALESCE(v_content_exists, false) THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END IF;

  IF v_ticket_cost IS NULL THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END IF;

  IF v_ticket_cost <= 0 THEN
    v_ticket_cost := 0;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles_private WHERE id = p_user_id AND role = 'admin'
  ) INTO v_is_admin;

  SELECT EXISTS (
    SELECT 1
    FROM public.unlocked_analyses
    WHERE user_id = p_user_id
      AND match_id = p_analysis_id
      AND analysis_type = p_analysis_type
  ) INTO v_already_unlocked;

  IF v_already_unlocked THEN
    RETURN QUERY SELECT current_tickets, now(), true;
    RETURN;
  END IF;

  IF current_tickets < v_ticket_cost THEN
    RETURN QUERY SELECT current_tickets, NULL::timestamptz, false;
    RETURN;
  END IF;

  IF v_ticket_cost > 0 THEN
    PERFORM public.decrement_tickets(p_user_id, v_ticket_cost);
  END IF;

  INSERT INTO public.unlocked_analyses (user_id, match_id, analysis_type, ticket_cost_paid, unlocked_at, created_at)
  VALUES (p_user_id, p_analysis_id, p_analysis_type, v_ticket_cost, now(), now())
  RETURNING public.unlocked_analyses.unlocked_at INTO v_unlock_time;

  IF NOT v_is_admin THEN
    INSERT INTO public.ticket_usage_log (user_id, analysis_id, analysis_type, ticket_cost, created_at)
    VALUES (p_user_id, p_analysis_id, p_analysis_type, v_ticket_cost, now());
  END IF;

  SELECT tickets INTO current_tickets FROM public.profiles_private WHERE id = p_user_id;

  RETURN QUERY SELECT current_tickets, v_unlock_time, true;
END;
$$;

REVOKE ALL ON FUNCTION public.unlock_analysis_and_decrement_tickets_v2(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unlock_analysis_and_decrement_tickets_v2(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
