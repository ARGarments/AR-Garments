import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminSession';
import { getServiceSupabase } from '@/lib/supabase';
import {
  DEFAULT_ZONE_SETTINGS,
  ZoneShippingSetting,
} from '@/lib/zoneShipping';
import {
  readLocalShippingSettings,
  writeLocalShippingSettings,
  syncSingleZoneActive,
  resolveCanonicalZone,
  getMergedShippingSettings,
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

// GET /api/shipping-settings — Returns all 3 zone configurations
export async function GET(): Promise<NextResponse> {
  try {
    const mapped = await getMergedShippingSettings();
    return NextResponse.json(mapped, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    console.warn('Error fetching zone shipping settings, using local fallback:', error);
    return NextResponse.json(readLocalShippingSettings(), { headers: NO_STORE_HEADERS });
  }
}

// PATCH /api/shipping-settings — Updates 3 zone configurations
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: 'Admin authentication is required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const zones = Array.isArray(body)
      ? body
      : Array.isArray(body?.zones)
      ? body.zones
      : [body];

    if (!Array.isArray(zones) || zones.length === 0) {
      return NextResponse.json(
        { error: 'Invalid payload: zones array required.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    // Always merge against authoritative live settings (Supabase + local), never stale local-only file
    const currentLocal = (await getMergedShippingSettings()).map((z) => ({ ...z }));
    const modifiedZoneIds = new Set<string>();

    // 1. Process and merge ONLY each zone present in payload
    for (const z of zones) {
      if (!z || typeof z !== 'object') continue;
      const rawId = String(z.id || z.zoneName || z.name || '');
      const canonical = resolveCanonicalZone(rawId);
      const targetId = canonical ? canonical.shippingId : rawId;

      const idx = currentLocal.findIndex(
        (item) => item.id === targetId || (canonical && resolveCanonicalZone(item.id)?.shippingId === canonical.shippingId)
      );

      const isActive = z.isActive !== undefined ? Boolean(z.isActive) : (z.is_active !== undefined ? Boolean(z.is_active) : undefined);

      if (idx !== -1) {
        if (isActive !== undefined) currentLocal[idx].isActive = isActive;
        if (z.zoneName) currentLocal[idx].zoneName = String(z.zoneName);
        if (z.zoneNameHi) currentLocal[idx].zoneNameHi = String(z.zoneNameHi);
        if (z.freeDeliveryThreshold !== undefined) currentLocal[idx].freeDeliveryThreshold = Math.max(0, Number(z.freeDeliveryThreshold) || 0);
        if (z.isDeliveryFeeEnabled !== undefined) currentLocal[idx].isDeliveryFeeEnabled = Boolean(z.isDeliveryFeeEnabled);
        if (z.standardDeliveryFee !== undefined) currentLocal[idx].standardDeliveryFee = Math.max(0, Number(z.standardDeliveryFee) || 0);
        if (z.isFreeDeliveryEnabled !== undefined) currentLocal[idx].isFreeDeliveryEnabled = Boolean(z.isFreeDeliveryEnabled);
        if (z.allowCod !== undefined) currentLocal[idx].allowCod = Boolean(z.allowCod);
        if (z.isOnlineDiscountEnabled !== undefined) currentLocal[idx].isOnlineDiscountEnabled = Boolean(z.isOnlineDiscountEnabled);
        if (z.onlinePaymentDiscount !== undefined) currentLocal[idx].onlinePaymentDiscount = Math.max(0, Math.min(100, Number(z.onlinePaymentDiscount) || 0));
        if (z.isReturnEnabled !== undefined) currentLocal[idx].isReturnEnabled = Boolean(z.isReturnEnabled);
        if (z.returnWindowDays !== undefined) currentLocal[idx].returnWindowDays = Math.max(0, Number(z.returnWindowDays) || 0);
        if (z.isExtraChargeEnabled !== undefined) currentLocal[idx].isExtraChargeEnabled = Boolean(z.isExtraChargeEnabled);
        if (z.extraChargeAmount !== undefined) currentLocal[idx].extraChargeAmount = Math.max(0, Number(z.extraChargeAmount) || 0);
        if (Array.isArray(z.customPincodes)) currentLocal[idx].customPincodes = z.customPincodes;
        currentLocal[idx].updatedAt = now;
        modifiedZoneIds.add(currentLocal[idx].id);
      }
    }

    // Write updated local shipping file first so syncSingleZoneActive reads consistent state
    writeLocalShippingSettings(currentLocal);

    // Sync active toggle ONLY for zones whose isActive was explicitly changed
    for (const z of zones) {
      if (!z || typeof z !== 'object') continue;
      const rawId = String(z.id || z.zoneName || z.name || '');
      const canonical = resolveCanonicalZone(rawId);
      const targetId = canonical ? canonical.shippingId : rawId;
      const isActive = z.isActive !== undefined ? Boolean(z.isActive) : (z.is_active !== undefined ? Boolean(z.is_active) : undefined);
      if (isActive !== undefined && targetId) {
        await syncSingleZoneActive(targetId, isActive, now);
      }
    }

    // 2. Persist ONLY modified zone(s) to Supabase zone_shipping_settings & update shipping_settings
    try {
      const supabase = getServiceSupabase();
      const targetsToUpsert = modifiedZoneIds.size > 0
        ? currentLocal.filter((item) => modifiedZoneIds.has(item.id))
        : currentLocal;

      const upsertRows = targetsToUpsert.map((item, index) => ({
        id: item.id,
        zone_name: item.zoneName,
        zone_name_hi: item.zoneNameHi,
        is_active: item.isActive,
        is_free_delivery_enabled: item.isFreeDeliveryEnabled ?? true,
        free_delivery_threshold: item.freeDeliveryThreshold,
        is_delivery_fee_enabled: item.isDeliveryFeeEnabled ?? true,
        standard_delivery_fee: item.standardDeliveryFee,
        allow_cod: item.allowCod ?? true,
        is_online_discount_enabled: item.isOnlineDiscountEnabled ?? true,
        online_payment_discount: item.onlinePaymentDiscount ?? 0,
        is_return_enabled: item.isReturnEnabled ?? true,
        return_window_days: item.returnWindowDays ?? 0,
        is_extra_charge_enabled: item.isExtraChargeEnabled ?? false,
        extra_charge_amount: item.extraChargeAmount ?? 0,
        custom_pincodes: item.customPincodes ?? [],
        sort_order: item.sortOrder ?? index + 1,
        updated_at: now,
      }));

      const anyActive = currentLocal.some((r) => r.isActive);
      const res = await supabase.from('zone_shipping_settings').upsert(upsertRows, { onConflict: 'id' });
      if (res.error && (res.error.message.includes('is_delivery_fee_enabled') || res.error.message.includes('is_extra_charge_enabled') || res.error.message.includes('extra_charge_amount') || res.error.message.includes('is_return_enabled') || res.error.message.includes('return_window_days'))) {
        // Fallback without new columns if columns don't exist yet in Supabase
        const strippedRows = upsertRows.map(({ is_delivery_fee_enabled: _df, is_extra_charge_enabled: _ec, extra_charge_amount: _ea, is_return_enabled: _re, return_window_days: _rd, ...rest }) => rest);
        await supabase.from('zone_shipping_settings').upsert(strippedRows, { onConflict: 'id' });
      }
      await supabase.from('shipping_settings').update({ free_shipping_enabled: anyActive }).eq('id', 1);
    } catch (dbErr) {
      console.warn('Supabase DB upsert notice (using local file):', dbErr);
    }

    return NextResponse.json(currentLocal, { headers: NO_STORE_HEADERS });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to update zone shipping settings.';
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
