-- ==============================================================================
-- AR GARMENT: OUT-OF-STOCK "NOTIFY ME" & RESTOCK NOTIFICATION SYSTEM
-- 1. stock_notify_requests: tracks customers waiting for out-of-stock products
-- 2. user_notifications: delivers "Back in Stock!" alerts to customers
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.stock_notify_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      TEXT NOT NULL,
  variant_id      TEXT NOT NULL DEFAULT '',
  product_name    TEXT NOT NULL,
  product_image   TEXT NOT NULL DEFAULT '',
  user_id         TEXT NOT NULL DEFAULT '',
  customer_name   TEXT NOT NULL DEFAULT '',
  customer_email  TEXT NOT NULL DEFAULT '',
  customer_phone  TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'notified', 'cancelled')),
  admin_read      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notified_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_stock_notify_product_status
  ON public.stock_notify_requests (product_id, status);

CREATE INDEX IF NOT EXISTS idx_stock_notify_user
  ON public.stock_notify_requests (user_id, status);

CREATE INDEX IF NOT EXISTS idx_stock_notify_created
  ON public.stock_notify_requests (created_at DESC);

ALTER TABLE public.stock_notify_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert stock_notify_requests" ON public.stock_notify_requests;
CREATE POLICY "Public insert stock_notify_requests"
  ON public.stock_notify_requests
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access stock_notify_requests" ON public.stock_notify_requests;
CREATE POLICY "Service role full access stock_notify_requests"
  ON public.stock_notify_requests
  FOR ALL
  USING (true);

-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL DEFAULT '',
  customer_email  TEXT NOT NULL DEFAULT '',
  customer_phone  TEXT NOT NULL DEFAULT '',
  product_id      TEXT NOT NULL,
  product_slug    TEXT NOT NULL DEFAULT '',
  product_name    TEXT NOT NULL,
  product_image   TEXT NOT NULL DEFAULT '',
  title           TEXT NOT NULL,
  message         TEXT NOT NULL,
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_read
  ON public.user_notifications (user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_email
  ON public.user_notifications (customer_email, created_at DESC);

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access user_notifications" ON public.user_notifications;
CREATE POLICY "Service role full access user_notifications"
  ON public.user_notifications
  FOR ALL
  USING (true);
