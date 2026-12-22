import { promises as fs } from 'fs';
import path from 'path';
import { getServiceSupabase } from '@/lib/supabase';

export type HomepageBannerId = 'new-season' | 'sarees-collection' | 'suite-collection';

export interface HomepageBannerItem {
  id: HomepageBannerId;
  sectionLabel: string;
  slotGroup: 'primary' | 'collection';
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  mobileImage?: string;
  deleted: boolean;
  updatedAt?: string;
}

export const DEFAULT_HOMEPAGE_BANNERS: HomepageBannerItem[] = [
  {
    id: 'new-season',
    sectionLabel: 'Primary Spotlight Banner (New Season)',
    slotGroup: 'primary',
    title: 'New Season\nNew Styles',
    subtitle: 'Discover elegant ethnic wear crafted for your special moments.',
    buttonText: 'Shop Collection →',
    buttonLink: '/category',
    image: '/home-images/hero-image2.jpg',
    deleted: false,
  },
  {
    id: 'sarees-collection',
    sectionLabel: 'Collection Card 1 (Sarees Collection)',
    slotGroup: 'collection',
    title: 'Sarees Collection',
    subtitle: 'Grace in Every Drape',
    buttonText: 'Shop Sarees →',
    buttonLink: '/category?category=Sarees',
    image: '/home-images/hero-image6.jpg',
    deleted: false,
  },
  {
    id: 'suite-collection',
    sectionLabel: 'Collection Card 2 (Suite Collection)',
    slotGroup: 'collection',
    title: 'Suite Collection',
    subtitle: 'Unstitched Elegance, Endless Possibilities',
    buttonText: 'Shop Suits →',
    buttonLink: '/category?category=Suits+%26+Dress+Material',
    image: '/home-images/hero-image7.jpg',
    deleted: false,
  },
];

const DATA_FILE = path.join(process.cwd(), 'data', 'homepage_banners.json');

const ALLOWED_IDS = new Set<HomepageBannerId>([
  'new-season',
  'sarees-collection',
  'suite-collection',
]);

export function isValidBannerId(id: string | null | undefined): id is HomepageBannerId {
  return Boolean(id && ALLOWED_IDS.has(id as HomepageBannerId));
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    Boolean(error?.message?.includes('homepage_banners'))
  );
}

