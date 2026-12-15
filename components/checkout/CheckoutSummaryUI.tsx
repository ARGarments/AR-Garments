'use client';

import React, { useState, useEffect } from 'react';
import {
  Truck,
  Wallet,
  ChevronDown,
  Info,
  ShoppingBag,
  Tag,
  Check,
  AlertCircle,
} from 'lucide-react';

export type WeightUnit = 'kg' | 'g';

export interface ProductMetaEntry {
  stock?: number;
  weight?: number;
  weightUnit?: string;
  size?: string;
}

export function useCartProductMeta(
  items: Array<{ id: string }>
): Record<string, ProductMetaEntry> {
  const [metaMap, setMetaMap] = useState<Record<string, ProductMetaEntry>>({});

  useEffect(() => {
    fetch('/api/products')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Record<string, unknown>[]) => {
        if (!Array.isArray(data)) return;
        setMetaMap((prev) => {
          const next = { ...prev };
          data.forEach((d) => {
            if (!d.id) return;
            const id = String(d.id);
            const parsedW = parseFloat(String(d.weight || '').replace(/[^0-9.]/g, ''));
            next[id] = {
              ...next[id],
              stock: typeof d.stock === 'number' ? d.stock : (next[id]?.stock ?? 0),
              weight: Number.isFinite(parsedW) && parsedW > 0 ? parsedW : next[id]?.weight,
              weightUnit: d.weight_unit ? String(d.weight_unit) : (next[id]?.weightUnit || 'kg'),
              size: d.size ? String(d.size) : next[id]?.size,
            };
          });
          return next;
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!items || items.length === 0) return;
    const checkedProdIds = new Set<string>();

    items.forEach((item) => {
      const prodId = extractBaseProductId(item.id);
      if (!checkedProdIds.has(prodId)) {
        checkedProdIds.add(prodId);
        fetch(`/api/products/${prodId}/variants`)
          .then((res) => (res.ok ? res.json() : []))
          .then((variants: Record<string, unknown>[]) => {
            if (!Array.isArray(variants) || variants.length === 0) return;
            setMetaMap((prev) => {
              const next = { ...prev };
              variants.forEach((v) => {
                const vStock = Number(
                  v.available_sets !== undefined && v.available_sets !== null
                    ? v.available_sets
                    : (v.total_stock_pieces ?? v.available_pieces ?? 0)
                );
                const parsedW = parseFloat(String(v.weight || '').replace(/[^0-9.]/g, ''));
                const entry: ProductMetaEntry = {
                  stock: vStock,
                  weight: Number.isFinite(parsedW) && parsedW > 0 ? parsedW : prev[prodId]?.weight,
                  weightUnit: v.weight_unit
                    ? String(v.weight_unit)
                    : (prev[prodId]?.weightUnit || 'kg'),
                  size: v.size ? String(v.size) : prev[prodId]?.size,
                };
                next[`${prodId}-${v.id}`] = entry;
                next[String(v.id)] = entry;
              });
              return next;
            });
          })
          .catch(() => {});
      }
    });
  }, [items]);

  return metaMap;
}

export const GST_STORAGE_KEY = 'ar_gst_invoice';

export interface StoredGstDetails {
  enabled: boolean;
  companyName: string;
  gstin: string;
}

export function loadStoredGstDetails(): StoredGstDetails {
  if (typeof window === 'undefined') {
    return { enabled: false, companyName: '', gstin: '' };
  }
  try {
    const raw = localStorage.getItem(GST_STORAGE_KEY);
    if (!raw) return { enabled: false, companyName: '', gstin: '' };
    const parsed = JSON.parse(raw) as Partial<StoredGstDetails>;
    return {
      enabled: Boolean(parsed.enabled),
      companyName: String(parsed.companyName || ''),
      gstin: String(parsed.gstin || '').toUpperCase(),
    };
  } catch {
    return { enabled: false, companyName: '', gstin: '' };
  }
}

export function saveStoredGstDetails(details: StoredGstDetails): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GST_STORAGE_KEY, JSON.stringify(details));
  } catch {}
}

