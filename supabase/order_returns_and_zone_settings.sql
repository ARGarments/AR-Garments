-- ==============================================================================
-- AR GARMENT: DYNAMIC RETURN WINDOW & RETURN REQUESTS SCHEMA
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

-- 1. Add Dynamic Return Policy columns to zone_shipping_settings
ALTER TABLE public.zone_shipping_settings 
  ADD COLUMN IF NOT EXISTS is_return_enabled BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.zone_shipping_settings 
  ADD COLUMN IF NOT EXISTS return_window_days INT NOT NULL DEFAULT 0 CHECK (return_window_days >= 0);

-- Initialize default 0 days for all zones (Admin sets custom days from Admin Panel)
UPDATE public.zone_shipping_settings
SET return_window_days = 0;

-- 2. Add Dynamic Return Request columns to orders table
ALTER TABLE public.orders 
  ADD COLUMN IF NOT EXISTS return_status TEXT NOT NULL DEFAULT 'none'
  CHECK (return_status IN ('none', 'requested', 'approved', 'rejected', 'completed'));

ALTER TABLE public.orders 
  ADD COLUMN IF NOT EXISTS return_reason TEXT DEFAULT NULL;

ALTER TABLE public.orders 
  ADD COLUMN IF NOT EXISTS return_requested_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- 3. Create index for quick filtering in admin orders dashboard
CREATE INDEX IF NOT EXISTS idx_orders_return_status
  ON public.orders(return_status)
  WHERE return_status <> 'none';
