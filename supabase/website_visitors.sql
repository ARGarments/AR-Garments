-- ==============================================================================
-- REAL-TIME WEBSITE VISITOR TRACKING TABLE
-- Stores anonymous visitor hits to track real-time website traffic for Admin Dashboard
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

-- Fast lookup indices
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
