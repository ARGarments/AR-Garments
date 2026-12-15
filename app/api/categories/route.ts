import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0, s-maxage=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
};

const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
};

const CATEGORY_COLUMNS = 'id, name, slug, description, image, sort_order, active, parent_id, created_at';
const LEGACY_CATEGORY_COLUMNS = 'id, name, slug, description, image, sort_order, active, created_at';

function isMissingHierarchyColumn(error: { code?: string; message?: string } | null): boolean {
  return error?.code === '42703'
    || Boolean(error?.message?.includes('parent_id'));
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  sortOrder: number;
  active: boolean;
  parentId: string | null;
  createdAt?: string;
  children?: Category[];
}

type CategoryRow = Record<string, unknown>;

function mapDbCategory(row: CategoryRow): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug || ''),
    description: String(row.description || ''),
    image: String(row.image || ''),
    sortOrder: Number(row.sort_order) || 0,
    active: Boolean(row.active),
    parentId: row.parent_id ? String(row.parent_id) : null,
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : undefined,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sortCategories<T extends { sortOrder: number; name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const aOrder = a.sortOrder > 0 ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const bOrder = b.sortOrder > 0 ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });
}

function createTree(categories: Category[]): Category[] {
  const childrenByParent = new Map<string, Category[]>();
  for (const category of categories) {
    if (!category.parentId) continue;
    const children = childrenByParent.get(category.parentId) || [];
    children.push(category);
    childrenByParent.set(category.parentId, children);
  }

  const attachChildren = (category: Category, depth = 1): Category => {
    const rawChildren = sortCategories(childrenByParent.get(category.id) || []);
    return {
      ...category,
      children: depth < 3
        ? rawChildren.map((child) => attachChildren(child, depth + 1))
        : rawChildren.map((child) => ({ ...child, children: [] })),
    };
  };

  return sortCategories(categories.filter((category) => !category.parentId)).map((root) =>
    attachChildren(root, 1)
  );
}

function categoryPayload(body: Record<string, unknown>) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const requestedSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const slug = slugify(requestedSlug || name);
  const parentId = typeof body.parentId === 'string' && body.parentId.trim()
    ? body.parentId.trim()
    : null;

  if (!name) throw new Error('Category name is required.');
  if (!slug) throw new Error('A valid category slug is required.');

  return {
    name,
    slug,
    description: typeof body.description === 'string' ? body.description.trim() : '',
    image: typeof body.image === 'string' ? body.image.trim() : '',
    sort_order: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
    active: body.active === undefined ? true : Boolean(body.active),
    parent_id: parentId,
  };
}

async function validateParent(parentId: string | null, categoryId?: string): Promise<string | null> {
  if (parentId === categoryId) return 'A category cannot be its own parent.';

  const supabase = getServiceSupabase();
  if (parentId) {
    const { data, error } = await supabase
      .from('categories')
      .select('id, parent_id')
      .eq('id', parentId)
      .single();

    if (isMissingHierarchyColumn(error)) {
      return 'Run supabase/category_hierarchy.sql before creating subcategories.';
    }
    if (error || !data) return 'The selected parent category does not exist.';

    // Allow up to 3 levels: Level 1 (Root) -> Level 2 (Subcategory) -> Level 3 (Child / Brand Category)
    if (data.parent_id) {
      const { data: grandParent, error: gpError } = await supabase
        .from('categories')
        .select('id, parent_id')
        .eq('id', data.parent_id)
        .single();
      if (gpError || !grandParent) {
        return 'The parent of the selected subcategory does not exist.';
      }
      if (grandParent.parent_id) {
        return 'Category hierarchy supports up to 3 levels (Parent -> Subcategory -> Child Category).';
      }
    }
  }

  if (categoryId) {
    const { data: current, error: currentError } = await supabase
      .from('categories')
      .select('parent_id')
      .eq('id', categoryId)
      .single();
    if (isMissingHierarchyColumn(currentError)) {
      return parentId ? 'Run supabase/category_hierarchy.sql before creating subcategories.' : null;
    }
    if (currentError || !current) return 'Category not found.';

    const { data: childrenRows, error: countError } = await supabase
      .from('categories')
      .select('id')
      .eq('parent_id', categoryId);
    if (countError) return countError.message;

    const childIds = (childrenRows || []).map((c) => String(c.id));
    if (parentId && childIds.includes(parentId)) {
      return 'A category cannot be moved under its own subcategory.';
    }

    if (parentId && childIds.length > 0) {
      // Check depth: if moving under a Level-2 parent or if this category already has grandchildren, reject >3 levels
      const { data: targetParent } = await supabase
        .from('categories')
        .select('parent_id')
        .eq('id', parentId)
        .single();
      if (targetParent?.parent_id) {
        return 'A category with subcategories cannot become a level-3 child category.';
      }
      const { count: grandChildCount } = await supabase
        .from('categories')
        .select('id', { count: 'exact', head: true })
        .in('parent_id', childIds);
      if ((grandChildCount || 0) > 0) {
        return 'A category with nested child categories cannot be nested deeper.';
      }
    }

    const placementChanged = (current.parent_id || null) !== parentId;
    if (placementChanged) {
      const assignmentColumn = current.parent_id ? 'subcategory_id' : 'category_id';
      const { count: productCount, error: productError } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq(assignmentColumn, categoryId);
      if (productError) return productError.message;
      if ((productCount || 0) > 0) {
        return 'Reassign products using this category before changing its hierarchy level.';
      }
    }
  }

  return null;
}

