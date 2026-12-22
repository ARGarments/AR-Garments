// ─── 3-Zone Free Delivery & Shipping Calculation Logic ─────────────────────────

export interface ZoneShippingSetting {
  id: 'zone_nagar_nigam' | 'zone_dehat' | 'zone_pan_india' | string;
  zoneName: string;
  zoneNameHi: string;
  isActive: boolean;
  isFreeDeliveryEnabled?: boolean;
  freeDeliveryThreshold: number;
  /** Whether Standard Delivery Fee is enabled. If false, delivery fee is free (0) for below-threshold orders */
  isDeliveryFeeEnabled?: boolean;
  standardDeliveryFee: number;
  allowCod?: boolean;
  customPincodes?: string[];
  sortOrder: number;
  updatedAt?: string | null;
  /** Online payment discount % for this zone (0 = no discount). Admin-configurable. */
  isOnlineDiscountEnabled?: boolean;
  onlinePaymentDiscount?: number;
  /** Return window configuration for this zone */
  isReturnEnabled?: boolean;
  returnWindowDays?: number;
  /** Extra Transport / Buffer Charge for weight variance, handling, or transport margin */
  isExtraChargeEnabled?: boolean;
  extraChargeAmount?: number;
}

export const DEFAULT_NAGAR_NIGAM_PINCODES: string[] = [
  '211001', '211002', '211003', '211004', '211005', '211006',
  '211007', '211008', '211009', '211011', '211012', '211013',
  '211014', '211016', '211018', '211019'
];

export const DEFAULT_DEHAT_PINCODES: string[] = [
  '212101', '212104', '212105', '212106', '212107', '212108', '212109', '212111',
  '212201', '212202', '212203', '212204', '212205', '212206', '212207', '212208',
  '212209', '212214', '212216', '212217', '212218',
  '212301', '212302', '212303', '212305', '212306', '212307',
  '212401', '212402', '212404', '212405', '212411', '212412'
];

export const DEFAULT_ZONE_SETTINGS: ZoneShippingSetting[] = [
  {
    id: 'zone_nagar_nigam',
    zoneName: 'Zone 1: Prayagraj Nagar Nigam',
    zoneNameHi: 'प्रयागराज नगर निगम',
    isActive: true,
    isFreeDeliveryEnabled: true,
    freeDeliveryThreshold: 600,
    isDeliveryFeeEnabled: true,
    standardDeliveryFee: 50,
    allowCod: true,
    isOnlineDiscountEnabled: true,
    onlinePaymentDiscount: 2,
    isReturnEnabled: true,
    returnWindowDays: 0,
    isExtraChargeEnabled: false,
    extraChargeAmount: 0,
    customPincodes: DEFAULT_NAGAR_NIGAM_PINCODES,
    sortOrder: 1,
  },
  {
    id: 'zone_dehat',
    zoneName: 'Zone 2: Prayagraj Dehat',
    zoneNameHi: 'प्रयागराज देहात',
    isActive: true,
    isFreeDeliveryEnabled: true,
    freeDeliveryThreshold: 2000,
    isDeliveryFeeEnabled: true,
    standardDeliveryFee: 100,
    allowCod: true,
    isOnlineDiscountEnabled: true,
    onlinePaymentDiscount: 3,
    isReturnEnabled: true,
    returnWindowDays: 0,
    isExtraChargeEnabled: false,
    extraChargeAmount: 0,
    customPincodes: DEFAULT_DEHAT_PINCODES,
    sortOrder: 2,
  },
  {
    id: 'zone_pan_india',
    zoneName: 'Zone 3: Pan India',
    zoneNameHi: 'पैन इंडिया',
    isActive: true,
    isFreeDeliveryEnabled: true,
    freeDeliveryThreshold: 3000,
    isDeliveryFeeEnabled: true,
    standardDeliveryFee: 500,
    allowCod: true,
    isOnlineDiscountEnabled: false,
    onlinePaymentDiscount: 10,
    isReturnEnabled: true,
    returnWindowDays: 0,
    isExtraChargeEnabled: false,
    extraChargeAmount: 0,
    customPincodes: [],
    sortOrder: 3,
  },
];

export interface DetectedZoneResult {
  zone: ZoneShippingSetting;
  zoneType: 'nagar_nigam' | 'dehat' | 'pan_india';
  zoneLabel: string;
  zoneLabelHi: string;
  isFreeDelivery: boolean;
  deliveryFee: number;
  baseDeliveryFee: number;
  extraTransportCharge: number;
  amountNeededForFreeDelivery: number;
  isClosed?: boolean;
  closedMessage?: string;
}

/**
 * Resolves which zone a given pincode belongs to.
 */
