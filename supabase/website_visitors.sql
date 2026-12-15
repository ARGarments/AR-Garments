-- ==============================================================================
-- REAL-TIME WEBSITE VISITOR TRACKING TABLE (MONTHLY ANALYTICS READY)
-- Stores anonymous visitor hits to track monthly & 6-month historical traffic
-- Previous months are always preserved in DB for month-over-month comparisons.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.website_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  session_id TEXT DEFAULT '',
  path TEXT DEFAULT '/',
  referrer TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup indices for monthly range & visitor uniqueness queries
CREATE INDEX IF NOT EXISTS idx_website_visits_visitor_id ON public.website_visits(visitor_id);
CREATE INDEX IF NOT EXISTS idx_website_visits_visited_at ON public.website_visits(visited_at DESC);

-- Enable Row Level Security
ALTER TABLE public.website_visits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert website_visits" ON public.website_visits;
CREATE POLICY "Public insert website_visits" ON public.website_visits
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public select website_visits" ON public.website_visits;
CREATE POLICY "Public select website_visits" ON public.website_visits
  FOR SELECT USING (true);

-- Monthly summary RPC (current month + previous months comparison in IST timezone)
CREATE OR REPLACE FUNCTION public.get_website_visitor_monthly_summary(
  p_months_back INT DEFAULT 6,
  p_tz TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  month_key TEXT,
  unique_visitors BIGINT,
  total_visits BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT
    TO_CHAR(visited_at AT TIME ZONE p_tz, 'YYYY-MM') AS month_key,
    COUNT(DISTINCT NULLIF(visitor_id, ''))::BIGINT AS unique_visitors,
    COUNT(*)::BIGINT AS total_visits
  FROM public.website_visits
  WHERE visited_at >= (
    DATE_TRUNC('month', (NOW() AT TIME ZONE p_tz))
    - (p_months_back || ' months')::INTERVAL
  ) AT TIME ZONE p_tz
  GROUP BY 1
  ORDER BY 1 ASC;
$$;