async function ensureUniqueChildSlug(
  supabase: ReturnType<typeof getServiceSupabase>,
  desiredSlug: string,
  parentSlugOrName: string,
  excludeId?: string
): Promise<string> {
  const { data: rows } = await supabase.from('categories').select('id, slug');
  const taken = new Set(
    (rows || [])
      .filter((r) => !excludeId || String(r.id) !== excludeId)
      .map((r) => String(r.slug || '').toLowerCase())
      .filter(Boolean)
  );

  const base = desiredSlug || 'category';
  if (!taken.has(base.toLowerCase())) return base;

  const prefix = slugify(parentSlugOrName);
  if (prefix) {
    const scoped = `${prefix}-${base}`;
    if (!taken.has(scoped.toLowerCase())) return scoped;
  }

  let n = 2;
  while (taken.has(`${base}-${n}`.toLowerCase())) {
    n += 1;
  }
  return `${base}-${n}`;
}

async function checkSiblingNameConflict(
  supabase: ReturnType<typeof getServiceSupabase>,
  name: string,
  parentId: string | null,
  excludeId?: string
): Promise<string | null> {
  const { data: matches } = await supabase
    .from('categories')
    .select('id, name, parent_id')
    .ilike('name', name.trim());

  const conflict = (matches || []).find(
    (row) =>
      (!excludeId || String(row.id) !== excludeId) &&
      (row.parent_id ? String(row.parent_id) : null) === (parentId || null) &&
      String(row.name || '').trim().toLowerCase() === name.trim().toLowerCase()
  );

  if (conflict) {
    return `A category named "${name.trim()}" already exists under this section.`;
  }
  return null;
}