export function resolveZoneByPincode(
  pincode: string,
  settings: ZoneShippingSetting[] = DEFAULT_ZONE_SETTINGS
): ZoneShippingSetting {
  const cleaned = pincode.trim().replace(/\D/g, '');

  const findZone = (key: string, altNames: string[], fallbackIdx: number) => {
    return (
      settings.find((z) => {
        const idLower = String(z.id || '').toLowerCase();
        const nameLower = String(z.zoneName || '').toLowerCase();
        if (idLower === key.toLowerCase()) return true;
        return altNames.some((alt) => idLower.includes(alt) || nameLower.includes(alt));
      }) || DEFAULT_ZONE_SETTINGS[fallbackIdx]
    );
  };

  const zoneNagarNigam = findZone('zone_nagar_nigam', ['nagar', 'city', 'zone 1', 'zone_1'], 0);
  const zoneDehat = findZone('zone_dehat', ['dehat', 'rural', 'zone 2', 'zone_2'], 1);
  const zonePanIndia = findZone('zone_pan_india', ['pan', 'india', 'outside', 'zone 3', 'zone_3'], 2);

  if (!cleaned || cleaned.length !== 6) {
    return zonePanIndia;
  }

  // Check Nagar Nigam
  const nagarPincodes = (zoneNagarNigam.customPincodes && zoneNagarNigam.customPincodes.length > 0)
    ? zoneNagarNigam.customPincodes
    : DEFAULT_NAGAR_NIGAM_PINCODES;

  if (nagarPincodes.includes(cleaned) || cleaned.startsWith('211')) {
    return zoneNagarNigam;
  }

  // Check Dehat
  const dehatPincodes = (zoneDehat.customPincodes && zoneDehat.customPincodes.length > 0)
    ? zoneDehat.customPincodes
    : DEFAULT_DEHAT_PINCODES;

  if (dehatPincodes.includes(cleaned) || cleaned.startsWith('212')) {
    return zoneDehat;
  }

  // Default to Pan India
  return zonePanIndia;
}

/**
 * Resolves the active zone for storefront display badges / product cards.
 * - If a 6-digit pincode is present, strictly resolves by pincode.
 * - If only a city is present (e.g. Prayagraj / Allahabad vs outside), resolves Zone 1 vs Zone 3.
 * - If neither pincode nor city has been set yet, returns the first active zone (if any) so turning off Pan India alone does not hide badges for unlocated visitors.
 */
export function resolveStorefrontZone(
  location: { pincode?: string; city?: string } | undefined,
  settings: ZoneShippingSetting[] = DEFAULT_ZONE_SETTINGS
): ZoneShippingSetting {
  const cleanedPin = String(location?.pincode || '').trim().replace(/\D/g, '');
  if (cleanedPin.length === 6) {
    return resolveZoneByPincode(cleanedPin, settings);
  }

  const findZone = (key: string, altNames: string[], fallbackIdx: number) => {
    return (
      settings.find((z) => {
        const idLower = String(z.id || '').toLowerCase();
        const nameLower = String(z.zoneName || '').toLowerCase();
        if (idLower === key.toLowerCase()) return true;
        return altNames.some((alt) => idLower.includes(alt) || nameLower.includes(alt));
      }) || DEFAULT_ZONE_SETTINGS[fallbackIdx]
    );
  };

  const zoneNagarNigam = findZone('zone_nagar_nigam', ['nagar', 'city', 'zone 1', 'zone_1'], 0);
  const zonePanIndia = findZone('zone_pan_india', ['pan', 'india', 'outside', 'zone 3', 'zone_3'], 2);

  const cleanedCity = String(location?.city || '').trim().toLowerCase();
  if (cleanedCity) {
    if (cleanedCity.includes('prayagraj') || cleanedCity.includes('allahabad')) {
      return zoneNagarNigam;
    }
    return zonePanIndia;
  }

  // No pincode and no city selected yet: show active storefront zone if any zone is active
  return settings.find((z) => Boolean(z.isActive)) || zonePanIndia;
}

/**
 * Calculates delivery fee according to the 3-Zone Free Delivery rules:
 * - If pincode is empty or incomplete (< 6 digits) => NOT closed, just show estimated fee (Pan India)
 * - If zone is ON (isActive = true):
 *     - If subtotal >= freeDeliveryThreshold => FREE (0)
 *     - Else => standardDeliveryFee
 * - If zone is OFF (isActive = false) AND pincode is a valid 6-digit entered pincode:
 *     - isClosed: true — block checkout
 */
