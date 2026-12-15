import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/adminSession';
import { DeliveryZone, getSharedMemoryZones, updateMemoryZoneActive } from '@/lib/deliveryPartners';
import {
  readLocalDeliveryZones,
  writeLocalDeliveryZones,
  syncSingleZoneActive,
  resolveCanonicalZone,
  fetchLiveDeliveryZones,
} from '@/lib/zoneSync';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0, s-maxage=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'Pragma': 'no-cache',
  'Expires': '0',
};

const isUUID = (val: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

// ─── GET /api/admin/delivery-zones ──────────────────────────────────────────
export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403, headers: NO_STORE_HEADERS });
  }

  try {
    const zones = await fetchLiveDeliveryZones();
    return NextResponse.json({ success: true, zones }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.warn('Error fetching delivery zones, using local fallback:', err);
    return NextResponse.json({ success: true, zones: readLocalDeliveryZones() }, { headers: NO_STORE_HEADERS });
  }
}

// ─── Helper to Process a Single Zone ────────────────────────────────────────
async function processZoneUpdate(
  zoneItem: Record<string, unknown>,
  supabase: ReturnType<typeof getServiceSupabase>,
  now: string
) {
  const id = zoneItem.id ? String(zoneItem.id) : '';
  const rawKey = zoneItem.zoneKey || zoneItem.zone_key || zoneItem.name || id ? String(zoneItem.zoneKey || zoneItem.zone_key || zoneItem.name || id) : '';
  const canonical = resolveCanonicalZone(rawKey);

  const name = zoneItem.name ? String(zoneItem.name).trim() : (canonical ? canonical.deliveryName : undefined);
  const description = zoneItem.description !== undefined ? (zoneItem.description ? String(zoneItem.description).trim() : null) : undefined;
  const defaultPartnerId = zoneItem.defaultPartnerId !== undefined ? (zoneItem.defaultPartnerId || null) : undefined;
  const fallbackPartnerId = zoneItem.fallbackPartnerId !== undefined ? (zoneItem.fallbackPartnerId || null) : undefined;
  const isActive = zoneItem.isActive !== undefined ? Boolean(zoneItem.isActive) : undefined;
  const priority = zoneItem.priority !== undefined ? (Number(zoneItem.priority) || 1) : (canonical ? canonical.priority : undefined);
  const pincodes = Array.isArray(zoneItem.pincodes) ? zoneItem.pincodes : undefined;

  const canonicalKey = canonical ? canonical.deliveryZoneKey : rawKey;
  const targetShippingId = canonical ? canonical.shippingId : 'zone_nagar_nigam';

  // 1. Two-way sync across all local and memory stores
  if (isActive !== undefined && canonical) {
    await syncSingleZoneActive(canonical.deliveryZoneKey, isActive, now);
  }

  // 2. Update local delivery_zones.json
  const localZones = readLocalDeliveryZones();
  const lIdx = localZones.findIndex(
    (z) => z.id === id || z.zoneKey === canonicalKey || (canonical && resolveCanonicalZone(z.zoneKey || z.name || z.id)?.deliveryZoneKey === canonical.deliveryZoneKey)
  );

  if (lIdx !== -1) {
    localZones[lIdx] = {
      ...localZones[lIdx],
      ...(name ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(defaultPartnerId !== undefined ? { defaultPartnerId: defaultPartnerId ? String(defaultPartnerId) : null } : {}),
      ...(fallbackPartnerId !== undefined ? { fallbackPartnerId: fallbackPartnerId ? String(fallbackPartnerId) : null } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(Array.isArray(pincodes) ? { pincodes: pincodes.map(String) } : {}),
      updatedAt: now,
    };
    writeLocalDeliveryZones(localZones);
  }

  // 3. Update Supabase delivery_zones & zone_shipping_settings (resilient)
  try {
    const updates: Record<string, unknown> = { updated_at: now };
    if (name) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (defaultPartnerId !== undefined) updates.default_partner_id = defaultPartnerId;
    if (fallbackPartnerId !== undefined) updates.fallback_partner_id = fallbackPartnerId;
    if (isActive !== undefined) updates.is_active = isActive;
    if (priority !== undefined) updates.priority = priority;

    if (id && isUUID(id)) {
      await supabase.from('delivery_zones').update(updates).eq('id', id);
    }
    await supabase.from('delivery_zones').update(updates).eq('zone_key', canonicalKey);

    if (isActive !== undefined) {
      await supabase
        .from('zone_shipping_settings')
        .update({ is_active: isActive, updated_at: now })
        .eq('id', targetShippingId);

      try {
        await supabase
          .from('shipping_settings')
          .update({ free_shipping_enabled: isActive })
          .eq('id', 1);
      } catch {}
    }

    if (Array.isArray(pincodes) && id && isUUID(id)) {
      await supabase.from('delivery_zone_pincodes').delete().eq('zone_id', id);
      const rowsToInsert = pincodes
        .map((p) => String(p).trim())
        .filter(Boolean)
        .map((pin) => ({
          zone_id: id,
          pincode: pin.length === 6 ? pin : null,
          pincode_prefix: pin.length < 6 ? pin : null,
        }));
      if (rowsToInsert.length > 0) {
        await supabase.from('delivery_zone_pincodes').insert(rowsToInsert);
      }
    }
  } catch (dbErr) {
    console.warn(`Supabase update notice for ${canonicalKey}:`, dbErr);
  }
}

// ─── PUT /api/admin/delivery-zones ──────────────────────────────────────────
export async function PUT(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403, headers: NO_STORE_HEADERS });
  }

  try {
    const body = await request.json();
    const zoneList: Record<string, unknown>[] = Array.isArray(body)
      ? body
      : Array.isArray(body?.zones)
      ? body.zones
      : [body];

    if (zoneList.length === 0) {
      return NextResponse.json({ success: false, error: 'No zones provided' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const supabase = getServiceSupabase();
    const now = new Date().toISOString();

    for (const item of zoneList) {
      if (item && typeof item === 'object') {
        await processZoneUpdate(item, supabase, now);
      }
    }

    const freshZones = readLocalDeliveryZones();
    return NextResponse.json({
      success: true,
      zones: freshZones,
      message: 'Delivery zones updated and synchronized successfully',
    }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to update zones' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

// ─── PATCH /api/admin/delivery-zones (Dedicated single-zone / toggle endpoint) ───
export async function PATCH(request: NextRequest) {
  return PUT(request);
}
