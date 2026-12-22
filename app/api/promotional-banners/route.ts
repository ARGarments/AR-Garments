import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAdminRequest } from '@/lib/adminSession';
import {
  createPromotionalBanner,
  deletePromotionalBanner,
  readPromotionalBanners,
  reorderPromotionalBanners,
  restoreDefaultPromotionalBanners,
  updatePromotionalBanner,
} from '@/lib/promotionalBanners';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

export async function GET() {
  try {
    const banners = await readPromotionalBanners();
    return NextResponse.json(banners, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('[GET /api/promotional-banners]', err);
    return NextResponse.json(
      { error: 'Failed to load promotional banners' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: 'Admin authentication required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = await req.json();

    if (body?.action === 'restore-defaults') {
      const restored = await restoreDefaultPromotionalBanners();
      revalidatePath('/');
      return NextResponse.json(restored, { headers: NO_STORE_HEADERS });
    }

    const created = await createPromotionalBanner({
      id: body.id,
      title: body.title,
      subtitle: body.subtitle,
      buttonText: body.buttonText,
      buttonLink: body.buttonLink,
      image: body.image,
      mobileImage: body.mobileImage,
      active: body.active,
      sortOrder: body.sortOrder,
    });

    revalidatePath('/');
    return NextResponse.json(created, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create banner';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: 'Admin authentication required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const idParam = req.nextUrl.searchParams.get('id');
    const body = await req.json();

    if (body?.action === 'reorder' && Array.isArray(body.orderedIds)) {
      const reordered = await reorderPromotionalBanners(body.orderedIds);
      revalidatePath('/');
      return NextResponse.json(reordered, { headers: NO_STORE_HEADERS });
    }

    const id = idParam || body.id;
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { error: 'Missing banner id' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await updatePromotionalBanner(id, {
      title: body.title,
      subtitle: body.subtitle,
      buttonText: body.buttonText,
      buttonLink: body.buttonLink,
      image: body.image,
      mobileImage: body.mobileImage,
      active: body.active,
      sortOrder: body.sortOrder,
    });

    revalidatePath('/');
    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update banner';
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE_HEADERS });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: 'Admin authentication required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { error: 'Missing banner id' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const updated = await deletePromotionalBanner(id);
    revalidatePath('/');
    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete banner';
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
