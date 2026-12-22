import { promises as fs } from 'fs';
import path from 'path';
import { getServiceSupabase } from '@/lib/supabase';

export interface PromotionalBannerItem {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  mobileImage?: string;
  active: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export const DEFAULT_PROMOTIONAL_BANNERS: PromotionalBannerItem[] = [
  {
    id: 'promo-festive',
    title: 'Festive Collection',
    subtitle: 'Celebrate in Every Thread',
    buttonText: 'Shop Now',
    buttonLink: '/category?category=Sarees',
    image: '/home-images/hero-image3.jpg',
    mobileImage: '',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'promo-wedding',
    title: 'Wedding Special',
    subtitle: 'Drape Your Dreams',
    buttonText: 'Shop Now',
    buttonLink: '/category?category=Suits+%26+Dress+Material',
    image: '/home-images/hero-image4.jpg',
    mobileImage: '',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'promo-everyday',
    title: 'Everyday Elegance',
    subtitle: 'Comfort Meets Style',
    buttonText: 'Shop Now',
    buttonLink: '/category?category=Dupatta+Sets',
    image: '/home-images/hero-image5.jpg',
    mobileImage: '',
    active: true,
    sortOrder: 3,
  },
];

const DATA_FILE = path.join(process.cwd(), 'data', 'promotional_banners.json');

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    Boolean(error?.message?.includes('promotional_banners'))
  );
}

function sanitizeImage(url: unknown, fallback = ''): string {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:')) return fallback;
  return trimmed;
}

