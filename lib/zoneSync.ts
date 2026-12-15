import fs from 'fs';
import path from 'path';
import { getServiceSupabase } from './supabase';
import {
  updateMemoryZoneActive,
  getSharedMemoryZones,
  DeliveryZone,
  DeliveryPartner,
  DEFAULT_PARTNERS,
} from './deliveryPartners';
import { ZoneShippingSetting, DEFAULT_ZONE_SETTINGS } from './zoneShipping';

export interface CanonicalZoneInfo {
  index: number;
  shippingId: 'zone_nagar_nigam' | 'zone_dehat' | 'zone_pan_india';
  deliveryZoneKey: 'zone_allahabad_city' | 'zone_allahabad_dehat' | 'zone_pan_india';
  memoryId: 'zone-city-1' | 'zone-rural-2' | 'zone-pan-india-3';
  shippingName: string;
  deliveryName: string;
  priority: number;
}

export const CANONICAL_ZONES: CanonicalZoneInfo[] = [
  {
    index: 0,
    shippingId: 'zone_nagar_nigam',
    deliveryZoneKey: 'zone_allahabad_city',
    memoryId: 'zone-city-1',
    shippingName: 'Zone 1: Prayagraj Nagar Nigam',
    deliveryName: 'Allahabad City',
    priority: 10,
  },
  {
    index: 1,
    shippingId: 'zone_dehat',
    deliveryZoneKey: 'zone_allahabad_dehat',
    memoryId: 'zone-rural-2',
    shippingName: 'Zone 2: Prayagraj Dehat',
    deliveryName: 'Allahabad Rural / Dehat',
    priority: 5,
  },
  {
    index: 2,
    shippingId: 'zone_pan_india',
    deliveryZoneKey: 'zone_pan_india',
    memoryId: 'zone-pan-india-3',
    shippingName: 'Zone 3: Pan India',
    deliveryName: 'Outside Allahabad / Pan India',
    priority: 1,
  },
];

/**
 * Resolves any zone identifier (id, key, name, or raw string) to its CanonicalZoneInfo.
 */
export function resolveCanonicalZone(identifier: string | null | undefined): CanonicalZoneInfo | null {
  if (!identifier) return null;
  const s = String(identifier).toLowerCase().trim();

  // 1. Direct key/id match
  for (const c of CANONICAL_ZONES) {
    if (
      s === c.shippingId.toLowerCase() ||
      s === c.deliveryZoneKey.toLowerCase() ||
      s === c.memoryId.toLowerCase() ||
      s === c.shippingName.toLowerCase() ||
      s === c.deliveryName.toLowerCase()
    ) {
      return c;
    }
  }

  // 2. Substring matching
  if (s.includes('nagar') || s.includes('city') || s.includes('zone-city') || s.includes('zone 1') || s.includes('zone_1')) {
    return CANONICAL_ZONES[0];
  }
  if (s.includes('rural') || s.includes('dehat') || s.includes('zone-rural') || s.includes('zone 2') || s.includes('zone_2')) {
    return CANONICAL_ZONES[1];
  }
  if (s.includes('pan') || s.includes('outside') || s.includes('india') || s.includes('zone-pan') || s.includes('zone 3') || s.includes('zone_3')) {
    return CANONICAL_ZONES[2];
  }

  return null;
}

// ─── Local JSON Persistence Helpers ──────────────────────────────────────────

const DATA_DIR = path.join(process.cwd(), 'data');
const SHIPPING_FILE = path.join(DATA_DIR, 'zone_shipping_settings.json');
const DELIVERY_ZONES_FILE = path.join(DATA_DIR, 'delivery_zones.json');

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('Could not create data dir:', err);
  }
}

export function readLocalShippingSettings(): ZoneShippingSetting[] {
  ensureDataDir();
  try {
    if (fs.existsSync(SHIPPING_FILE)) {
      const data = JSON.parse(fs.readFileSync(SHIPPING_FILE, 'utf8'));
      if (Array.isArray(data) && data.length > 0) {
        return data as ZoneShippingSetting[];
      }
    }
  } catch (err) {
    console.warn('Failed to read zone_shipping_settings.json:', err);
  }
  return [...DEFAULT_ZONE_SETTINGS];
}