export function parseWeightToKg(rawWeight?: string | number | null, unit?: string | null): number {
  const numeric = typeof rawWeight === 'number'
    ? rawWeight
    : parseFloat(String(rawWeight || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  const u = String(unit || 'kg').trim().toLowerCase();
  if (u === 'g' || u === 'gm' || u === 'gms' || u === 'gram' || u === 'grams') {
    return numeric / 1000;
  }
  return numeric;
}

export function extractBaseProductId(itemId: string): string {
  const parts = String(itemId).split('-');
  if (parts.length >= 2 && parts[0] === 'prod') {
    return `${parts[0]}-${parts[1]}`;
  }
  return parts[0] || String(itemId);
}

export function calculateCartWeightKg(
  items: Array<{ id: string; quantity: number; weight?: number | string; weightUnit?: string }>,
  metaMap: Record<string, ProductMetaEntry>
): number {
  return items.reduce((sum, item) => {
    const meta = metaMap[item.id] || metaMap[extractBaseProductId(item.id)];
    const rawWeight = item.weight ?? meta?.weight;
    const rawUnit = item.weightUnit ?? meta?.weightUnit ?? 'kg';
    const kgPerUnit = parseWeightToKg(rawWeight, rawUnit);
    // Use standard 0.5 kg garment bundle weight fallback only when DB weight is unset
    const effectiveKg = kgPerUnit > 0 ? kgPerUnit : 0.5;
    return sum + effectiveKg * Math.max(1, item.quantity || 1);
  }, 0);
}

export function formatCartWeight(totalKg: number, unit: WeightUnit): string {
  const safeKg = Math.max(0, Number.isFinite(totalKg) ? totalKg : 0);
  if (unit === 'g') {
    return `${Math.round(safeKg * 1000).toLocaleString('en-IN')} g`;
  }
  return `${Number(safeKg.toFixed(2))} kg`;
}

export function extractSizeFromItem(
  item: { id: string; name: string; size?: string },
  metaMap?: Record<string, ProductMetaEntry>
): string {
  if (item.size && item.size.trim()) return item.size.trim();
  const parenMatch = item.name.match(/\(([^)]+)\)\s*$/);
  if (parenMatch && parenMatch[1]) {
    return parenMatch[1].trim();
  }
  const metaSize = metaMap?.[item.id]?.size || metaMap?.[extractBaseProductId(item.id)]?.size;
  if (metaSize && metaSize.trim()) return metaSize.trim();
  return 'Free Size';
}

interface FreeDeliveryTargetBannerProps {
  eligibleAmount: number;
  targetAmount: number;
  isActive?: boolean;
  isFreeDeliveryEnabled?: boolean;
}

export function FreeDeliveryTargetBanner({
  eligibleAmount,
  targetAmount,
  isActive = true,
  isFreeDeliveryEnabled = true,
}: FreeDeliveryTargetBannerProps) {
  if (!isActive || !isFreeDeliveryEnabled || targetAmount <= 0) return null;

  const remaining = Math.max(0, targetAmount - eligibleAmount);
  const pct = Math.min(100, Math.max(0, Math.round((eligibleAmount / targetAmount) * 100)));

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#065F46] via-[#0B6E4F] to-[#084C37] p-4 text-white shadow-md border border-emerald-400/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Truck size={22} className="text-[#FACC15] shrink-0" />
          <div className="flex items-baseline gap-1">
            <span className="text-lg sm:text-xl font-black text-[#FACC15]">
              ₹{eligibleAmount.toLocaleString('en-IN')}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-white/75">
              / ₹{targetAmount.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
        <span className="rounded-full border border-emerald-300/35 bg-black/25 px-3 py-1 text-[11px] font-bold text-white">
          Target: ₹{targetAmount.toLocaleString('en-IN')}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/25">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#2DD4BF] transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 flex items-start gap-2.5">
        <Wallet size={20} className="mt-0.5 shrink-0 text-[#FACC15]" />
        <div className="min-w-0">
          {remaining > 0 ? (
            <p className="text-sm sm:text-base font-extrabold leading-snug text-white">
              Add{' '}
              <span className="text-[#86EFAC]">
                ₹{remaining.toLocaleString('en-IN')}
              </span>{' '}
              more for <span className="text-[#4ADE80]">FREE Delivery</span>
            </p>
          ) : (
            <p className="text-sm sm:text-base font-extrabold leading-snug text-[#86EFAC]">
              FREE Delivery Target Unlocked!
            </p>
          )}
          <p className="mt-0.5 text-[11px] italic leading-tight text-white/80">
            Free Delivery is Available on Eligible Products Only. Some Special-Price Items Are Excluded.
          </p>
        </div>
      </div>
    </div>
  );
}

interface GstInvoiceAccordionProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
  companyName: string;
  onCompanyNameChange: (val: string) => void;
  gstin: string;
  onGstinChange: (val: string) => void;
  errors?: { companyName?: string; gstin?: string };
}

