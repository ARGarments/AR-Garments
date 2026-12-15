import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { calculateCheckoutPricing, CheckoutPricingError } from '@/lib/checkoutPricing';
import { isAdminRequest } from '@/lib/adminSession';
import { getAuthenticatedUser } from '@/lib/requestAuth';
import { resolveDispatchRouting } from '@/lib/deliveryPartners';
import { fetchLiveDeliveryZones, fetchLiveDeliveryPartners } from '@/lib/zoneSync';
import {
  Order,
  OrderItem,
  ReturnItemSelection,
  ShippingAddress,
  OrderStatus,
  memoryOrders,
} from '@/lib/orders';
import { generateNextOrderId } from '@/lib/orderIdGenerator';

function isValidUuid(val?: string | null): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
}

// ---------------------------------------------------------------------------
// GET /api/orders
//   ?all=true   → returns all orders (admin)
//   ?userId=xxx → returns orders for that user
// ---------------------------------------------------------------------------

function mapDbOrder(row: Record<string, unknown>): Order {
  const optionalString = (value: unknown): string | undefined =>
    value ? String(value) : undefined;

  let parsedItems: OrderItem[] = [];
  if (Array.isArray(row.items)) {
    parsedItems = row.items as OrderItem[];
  } else if (typeof row.items === 'string') {
    try {
      const p = JSON.parse(row.items);
      if (Array.isArray(p)) parsedItems = p;
    } catch {}
  }

  let rawShippingAddr: Record<string, unknown> = {};
  if (row.shipping_address && typeof row.shipping_address === 'object') {
    rawShippingAddr = row.shipping_address as Record<string, unknown>;
  } else if (typeof row.shipping_address === 'string') {
    try {
      const parsedAddr = JSON.parse(row.shipping_address);
      if (parsedAddr && typeof parsedAddr === 'object') {
        rawShippingAddr = parsedAddr as Record<string, unknown>;
      }
    } catch {}
  }

  let parsedReturnMeta: Record<string, unknown> | null = null;
  if (row.return_details && typeof row.return_details === 'object') {
    parsedReturnMeta = row.return_details as Record<string, unknown>;
  } else if (typeof row.return_details === 'string') {
    try {
      const p = JSON.parse(row.return_details);
      if (p && typeof p === 'object') parsedReturnMeta = p as Record<string, unknown>;
    } catch {}
  } else if (rawShippingAddr._returnMeta && typeof rawShippingAddr._returnMeta === 'object') {
    parsedReturnMeta = rawShippingAddr._returnMeta as Record<string, unknown>;
  } else if (rawShippingAddr._cancelMeta && typeof rawShippingAddr._cancelMeta === 'object') {
    parsedReturnMeta = rawShippingAddr._cancelMeta as Record<string, unknown>;
  }

  const {
    _returnMeta: _ignoredReturnMeta,
    _cancelMeta: _ignoredCancelMeta,
    ...cleanAddr
  } = rawShippingAddr;
  const shippingAddr: ShippingAddress = {
    fullName: String(cleanAddr.fullName || ''),
    phone: String(cleanAddr.phone || ''),
    addressLine1: String(cleanAddr.addressLine1 || ''),
    ...(cleanAddr.addressLine2 ? { addressLine2: String(cleanAddr.addressLine2) } : {}),
    city: String(cleanAddr.city || ''),
    state: String(cleanAddr.state || ''),
    pincode: String(cleanAddr.pincode || ''),
    ...(cleanAddr.gstCompanyName ? { gstCompanyName: String(cleanAddr.gstCompanyName) } : {}),
    ...(cleanAddr.gstin ? { gstin: String(cleanAddr.gstin) } : {}),
  };

  const returnImages = Array.isArray(parsedReturnMeta?.images)
    ? (parsedReturnMeta.images as unknown[]).map((u) => String(u)).filter(Boolean)
    : undefined;
  const returnComments = parsedReturnMeta?.comments
    ? String(parsedReturnMeta.comments)
    : undefined;
  const returnItems = Array.isArray(parsedReturnMeta?.items)
    ? (parsedReturnMeta.items as ReturnItemSelection[])
    : undefined;
  const resolvedReturnReason = parsedReturnMeta?.reason
    ? String(parsedReturnMeta.reason)
    : optionalString(row.return_reason);

  const rawName = row.user_name ? String(row.user_name).trim() : '';
  const resolvedUserName =
    rawName && rawName !== 'null' && rawName !== 'undefined'
      ? rawName
      : shippingAddr.fullName || (row.user_email ? String(row.user_email).split('@')[0] : 'Customer');

  return {
    id: String(row.id),
    userId: String(row.user_id),
    userName: resolvedUserName,
    userEmail: String(row.user_email || ''),
    items: parsedItems,
    shippingAddress: shippingAddr,
    paymentMethod: row.payment_method === 'online' ? 'online' : 'cod',
    paymentStatus:
      row.payment_status === 'paid' || row.payment_status === 'failed'
        ? row.payment_status
        : 'pending',
    ...(row.razorpay_order_id ? { razorpayOrderId: String(row.razorpay_order_id) } : {}),
    ...(row.razorpay_payment_id ? { razorpayPaymentId: String(row.razorpay_payment_id) } : {}),
    subtotal: Number(row.subtotal) || 0,
    discount: Number(row.discount) || 0,
    shipping: Number(row.shipping) || 0,
    total: Number(row.total) || 0,
    couponCode: row.coupon_code ? String(row.coupon_code) : undefined,
    status: (row.status as OrderStatus) || 'Pending',
    confirmedAt: optionalString(row.confirmed_at),
    packedAt: optionalString(row.packed_at),
    shippedAt: optionalString(row.shipped_at),
    outForDeliveryAt: optionalString(row.out_for_delivery_at),
    deliveredAt: optionalString(row.delivered_at),
    cancelledAt: optionalString(row.cancelled_at),
    cancellationReason: optionalString(row.cancellation_reason),
    cancelledBy:
      row.cancelled_by === 'customer' || row.cancelled_by === 'admin'
        ? row.cancelled_by
        : undefined,
    returnStatus: (row.return_status as Order['returnStatus']) || 'none',
    returnReason: resolvedReturnReason,
    ...(returnComments ? { returnComments } : {}),
    ...(returnImages && returnImages.length > 0 ? { returnImages } : {}),
    ...(returnItems && returnItems.length > 0 ? { returnItems } : {}),
    returnRequestedAt: optionalString(row.return_requested_at),
    refundStatus:
      row.refund_status === 'pending' ||
      row.refund_status === 'processed' ||
      row.refund_status === 'failed'
        ? row.refund_status
        : row.status === 'Cancelled' &&
            row.payment_method === 'online' &&
            row.payment_status === 'paid'
          ? 'pending'
          : 'not_required',
    refundId: optionalString(row.refund_id),
    refundedAt: optionalString(row.refunded_at),
    shiprocketOrderId: optionalString(row.shiprocket_order_id),
    shiprocketShipmentId: optionalString(row.shiprocket_shipment_id),
    courierName: optionalString(row.courier_name),
    awbNumber: optionalString(row.awb_number),
    trackingUrl: optionalString(row.tracking_url),
    trackingStatus: optionalString(row.tracking_status),
    currentLocation: optionalString(row.current_location),
    trackingUpdatedAt: optionalString(row.tracking_updated_at),
    deliveryPartnerId: optionalString(row.delivery_partner_id),
    deliveryPartnerName:
      optionalString(row.delivery_partner_name) || optionalString(row.courier_name),
    deliveryZoneId: optionalString(row.delivery_zone_id),
    deliveryZoneName: optionalString(row.delivery_zone_name),
    dispatchType: (row.dispatch_type as 'internal' | 'external') || 'internal',
    dispatchStatus: (row.dispatch_status as Order['dispatchStatus']) || 'pending',
    dispatchNotes: optionalString(row.dispatch_notes),
    createdAt: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
    updatedAt: optionalString(row.updated_at),
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all');
    const userId = searchParams.get('userId');

    if (all === 'true' && !isAdminRequest(request)) {
      return NextResponse.json(
        { success: false, error: 'Administrator access is required.' },
        { status: 403 }
      );
    }

    const authenticatedUser = all === 'true' ? null : getAuthenticatedUser(request);
    if (all !== 'true' && !authenticatedUser) {
      return NextResponse.json(
        { success: false, error: 'Please sign in to view your orders.' },
        { status: 401 }
      );
    }
    if (userId && authenticatedUser && userId !== authenticatedUser.id) {
      return NextResponse.json(
        { success: false, error: 'You cannot view another customer\u2019s orders.' },
        { status: 403 }
      );
    }

    const resolvedUserId = authenticatedUser?.id;

    // 1. Try querying Supabase
    try {
      const supabase = getServiceSupabase();
      let query = supabase.from('orders').select('*');

      if (all === 'true') {
        query = query.order('created_at', { ascending: false });
      } else if (resolvedUserId) {
        query = query.eq('user_id', resolvedUserId).order('created_at', { ascending: false });
      } else {
        return NextResponse.json(
          { success: false, error: 'Provide ?userId=xxx or ?all=true' },
          { status: 400 }
        );
      }

      const { data, error } = await query;
      const dbOrders = !error && Array.isArray(data) ? data.map(mapDbOrder) : [];

      // Merge DB orders with in-memory orders (avoid duplicates)
      const combined = [...dbOrders];
      for (const mOrder of memoryOrders) {
        if (!combined.some((o) => o.id === mOrder.id)) {
          if (all === 'true' || (resolvedUserId && mOrder.userId === resolvedUserId)) {
            combined.push(mOrder);
          }
        }
      }
      combined.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      return NextResponse.json(
        { success: true, orders: combined, total: combined.length },
        { status: 200 }
      );
    } catch {
      // Supabase table not created or error — fall back to memory
    }

    // 2. Fallback to in-memory store
    if (all === 'true') {
      const sorted = [...memoryOrders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      return NextResponse.json(
        { success: true, orders: sorted, total: sorted.length },
        { status: 200 }
      );
    }

    if (resolvedUserId) {
      const userOrders = memoryOrders
        .filter((o) => o.userId === resolvedUserId)
        .sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      return NextResponse.json(
        { success: true, orders: userOrders, total: userOrders.length },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Provide ?userId=xxx or ?all=true' },
      { status: 400 }
    );
  } catch (error) {
    console.error('[GET /api/orders] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// POST /api/orders  — place a new order (Stores in Supabase DB + memory)
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const authenticatedUser = getAuthenticatedUser(request);
  if (!authenticatedUser) {
    return NextResponse.json(
      { success: false, error: 'Please sign in before placing an order.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    const { items, shippingAddress, paymentMethod, total, couponCode } = body;

    const address = shippingAddress || body.deliveryAddress || body.address;
    const resolvedUserName =
      authenticatedUser.name ||
      address?.fullName ||
      authenticatedUser.email.split('@')[0] ||
      'Customer';

    // --- Basic validation ---
    if (!items?.length || !address || !paymentMethod || total === undefined) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: items, address, paymentMethod, total',
        },
        { status: 400 }
      );
    }

    if (!['cod', 'online'].includes(paymentMethod)) {
      return NextResponse.json(
        { success: false, error: "paymentMethod must be 'cod' or 'online'" },
        { status: 400 }
      );
    }

    if (paymentMethod === 'online') {
      return NextResponse.json(
        { success: false, error: 'Online orders must be created through Razorpay checkout.' },
        { status: 400 }
      );
    }

    const pricing = await calculateCheckoutPricing(
      items,
      couponCode,
      address?.pincode,
      address?.city,
      paymentMethod
    );
    const expectedTotal = Number(total);
    const priceDiff = Math.abs(expectedTotal - pricing.total);

    if (!Number.isFinite(expectedTotal) || (priceDiff > 5.0 && priceDiff > pricing.total * 0.15)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Your cart price changed. Refresh the cart and try again.',
          pricing,
        },
        { status: 409 }
      );
    }

    // Automatic Dispatch Routing based on shipping pincode with live database zones & partners
    const [liveZones, livePartners] = await Promise.all([
      fetchLiveDeliveryZones(),
      fetchLiveDeliveryPartners(),
    ]);
    const routing = resolveDispatchRouting(address.pincode || '', liveZones, livePartners);

    if (routing.isClosed === true) {
      return NextResponse.json(
        {
          success: false,
          error: `Delivery is temporarily closed for this area (${routing.zoneName || 'Selected Zone'}). Orders cannot be placed at this time. / आपके क्षेत्र में सेवा अभी बंद है।`,
        },
        { status: 503 }
      );
    }

    // --- Build order object ---
    const supabaseForId = getServiceSupabase();
    const newOrder: Order = {
      id: await generateNextOrderId(supabaseForId),
      userId: authenticatedUser.id,
      userName: resolvedUserName,
      userEmail: authenticatedUser.email,
      items: pricing.items,
      shippingAddress: address,
      paymentMethod,
      paymentStatus: 'pending',
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      shipping: pricing.shipping,
      total: pricing.total,
      ...(pricing.couponCode ? { couponCode: pricing.couponCode } : {}),
      status: 'Pending',
      deliveryPartnerId: routing.partnerId || undefined,
      deliveryPartnerName: routing.partnerName,
      deliveryZoneId: routing.zoneId || undefined,
      deliveryZoneName: routing.zoneName,
      dispatchType: routing.dispatchType,
      dispatchStatus: routing.dispatchStatus,
      dispatchNotes: routing.notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 1. Insert into Supabase Orders table
    try {
      const supabase = supabaseForId;

      // Core payload — guaranteed to work on foundational orders table schema
      const standardPayload = {
        id: newOrder.id,
        user_id: newOrder.userId,
        user_name: newOrder.userName,
        user_email: newOrder.userEmail,
        items: newOrder.items,
        shipping_address: newOrder.shippingAddress,
        payment_method: newOrder.paymentMethod,
        payment_status: newOrder.paymentStatus,
        subtotal: newOrder.subtotal,
        discount: newOrder.discount,
        shipping: newOrder.shipping,
        total: newOrder.total,
        coupon_code: newOrder.couponCode || null,
        status: newOrder.status,
        courier_name: newOrder.deliveryPartnerName || null,
      };

      // Sanitize UUID fields so Postgres UUID columns never throw invalid syntax errors
      const validPartnerId = isValidUuid(newOrder.deliveryPartnerId) ? newOrder.deliveryPartnerId : null;
      const validZoneId = isValidUuid(newOrder.deliveryZoneId) ? newOrder.deliveryZoneId : null;

      // First try: insert with dispatch routing columns (requires SQL migration)
      const { error: insertError } = await supabase.from('orders').insert({
        ...standardPayload,
        delivery_partner_id: validPartnerId,
        delivery_zone_id: validZoneId,
        dispatch_type: newOrder.dispatchType,
        dispatch_status: newOrder.dispatchStatus,
        dispatch_notes: newOrder.dispatchNotes || null,
      });

      if (insertError) {
        // Fallback: insert without dispatch columns (if SQL migration not yet run or column mismatch)
        console.warn(
          '[POST /api/orders] Full insert failed (' + insertError.code + '): ' + insertError.message + '. Retrying standard payload...'
        );
        const { error: fallbackError } = await supabase
          .from('orders')
          .insert(standardPayload);

        if (fallbackError) {
          console.error('[POST /api/orders] Standard insert ALSO failed:', fallbackError.message, fallbackError.code);
          return NextResponse.json(
            {
              success: false,
              error: `Database save error: ${fallbackError.message}`,
              code: fallbackError.code,
            },
            { status: 500 }
          );
        } else {
          console.log('[POST /api/orders] Standard insert succeeded for order:', newOrder.id);
        }
      } else {
        console.log('[POST /api/orders] Full insert with dispatch routing succeeded for order:', newOrder.id);
      }

      // Also persist/update address into user_addresses table in Supabase
      if (address && address.fullName && address.addressLine1 && address.city) {
        const { data: existingAddr } = await supabase
          .from('user_addresses')
          .select('id')
          .eq('user_id', newOrder.userId)
          .maybeSingle();

        if (existingAddr?.id) {
          await supabase
            .from('user_addresses')
            .update({
              full_name: address.fullName,
              phone: address.phone || '',
              address_line1: address.addressLine1,
              address_line2: address.addressLine2 || '',
              city: address.city,
              state: address.state || '',
              pincode: address.pincode || '',
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingAddr.id);
        } else {
          await supabase.from('user_addresses').insert({
            user_id: newOrder.userId,
            full_name: address.fullName,
            phone: address.phone || '',
            address_line1: address.addressLine1,
            address_line2: address.addressLine2 || '',
            city: address.city,
            state: address.state || '',
            pincode: address.pincode || '',
            is_default: true,
          });
        }
      }
    } catch (dbErr) {
      console.error('[POST /api/orders] Supabase unexpected exception:', dbErr);
    }

    // 2. Persist to in-memory store (always — ensures order is never lost)
    memoryOrders.unshift(newOrder);

    // 3. Allocate items to Party Stock Meter / Main Store batches & deduct stock
    try {
      const supabase = getServiceSupabase();
      const { createAllocation, getPartyBatches } = await import('@/lib/partyService');
      const allBatches = await getPartyBatches();
      const fs = await import('fs');
      const path = await import('path');
      const BATCHES_FILE = path.join(process.cwd(), 'data', 'product_party_batches.json');
      let batchesModified = false;

      for (const item of newOrder.items) {
        const itemQty = Number(item.quantity) || 1;

        // Find if this product belongs to a specific party batch
        const matchedBatch = allBatches.find((b) => b.productId === item.id && b.availableQuantity > 0)
          || allBatches.find((b) => b.productId === item.id);

        const assignedPartyId = matchedBatch ? matchedBatch.partyId : null;
        const unitCost = matchedBatch ? matchedBatch.partyCostPrice : 0;
        const sellingPrice = Number(item.numericPrice || item.price || 0);

        await createAllocation({
          orderId: newOrder.id,
          orderItemId: item.id,
          productId: item.id,
          productName: item.name,
          partyId: assignedPartyId,
          batchId: matchedBatch ? matchedBatch.id : null,
          quantity: itemQty,
          unitCostPrice: unitCost,
          unitSellingPrice: sellingPrice,
          status: 'allocated',
        });

        // Decrement available quantity from matched batch
        if (matchedBatch) {
          matchedBatch.availableQuantity = Math.max(0, (matchedBatch.availableQuantity || 0) - itemQty);
          matchedBatch.updatedAt = new Date().toISOString();
          batchesModified = true;

          try {
            await supabase
              .from('product_party_batches')
              .update({
                available_quantity: matchedBatch.availableQuantity,
                updated_at: matchedBatch.updatedAt,
              })
              .eq('id', matchedBatch.id);
          } catch {}
        }

        // Auto-decrement product and variant stock in Supabase
        if (item.id) {
          try {
            let baseProductId = String(item.id);

            // 1. Check if item represents a variant and deduct from product_variants
            const uuidMatch = String(item.id).match(/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
            const variantUuid = uuidMatch ? uuidMatch[0] : null;

            if (variantUuid) {
              const { data: vData } = await supabase
                .from('product_variants')
                .select('id, product_id, available_sets, total_stock_pieces, available_pieces, variant_type, pieces_per_set')
                .eq('id', variantUuid)
                .maybeSingle();

              if (vData) {
                baseProductId = vData.product_id || baseProductId;
                const isSet = vData.variant_type === 'set_size';
                const pps = Math.max(1, Number(vData.pieces_per_set) || 1);
                const piecesToDeduct = isSet ? itemQty * pps : itemQty;
                const setsToDeduct = isSet ? itemQty : Math.ceil(itemQty / pps);

                const newSets = Math.max(0, (Number(vData.available_sets) || 0) - setsToDeduct);
                const newPieces = Math.max(0, (Number(vData.total_stock_pieces) || 0) - piecesToDeduct);
                const newAvailPieces = Math.max(0, (Number(vData.available_pieces) || 0) - piecesToDeduct);

                await supabase
                  .from('product_variants')
                  .update({
                    available_sets: newSets,
                    total_stock_pieces: newPieces,
                    available_pieces: newAvailPieces,
                  })
                  .eq('id', vData.id);
              }
            } else if (String(item.id).includes('-')) {
              const parts = String(item.id).split('-');
              if (parts[0] === 'prod' && parts[1]) {
                baseProductId = `${parts[0]}-${parts[1]}`;
              }
            }

            // 2. Also deduct from main products table
            const { data: prodData } = await supabase
              .from('products')
              .select('id, stock, total_stock_pieces')
              .or(`id.eq.${item.id},id.eq.${baseProductId}`)
              .maybeSingle();

            if (prodData) {
              const currentStock = Number(prodData.stock) || 0;
              const newStock = Math.max(0, currentStock - itemQty);

              const prodUpdate: Record<string, any> = {
                stock: newStock,
              };

              if (prodData.total_stock_pieces !== null && prodData.total_stock_pieces !== undefined) {
                const currentPieces = Number(prodData.total_stock_pieces) || 0;
                prodUpdate.total_stock_pieces = Math.max(0, currentPieces - itemQty);
              }

              await supabase
                .from('products')
                .update(prodUpdate)
                .eq('id', prodData.id);
            }
          } catch (stockDeductErr) {
            console.warn(`[POST /api/orders] Could not deduct product/variant stock for ${item.id}:`, stockDeductErr);
          }
        }
      }

      if (batchesModified && fs.existsSync(path.join(process.cwd(), 'data'))) {
        fs.writeFileSync(BATCHES_FILE, JSON.stringify(allBatches, null, 2), 'utf8');
      }
    } catch (allocErr) {
      console.warn('Could not auto-create party allocation on order placement:', allocErr);
    }

    return NextResponse.json(
      { success: true, order: newOrder, orderId: newOrder.id },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/orders] Error:', error);
    if (error instanceof CheckoutPricingError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/orders — update order status (Admin)
// ---------------------------------------------------------------------------

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Administrator access is required.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const {
      orderId,
      status,
      deliveryPartnerId,
      deliveryPartnerName,
      dispatchStatus,
      dispatchNotes,
      awbNumber,
      trackingUrl,
    } = body;

    const allowedStatuses: OrderStatus[] = [
      'Pending',
      'Confirmed',
      'Processing',
      'Packed',
      'Shipped',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
    ];

    if (!orderId || !status || !allowedStatuses.includes(status as OrderStatus)) {
      return NextResponse.json(
        { success: false, error: 'A valid orderId and status are required.' },
        { status: 400 }
      );
    }

    const normalizedStatus = status as OrderStatus;
    const now = new Date().toISOString();
    const statusTimestampColumns: Partial<Record<OrderStatus, string>> = {
      Confirmed: 'confirmed_at',
      Processing: 'confirmed_at',
      Packed: 'packed_at',
      Shipped: 'shipped_at',
      'Out for Delivery': 'out_for_delivery_at',
      Delivered: 'delivered_at',
      Cancelled: 'cancelled_at',
    };
    const timestampColumn = statusTimestampColumns[normalizedStatus];
    const databaseUpdate: Record<string, string | null> = {
      status: normalizedStatus,
      updated_at: now,
    };
    if (timestampColumn) databaseUpdate[timestampColumn] = now;
    if (deliveryPartnerId !== undefined) databaseUpdate.delivery_partner_id = deliveryPartnerId || null;
    if (dispatchStatus !== undefined) databaseUpdate.dispatch_status = dispatchStatus;
    if (dispatchNotes !== undefined) databaseUpdate.dispatch_notes = dispatchNotes || null;
    if (awbNumber !== undefined) databaseUpdate.awb_number = awbNumber || null;
    if (trackingUrl !== undefined) databaseUpdate.tracking_url = trackingUrl || null;

    // 1. Update in Supabase
    let databaseUpdated = false;
    let databaseError: string | null = null;
    try {
      const supabase = getServiceSupabase();
      const { data, error } = await supabase
        .from('orders')
        .update(databaseUpdate)
        .eq('id', orderId)
        .select('id')
        .maybeSingle();

      if (error) {
        databaseError = error.message;
      } else {
        databaseUpdated = Boolean(data?.id);
      }
    } catch (error) {
      databaseError = error instanceof Error ? error.message : 'Unknown database error';
    }

    // 2. Update in-memory store
    const idx = memoryOrders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      const order = memoryOrders[idx];
      order.status = normalizedStatus;
      order.updatedAt = now;
      if (deliveryPartnerId !== undefined) order.deliveryPartnerId = deliveryPartnerId;
      if (deliveryPartnerName !== undefined) order.deliveryPartnerName = deliveryPartnerName;
      if (dispatchStatus !== undefined) order.dispatchStatus = dispatchStatus;
      if (dispatchNotes !== undefined) order.dispatchNotes = dispatchNotes;
      if (awbNumber !== undefined) order.awbNumber = awbNumber;
      if (trackingUrl !== undefined) order.trackingUrl = trackingUrl;
      if (normalizedStatus === 'Confirmed' || normalizedStatus === 'Processing') {
        order.confirmedAt = now;
      } else if (normalizedStatus === 'Packed') {
        order.packedAt = now;
      } else if (normalizedStatus === 'Shipped') {
        order.shippedAt = now;
      } else if (normalizedStatus === 'Out for Delivery') {
        order.outForDeliveryAt = now;
      } else if (normalizedStatus === 'Delivered') {
        order.deliveredAt = now;
      } else if (normalizedStatus === 'Cancelled') {
        order.cancelledAt = now;
      }
    }

    if (!databaseUpdated && idx === -1) {
      return NextResponse.json(
        {
          success: false,
          error: databaseError
            ? `Unable to save the order status: ${databaseError}`
            : 'Order not found.',
        },
        { status: databaseError ? 500 : 404 }
      );
    }

    // 3. Update Party Allocations and 7-day return window countdown
    try {
      const { getAllocations } = await import('@/lib/partyService');
      const allAllocations = await getAllocations();
      const orderAllocations = allAllocations.filter((a) => a.orderId === orderId);

      for (const alloc of orderAllocations) {
        if (normalizedStatus === 'Delivered') {
          alloc.status = 'delivered_hold';
          alloc.deliveredAt = now;
          // Calculate 7-day countdown: deliveredAt + 7 days
          const returnUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
          alloc.returnWindowUntil = returnUntil;
          alloc.updatedAt = now;
        } else if (normalizedStatus === 'Shipped' || normalizedStatus === 'Out for Delivery') {
          alloc.status = 'in_transit';
          alloc.updatedAt = now;
        } else if (normalizedStatus === 'Cancelled') {
          alloc.status = 'cancelled';
          alloc.updatedAt = now;
        }
      }

      // If status changed to Cancelled via standard PATCH, also restore inventory to products & batches
      if (normalizedStatus === 'Cancelled') {
        const orderData = memoryOrders.find((o) => o.id === orderId);
        let itemsToRestore = orderData?.items || [];
        if (itemsToRestore.length === 0) {
          try {
            const supabase = getServiceSupabase();
            const { data: dbO } = await supabase.from('orders').select('items').eq('id', orderId).maybeSingle();
            if (dbO?.items && Array.isArray(dbO.items)) {
              itemsToRestore = dbO.items;
            }
          } catch {}
        }

        const supabase = getServiceSupabase();
        const { getPartyBatches } = await import('@/lib/partyService');
        const allBatches = await getPartyBatches();
        let batchesRestored = false;

        for (const item of itemsToRestore) {
          const qty = Number(item.quantity) || 1;
          const pId = item.id;
          if (pId) {
            try {
              const { data: prodData } = await supabase
                .from('products')
                .select('id, stock, total_stock_pieces')
                .eq('id', pId)
                .maybeSingle();

              if (prodData) {
                const newStock = (Number(prodData.stock) || 0) + qty;
                const updatePayload: Record<string, any> = { stock: newStock };
                if (prodData.total_stock_pieces !== null && prodData.total_stock_pieces !== undefined) {
                  updatePayload.total_stock_pieces = (Number(prodData.total_stock_pieces) || 0) + qty;
                }
                await supabase.from('products').update(updatePayload).eq('id', pId);
                if (newStock > 0) {
                  try {
                    const { triggerRestockNotifications } = await import('@/lib/stockNotifications');
                    await triggerRestockNotifications({ productId: String(pId), newStock });
                  } catch {}
                }
              }
            } catch {}

            // Also restore batch
            const matchedBatch = allBatches.find((b) => b.productId === pId);
            if (matchedBatch) {
              matchedBatch.availableQuantity = (matchedBatch.availableQuantity || 0) + qty;
              matchedBatch.updatedAt = now;
              batchesRestored = true;
              try {
                await supabase.from('product_party_batches').update({
                  available_quantity: matchedBatch.availableQuantity,
                  updated_at: now,
                }).eq('id', matchedBatch.id);
              } catch {}
            }
          }
        }

        if (batchesRestored) {
          const fs = await import('fs');
          const path = await import('path');
          const batchFile = path.join(process.cwd(), 'data', 'product_party_batches.json');
          fs.writeFileSync(batchFile, JSON.stringify(allBatches, null, 2), 'utf8');
        }
      }

      // Persist allocation changes
      const fsModule = await import('fs');
      const pathModule = await import('path');
      const allocFile = pathModule.join(process.cwd(), 'data', 'order_item_party_allocations.json');
      fsModule.writeFileSync(allocFile, JSON.stringify(allAllocations, null, 2), 'utf8');
    } catch (allocUpdateErr) {
      console.warn('Could not update party allocations on status change:', allocUpdateErr);
    }

    return NextResponse.json({ success: true, orderId, status: normalizedStatus });
  } catch (error) {
    console.error('[PATCH /api/orders] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
