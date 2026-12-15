import type { Metadata } from 'next';
import { getServiceSupabase } from '@/lib/supabase';
import { slugifyProductName } from '@/lib/productSlug';

interface ProductMetaRow {
  id: string;
  name: string;
  price?: number | string | null;
  numeric_price?: number | null;
  image?: string | null;
  images?: unknown;
  category?: string | null;
  description?: string | null;
  set_size?: number | null;
}

async function resolveProductForMeta(rawId: string): Promise<ProductMetaRow | null> {
  const decoded = decodeURIComponent(rawId || '').trim();
  if (!decoded) return null;

  try {
    const supabase = getServiceSupabase();
    const { data: exact } = await supabase
      .from('products')
      .select('id, name, price, numeric_price, image, images, category, description, set_size')
      .eq('id', decoded)
      .maybeSingle();

    if (exact) return exact as ProductMetaRow;

    const targetSlug = slugifyProductName(decoded);
    const { data: all } = await supabase
      .from('products')
      .select('id, name, price, numeric_price, image, images, category, description, set_size')
      .eq('active', true);

    if (!Array.isArray(all)) return null;
    const matched = all.find(
      (row) => slugifyProductName(String(row.name || '')) === targetSlug
    );
    return (matched as ProductMetaRow) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await resolveProductForMeta(id);
  if (!product) {
    return {
      title: 'Product | AR Garments',
    };
  }

  const gallery = Array.isArray(product.images)
    ? product.images.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : [];
  const primaryImage = gallery[0] || product.image || '/home-images/hero-image1.jpg';
  const rate = product.numeric_price ?? product.price ?? '';
  const description = [
    rate ? `Wholesale Rate: ₹${rate}/Pc` : null,
    product.set_size ? `Set Size: ${product.set_size} Pcs` : null,
    product.category ? `Category: ${product.category}` : null,
    product.description ? String(product.description).slice(0, 120) : null,
  ]
    .filter(Boolean)
    .join(' • ');

  return {
    title: `${product.name} | AR Garments`,
    description: description || `Shop ${product.name} at wholesale rates on AR Garments.`,
    openGraph: {
      title: product.name,
      description: description || `Shop ${product.name} on AR Garments`,
      type: 'website',
      images: [
        {
          url: primaryImage,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description: description || `Shop ${product.name} on AR Garments`,
      images: [primaryImage],
    },
  };
}

export default function ProductDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
