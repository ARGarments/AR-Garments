-- ==============================================================================
-- HOMEPAGE SECTION BANNERS TABLE & SEED DATA
-- Run this in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Manages only the 3 existing homepage promotional banner sections:
--   1. new-season         (Primary Spotlight Banner: New Season New Styles)
--   2. sarees-collection  (Collection Card 1: Sarees Collection)
--   3. suite-collection   (Collection Card 2: Suite Collection)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.homepage_banners (
    id            TEXT PRIMARY KEY CHECK (id IN ('new-season', 'sarees-collection', 'suite-collection')),
    section_label TEXT NOT NULL,
    slot_group    TEXT NOT NULL CHECK (slot_group IN ('primary', 'collection')),
    title         TEXT NOT NULL,
    subtitle      TEXT NOT NULL DEFAULT '',
    button_text   TEXT NOT NULL DEFAULT 'Shop Collection →',
    button_link   TEXT NOT NULL DEFAULT '/category',
    image         TEXT NOT NULL,
    mobile_image  TEXT NOT NULL DEFAULT '',
    deleted       BOOLEAN NOT NULL DEFAULT false,
    sort_order    INTEGER NOT NULL DEFAULT 1,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.homepage_banners
  ADD COLUMN IF NOT EXISTS mobile_image TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_homepage_banners_sort_order
  ON public.homepage_banners (sort_order ASC);

ALTER TABLE public.homepage_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read homepage_banners" ON public.homepage_banners;
DROP POLICY IF EXISTS "Service role full access homepage_banners" ON public.homepage_banners;

CREATE POLICY "Public read homepage_banners"
  ON public.homepage_banners FOR SELECT USING (true);

CREATE POLICY "Service role full access homepage_banners"
  ON public.homepage_banners FOR ALL USING (true);

-- Seed the 3 existing banner slots (keeps edits if rows already exist)
INSERT INTO public.homepage_banners
  (id, section_label, slot_group, title, subtitle, button_text, button_link, image, deleted, sort_order)
VALUES
  (
    'new-season',
    'Primary Spotlight Banner (New Season)',
    'primary',
    E'New Season\nNew Styles',
    'Discover elegant ethnic wear crafted for your special moments.',
    'Shop Collection →',
    '/category',
    '/home-images/hero-image2.jpg',
    false,
    1
  ),
  (
    'sarees-collection',
    'Collection Card 1 (Sarees Collection)',
    'collection',
    'Sarees Collection',
    'Grace in Every Drape',
    'Shop Sarees →',
    '/category?category=Sarees',
    '/home-images/hero-image6.jpg',
    false,
    2
  ),
  (
    'suite-collection',
    'Collection Card 2 (Suite Collection)',
    'collection',
    'Suite Collection',
    'Unstitched Elegance, Endless Possibilities',
    'Shop Suits →',
    '/category?category=Suits+%26+Dress+Material',
    '/home-images/hero-image7.jpg',
    false,
    3
  )
ON CONFLICT (id) DO NOTHING;
