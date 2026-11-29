import fs from 'fs';
import path from 'path';
import { getServiceSupabase } from './supabase';
import { updateMemoryZoneActive, getSharedMemoryZones, DeliveryZone } from './deliveryPartners';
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
    writeLocalShippingSettings(shippingSettings);
  } catch (err) {
    console.warn('Error syncing shipping settings file:', err);
  }

  // 3. Update delivery_zones.json
  try {
    const deliveryZones = readLocalDeliveryZones();
    const dIdx = deliveryZones.findIndex(
      (d) => d.zoneKey === deliveryZoneKey || d.id === memoryId || resolveCanonicalZone(d.zoneKey || d.name || d.id)?.deliveryZoneKey === deliveryZoneKey
    );
    if (dIdx !== -1) {
      deliveryZones[dIdx].isActive = isActive;
      deliveryZones[dIdx].updatedAt = updatedAt;
    }
    writeLocalDeliveryZones(deliveryZones);
  } catch (err) {
    console.warn('Error syncing delivery zones file:', err);
  }

  // 4. Update Supabase tables asynchronously without blocking
  try {
    const supabase = getServiceSupabase();
    Promise.race([
      Promise.allSettled([
        supabase.from('delivery_zones').update({ is_active: isActive, updated_at: updatedAt }).eq('zone_key', deliveryZoneKey),
        supabase.from('zone_shipping_settings').update({ is_active: isActive, updated_at: updatedAt }).eq('id', shippingId),
      ]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase sync timeout')), 2500)),
    ]).catch((dbErr) => {
      // Supabase may be unreachable or timeout; local file persistence already succeeded
      console.warn('Supabase sync background note:', dbErr?.message || dbErr);
    });
  } catch (dbErr) {
    console.warn('Supabase init notice:', dbErr);
  }

  return canonical;
}
