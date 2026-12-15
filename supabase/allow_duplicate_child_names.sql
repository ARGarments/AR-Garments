-- Allow reusing the same subcategory or Brand / Type name & slug
-- (e.g. "Amul", "Macho", "Cotton") across different parent categories/subcategories,
-- while preventing duplicate names or slugs under the same parent.
-- Run once in Supabase Dashboard -> SQL Editor -> New Query -> Run.

BEGIN;

-- Drop old table-wide unique constraints/indexes from flat single-level schema
ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_name_key;
ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_slug_key;
DROP INDEX IF EXISTS public.categories_name_key;
DROP INDEX IF EXISTS public.categories_slug_key;

-- Enforce uniqueness per parent (siblings cannot share a name/slug, different parents can)
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique_parent_name
  ON public.categories (COALESCE(parent_id, '__ROOT__'), lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique_parent_slug
  ON public.categories (COALESCE(parent_id, '__ROOT__'), lower(slug));

COMMIT;
