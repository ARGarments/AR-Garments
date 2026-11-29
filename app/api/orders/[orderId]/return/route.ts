import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/requestAuth';
import { getServiceSupabase } from '@/lib/supabase';
import { memoryOrders } from '@/lib/orders';
import { readLocalShippingSettings, resolveCanonicalZone } from '@/lib/zoneSync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: {
    orderId: string;
  };
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Please sign in to request a return.' },
        { status: 401 }
      );
    }

    const orderId = decodeURIComponent(context.params.orderId || '').trim();
    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Order ID is required.' },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 3) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid return reason (at least 3 characters).' },
        { status: 400 }
      );
    }

    const supabase = getServiceSupabase();
    const { data: orderData, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    const memOrder = memoryOrders.find((o) => o.id === orderId);

    if ((orderError || !orderData) && !memOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found.' },
        { status: 404 }
      );
    }

    const targetOrder = orderData || memOrder;

    // Verify ownership
    if (targetOrder.user_id && targetOrder.user_id !== user.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized to return this order.' },
        { status: 403 }
      );
    }

    // Must be Delivered
    const orderStatus = targetOrder.status;
    if (orderStatus !== 'Delivered') {
      return NextResponse.json(
        { success: false, error: 'Returns can only be requested once an order is delivered.' },
        { status: 400 }
      );
    }

    // Determine zone and return policy
    const shippingAddress = targetOrder.shipping_address || targetOrder.shippingAddress || {};
    const pincode = String(shippingAddress.pincode || '').trim();
    const zoneName = String(targetOrder.delivery_zone_name || targetOrder.deliveryZoneName || '');
    const canonical = resolveCanonicalZone(zoneName || pincode);

    const localSettings = readLocalShippingSettings();
    const zoneSetting = canonical
      ? localSettings.find((s) => s.id === canonical.shippingId)
      : localSettings[0];

    const returnDays = zoneSetting?.returnWindowDays ?? 0;
    const isReturnEnabled = zoneSetting?.isReturnEnabled !== false && returnDays > 0;

    if (!isReturnEnabled || returnDays <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Return Not Available for this Zone / इस क्षेत्र में वापसी उपलब्ध नहीं है।',
        },
        { status: 400 }
      );
    }

    // Check time limit
    const deliveredAtStr = targetOrder.delivered_at || targetOrder.deliveredAt || targetOrder.updated_at || targetOrder.updatedAt || targetOrder.created_at || targetOrder.createdAt;
    const deliveredTime = deliveredAtStr ? new Date(deliveredAtStr).getTime() : Date.now();
    const daysSinceDelivery = (Date.now() - deliveredTime) / (1000 * 60 * 60 * 24);

    if (daysSinceDelivery > returnDays) {
      return NextResponse.json(
        {
          success: false,
          error: `Return window expired. Returns must be requested within ${returnDays} days of delivery.`,
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    // 1. Update in Supabase
    try {
      await supabase
        .from('orders')
        .update({
          return_status: 'requested',
          return_reason: reason,
          return_requested_at: now,
          updated_at: now,
        })
        .eq('id', orderId);
    } catch (dbErr) {
      console.warn('Supabase update notice for return:', dbErr);
    }

    // 2. Update memory store
    if (memOrder) {
      memOrder.returnStatus = 'requested';
      memOrder.returnReason = reason;
      memOrder.returnRequestedAt = now;
      memOrder.updatedAt = now;
    }

    return NextResponse.json({
      success: true,
      message: 'Return request submitted successfully. Our team will verify and process it shortly.',
      returnStatus: 'requested',
      returnReason: reason,
      returnRequestedAt: now,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to process return request' },
      { status: 500 }
    );
  }
}