export function calculateZoneDelivery(
  subtotal: number,
  pincode: string,
  settings: ZoneShippingSetting[] = DEFAULT_ZONE_SETTINGS,
  hasFreeShippingCoupon = false
): DetectedZoneResult {
  const cleaned = (pincode || '').trim().replace(/\D/g, '');
  const isPincodeEntered = cleaned.length === 6;

  const zone = resolveZoneByPincode(pincode, settings);
  const zoneType = zone.id === 'zone_nagar_nigam' ? 'nagar_nigam' : zone.id === 'zone_dehat' ? 'dehat' : 'pan_india';

  const isFeeEnabled = zone.isDeliveryFeeEnabled !== false;
  const baseFee = isFeeEnabled ? Number(zone.standardDeliveryFee || 0) : 0;
  const extraCharge = (zone.isExtraChargeEnabled !== false && (zone.extraChargeAmount ?? 0) > 0)
    ? Number(zone.extraChargeAmount)
    : 0;
  const standardFeeWithExtra = baseFee + extraCharge;

  // Rule 1: Only block checkout if zone is OFF AND user has actually entered a valid 6-digit pincode.
  // If pincode is empty/incomplete, NEVER show "Delivery Closed" — user hasn't selected their zone yet.
  if (!zone.isActive && isPincodeEntered) {
    return {
      zone,
      zoneType,
      zoneLabel: zone.zoneName,
      zoneLabelHi: zone.zoneNameHi,
      isFreeDelivery: standardFeeWithExtra === 0,
      deliveryFee: standardFeeWithExtra,
      baseDeliveryFee: baseFee,
      extraTransportCharge: extraCharge,
      amountNeededForFreeDelivery: 0,
      isClosed: true,
      closedMessage: 'Delivery temporarily closed here / आपके क्षेत्र में सेवा अभी बंद है',
    };
  }

  // Rule 2: If free shipping coupon
  if (hasFreeShippingCoupon) {
    return {
      zone,
      zoneType,
      zoneLabel: zone.zoneName,
      zoneLabelHi: zone.zoneNameHi,
      isFreeDelivery: true,
      deliveryFee: 0,
      baseDeliveryFee: 0,
      extraTransportCharge: 0,
      amountNeededForFreeDelivery: 0,
    };
  }

  // If subtotal is 0 or negative (empty cart or invalid), do not grant free delivery
  if (subtotal <= 0) {
    return {
      zone,
      zoneType,
      zoneLabel: zone.zoneName,
      zoneLabelHi: zone.zoneNameHi,
      isFreeDelivery: standardFeeWithExtra === 0,
      deliveryFee: standardFeeWithExtra,
      baseDeliveryFee: baseFee,
      extraTransportCharge: extraCharge,
      amountNeededForFreeDelivery: zone.freeDeliveryThreshold,
    };
  }

  // Zone is ON: Check if Free Delivery Threshold is enabled for this zone
  const freeDeliveryOn = zone.isFreeDeliveryEnabled !== false;
  if (freeDeliveryOn && subtotal >= zone.freeDeliveryThreshold) {
    return {
      zone,
      zoneType,
      zoneLabel: zone.zoneName,
      zoneLabelHi: zone.zoneNameHi,
      isFreeDelivery: true,
      deliveryFee: 0,
      baseDeliveryFee: 0,
      extraTransportCharge: 0,
      amountNeededForFreeDelivery: 0,
    };
  }

  // Below threshold or Free Delivery Threshold is OFF
  return {
    zone,
    zoneType,
    zoneLabel: zone.zoneName,
    zoneLabelHi: zone.zoneNameHi,
    isFreeDelivery: standardFeeWithExtra === 0,
    deliveryFee: standardFeeWithExtra,
    baseDeliveryFee: baseFee,
    extraTransportCharge: extraCharge,
    amountNeededForFreeDelivery: freeDeliveryOn ? Math.max(0, zone.freeDeliveryThreshold - subtotal) : 0,
  };
}

/**
 * Global Kill Switch helper:
 * Returns true if ANY zone has Zone Delivery AND Free Delivery Threshold turned ON.
 * If admin turns OFF all zones or disables Free Delivery Threshold on all, this returns false.
 */
export function isFreeDeliveryGloballyActive(
  settings: ZoneShippingSetting[] = DEFAULT_ZONE_SETTINGS
): boolean {
  if (!Array.isArray(settings) || settings.length === 0) return false;
  return settings.some((z) => Boolean(z.isActive) && z.isFreeDeliveryEnabled !== false);
}

/**
 * Returns the lowest active threshold among all active zones where Free Delivery Threshold is ON.
 */
export function getLowestActiveFreeDeliveryThreshold(
  settings: ZoneShippingSetting[] = DEFAULT_ZONE_SETTINGS
): number | null {
  const active = settings.filter((z) => Boolean(z.isActive) && z.isFreeDeliveryEnabled !== false);
  if (active.length === 0) return null;
  return Math.min(...active.map((z) => z.freeDeliveryThreshold));
}
