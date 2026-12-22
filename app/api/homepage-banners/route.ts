import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  deleteExistingHomepageBanner,
  isValidBannerId,
  readHomepageBanners,
  restoreHomepageBanner,
  updateExistingHomepageBanner,
} from '@/lib/homepageBanners';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

// GET: list the 3 fixed existing homepage banners
export async function GET() {
  try {
    const banners = await readHomepageBanners();
    return NextResponse.json(banners, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('[GET /api/homepage-banners]', err);
    return NextResponse.json({ error: 'Failed to load homepage banners' }, { status: 500 });
  }
}

// PATCH: edit an existing banner slot (no creating new sections)
export async function PATCH(req: NextRequest) {
  try {
    const idParam = req.nextUrl.searchParams.get('id');
    const body = await req.json();
    const id = idParam || body.id;

    if (!isValidBannerId(id)) {
      return NextResponse.json(
        { error: 'Only existing homepage banner sections can be edited.' },
        { status: 400 }
      );
    }

    const updated = await updateExistingHomepageBanner(id, {
      title: body.title,
      subtitle: body.subtitle,
      buttonText: body.buttonText,
      buttonLink: body.buttonLink,
      image: body.image,
      mobileImage: body.mobileImage,
      deleted: body.deleted,
    });

    revalidatePath('/');
    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update banner';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE: mark an existing banner section as deleted (hides it from homepage)
export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!isValidBannerId(id)) {
      return NextResponse.json({ error: 'Invalid banner id' }, { status: 400 });
    }

    const updated = await deleteExistingHomepageBanner(id);
    revalidatePath('/');
    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete banner';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST: restore a deleted existing banner back to its default content (no arbitrary additions)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body?.action !== 'restore' || !isValidBannerId(body?.id)) {
      return NextResponse.json(
        { error: 'Adding new sections is disabled. Only existing banner sections can be edited or restored.' },
        { status: 400 }
      );
    }

    const updated = await restoreHomepageBanner(body.id);
    revalidatePath('/');
    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to restore banner';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
