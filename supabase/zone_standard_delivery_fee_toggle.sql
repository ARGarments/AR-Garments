-- ==============================================================================
-- ADD STANDARD DELIVERY FEE TOGGLE TO ZONE SHIPPING SETTINGS
-- Allows admin to toggle standard delivery fee ON/OFF per zone
-- If OFF, delivery fee is 0 (no delivery charge) for below-threshold orders
-- ==============================================================================

ALTER TABLE public.zone_shipping_settings 
  ADD COLUMN IF NOT EXISTS is_delivery_fee_enabled BOOLEAN NOT NULL DEFAULT true;

-- Update existing zones to have it enabled by default
UPDATE public.zone_shipping_settings
SET is_delivery_fee_enabled = true
WHERE is_delivery_fee_enabled IS NULL;
