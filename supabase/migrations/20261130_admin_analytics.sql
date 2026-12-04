-- Atualização 07: estatísticas agregadas, somente leitura.
BEGIN;
CREATE OR REPLACE FUNCTION public.admin_daily_growth(p_days integer DEFAULT 7)
RETURNS TABLE(day date, new_users bigint, new_partners bigint, new_referrals bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  today_local date := (now() AT TIME ZONE 'America/Bahia')::date;
  first_day date;
  start_at timestamptz;
  end_at timestamptz;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2'
    OR NOT EXISTS (SELECT 1 FROM public.affiliate_admins a WHERE a.user_id=auth.uid() AND a.role IN ('founder','administrator')) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
  END IF;
  IF p_days IS NULL OR p_days NOT IN (7,30) THEN
    RAISE EXCEPTION 'invalid_period' USING ERRCODE='22023';
  END IF;
  first_day := today_local - (p_days-1);
  start_at := first_day::timestamp AT TIME ZONE 'America/Bahia';
  end_at := (today_local+1)::timestamp AT TIME ZONE 'America/Bahia';
  RETURN QUERY
  WITH dates AS (
    SELECT first_day + n AS d FROM pg_catalog.generate_series(0,p_days-1) AS g(n)
  ), users_daily AS (
    SELECT (u.created_at AT TIME ZONE 'America/Bahia')::date AS d, count(*) AS total
    FROM auth.users u WHERE u.created_at >= start_at AND u.created_at < end_at GROUP BY 1
  ), partners_daily AS (
    SELECT (a.created_at AT TIME ZONE 'America/Bahia')::date AS d, count(*) AS total
    FROM public.affiliates a WHERE a.created_at >= start_at AND a.created_at < end_at GROUP BY 1
  ), referrals_daily AS (
    SELECT (r.created_at AT TIME ZONE 'America/Bahia')::date AS d, count(*) AS total
    FROM public.referrals r WHERE r.created_at >= start_at AND r.created_at < end_at GROUP BY 1
  )
  SELECT dates.d, coalesce(u.total,0::bigint), coalesce(a.total,0::bigint), coalesce(r.total,0::bigint)
  FROM dates LEFT JOIN users_daily u ON u.d=dates.d
  LEFT JOIN partners_daily a ON a.d=dates.d
  LEFT JOIN referrals_daily r ON r.d=dates.d ORDER BY dates.d;
END; $$;
REVOKE ALL ON FUNCTION public.admin_daily_growth(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_daily_growth(integer) TO authenticated;
COMMIT;