export function GstInvoiceAccordion({
  enabled,
  onToggle,
  companyName,
  onCompanyNameChange,
  gstin,
  onGstinChange,
  errors,
}: GstInvoiceAccordionProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
      <button
        type="button"
        onClick={() => onToggle(!enabled)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-gray-50/70"
        aria-expanded={enabled}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
              enabled
                ? 'border-[#1B5E7A] bg-[#1B5E7A] text-white'
                : 'border-gray-400 bg-white text-transparent'
            }`}
          >
            <Check size={13} strokeWidth={3} />
          </span>
          <span className="truncate text-xs sm:text-sm font-bold text-gray-900">
            GST Invoice / जीएसटी इनवॉइस{' '}
            <span className="font-normal text-gray-500">(Optional)</span>
          </span>
        </div>
        <ChevronDown
          size={18}
          className={`shrink-0 text-gray-600 transition-transform duration-200 ${
            enabled ? 'rotate-180' : ''
          }`}
        />
      </button>

      {enabled && (
        <div className="space-y-3 border-t border-gray-100 px-4 py-3.5 bg-white">
          <p className="text-xs italic text-gray-500">
            Enter GST details for business / व्यापार के लिए जीएसटी भरें
          </p>

          <div className="space-y-1">
            <label
              htmlFor="gst-company-name"
              className="block text-xs font-bold text-gray-800"
            >
              फर्म या दुकान का नाम (Firm / Company Name){' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="gst-company-name"
              type="text"
              value={companyName}
              onChange={(e) => onCompanyNameChange(e.target.value)}
              placeholder="Sharma Garments"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium text-gray-900 outline-none transition bg-[#EEF4FA] placeholder:text-gray-400 ${
                errors?.companyName
                  ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                  : 'border-slate-300/80 focus:border-[#1B5E7A] focus:ring-2 focus:ring-[#1B5E7A]/15'
              }`}
            />
            {errors?.companyName && (
              <p className="text-[11px] font-medium text-red-600">{errors.companyName}</p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="gst-number"
              className="block text-xs font-bold text-gray-800"
            >
              जीएसटी नंबर (GSTIN) <span className="text-red-500">*</span>
            </label>
            <input
              id="gst-number"
              type="text"
              maxLength={15}
              value={gstin}
              onChange={(e) => onGstinChange(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))}
              placeholder="09AAAAA0000A1Z5"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-semibold uppercase text-gray-900 outline-none transition bg-[#EEF4FA] placeholder:text-gray-400 ${
                errors?.gstin
                  ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                  : 'border-slate-300/80 focus:border-[#1B5E7A] focus:ring-2 focus:ring-[#1B5E7A]/15'
              }`}
            />
            {errors?.gstin && (
              <p className="text-[11px] font-medium text-red-600">{errors.gstin}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface BillSummaryCardProps {
  subtotal: number;
  transportationCharges: number;
  couponDiscount?: number;
  couponCode?: string;
  onlineDiscountAmount?: number;
  onlineDiscountPercent?: number;
  total: number;
  totalWeightKg: number;
  weightUnit: WeightUnit;
  onWeightUnitChange: (unit: WeightUnit) => void;
  shippingReady?: boolean;
  isZoneClosed?: boolean;
  zoneClosedMessage?: string;
  ctaSlot?: React.ReactNode;
}

export function BillSummaryCard({
  subtotal,
  transportationCharges,
  couponDiscount = 0,
  couponCode,
  onlineDiscountAmount = 0,
  onlineDiscountPercent = 0,
  total,
  totalWeightKg,
  weightUnit,
  onWeightUnitChange,
  shippingReady = true,
  isZoneClosed = false,
  zoneClosedMessage,
  ctaSlot,
}: BillSummaryCardProps) {
  const [showTransportInfo, setShowTransportInfo] = useState(false);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-gray-950">
          BILL SUMMARY
        </h2>

        <div className="space-y-2.5 text-sm">
          {/* Items Total */}
          <div className="flex items-center justify-between text-gray-700">
            <span>Items Total:</span>
            <span className="font-bold text-gray-950">
              ₹{subtotal.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Coupon Discount */}
          {couponDiscount > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-emerald-700">
              <span className="flex items-center gap-1.5">
                <Tag size={13} />
                Coupon Discount{couponCode ? ` (${couponCode})` : ''}:
              </span>
              <span className="font-bold">-₹{couponDiscount.toLocaleString('en-IN')}</span>
            </div>
          )}

          {/* Online Discount */}
          {onlineDiscountAmount > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-blue-700">
              <span>Online Pay Discount ({onlineDiscountPercent}%):</span>
              <span className="font-bold">-₹{onlineDiscountAmount.toLocaleString('en-IN')}</span>
            </div>
          )}

          {/* Transportation Charges (replaces Delivery Charges everywhere) */}
          <div className="flex items-center justify-between text-gray-700">
            <span>Transportation Charges:</span>
            {isZoneClosed ? (
              <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-black text-red-700">
                CLOSED / सेवा बंद
              </span>
            ) : !shippingReady ? (
              <span className="text-xs font-semibold text-gray-400">Calculating…</span>
            ) : transportationCharges === 0 ? (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-extrabold uppercase text-emerald-700">
                FREE
              </span>
            ) : (
              <span className="font-bold text-gray-950">
                ₹{transportationCharges.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          {/* Non-Refundable Warning Pill */}
          {shippingReady && !isZoneClosed && transportationCharges > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[#B91C1C]">
                <div className="flex min-w-0 items-center gap-2">
                  <Truck size={15} className="shrink-0 text-[#DC2626]" />
                  <span className="truncate text-[11px] sm:text-xs font-bold">
                    Transportation Charges Are Non-Refundable
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTransportInfo((prev) => !prev)}
                  className="shrink-0 text-[#DC2626] hover:text-[#991B1B]"
                  aria-label="Transportation charges information"
                >
                  <Info size={15} />
                </button>
              </div>
              {showTransportInfo && (
                <p className="rounded-xl border border-red-100 bg-red-50/70 px-3 py-1.5 text-[10.5px] leading-snug text-red-800">
                  एडवांस ट्रांसपोर्ट चार्ज नॉन-रिफंडेबल है — ऑर्डर कैंसिल होने पर ट्रांसपोर्ट भाड़ा रिफंड नहीं होगा।
                </p>
              )}
            </div>
          )}

          {/* Zone Closed Alert */}
          {isZoneClosed && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2.5 text-xs text-red-800">
              <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-600" />
              <span>
                {zoneClosedMessage || 'Service is temporarily closed for this pincode / आपके क्षेत्र में सेवा अभी बंद है'}
              </span>
            </div>
          )}
        </div>

        {/* Divider & Total Amount */}
        <div className="border-t border-gray-200 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base sm:text-lg font-black text-gray-950">
              Total Amount to Pay:
            </span>
            <span className="text-lg sm:text-xl font-black text-gray-950">
              ₹{total.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500">
            (inclusive of all taxes / सभी टैक्स सहित)
          </p>
        </div>

        {/* Product Weight Row with kg / g toggle */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D1F2E1] bg-[#EAF9F1] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#16A34A] shadow-2xs">
              <ShoppingBag size={15} />
            </span>
            <span className="truncate text-xs sm:text-sm font-semibold text-gray-800">
              Product Weight:{' '}
              <strong className="font-black text-gray-950">
                {formatCartWeight(totalWeightKg, weightUnit)}
              </strong>
            </span>
          </div>

          <div className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-gray-300 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => onWeightUnitChange('kg')}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                weightUnit === 'kg'
                  ? 'bg-[#1B5E7A] text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              kg
            </button>
            <button
              type="button"
              onClick={() => onWeightUnitChange('g')}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                weightUnit === 'g'
                  ? 'bg-[#1B5E7A] text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              g
            </button>
          </div>
        </div>
      </div>

      {ctaSlot}
    </div>
  );
}