function mapDbRowToPartial(row: Record<string, unknown>): Partial<HomepageBannerItem> {
  return {
    id: row.id as HomepageBannerId,
    sectionLabel: typeof row.section_label === 'string' ? row.section_label : undefined,
    slotGroup:
      row.slot_group === 'primary' || row.slot_group === 'collection'
        ? row.slot_group
        : undefined,
    title: typeof row.title === 'string' ? row.title : undefined,
    subtitle: typeof row.subtitle === 'string' ? row.subtitle : undefined,
    buttonText: typeof row.button_text === 'string' ? row.button_text : undefined,
    buttonLink: typeof row.button_link === 'string' ? row.button_link : undefined,
    image: typeof row.image === 'string' ? row.image : undefined,
    mobileImage: typeof row.mobile_image === 'string' ? row.mobile_image : undefined,
    deleted: typeof row.deleted === 'boolean' ? row.deleted : false,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

function toDbRecord(item: HomepageBannerItem, sortOrder: number, includeMobileImage = true) {
  const base = {
    id: item.id,
    section_label: item.sectionLabel,
    slot_group: item.slotGroup,
    title: item.title,
    subtitle: item.subtitle,
    button_text: item.buttonText,
    button_link: item.buttonLink,
    image: item.image,
    deleted: item.deleted,
    sort_order: sortOrder,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
  return includeMobileImage ? { ...base, mobile_image: item.mobileImage || '' } : base;
}

function isMissingMobileImageColumnError(error: { code?: string; message?: string } | null): boolean {
  return (
    error?.code === 'PGRST204' ||
    error?.code === '42703' ||
    Boolean(error?.message?.includes('mobile_image'))
  );
}

function mergeWithDefaults(stored: Partial<HomepageBannerItem>[] | null): HomepageBannerItem[] {
  const byId = new Map<string, Partial<HomepageBannerItem>>();
  if (Array.isArray(stored)) {
    for (const item of stored) {
      if (item && isValidBannerId(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  return DEFAULT_HOMEPAGE_BANNERS.map((def) => {
    const saved = byId.get(def.id);
    if (!saved) return { ...def };
    const safeImage =
      typeof saved.image === 'string' && saved.image && !saved.image.startsWith('blob:')
        ? saved.image
        : def.image;

    const safeMobileImage =
      typeof saved.mobileImage === 'string' && !saved.mobileImage.startsWith('blob:')
        ? saved.mobileImage
        : '';

    return {
      id: def.id,
      sectionLabel: def.sectionLabel,
      slotGroup: def.slotGroup,
      title: typeof saved.title === 'string' ? saved.title : def.title,
      subtitle: typeof saved.subtitle === 'string' ? saved.subtitle : def.subtitle,
      buttonText:
        typeof saved.buttonText === 'string' && saved.buttonText.trim()
          ? saved.buttonText
          : def.buttonText,
      buttonLink:
        typeof saved.buttonLink === 'string' && saved.buttonLink.trim()
          ? saved.buttonLink
          : def.buttonLink,
      image: safeImage,
      mobileImage: safeMobileImage,
      deleted: typeof saved.deleted === 'boolean' ? saved.deleted : false,
      updatedAt: saved.updatedAt,
    };
  });
}

async function readLocalBannersFallback(): Promise<HomepageBannerItem[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<HomepageBannerItem>[];
    return mergeWithDefaults(parsed);
  } catch {
    return DEFAULT_HOMEPAGE_BANNERS.map((b) => ({ ...b }));
  }
}

async function writeLocalBannersFallback(banners: HomepageBannerItem[]): Promise<void> {
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(banners, null, 2), 'utf-8');
  } catch {
    // ignore read-only FS environments
  }
}

export async function readHomepageBanners(): Promise<HomepageBannerItem[]> {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('homepage_banners')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) {
      if (!isMissingTableError(error)) {
        console.error('[readHomepageBanners Supabase]', error);
      }
      return readLocalBannersFallback();
    }

    if (!Array.isArray(data) || data.length === 0) {
      // Seed defaults cleanly into Supabase if table exists and is empty
      const localSeed = await readLocalBannersFallback();
      const seedRows = localSeed.map((b, idx) => toDbRecord(b, idx + 1, true));
      const { error: seedErr } = await supabase
        .from('homepage_banners')
        .upsert(seedRows, { onConflict: 'id' });
      if (seedErr && isMissingMobileImageColumnError(seedErr)) {
        await supabase
          .from('homepage_banners')
          .upsert(localSeed.map((b, idx) => toDbRecord(b, idx + 1, false)), { onConflict: 'id' });
      }
      return localSeed;
    }

    const mapped = (data as Record<string, unknown>[]).map(mapDbRowToPartial);
    const merged = mergeWithDefaults(mapped);
    // Preserve local mobileImage if Supabase table hasn't added mobile_image column yet
    const hasMobileCol = 'mobile_image' in (data[0] as Record<string, unknown>);
    if (!hasMobileCol) {
      const local = await readLocalBannersFallback();
      const localMap = new Map(local.map((item) => [item.id, item.mobileImage || '']));
      return merged.map((item) => ({
        ...item,
        mobileImage: localMap.get(item.id) || item.mobileImage || '',
      }));
    }
    return merged;
  } catch {
    return readLocalBannersFallback();
  }
}

export async function updateExistingHomepageBanner(
  id: HomepageBannerId,
  patch: Partial<
    Pick<
      HomepageBannerItem,
      'title' | 'subtitle' | 'buttonText' | 'buttonLink' | 'image' | 'mobileImage' | 'deleted'
    >
  >
): Promise<HomepageBannerItem[]> {
  if (patch.image?.startsWith('blob:') || patch.mobileImage?.startsWith('blob:')) {
    throw new Error('Temporary blob URLs cannot be saved. Please upload to ImageKit.');
  }

  const current = await readHomepageBanners();
  const next = current.map((banner) => {
    if (banner.id !== id) return banner;
    return {
      ...banner,
      title: patch.title !== undefined ? patch.title : banner.title,
      subtitle: patch.subtitle !== undefined ? patch.subtitle : banner.subtitle,
      buttonText: patch.buttonText !== undefined ? patch.buttonText : banner.buttonText,
      buttonLink: patch.buttonLink !== undefined ? patch.buttonLink : banner.buttonLink,
      image: patch.image !== undefined ? patch.image : banner.image,
      mobileImage: patch.mobileImage !== undefined ? patch.mobileImage : banner.mobileImage || '',
      deleted: patch.deleted !== undefined ? patch.deleted : banner.deleted,
      updatedAt: new Date().toISOString(),
    };
  });

  const targetIndex = next.findIndex((b) => b.id === id);
  const updatedBanner = next[targetIndex];

  try {
    const supabase = getServiceSupabase();
    let { error } = await supabase
      .from('homepage_banners')
      .upsert(toDbRecord(updatedBanner, targetIndex + 1, true), { onConflict: 'id' });

    if (error && isMissingMobileImageColumnError(error)) {
      const retry = await supabase
        .from('homepage_banners')
        .upsert(toDbRecord(updatedBanner, targetIndex + 1, false), { onConflict: 'id' });
      error = retry.error;
    }

    if (error) {
      if (!isMissingTableError(error)) {
        throw new Error(error.message || 'Failed to save banner in Supabase');
      }
      await writeLocalBannersFallback(next);
      return next;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('homepage_banners')) {
      throw err;
    }
    await writeLocalBannersFallback(next);
  }

  await writeLocalBannersFallback(next);
  return next;
}

export async function deleteExistingHomepageBanner(
  id: HomepageBannerId
): Promise<HomepageBannerItem[]> {
  return updateExistingHomepageBanner(id, { deleted: true });
}

export async function restoreHomepageBanner(
  id: HomepageBannerId
): Promise<HomepageBannerItem[]> {
  const def = DEFAULT_HOMEPAGE_BANNERS.find((b) => b.id === id);
  if (!def) {
    throw new Error('Unknown homepage banner slot');
  }
  return updateExistingHomepageBanner(id, {
    title: def.title,
    subtitle: def.subtitle,
    buttonText: def.buttonText,
    buttonLink: def.buttonLink,
    image: def.image,
    mobileImage: '',
    deleted: false,
  });
}