export function writeLocalShippingSettings(settings: ZoneShippingSetting[]) {
  ensureDataDir();
  try {
    fs.writeFileSync(SHIPPING_FILE, JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed to write zone_shipping_settings.json:', err);
  }
}

export function readLocalDeliveryZones(): DeliveryZone[] {
  ensureDataDir();
  try {
    if (fs.existsSync(DELIVERY_ZONES_FILE)) {
      const data = JSON.parse(fs.readFileSync(DELIVERY_ZONES_FILE, 'utf8'));
      if (Array.isArray(data) && data.length > 0) {
        return data as DeliveryZone[];
      }
    }
  } catch (err) {
    console.warn('Failed to read delivery_zones.json:', err);
  }
  return [...getSharedMemoryZones()];
}

export function writeLocalDeliveryZones(zones: DeliveryZone[]) {
  ensureDataDir();
  try {
    fs.writeFileSync(DELIVERY_ZONES_FILE, JSON.stringify(zones, null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed to write delivery_zones.json:', err);
  }
}

/**
 * Updates a zone's isActive status across:
 * 1. zone_shipping_settings.json
 * 2. delivery_zones.json
 * 3. in-memory shared zones
 * 4. Supabase delivery_zones & zone_shipping_settings (safely ignored if offline)
 */
export async function syncSingleZoneActive(
  zoneIdentifier: string,
  isActive: boolean,
  updatedAt: string = new Date().toISOString()
): Promise<CanonicalZoneInfo | null> {
  const canonical = resolveCanonicalZone(zoneIdentifier);
  if (!canonical) return null;

  const { shippingId, deliveryZoneKey, memoryId } = canonical;

  // 1. Update in-memory zones
  updateMemoryZoneActive(deliveryZoneKey, isActive);
  updateMemoryZoneActive(shippingId, isActive);

  // 2. Update zone_shipping_settings.json
  let anyZoneActive = isActive;
  try {
    const shippingSettings = readLocalShippingSettings();
    const sIdx = shippingSettings.findIndex((s) => s.id === shippingId || resolveCanonicalZone(s.id)?.shippingId === shippingId);
    if (sIdx !== -1) {
      shippingSettings[sIdx].isActive = isActive;
      shippingSettings[sIdx].updatedAt = updatedAt;
    } else {
      const defaultMatch = DEFAULT_ZONE_SETTINGS.find((d) => d.id === shippingId);
      if (defaultMatch) {
        shippingSettings.push({ ...defaultMatch, isActive, updatedAt });
      }
    }
    anyZoneActive = shippingSettings.some((s) => Boolean(s.isActive));
    writeLocalShippingSettings(shippingSettings);
  } catch (err) {
    console.warn('Error syncing shipping settings file:', err);
  }

  // 3. Update delivery_zones.json
  let localZoneUuid: string | null = null;
  try {
    const deliveryZones = readLocalDeliveryZones();
    const dIdx = deliveryZones.findIndex(
      (d) => d.zoneKey === deliveryZoneKey || d.id === memoryId || resolveCanonicalZone(d.zoneKey || d.name || d.id)?.deliveryZoneKey === deliveryZoneKey
    );
    if (dIdx !== -1) {
      deliveryZones[dIdx].isActive = isActive;
      deliveryZones[dIdx].updatedAt = updatedAt;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deliveryZones[dIdx].id)) {
        localZoneUuid = deliveryZones[dIdx].id;
      }
    }
    writeLocalDeliveryZones(deliveryZones);
  } catch (err) {
    console.warn('Error syncing delivery zones file:', err);
  }

  // 4. Update Supabase tables and await completion (bounded by timeout)
  try {
    const supabase = getServiceSupabase();
    const dbTasks: PromiseLike<unknown>[] = [
      supabase.from('delivery_zones').update({ is_active: isActive, updated_at: updatedAt }).eq('zone_key', deliveryZoneKey),
      supabase.from('zone_shipping_settings').update({ is_active: isActive, updated_at: updatedAt }).eq('id', shippingId),
      supabase.from('shipping_settings').update({ free_shipping_enabled: anyZoneActive }).eq('id', 1),
    ];
    if (localZoneUuid) {
      dbTasks.push(
        supabase.from('delivery_zones').update({ is_active: isActive, updated_at: updatedAt }).eq('id', localZoneUuid)
      );
    }

    await Promise.race([
      Promise.allSettled(dbTasks),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase sync timeout')), 2500)),
    ]);
  } catch (dbErr) {
    // Supabase may be unreachable or timeout; local file persistence already succeeded
    console.warn('Supabase sync notice:', dbErr instanceof Error ? dbErr.message : dbErr);
  }

  return canonical;
}

/**
 * Resolves the authoritative zone shipping settings (merging Supabase and local JSON by timestamp).
 */
export async function getMergedShippingSettings(): Promise<ZoneShippingSetting[]> {
  const localSettings = readLocalShippingSettings();
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('zone_shipping_settings')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return localSettings;
    }

    return data.map((row: Record<string, unknown>, idx: number) => {
      const canonical = resolveCanonicalZone(String(row.id || row.zone_name || ''));
      const localMatch = localSettings.find(
        (l) => l.id === row.id || (canonical && resolveCanonicalZone(l.id)?.shippingId === canonical.shippingId)
      ) || localSettings[idx];

      const preferLocal = Boolean(
        localMatch?.updatedAt &&
        (!row.updated_at || new Date(localMatch.updatedAt).getTime() >= new Date(String(row.updated_at)).getTime())
      );

      return {
        id: String(row.id),
        zoneName: String(row.zone_name || localMatch?.zoneName || `Zone ${idx + 1}`),
        zoneNameHi: String(row.zone_name_hi || localMatch?.zoneNameHi || ''),
        isActive: (preferLocal && localMatch?.isActive !== undefined)
          ? Boolean(localMatch.isActive)
          : row.is_active !== undefined
          ? Boolean(row.is_active)
          : (localMatch?.isActive ?? true),
        isFreeDeliveryEnabled: (preferLocal && localMatch?.isFreeDeliveryEnabled !== undefined)
          ? localMatch.isFreeDeliveryEnabled
          : row.is_free_delivery_enabled !== undefined
          ? Boolean(row.is_free_delivery_enabled)
          : (localMatch?.isFreeDeliveryEnabled ?? true),
        freeDeliveryThreshold: (preferLocal && localMatch?.freeDeliveryThreshold !== undefined)
          ? Number(localMatch.freeDeliveryThreshold)
          : Number(row.free_delivery_threshold) || (localMatch?.freeDeliveryThreshold ?? 0),
        isDeliveryFeeEnabled: (preferLocal && localMatch?.isDeliveryFeeEnabled !== undefined)
          ? localMatch.isDeliveryFeeEnabled
          : row.is_delivery_fee_enabled !== undefined
          ? Boolean(row.is_delivery_fee_enabled)
          : (localMatch?.isDeliveryFeeEnabled ?? true),
        standardDeliveryFee: (preferLocal && localMatch?.standardDeliveryFee !== undefined)
          ? Number(localMatch.standardDeliveryFee)
          : Number(row.standard_delivery_fee) || (localMatch?.standardDeliveryFee ?? 0),
        allowCod: (preferLocal && localMatch?.allowCod !== undefined)
          ? Boolean(localMatch.allowCod)
          : row.allow_cod !== undefined
          ? Boolean(row.allow_cod)
          : (localMatch?.allowCod ?? true),
        customPincodes: Array.isArray(row.custom_pincodes)
          ? (row.custom_pincodes as string[])
          : (localMatch?.customPincodes ?? []),
        sortOrder: Number(row.sort_order) || (localMatch?.sortOrder ?? idx + 1),
        updatedAt: preferLocal && localMatch?.updatedAt
          ? String(localMatch.updatedAt)
          : row.updated_at
          ? String(row.updated_at)
          : (localMatch?.updatedAt ?? null),
        isOnlineDiscountEnabled: (preferLocal && localMatch?.isOnlineDiscountEnabled !== undefined)
          ? Boolean(localMatch.isOnlineDiscountEnabled)
          : row.is_online_discount_enabled !== undefined
          ? Boolean(row.is_online_discount_enabled)
          : (localMatch?.isOnlineDiscountEnabled ?? true),
        onlinePaymentDiscount: (preferLocal && localMatch?.onlinePaymentDiscount !== undefined)
          ? Number(localMatch.onlinePaymentDiscount)
          : row.online_payment_discount !== undefined
          ? Number(row.online_payment_discount)
          : (localMatch?.onlinePaymentDiscount ?? 0),
        isReturnEnabled: (preferLocal && localMatch?.isReturnEnabled !== undefined)
          ? Boolean(localMatch.isReturnEnabled)
          : row.is_return_enabled !== undefined
          ? Boolean(row.is_return_enabled)
          : (localMatch?.isReturnEnabled ?? true),
        returnWindowDays: (preferLocal && localMatch?.returnWindowDays !== undefined)
          ? Number(localMatch.returnWindowDays)
          : row.return_window_days !== undefined
          ? Number(row.return_window_days)
          : (localMatch?.returnWindowDays ?? 0),
        isExtraChargeEnabled: (preferLocal && localMatch?.isExtraChargeEnabled !== undefined)
          ? Boolean(localMatch.isExtraChargeEnabled)
          : row.is_extra_charge_enabled !== undefined
          ? Boolean(row.is_extra_charge_enabled)
          : (localMatch?.isExtraChargeEnabled ?? false),
        extraChargeAmount: (preferLocal && localMatch?.extraChargeAmount !== undefined)
          ? Number(localMatch.extraChargeAmount)
          : row.extra_charge_amount !== undefined
          ? Number(row.extra_charge_amount)
          : (localMatch?.extraChargeAmount ?? 0),
      };
    });
  } catch (err) {
    console.warn('Error loading merged shipping settings, using local file:', err);
    return localSettings;
  }
}

