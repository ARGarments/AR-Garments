-- ==============================================================================
-- AR GARMENT: MANUFACTURERS / SUPPLIERS REGISTRATION SCHEMA
-- Stores manufacturers & wholesalers applying to sell products to AR Garment.
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.manufacturers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           TEXT NOT NULL DEFAULT '',
  company_name      TEXT NOT NULL,
  owner_name        TEXT NOT NULL,
  phone             TEXT NOT NULL,
  email             TEXT NOT NULL DEFAULT '',
  address           TEXT NOT NULL,
  city              TEXT NOT NULL,
  state             TEXT NOT NULL DEFAULT '',
  pincode           TEXT NOT NULL,
  products_to_sell  TEXT NOT NULL,
  gst_number        TEXT NOT NULL DEFAULT '',
  min_order_qty     TEXT NOT NULL DEFAULT '',
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'approved', 'rejected')),
  admin_note        TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.manufacturers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert manufacturers" ON public.manufacturers;
CREATE POLICY "Public insert manufacturers"
  ON public.manufacturers
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access manufacturers" ON public.manufacturers;
CREATE POLICY "Service role full access manufacturers"
  ON public.manufacturers
  FOR ALL
  USING (true);

-- Indexes for admin filtering & sorting
CREATE INDEX IF NOT EXISTS idx_manufacturers_created_at
  ON public.manufacturers (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_manufacturers_status
  ON public.manufacturers (status);