function mapDbRow(row: Record<string, unknown>, index: number): PromotionalBannerItem {
  return {
    id: String(row.id || `promo-${index + 1}`),
    title: typeof row.title === 'string' ? row.title : '',
    subtitle: typeof row.subtitle === 'string' ? row.subtitle : '',
    buttonText:
      typeof row.button_text === 'string' && row.button_text.trim()
        ? row.button_text
        : 'Shop Now',
    buttonLink:
      typeof row.button_link === 'string' && row.button_link.trim()
        ? row.button_link
        : '/category',
    image: sanitizeImage(row.image, '/home-images/hero-image3.jpg'),
    mobileImage: sanitizeImage(row.mobile_image, ''),
    active: row.active !== false,
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : index + 1,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

function toDbRecord(item: PromotionalBannerItem) {
  return {
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    button_text: item.buttonText,
    button_link: item.buttonLink,
    image: item.image,
    mobile_image: item.mobileImage || '',
    active: item.active,
    sort_order: item.sortOrder,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

async function readLocalFallback(): Promise<PromotionalBannerItem[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_PROMOTIONAL_BANNERS.map((b) => ({ ...b }));
    }
    return parsed
      .map((item, idx) => ({
        id: String(item.id || `promo-${idx + 1}`),
        title: typeof item.title === 'string' ? item.title : '',
        subtitle: typeof item.subtitle === 'string' ? item.subtitle : '',
        buttonText:
          typeof item.buttonText === 'string' && item.buttonText.trim()
            ? item.buttonText
            : 'Shop Now',
        buttonLink:
          typeof item.buttonLink === 'string' && item.buttonLink.trim()
            ? item.buttonLink
            : '/category',
        image: sanitizeImage(item.image, '/home-images/hero-image3.jpg'),
        mobileImage: sanitizeImage(item.mobileImage, ''),
        active: item.active !== false,
        sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx + 1,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : undefined,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_PROMOTIONAL_BANNERS.map((b) => ({ ...b }));
  }
}

async function writeLocalFallback(banners: PromotionalBannerItem[]): Promise<void> {
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(banners, null, 2), 'utf-8');
  } catch {
    // ignore read-only FS environments
  }
}

export async function readPromotionalBanners(): Promise<PromotionalBannerItem[]> {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('promotional_banners')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      if (!isMissingTableError(error)) {
        console.error('[readPromotionalBanners Supabase]', error);
      }
      return readLocalFallback();
    }

    if (!Array.isArray(data) || data.length === 0) {
      const localSeed = await readLocalFallback();
      if (localSeed.length > 0) {
        await supabase
          .from('promotional_banners')
          .upsert(localSeed.map(toDbRecord), { onConflict: 'id' });
      }
      return localSeed;
    }

    return (data as Record<string, unknown>[])
      .map(mapDbRow)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return readLocalFallback();
  }
}

export async function createPromotionalBanner(
  input: Omit<PromotionalBannerItem, 'id' | 'sortOrder' | 'updatedAt'> & {
    id?: string;
    sortOrder?: number;
  }
): Promise<PromotionalBannerItem[]> {
  if (input.image?.startsWith('blob:') || input.mobileImage?.startsWith('blob:')) {
    throw new Error('Temporary blob URLs cannot be saved. Please upload to ImageKit.');
  }
  if (!input.title?.trim()) {
    throw new Error('Banner title is required.');
  }
  if (!input.image?.trim()) {
    throw new Error('Banner image is required.');
  }

  const current = await readPromotionalBanners();
  const nextOrder =
    typeof input.sortOrder === 'number'
      ? input.sortOrder
      : current.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1;

  const newBanner: PromotionalBannerItem = {
    id: input.id?.trim() || `promo-${Date.now()}`,
    title: input.title.trim(),
    subtitle: (input.subtitle || '').trim(),
    buttonText: (input.buttonText || 'Shop Now').trim(),
    buttonLink: (input.buttonLink || '/category').trim(),
    image: input.image.trim(),
    mobileImage: sanitizeImage(input.mobileImage, ''),
    active: input.active !== false,
    sortOrder: nextOrder,
    updatedAt: new Date().toISOString(),
  };

  const next = [...current, newBanner].sort((a, b) => a.sortOrder - b.sortOrder);

  try {
    const supabase = getServiceSupabase();
    const { error } = await supabase
      .from('promotional_banners')
      .upsert(toDbRecord(newBanner), { onConflict: 'id' });

    if (error) {
      if (!isMissingTableError(error)) {
        throw new Error(error.message || 'Failed to create promotional banner');
      }
      await writeLocalFallback(next);
      return next;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('promotional_banners')) {
      throw err;
    }
    await writeLocalFallback(next);
  }

  await writeLocalFallback(next);
  return next;
}

export async function updatePromotionalBanner(
  id: string,
  patch: Partial<Omit<PromotionalBannerItem, 'id'>>
): Promise<PromotionalBannerItem[]> {
  if (patch.image?.startsWith('blob:') || patch.mobileImage?.startsWith('blob:')) {
    throw new Error('Temporary blob URLs cannot be saved. Please upload to ImageKit.');
  }

  const current = await readPromotionalBanners();
  const target = current.find((b) => b.id === id);
  if (!target) {
    throw new Error('Promotional banner not found.');
  }

  const updatedItem: PromotionalBannerItem = {
    ...target,
    title: patch.title !== undefined ? patch.title.trim() : target.title,
    subtitle: patch.subtitle !== undefined ? patch.subtitle.trim() : target.subtitle,
    buttonText:
      patch.buttonText !== undefined
        ? patch.buttonText.trim() || 'Shop Now'
        : target.buttonText,
    buttonLink:
      patch.buttonLink !== undefined
        ? patch.buttonLink.trim() || '/category'
        : target.buttonLink,
    image: patch.image !== undefined ? patch.image.trim() : target.image,
    mobileImage:
      patch.mobileImage !== undefined
        ? sanitizeImage(patch.mobileImage, '')
        : target.mobileImage || '',
    active: patch.active !== undefined ? patch.active : target.active,
    sortOrder: patch.sortOrder !== undefined ? patch.sortOrder : target.sortOrder,
    updatedAt: new Date().toISOString(),
  };

  if (!updatedItem.title) {
    throw new Error('Banner title cannot be empty.');
  }
  if (!updatedItem.image) {
    throw new Error('Banner image cannot be empty.');
  }

  const next = current
    .map((b) => (b.id === id ? updatedItem : b))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  try {
    const supabase = getServiceSupabase();
    const { error } = await supabase
      .from('promotional_banners')
      .upsert(toDbRecord(updatedItem), { onConflict: 'id' });

    if (error) {
      if (!isMissingTableError(error)) {
        throw new Error(error.message || 'Failed to update promotional banner');
      }
      await writeLocalFallback(next);
      return next;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('promotional_banners')) {
      throw err;
    }
    await writeLocalFallback(next);
  }

  await writeLocalFallback(next);
  return next;
}

export async function deletePromotionalBanner(id: string): Promise<PromotionalBannerItem[]> {
  const current = await readPromotionalBanners();
  const next = current
    .filter((b) => b.id !== id)
    .map((b, idx) => ({ ...b, sortOrder: idx + 1 }));

  try {
    const supabase = getServiceSupabase();
    const { error } = await supabase.from('promotional_banners').delete().eq('id', id);

    if (error) {
      if (!isMissingTableError(error)) {
        throw new Error(error.message || 'Failed to delete promotional banner');
      }
      await writeLocalFallback(next);
      return next;
    }

    if (next.length > 0) {
      await supabase
        .from('promotional_banners')
        .upsert(next.map(toDbRecord), { onConflict: 'id' });
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('promotional_banners')) {
      throw err;
    }
    await writeLocalFallback(next);
  }

  await writeLocalFallback(next);
  return next;
}

export async function reorderPromotionalBanners(
  orderedIds: string[]
): Promise<PromotionalBannerItem[]> {
  const current = await readPromotionalBanners();
  const byId = new Map(current.map((b) => [b.id, b]));
  const reordered: PromotionalBannerItem[] = [];

  for (const id of orderedIds) {
    const item = byId.get(id);
    if (item) {
      reordered.push({ ...item, sortOrder: reordered.length + 1 });
      byId.delete(id);
    }
  }
  for (const leftover of Array.from(byId.values())) {
    reordered.push({ ...leftover, sortOrder: reordered.length + 1 });
  }

  try {
    const supabase = getServiceSupabase();
    const { error } = await supabase
      .from('promotional_banners')
      .upsert(reordered.map(toDbRecord), { onConflict: 'id' });

    if (error && !isMissingTableError(error)) {
      throw new Error(error.message || 'Failed to reorder banners');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('promotional_banners')) {
      throw err;
    }
  }

  await writeLocalFallback(reordered);
  return reordered;
}

export async function restoreDefaultPromotionalBanners(): Promise<PromotionalBannerItem[]> {
  const current = await readPromotionalBanners();
  const existingIds = new Set(current.map((b) => b.id));
  const missingDefaults = DEFAULT_PROMOTIONAL_BANNERS.filter((d) => !existingIds.has(d.id));

  const next = [...current, ...missingDefaults].map((item, idx) => ({
    ...item,
    sortOrder: idx + 1,
    updatedAt: new Date().toISOString(),
  }));

  try {
    const supabase = getServiceSupabase();
    const { error } = await supabase
      .from('promotional_banners')
      .upsert(next.map(toDbRecord), { onConflict: 'id' });

    if (error && !isMissingTableError(error)) {
      throw new Error(error.message || 'Failed to restore defaults');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('promotional_banners')) {
      throw err;
    }
  }

  await writeLocalFallback(next);
  return next;
}