/**
 * Fetches live delivery zones for dispatch routing, always honoring Zone Active status.
 */
export async function fetchLiveDeliveryZones(): Promise<DeliveryZone[]> {
  const localDeliveryZones = readLocalDeliveryZones();
  const mergedShipping = await getMergedShippingSettings();
  const shippingActiveMap = new Map<string, boolean>();

  for (const s of mergedShipping) {
    const canonical = resolveCanonicalZone(s.id || s.zoneName);
    if (canonical) {
      shippingActiveMap.set(canonical.deliveryZoneKey, Boolean(s.isActive));
    }
  }

  try {
    const supabase = getServiceSupabase();
    const { data: zonesData, error: zonesError } = await supabase
      .from('delivery_zones')
      .select(`
        *,
        default_partner:default_partner_id (id, name, code, is_active),
        fallback_partner:fallback_partner_id (id, name, code, is_active)
      `)
      .order('priority', { ascending: false });

    if (zonesError || !zonesData || zonesData.length === 0) {
      for (const z of localDeliveryZones) {
        const canonical = resolveCanonicalZone(z.zoneKey || z.name || z.id);
        if (canonical && shippingActiveMap.has(canonical.deliveryZoneKey)) {
          z.isActive = shippingActiveMap.get(canonical.deliveryZoneKey)!;
        }
      }
      return localDeliveryZones;
    }

    const { data: pincodesData } = await supabase
      .from('delivery_zone_pincodes')
      .select('zone_id, pincode, pincode_prefix');

    const pincodesByZone = new Map<string, { pincodes: string[]; prefixes: string[] }>();
    if (pincodesData) {
      for (const row of pincodesData) {
        if (!pincodesByZone.has(row.zone_id)) {
          pincodesByZone.set(row.zone_id, { pincodes: [], prefixes: [] });
        }
        const entry = pincodesByZone.get(row.zone_id)!;
        if (row.pincode) entry.pincodes.push(String(row.pincode));
        if (row.pincode_prefix) entry.prefixes.push(String(row.pincode_prefix));
      }
    }

    const zones: DeliveryZone[] = zonesData.map((row) => {
      const pinEntry = pincodesByZone.get(row.id) || { pincodes: [], prefixes: [] };
      const canonical = resolveCanonicalZone(String(row.zone_key || row.name || ''));
      const zoneKey = canonical ? canonical.deliveryZoneKey : String(row.zone_key);

      const effectiveActive = (canonical && shippingActiveMap.has(canonical.deliveryZoneKey))
        ? shippingActiveMap.get(canonical.deliveryZoneKey)!
        : Boolean(row.is_active);

      return {
        id: String(row.id),
        zoneKey,
        name: String(row.name),
        description: row.description ? String(row.description) : null,
        defaultPartnerId: row.default_partner_id ? String(row.default_partner_id) : null,
        defaultPartnerName: row.default_partner ? (row.default_partner as { name: string }).name : undefined,
        fallbackPartnerId: row.fallback_partner_id ? String(row.fallback_partner_id) : null,
        fallbackPartnerName: row.fallback_partner ? (row.fallback_partner as { name: string }).name : undefined,
        isActive: effectiveActive,
        priority: Number(row.priority) || (canonical ? canonical.priority : 1),
        pincodes: pinEntry.pincodes,
        pincodePrefixes: pinEntry.prefixes,
        createdAt: row.created_at ? String(row.created_at) : undefined,
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      };
    });

    writeLocalDeliveryZones(zones);
    return zones;
  } catch (err) {
    console.warn('Error fetching live delivery zones, using local fallback:', err);
    for (const z of localDeliveryZones) {
      const canonical = resolveCanonicalZone(z.zoneKey || z.name || z.id);
      if (canonical && shippingActiveMap.has(canonical.deliveryZoneKey)) {
        z.isActive = shippingActiveMap.get(canonical.deliveryZoneKey)!;
      }
    }
    return localDeliveryZones;
  }
}

/**
 * Fetches live delivery partners for dispatch routing.
 */
export async function fetchLiveDeliveryPartners(): Promise<DeliveryPartner[]> {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('delivery_partners')
      .select('*')
      .order('created_at', { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        name: String(r.name),
        code: String(r.code),
        integrationType: (r.integration_type as 'manual' | 'api') || 'manual',
        credentials: (r.credentials as Record<string, string>) || {},
        trackingUrlTemplate: r.tracking_url_template ? String(r.tracking_url_template) : null,
        isActive: Boolean(r.is_active),
        description: r.description ? String(r.description) : null,
        createdAt: r.created_at ? String(r.created_at) : undefined,
        updatedAt: r.updated_at ? String(r.updated_at) : undefined,
      }));
    }
  } catch (err) {
    console.warn('Error fetching live delivery partners, using default partners:', err);
  }
  return DEFAULT_PARTNERS;
}
