import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0, s-maxage=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
};

// GET /api/hero-slides — fetch all slides ordered by sort_order
export async function GET() {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('hero_slides')
    .select('*')
    .order('sort_order');

  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
  return NextResponse.json(data, { headers: NO_STORE_HEADERS });
}

// POST /api/hero-slides — create a new slide
export async function POST(request: Request) {
  const body = await request.json();
  const supabase = getServiceSupabase();

  const { data, error } = await supabase
    .from('hero_slides')
    .insert({
      id: body.id || `slide-${Date.now()}`,
      title: body.title,
      subtitle: body.subtitle,
      button_text: body.buttonText ?? 'Shop Now',
      button_link: body.buttonLink ?? '/category',
      image: body.image,
      label: body.label ?? 'Timeless Ethnic Wear',
      active: body.active ?? true,
      sort_order: body.order ?? 0,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath('/');
  return NextResponse.json(data, { status: 201, headers: NO_STORE_HEADERS });
}

// PATCH /api/hero-slides?id=... — update a slide
export async function PATCH(request: Request) {
  const body = await request.json();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const supabase = getServiceSupabase();
  const patch: Record<string, unknown> = {};
  if (body.title !== undefined) patch.title = body.title;
  if (body.subtitle !== undefined) patch.subtitle = body.subtitle;
  if (body.buttonText !== undefined) patch.button_text = body.buttonText;
  if (body.buttonLink !== undefined) patch.button_link = body.buttonLink;
  if (body.image !== undefined) patch.image = body.image;
  if (body.label !== undefined) patch.label = body.label;
  if (body.active !== undefined) patch.active = body.active;
  if (body.order !== undefined) patch.sort_order = body.order;

  const { data, error } = await supabase
    .from('hero_slides')
    .update(patch)
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath('/');
  return NextResponse.json(data, { headers: NO_STORE_HEADERS });
}

// DELETE /api/hero-slides?id=... — delete a slide
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const supabase = getServiceSupabase();
  const { error } = await supabase.from('hero_slides').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath('/');
  return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
}
