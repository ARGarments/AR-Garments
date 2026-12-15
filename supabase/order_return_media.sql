-- ==============================================================================
-- AR GARMENT: RETURN REASON MEDIA & ITEM DETAILS SCHEMA
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ==============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS return_details JSONB DEFAULT NULL;
