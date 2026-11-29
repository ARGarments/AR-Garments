-- ==============================================================================
-- AR GARMENT: DYNAMIC ZONE EXTRA TRANSPORT / BUFFER CHARGES SCHEMA
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ==============================================================================

-- 1. Add Dynamic Extra Transport / Buffer Charge columns to zone_shipping_settings
ALTER TABLE public.zone_shipping_settings 
  ADD COLUMN IF NOT EXISTS is_extra_charge_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.zone_shipping_settings 
  ADD COLUMN IF NOT EXISTS extra_charge_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (extra_charge_amount >= 0);

-- 2. Add extra transport charge tracking to orders table (if customer order stores breakdown)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS extra_transport_charge NUMERIC(10,2) DEFAULT 0;
