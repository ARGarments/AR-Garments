-- ==============================================================================
-- PROMOTIONAL BANNERS TABLE & SEED DATA (3-Card Row on Homepage)
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Manages the Promotional Banners section (Festive Collection, Wedding Special,
-- Everyday Elegance, plus any additional cards added by the admin).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.promotional_banners (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    subtitle     TEXT NOT NULL DEFAULT '',
    button_text  TEXT NOT NULL DEFAULT 'Shop Now',
    button_link  TEXT NOT NULL DEFAULT '/category',
    image        TEXT NOT NULL,
    mobile_image TEXT NOT NULL DEFAULT '',
    active       BOOLEAN NOT NULL DEFAULT true,
    sort_order   INTEGER NOT NULL DEFAULT 1,
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promotional_banners_sort_order
  ON public.promotional_banners (sort_order ASC);

ALTER TABLE public.promotional_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read promotional_banners" ON public.promotional_banners;
DROP POLICY IF EXISTS "Service role full access promotional_banners" ON public.promotional_banners;

CREATE POLICY "Public read promotional_banners"
  ON public.promotional_banners FOR SELECT USING (true);

CREATE POLICY "Service role full access promotional_banners"
  ON public.promotional_banners FOR ALL USING (true);

-- Seed the 3 default promotional banner cards (keeps admin edits if rows exist)
INSERT INTO public.promotional_banners
  (id, title, subtitle, button_text, button_link, image, mobile_image, active, sort_order)
VALUES
  (
    'promo-festive',
    'Festive Collection',
    'Celebrate in Every Thread',
    'Shop Now',
    '/category?category=Sarees',
    '/home-images/hero-image3.jpg',
    '',
    true,
    1
  ),
  (
    'promo-wedding',
    'Wedding Special',
    'Drape Your Dreams',
    'Shop Now',
    '/category?category=Suits+%26+Dress+Material',
    '/home-images/hero-image4.jpg',
    '',
    true,
    2
  ),
  (
    'promo-everyday',
    'Everyday Elegance',
    'Comfort Meets Style',
    'Shop Now',
    '/category?category=Dupatta+Sets',
    '/home-images/hero-image5.jpg',
    '',
    true,
    3
  )
ON CONFLICT (id) DO NOTHING;
