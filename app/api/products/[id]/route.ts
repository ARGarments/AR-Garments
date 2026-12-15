import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { slugifyProductName } from '@/lib/productSlug';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
};

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const rawParam = params?.id ? decodeURIComponent(params.id).trim() : '';
  if (!rawParam) {
    return NextResponse.json({ error: 'Product ID or name is required' }, { status: 400 });
  }

  const supabase = getAdminClient();

  // 1. Direct lookup by product ID (keeps all legacy /product/prod-... links working)
  const { data: byId } = await supabase
    .from('products')
    .select('*')
    .eq('id', rawParam)
    .maybeSingle();

  if (byId) {
    return NextResponse.json(byId, { headers: NO_STORE_HEADERS });
  }

  // 2. Slug lookup by product name (supports /product/product-name-slug links)
  const targetSlug = slugifyProductName(rawParam);
  if (targetSlug) {
    const { data: allProducts, error: listErr } = await supabase
      .from('products')
      .select('*');

    if (!listErr && Array.isArray(allProducts)) {
      const exactMatches = allProducts.filter(
        (p) => slugifyProductName(String(p.name || '')) === targetSlug
      );
      if (exactMatches.length > 0) {
        const activeMatch = exactMatches.find((p) => p.active !== false) || exactMatches[0];
        return NextResponse.json(activeMatch, { headers: NO_STORE_HEADERS });
      }
    }
  }

  return NextResponse.json({ error: 'Product not found' }, { status: 404 });
}
