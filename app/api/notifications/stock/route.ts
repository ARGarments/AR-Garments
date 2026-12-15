import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminSession';
import { getAuthenticatedUser } from '@/lib/requestAuth';
import {
  createStockNotifyRequest,
  getAdminStockNotifications,
  getUserStockNotifications,
  markAdminNotificationsRead,
  markUserNotificationsRead,
} from '@/lib/stockNotifications';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_CACHE = { 'Cache-Control': 'no-store, max-age=0' };

// GET /api/notifications/stock?scope=admin|user
export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get('scope') || 'user';

  if (scope === 'admin') {
    if (!isAdminRequest(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_CACHE });
    }
    const result = await getAdminStockNotifications();
    return NextResponse.json(result, { headers: NO_CACHE });
  }

  const user = getAuthenticatedUser(request);
  const queryUserId = request.nextUrl.searchParams.get('userId') || '';
  const queryEmail = request.nextUrl.searchParams.get('email') || '';
  const queryPhone = request.nextUrl.searchParams.get('phone') || '';

  const effectiveUser = user
    ? { userId: user.id, email: user.email, phone: user.phone }
    : { userId: queryUserId, email: queryEmail, phone: queryPhone };

  const result = await getUserStockNotifications(effectiveUser);
  return NextResponse.json(result, { headers: NO_CACHE });
}

// POST /api/notifications/stock — Customer clicks "Notify Me When Available"
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const user = getAuthenticatedUser(request);

    const productId = String(body.productId || '').trim();
    const variantId = String(body.variantId || '').trim();
    const productName = String(body.productName || '').trim();
    const productImage = String(body.productImage || '').trim();

    const userId = user?.id || String(body.userId || '').trim();
    const customerName = user?.name || String(body.customerName || '').trim();
    const customerEmail = user?.email || String(body.customerEmail || '').trim();
    const customerPhone = user?.phone || String(body.customerPhone || '').trim();

    if (!productId || !productName) {
      return NextResponse.json(
        { error: 'Product information is required.' },
        { status: 400, headers: NO_CACHE }
      );
    }

    if (!userId && !customerEmail && !customerPhone) {
      return NextResponse.json(
        { error: 'Please provide your phone number or email address to receive restock alerts.' },
        { status: 400, headers: NO_CACHE }
      );
    }

    const result = await createStockNotifyRequest({
      productId,
      variantId,
      productName,
      productImage,
      userId,
      customerName,
      customerEmail,
      customerPhone,
    });

    return NextResponse.json(
      {
        success: true,
        alreadyRequested: result.alreadyRequested,
        request: result.request,
      },
      { status: result.alreadyRequested ? 200 : 201, headers: NO_CACHE }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save notification request';
    console.error('[POST /api/notifications/stock] Error:', msg);
    return NextResponse.json({ error: msg }, { status: 500, headers: NO_CACHE });
  }
}

// PATCH /api/notifications/stock — Mark notifications read (admin or user)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const scope = String(body.scope || 'user');
    const id = body.id ? String(body.id) : undefined;

    if (scope === 'admin') {
      if (!isAdminRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_CACHE });
      }
      await markAdminNotificationsRead(id);
      return NextResponse.json({ success: true }, { headers: NO_CACHE });
    }

    const user = getAuthenticatedUser(request);
    const effectiveUser = user
      ? { userId: user.id, email: user.email, phone: user.phone }
      : {
          userId: String(body.userId || ''),
          email: String(body.email || ''),
          phone: String(body.phone || ''),
        };

    await markUserNotificationsRead(effectiveUser, id);
    return NextResponse.json({ success: true }, { headers: NO_CACHE });
  } catch (err: unknown) {
    console.error('[PATCH /api/notifications/stock] Error:', err);
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500, headers: NO_CACHE });
  }
}