async function databaseError(
  error: { message?: string; code?: string; details?: string } | null,
  action: string,
  attemptedName?: string
) {
  if (error?.code === '23505') {
    if (attemptedName) {
      try {
        const supabase = getServiceSupabase();
        const { data: existing } = await supabase
          .from('categories')
          .select('id, name, parent_id')
          .ilike('name', attemptedName.trim())
          .maybeSingle();

        if (existing) {
          let locationLabel = 'Root Categories';
          if (existing.parent_id) {
            const { data: parentRow } = await supabase
              .from('categories')
              .select('name')
              .eq('id', existing.parent_id)
              .maybeSingle();
            if (parentRow?.name) {
              locationLabel = `"${parentRow.name}"`;
            }
          }
          return NextResponse.json(
            {
              error: `"${existing.name}" already exists under ${locationLabel}. Run supabase/allow_duplicate_child_names.sql in Supabase SQL Editor if you want to reuse the same Brand / Subcategory name across different categories.`,
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
      } catch {
        // fallback below
      }
    }
    return NextResponse.json(
      { error: 'A category with this name or slug already exists.' },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }
  return NextResponse.json(
    { error: error?.message || `Unable to ${action} category.` },
    { status: 500, headers: NO_STORE_HEADERS }
  );
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get('active') === 'true';
  const tree = searchParams.get('tree') === 'true';
  const parentId = searchParams.get('parentId');
  const supabase = getServiceSupabase();

  const buildQuery = (columns: string, includeHierarchy: boolean) => {
    let query = supabase
      .from('categories')
      .select(columns)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (activeOnly) query = query.eq('active', true);
    if (includeHierarchy && parentId === 'root') query = query.is('parent_id', null);
    if (includeHierarchy && parentId && parentId !== 'root') query = query.eq('parent_id', parentId);
    return query;
  };

  let { data, error } = await buildQuery(CATEGORY_COLUMNS, true);
  if (isMissingHierarchyColumn(error)) {
    if (parentId && parentId !== 'root') {
      return NextResponse.json([], { headers: NO_STORE_HEADERS });
    }
    ({ data, error } = await buildQuery(LEGACY_CATEGORY_COLUMNS, false));
  }
  if (error) return databaseError(error, 'load');

  const categories = sortCategories(((data || []) as unknown as CategoryRow[]).map(mapDbCategory));
  return NextResponse.json(tree ? createTree(categories) : categories, {
    headers: activeOnly ? PUBLIC_CACHE_HEADERS : NO_STORE_HEADERS,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const payload = categoryPayload(body);
    const parentError = await validateParent(payload.parent_id);
    if (parentError) {
      return NextResponse.json({ error: parentError }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const supabase = getServiceSupabase();
    const siblingConflict = await checkSiblingNameConflict(supabase, payload.name, payload.parent_id);
    if (siblingConflict) {
      return NextResponse.json({ error: siblingConflict }, { status: 409, headers: NO_STORE_HEADERS });
    }
    payload.slug = await ensureUniqueChildSlug(supabase, payload.slug, payload.parent_id ? 'sub' : '');

    const { data, error } = await supabase
      .from('categories')
      .insert({ id: `cat-${crypto.randomUUID()}`, ...payload })
      .select(CATEGORY_COLUMNS)
      .single();

    if (isMissingHierarchyColumn(error) && !payload.parent_id) {
      const { parent_id: _parentId, ...legacyPayload } = payload;
      const { data: legacyData, error: legacyError } = await supabase
        .from('categories')
        .insert({ id: `cat-${crypto.randomUUID()}`, ...legacyPayload })
        .select(LEGACY_CATEGORY_COLUMNS)
        .single();
      if (legacyError || !legacyData) return await databaseError(legacyError, 'create', payload.name);
      revalidatePath('/');
      revalidatePath('/category');
      return NextResponse.json(mapDbCategory(legacyData), { status: 201, headers: NO_STORE_HEADERS });
    }
    if (error || !data) return await databaseError(error, 'create', payload.name);

    // Batch insert direct child subcategories (works for both Level 1 Parents and Level 2 Subcategories)
    if (Array.isArray(body.subcategories) && body.subcategories.length > 0) {
      const createdParentId = String(data.id);
      const subcategoryInserts: Array<Record<string, unknown>> = [];
      for (let index = 0; index < body.subcategories.length; index++) {
        const sc = body.subcategories[index];
        if (typeof sc === 'object' && sc && sc.name && String(sc.name).trim()) {
          const subName = String(sc.name).trim();
          const subConflict = await checkSiblingNameConflict(supabase, subName, createdParentId);
          if (subConflict) {
            return NextResponse.json({ error: subConflict }, { status: 409, headers: NO_STORE_HEADERS });
          }
          const subSlug = await ensureUniqueChildSlug(
            supabase,
            slugify(String(sc.slug || subName)),
            payload.slug || payload.name
          );
          subcategoryInserts.push({
            id: `cat-${crypto.randomUUID()}`,
            name: subName,
            slug: subSlug,
            description: typeof sc.description === 'string' ? sc.description.trim() : '',
            image: typeof sc.image === 'string' ? sc.image.trim() : '',
            sort_order: Number.isFinite(Number(sc.sortOrder)) ? Number(sc.sortOrder) : index + 1,
            active: sc.active === undefined ? true : Boolean(sc.active),
            parent_id: createdParentId,
          });
        }
      }

      if (subcategoryInserts.length > 0) {
        const { error: childInsertErr } = await supabase.from('categories').insert(subcategoryInserts);
        if (childInsertErr) {
          return await databaseError(
            childInsertErr,
            'create child subcategories for',
            String(subcategoryInserts[0].name || '')
          );
        }
      }
    }

    revalidatePath('/');
    revalidatePath('/category');
    return NextResponse.json(mapDbCategory(data), { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid category data.';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id) {
      return NextResponse.json({ error: 'Category ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const payload = categoryPayload(body);
    const parentError = await validateParent(payload.parent_id, id);
    if (parentError) {
      return NextResponse.json({ error: parentError }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const supabase = getServiceSupabase();
    const siblingConflict = await checkSiblingNameConflict(supabase, payload.name, payload.parent_id, id);
    if (siblingConflict) {
      return NextResponse.json({ error: siblingConflict }, { status: 409, headers: NO_STORE_HEADERS });
    }
    payload.slug = await ensureUniqueChildSlug(supabase, payload.slug, payload.parent_id ? 'sub' : '', id);

    const { data, error } = await supabase
      .from('categories')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(CATEGORY_COLUMNS)
      .single();

    if (isMissingHierarchyColumn(error) && !payload.parent_id) {
      const { parent_id: _parentId, ...legacyPayload } = payload;
      const { data: legacyData, error: legacyError } = await supabase
        .from('categories')
        .update({ ...legacyPayload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select(LEGACY_CATEGORY_COLUMNS)
        .single();
      if (legacyError || !legacyData) return await databaseError(legacyError, 'update', payload.name);
      revalidatePath('/');
      revalidatePath('/category');
      return NextResponse.json(mapDbCategory(legacyData), { headers: NO_STORE_HEADERS });
    }
    if (error || !data) return await databaseError(error, 'update', payload.name);

    // Batch update and insert direct child subcategories (for both Level 1 Parents and Level 2 Subcategories)
    if (Array.isArray(body.subcategories)) {
      // 1. Update existing child categories that have an id
      for (let index = 0; index < body.subcategories.length; index++) {
        const sc = body.subcategories[index];
        if (sc && sc.id && sc.name && String(sc.name).trim()) {
          const subName = String(sc.name).trim();
          const subConflict = await checkSiblingNameConflict(supabase, subName, id, String(sc.id));
          if (subConflict) {
            return NextResponse.json({ error: subConflict }, { status: 409, headers: NO_STORE_HEADERS });
          }
          const subSlug = await ensureUniqueChildSlug(
            supabase,
            slugify(String(sc.slug || subName)),
            payload.slug || payload.name,
            String(sc.id)
          );
          const { error: childUpdateErr } = await supabase
            .from('categories')
            .update({
              name: subName,
              slug: subSlug,
              description: typeof sc.description === 'string' ? sc.description.trim() : '',
              image: typeof sc.image === 'string' ? sc.image.trim() : '',
              sort_order: Number.isFinite(Number(sc.sortOrder)) ? Number(sc.sortOrder) : index + 1,
              active: sc.active === undefined ? true : Boolean(sc.active),
              updated_at: new Date().toISOString(),
            })
            .eq('id', sc.id)
            .eq('parent_id', id);
          if (childUpdateErr) {
            return await databaseError(childUpdateErr, 'update child subcategory for', subName);
          }
        }
      }

      // 2. Insert any new child categories (no id)
      const subcategoryInserts: Array<Record<string, unknown>> = [];
      for (let index = 0; index < body.subcategories.length; index++) {
        const sc = body.subcategories[index];
        if (typeof sc === 'object' && sc && sc.name && String(sc.name).trim() && !sc.id) {
          const subName = String(sc.name).trim();
          const subConflict = await checkSiblingNameConflict(supabase, subName, id);
          if (subConflict) {
            return NextResponse.json({ error: subConflict }, { status: 409, headers: NO_STORE_HEADERS });
          }
          const subSlug = await ensureUniqueChildSlug(
            supabase,
            slugify(String(sc.slug || subName)),
            payload.slug || payload.name
          );
          subcategoryInserts.push({
            id: `cat-${crypto.randomUUID()}`,
            name: subName,
            slug: subSlug,
            description: typeof sc.description === 'string' ? sc.description.trim() : '',
            image: typeof sc.image === 'string' ? sc.image.trim() : '',
            sort_order: Number.isFinite(Number(sc.sortOrder)) ? Number(sc.sortOrder) : index + 1,
            active: sc.active === undefined ? true : Boolean(sc.active),
            parent_id: id,
          });
        }
      }

      if (subcategoryInserts.length > 0) {
        const { error: childInsertErr } = await supabase.from('categories').insert(subcategoryInserts);
        if (childInsertErr) {
          return await databaseError(
            childInsertErr,
            'create child subcategories for',
            String(subcategoryInserts[0].name || '')
          );
        }
      }
    }

    // 3. Delete any direct child categories explicitly removed by admin
    if (Array.isArray(body.deletedSubcategoryIds) && body.deletedSubcategoryIds.length > 0) {
      await supabase
        .from('categories')
        .delete()
        .in('id', body.deletedSubcategoryIds)
        .eq('parent_id', id);
    }

    if (!data.parent_id) {
      const { error: productError } = await supabase
        .from('products')
        .update({ category: data.name })
        .eq('category_id', id);
      if (productError) return databaseError(productError, 'synchronize products for');
    }

    revalidatePath('/');
    revalidatePath('/category');
    return NextResponse.json(mapDbCategory(data), { headers: NO_STORE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid category data.';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const items = Array.isArray(body.items) ? body.items : [body];
    const supabase = getServiceSupabase();

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const itemObj = item as Record<string, unknown>;
      const id = typeof itemObj.id === 'string' ? itemObj.id.trim() : '';
      if (!id) continue;

      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (itemObj.sortOrder !== undefined && Number.isFinite(Number(itemObj.sortOrder))) {
        patch.sort_order = Math.max(0, Math.floor(Number(itemObj.sortOrder)));
      }
      if (itemObj.active !== undefined) {
        patch.active = Boolean(itemObj.active);
      }

      const { error } = await supabase.from('categories').update(patch).eq('id', id);
      if (error) return databaseError(error, 'update order for');
    }

    revalidatePath('/');
    revalidatePath('/category');
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid update payload.';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Category ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getServiceSupabase();
  const { count: childCount, error: childError } = await supabase
    .from('categories')
    .select('id', { count: 'exact', head: true })
    .eq('parent_id', id);
  if (isMissingHierarchyColumn(childError)) {
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('name')
      .eq('id', id)
      .single();
    if (categoryError || !category) return databaseError(categoryError, 'find');

    const { count: legacyProductCount, error: legacyProductError } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('category', category.name);
    if (legacyProductError) return databaseError(legacyProductError, 'check product assignments for');
    if ((legacyProductCount || 0) > 0) {
      return NextResponse.json(
        { error: 'This category is assigned to products. Reassign those products before deleting it.' },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const { error: legacyDeleteError } = await supabase.from('categories').delete().eq('id', id);
    if (legacyDeleteError) return databaseError(legacyDeleteError, 'delete');
    revalidatePath('/category');
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  }
  if (childError) return databaseError(childError, 'check');
  if ((childCount || 0) > 0) {
    return NextResponse.json(
      { error: 'Delete or move this category’s subcategories first.' },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const { count: productCount, error: productError } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .or(`category_id.eq.${id},subcategory_id.eq.${id}`);
  if (productError) return databaseError(productError, 'check product assignments for');
  if ((productCount || 0) > 0) {
    return NextResponse.json(
      { error: 'This category is assigned to products. Reassign those products before deleting it.' },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) return databaseError(error, 'delete');

  revalidatePath('/category');
  return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
}
