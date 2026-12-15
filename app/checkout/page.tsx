'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  MapPin,
  Phone,
  User,
  CreditCard,
  Truck,
  CheckCircle2,
  ShoppingBag,
  ChevronRight,
  Loader2,
  Package,
  Tag,
  BadgeCheck,
  Home,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { calculateZoneDelivery, DEFAULT_ZONE_SETTINGS, DetectedZoneResult } from '@/lib/zoneShipping';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { ZonePriceResult } from '@/lib/zonePriceMarkup';
import {
  FreeDeliveryTargetBanner,
  GstInvoiceAccordion,
  BillSummaryCard,
  useCartProductMeta,
  calculateCartWeightKg,
  extractSizeFromItem,
  loadStoredGstDetails,
  saveStoredGstDetails,
  WeightUnit,
  StoredGstDetails,
  ProductMetaEntry,
} from '@/components/checkout/CheckoutSummaryUI';

// ─── Constants ────────────────────────────────────────────────────────────────

const INDIAN_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa',
  'Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala',
  'Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland',
  'Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura',
  'Uttar Pradesh','Uttarakhand','West Bengal','Delhi','Jammu & Kashmir','Ladakh',
];

interface DeliveryForm {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
}

interface OrderResult {
  orderId: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: { color: string };
  handler: (response: RazorpayCheckoutResponse) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (
    event: 'payment.failed',
    callback: (response: { error?: { description?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}

class PaymentCancelledError extends Error {}

function loadRazorpayCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener(
        'error',
        () => reject(new Error('Unable to load Razorpay Checkout.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load Razorpay Checkout.'));
    document.body.appendChild(script);
  });
}

function getJsonHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('ar_token');
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function InputField({
  label,
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  required,
  maxLength,
  error,
  icon: Icon,
}: {
  label: string;
  id: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  error?: string;
  icon?: React.ElementType;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-[#083028]">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#083028]/40 pointer-events-none"
          />
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`w-full border rounded-xl px-3 py-2.5 text-sm outline-none transition-all bg-white
            ${Icon ? 'pl-9' : ''}
            ${error
              ? 'border-red-400 focus:ring-2 focus:ring-red-200'
              : 'border-[#083028]/20 focus:border-[#083028] focus:ring-2 focus:ring-[#083028]/10'
            }`}
        />
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

function SelectField({
  label,
  id,
  value,
  onChange,
  options,
  required,
  error,
  icon: Icon,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  required?: boolean;
  error?: string;
  icon?: React.ElementType;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-[#083028]">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#083028]/40 pointer-events-none"
          />
        )}
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full border rounded-xl px-3 py-2.5 text-sm outline-none transition-all bg-white appearance-none
            ${Icon ? 'pl-9' : ''}
            ${error
              ? 'border-red-400 focus:ring-2 focus:ring-red-200'
              : 'border-[#083028]/20 focus:border-[#083028] focus:ring-2 focus:ring-[#083028]/10'
            }`}
        >
          <option value="">Select State</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
        <ChevronRight
          size={14}
          className="absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-[#083028]/40 pointer-events-none"
        />
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

// ─── Order Summary (Unified for Mobile, Tablet & Desktop) ─────────────────────

function OrderSummary({
  items,
  metaMap,
  subtotal,
  standardSubtotal,
  couponDiscount = 0,
  couponCode,
  shipping,
  shippingReady,
  total,
  totalWeightKg,
  weightUnit,
  onWeightUnitChange,
  gstDetails,
  onGstChange,
  gstErrors,
  zoneResult,
  lowMarginDeliveryTotal = 0,
  onlineDiscountAmount = 0,
  onlineDiscountPercent = 0,
  ctaSlot,
}: {
  zoneResult?: DetectedZoneResult;
  items: {
    id: string;
    name: string;
    image?: string;
    quantity: number;
    price: number;
    originalBasePrice?: number;
    hasZoneMarkup?: boolean;
    zonePrice?: ZonePriceResult;
    deliveryType?: string;
    deliveryChargeAmount?: number;
    isNonReturnable?: boolean;
    size?: string;
  }[];
  metaMap: Record<string, ProductMetaEntry>;
  subtotal: number;
  standardSubtotal: number;
  couponDiscount?: number;
  couponCode?: string;
  shipping: number;
  shippingReady: boolean;
  total: number;
  totalWeightKg: number;
  weightUnit: WeightUnit;
  onWeightUnitChange: (unit: WeightUnit) => void;
  gstDetails: StoredGstDetails;
  onGstChange: (patch: Partial<StoredGstDetails>) => void;
  gstErrors?: { companyName?: string; gstin?: string };
  lowMarginDeliveryTotal?: number;
  onlineDiscountAmount?: number;
  onlineDiscountPercent?: number;
  ctaSlot?: React.ReactNode;
}) {
  const totalTransportationCharges = shipping + (lowMarginDeliveryTotal || 0);

  return (
    <div className="space-y-3.5">
      {/* Free Delivery / Transportation Target Progress Banner */}
      {zoneResult && (
        <FreeDeliveryTargetBanner
          eligibleAmount={standardSubtotal}
          targetAmount={zoneResult.zone.freeDeliveryThreshold}
          isActive={zoneResult.zone.isActive}
          isFreeDeliveryEnabled={zoneResult.zone.isFreeDeliveryEnabled !== false}
        />
      )}

      {/* Items Preview Cards */}
      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
        {items.map((item) => {
          const sizeLabel = extractSizeFromItem(item, metaMap);
          return (
            <div
              key={item.id}
              className="rounded-2xl border border-gray-200/90 bg-white p-3 shadow-2xs flex items-start gap-3"
            >
              <div className="relative h-16 w-16 rounded-xl overflow-hidden border border-gray-100 shrink-0 bg-gray-50">
                {item.image ? (
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    className="object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package size={20} className="text-[#083028]/30" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-bold text-gray-950 truncate">
                  {item.name}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-black text-gray-950">
                    ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                  </span>
                  {item.hasZoneMarkup && item.originalBasePrice && (
                    <span className="text-[10px] text-gray-400 line-through">
                      ₹{(item.originalBasePrice * item.quantity).toLocaleString('en-IN')}
                    </span>
                  )}
                  {item.deliveryType === 'low_margin' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                      📦 + Transport (Excluded)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      ✓ Eligible for Free Delivery
                    </span>
                  )}
                  {item.isNonReturnable && (
                    <span className="inline-flex items-center gap-1 text-[9px] font-black text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                      ⚠ Non-Returnable
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-gray-600">
                  <span>
                    Qty: <strong className="font-bold text-gray-900">{item.quantity}</strong>
                  </span>
                  <span>
                    Size: <strong className="font-semibold text-gray-900">{sizeLabel}</strong>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Collapsible GST Invoice Accordion */}
      <GstInvoiceAccordion
        enabled={gstDetails.enabled}
        onToggle={(enabled) => onGstChange({ enabled })}
        companyName={gstDetails.companyName}
        onCompanyNameChange={(companyName) => onGstChange({ companyName })}
        gstin={gstDetails.gstin}
        onGstinChange={(gstin) => onGstChange({ gstin })}
        errors={gstErrors}
      />

      {/* Bill Summary Card (Transportation Charges only — no Delivery Charges shown) */}
      <BillSummaryCard
        subtotal={subtotal}
        transportationCharges={totalTransportationCharges}
        couponDiscount={couponDiscount}
        couponCode={couponCode}
        onlineDiscountAmount={onlineDiscountAmount}
        onlineDiscountPercent={onlineDiscountPercent}
        total={total}
        totalWeightKg={totalWeightKg}
        weightUnit={weightUnit}
        onWeightUnitChange={onWeightUnitChange}
        shippingReady={shippingReady}
        isZoneClosed={Boolean(zoneResult?.isClosed)}
        zoneClosedMessage={zoneResult?.closedMessage}
        ctaSlot={ctaSlot}
      />
    </div>
  );
}

// ─── Confirmation Screen ───────────────────────────────────────────────────────

function OrderConfirmation({
  orderId,
  subtotal,
  discount,
  shipping,
  total,
  zoneResult,
  onContinueShopping,
  onViewOrders,
}: {
  zoneResult?: DetectedZoneResult;
  orderId: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  onContinueShopping: () => void;
  onViewOrders: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="bg-white rounded-3xl border border-[#083028]/10 shadow-xl max-w-md w-full p-8 flex flex-col items-center text-center gap-5">
        {/* Animated checkmark */}
        <div className="w-24 h-24 rounded-full bg-green-50 flex items-center justify-center">
          <CheckCircle2 size={52} className="text-green-500" strokeWidth={1.5} />
        </div>

        <div>
          <h2 className="text-2xl font-bold text-[#083028]">Order Placed! 🎉</h2>
          <p className="text-[#083028]/60 mt-2 text-sm leading-relaxed">
            Your order has been placed successfully.<br />
            We'll notify you once it's shipped.
          </p>
        </div>

        {/* Order ID badge */}
        <div className="bg-[#FAF8F3] border border-[#B8860B]/30 rounded-xl px-6 py-3 w-full">
          <p className="text-xs text-[#083028]/50 uppercase tracking-wider mb-1">Order ID</p>
          <p className="text-[#083028] font-bold font-mono text-base">{orderId}</p>
        </div>

        <div className="w-full space-y-2 rounded-xl border border-[#083028]/10 bg-white px-4 py-3 text-sm">
          <div className="flex justify-between text-[#083028]/65">
            <span>Subtotal</span>
            <span>₹{subtotal.toLocaleString('en-IN')}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span>−₹{discount.toLocaleString('en-IN')}</span>
            </div>
          )}
          <div className="flex justify-between text-[#083028]/65">
            <div><span>Transportation Charges</span>{zoneResult && <p className="text-[10px] text-amber-800 font-semibold">{zoneResult.zoneLabel}</p>}</div>
            <span className={shipping === 0 ? 'font-bold text-emerald-700' : ''}>
              {shipping === 0 ? 'FREE' : `₹${shipping.toLocaleString('en-IN')}`}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#083028]/10 pt-2 font-bold text-[#083028]">
            <span>Final payable</span>
            <span className="text-[#B8860B]">₹{total.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Estimated delivery */}
        <div className="flex items-center gap-2 text-sm text-[#083028]/70 bg-[#083028]/5 rounded-xl px-4 py-2.5 w-full">
          <Truck size={18} className="text-[#083028] shrink-0" />
          <span>
            Estimated delivery: <strong className="text-[#083028]">5–7 business days</strong>
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row gap-3 w-full mt-1">
          <button
            onClick={onContinueShopping}
            className="flex-1 border-2 border-[#083028] text-[#083028] rounded-xl py-2.5 text-sm font-semibold hover:bg-[#083028]/5 transition-colors"
          >
            Continue Shopping
          </button>
          <button
            onClick={onViewOrders}
            className="flex-1 bg-[#083028] text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-[#083028]/90 transition-colors"
          >
            View Orders
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Checkout Page ────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    clearCart,
    subtotal: cartSubtotal,
    shipping: cartShipping,
    discountAmount: cartDiscount,
    finalTotal: cartFinalTotal,
    appliedCoupon,
    shippingSettings,
    shippingSettingsLoading,
    shippingSettingsError,
    getItemZonePrice,
  } = useCart();
  const { zoneSettings, refreshSettings } = useShippingSettings();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState<DeliveryForm>({
    fullName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
  });

  // Calculate zone-aware prices for checkout based on delivery location
  const checkoutLocation = useMemo(() => {
    if (form.pincode || form.city) {
      return { pincode: form.pincode, city: form.city };
    }
    return undefined; // fallback to saved location in localStorage
  }, [form.pincode, form.city]);

  const checkoutItems = useMemo(() => {
    return items.map((item) => {
      const zPrice = getItemZonePrice(item, checkoutLocation);
      const effectivePrice = zPrice.hasRule ? zPrice.displayPrice : item.numericPrice;
      const basePrice = item.originalNumericPrice || item.numericPrice;
      const hasZoneMarkup = zPrice.hasRule && effectivePrice !== basePrice;
      return {
        ...item,
        price: effectivePrice,
        originalBasePrice: basePrice,
        hasZoneMarkup,
        zonePrice: zPrice,
      };
    });
  }, [items, getItemZonePrice, checkoutLocation]);

  const checkoutSubtotal = useMemo(() => {
    return checkoutItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [checkoutItems]);

  const standardSubtotal = useMemo(() => {
    return checkoutItems.reduce((sum, item) => {
      return item.deliveryType !== 'low_margin' ? sum + item.price * item.quantity : sum;
    }, 0);
  }, [checkoutItems]);

  const lowMarginDeliveryTotal = useMemo(() => {
    return checkoutItems.reduce((sum, item) => {
      return item.deliveryType === 'low_margin'
        ? sum + (item.deliveryChargeAmount ?? 0) * item.quantity
        : sum;
    }, 0);
  }, [checkoutItems]);

  const checkoutZoneResult = calculateZoneDelivery(
    checkoutSubtotal, // Count total cart value dynamically against zone threshold
    form.pincode,
    zoneSettings && zoneSettings.length > 0 ? zoneSettings : DEFAULT_ZONE_SETTINGS
  );

  const checkoutDiscount = useMemo(() => {
    if (!appliedCoupon || checkoutSubtotal < (appliedCoupon.minOrderValue || 0)) return 0;
    if (appliedCoupon.discountType === 'percentage') {
      const d = Math.round((checkoutSubtotal * appliedCoupon.discountValue) / 100);
      return appliedCoupon.maxDiscountAmount && d > appliedCoupon.maxDiscountAmount
        ? appliedCoupon.maxDiscountAmount
        : d;
    }
    if (appliedCoupon.discountType === 'flat') {
      return appliedCoupon.discountValue;
    }
    return 0;
  }, [appliedCoupon, checkoutSubtotal]);

  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');

  const isCodAllowed = useMemo(() => {
    return checkoutZoneResult?.zone?.allowCod !== false;
  }, [checkoutZoneResult]);

  useEffect(() => {
    if (!isCodAllowed && paymentMethod === 'cod') {
      setPaymentMethod('online');
    }
  }, [isCodAllowed, paymentMethod]);

  // Zone-specific Online Payment Discount
  const zoneOnlineDiscountPercent = useMemo(() => {
    if (checkoutZoneResult?.zone?.isOnlineDiscountEnabled === false) return 0;
    return Number(checkoutZoneResult?.zone?.onlinePaymentDiscount) || 0;
  }, [checkoutZoneResult]);

  const onlineDiscountAmount = useMemo(() => {
    if (paymentMethod !== 'online' || zoneOnlineDiscountPercent <= 0) return 0;
    // Applied on (subtotal - coupon discount)
    const base = Math.max(0, checkoutSubtotal - checkoutDiscount);
    return Math.round((base * zoneOnlineDiscountPercent) / 100);
  }, [paymentMethod, zoneOnlineDiscountPercent, checkoutSubtotal, checkoutDiscount]);

  const checkoutShipping = checkoutZoneResult.deliveryFee;
  const checkoutTotal = Math.max(
    0,
    checkoutSubtotal - checkoutDiscount - onlineDiscountAmount + checkoutShipping + lowMarginDeliveryTotal
  );

  const [errors, setErrors] = useState<Partial<DeliveryForm>>({});
  const [loading, setLoading] = useState(false);
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);
  const metaMap = useCartProductMeta(items);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [gstDetails, setGstDetails] = useState<StoredGstDetails>({
    enabled: false,
    companyName: '',
    gstin: '',
  });
  const [gstErrors, setGstErrors] = useState<{ companyName?: string; gstin?: string }>({});

  useEffect(() => {
    setGstDetails(loadStoredGstDetails());
  }, []);

  const updateGstDetails = (patch: Partial<StoredGstDetails>) => {
    setGstDetails((prev) => {
      const next = { ...prev, ...patch };
      saveStoredGstDetails(next);
      return next;
    });
    if (patch.companyName !== undefined || patch.enabled === false) {
      setGstErrors((prev) => ({ ...prev, companyName: undefined }));
    }
    if (patch.gstin !== undefined || patch.enabled === false) {
      setGstErrors((prev) => ({ ...prev, gstin: undefined }));
    }
  };

  const totalWeightKg = useMemo(() => {
    return calculateCartWeightKg(checkoutItems, metaMap);
  }, [checkoutItems, metaMap]);

  // ── Redirects ────────────────────────────────────────────────────────────────

  // Always fetch latest zone settings when checkout page mounts (catches stale context from admin toggles)
  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/checkout');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!authLoading && user && items.length === 0 && !orderResult) {
      router.replace('/cart');
    }
  }, [items, user, authLoading, orderResult, router]);

  // ── Pre-fill from DB & localStorage ──────────────────────────────────────────

  useEffect(() => {
    let isMounted = true;

    async function loadSavedAddress() {
      // 1. Try DB first if user is logged in
      if (user?.id) {
        try {
          const res = await fetch(`/api/user/address?userId=${encodeURIComponent(user.id)}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.address && isMounted) {
              setForm((prev) => ({
                ...prev,
                fullName: data.address.fullName || user.name || prev.fullName,
                phone: data.address.phone || prev.phone,
                addressLine1: data.address.addressLine1 || prev.addressLine1,
                addressLine2: data.address.addressLine2 || prev.addressLine2,
                city: data.address.city || prev.city,
                state: data.address.state || prev.state,
                pincode: data.address.pincode || prev.pincode,
              }));
              return;
            }
          }
        } catch {
          // ignore, fall through to localStorage
        }
      }

      // 2. Fallback to localStorage
      try {
        const saved = localStorage.getItem('ar_user_address');
        if (saved && isMounted) {
          const parsed = JSON.parse(saved) as Partial<DeliveryForm>;
          setForm((prev) => ({ ...prev, ...parsed }));
        } else if (user?.name && isMounted) {
          setForm((prev) => ({ ...prev, fullName: prev.fullName || user.name }));
        }
      } catch {
        // ignore
      }
    }

    loadSavedAddress();

    return () => {
      isMounted = false;
    };
  }, [user]);

  // ── Pricing ───────────────────────────────────────────────────────────────────

  const discount = checkoutDiscount + onlineDiscountAmount;
  const total = checkoutTotal;
  const subtotal = checkoutSubtotal;
  const shipping = checkoutShipping;

  const cartSummaryItems = checkoutItems.map((item) => ({
    id: item.id,
    name: item.name,
    image: item.image,
    quantity: item.quantity,
    price: item.price,
    deliveryType: item.deliveryType,
    deliveryChargeAmount: item.deliveryChargeAmount,
    isNonReturnable: item.isNonReturnable,
  }));

  // ── Validation ────────────────────────────────────────────────────────────────

  function validate(): boolean {
    const newErrors: Partial<DeliveryForm> = {};
    if (!form.fullName.trim()) newErrors.fullName = 'Full name is required.';
    if (!/^\d{10}$/.test(form.phone)) newErrors.phone = 'Enter a valid 10-digit phone number.';
    if (!form.addressLine1.trim()) newErrors.addressLine1 = 'Address is required.';
    if (!form.city.trim()) newErrors.city = 'City is required.';
    if (!form.state) newErrors.state = 'Please select a state.';
    if (!/^\d{6}$/.test(form.pincode)) newErrors.pincode = 'Enter a valid 6-digit pincode.';
    setErrors(newErrors);

    const nextGstErrors: { companyName?: string; gstin?: string } = {};
    if (gstDetails.enabled) {
      if (!gstDetails.companyName.trim()) {
        nextGstErrors.companyName = 'Please enter Firm / Company Name.';
      }
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstDetails.gstin.trim())) {
        nextGstErrors.gstin = 'Enter a valid 15-character GSTIN (e.g. 09AAAAA0000A1Z5).';
      }
    }
    setGstErrors(nextGstErrors);

    const isValid =
      Object.keys(newErrors).length === 0 &&
      !nextGstErrors.companyName &&
      !nextGstErrors.gstin;
    if (!isValid) {
      toast.warning('Please fill all required delivery and GST details correctly.', { title: 'Incomplete Form' });
    }
    return isValid;
  }

  // ── Form update helper ────────────────────────────────────────────────────────

  function updateField(field: keyof DeliveryForm) {
    return (value: string) => {
      setForm((prev) => {
        const next = { ...prev, [field]: value };
        if (field === 'pincode' && value.trim().length === 6) {
          try {
            localStorage.setItem('ar_user_pincode_info', JSON.stringify({ pincode: value.trim(), city: next.city }));
            window.dispatchEvent(new Event('storage'));
          } catch {}
        }
        return next;
      });
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };
  }

  // ── Submit ────────────────────────────────────────────────────────────────────

  async function handlePlaceOrder() {
    if (shippingSettingsLoading) {
      toast.info('Shipping settings are still loading. Please wait a moment.', {
        title: 'Please Wait',
      });
      return;
    }
    if (!shippingSettings || shippingSettingsError) {
      toast.error(shippingSettingsError || 'Shipping settings are unavailable.', {
        title: 'Checkout Unavailable',
      });
      return;
    }
    if (checkoutZoneResult?.isClosed) {
      toast.error(
        checkoutZoneResult.closedMessage ||
          'Delivery is temporarily closed for your location. Orders cannot be placed right now.',
        { title: 'Delivery Closed' }
      );
      return;
    }
    if (!validate()) return;

    setLoading(true);

    const shippingPayload = {
      ...form,
      ...(gstDetails.enabled && gstDetails.gstin.trim()
        ? {
            gstCompanyName: gstDetails.companyName.trim(),
            gstin: gstDetails.gstin.trim().toUpperCase(),
          }
        : {}),
    };

    const orderPayload = {
      userId: user?.id ?? 'guest-user',
      userName: user?.name || form.fullName,
      userEmail: user?.email ?? '',
      deliveryAddress: shippingPayload,
      shippingAddress: shippingPayload,
      address: shippingPayload,
      paymentMethod,
      items: cartSummaryItems,
      subtotal,
      discount,
      shipping,
      total,
      couponCode: appliedCoupon?.code,
      placedAt: new Date().toISOString(),
    };

    try {
      let orderId: string;

      if (paymentMethod === 'online') {
        await loadRazorpayCheckout();

        const createResponse = await fetch('/api/payments/razorpay/order', {
          method: 'POST',
          headers: getJsonHeaders(),
          body: JSON.stringify({
            items: items.map((item) => ({ id: item.id, quantity: item.quantity })),
            couponCode: appliedCoupon?.code,
            shippingAddress: shippingPayload,
            expectedTotal: total,
          }),
        });
        const createData = await readJson(createResponse);
        if (!createResponse.ok) {
          throw new Error(String(createData.error || 'Unable to start Razorpay payment.'));
        }

        const keyId = String(createData.keyId || '');
        const applicationOrderId = String(createData.applicationOrderId || '');
        const razorpayOrderId = String(createData.razorpayOrderId || '');
        const amount = Number(createData.amount);
        const currency = String(createData.currency || 'INR');
        if (!window.Razorpay || !keyId || !applicationOrderId || !razorpayOrderId || !amount) {
          throw new Error('Razorpay returned an incomplete order response.');
        }

        const payment = await new Promise<RazorpayCheckoutResponse>((resolve, reject) => {
          const checkout = new window.Razorpay!({
            key: keyId,
            amount,
            currency,
            name: 'AR Garment',
            description: `Payment for ${applicationOrderId}`,
            order_id: razorpayOrderId,
            prefill: {
              name: form.fullName,
              email: user?.email || '',
              contact: form.phone,
            },
            theme: { color: '#083028' },
            handler: resolve,
            modal: {
              ondismiss: () => reject(new PaymentCancelledError('Payment was cancelled.')),
            },
          });
          checkout.on('payment.failed', (response) => {
            reject(new Error(response.error?.description || 'Razorpay payment failed.'));
          });
          checkout.open();
        });

        const verifyResponse = await fetch('/api/payments/razorpay/verify', {
          method: 'POST',
          headers: getJsonHeaders(),
          body: JSON.stringify({
            applicationOrderId,
            razorpayOrderId: payment.razorpay_order_id,
            razorpayPaymentId: payment.razorpay_payment_id,
            razorpaySignature: payment.razorpay_signature,
          }),
        });
        const verifyData = await readJson(verifyResponse);
        if (!verifyResponse.ok || !verifyData.success) {
          throw new Error(String(verifyData.error || 'Payment verification failed.'));
        }
        orderId = String(verifyData.orderId || applicationOrderId);
      } else {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: getJsonHeaders(),
          body: JSON.stringify(orderPayload),
        });
        const data = await readJson(res);
        if (!res.ok || !data.orderId) {
          throw new Error(String(data.error || 'Unable to place the order.'));
        }
        orderId = String(data.orderId);
      }

      // Save address to localStorage
      try {
        localStorage.setItem('ar_user_address', JSON.stringify(form));
      } catch {
        // ignore
      }

      setOrderResult({ orderId, subtotal, discount, shipping: shipping + lowMarginDeliveryTotal, total });
      clearCart();
      toast.success(`Order ${orderId} placed successfully! 🎉`, { title: 'Order Placed' });
    } catch (error) {
      if (error instanceof PaymentCancelledError) {
        toast.info('No payment was taken. You can try again when ready.', {
          title: 'Payment Cancelled',
        });
      } else {
        const message = error instanceof Error ? error.message : 'Unable to place the order.';
        toast.error(message, { title: 'Checkout Failed' });
      }
    } finally {
      setLoading(false);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-[#083028] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-gray-500 font-medium">Loading checkout...</p>
        </div>
      </div>
    );
  }

  if (orderResult) {
    return (
      <>
        <Header />
        <main className="min-h-screen bg-[#FAF8F3] py-12">
          <OrderConfirmation
            orderId={orderResult.orderId}
            subtotal={orderResult.subtotal}
            discount={orderResult.discount}
            shipping={orderResult.shipping}
            total={orderResult.total}
            onContinueShopping={() => router.push('/')}
            onViewOrders={() => router.push('/account?tab=orders')}
          />
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />

      <main className="min-h-screen bg-[#FAF8F3] py-8 px-4">
        <div className="max-w-6xl mx-auto">

          {/* Page heading */}
          <div className="mb-7">
            <div className="flex items-center gap-2 text-xs text-[#083028]/50 mb-2">
              <Home size={12} />
              <span>/</span>
              <span>Cart</span>
              <span>/</span>
              <span className="text-[#083028] font-medium">Checkout</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-[#083028]">Checkout</h1>
          </div>

          {/* Layout */}
          <div className="flex flex-col-reverse lg:flex-row gap-6 items-start">

            {/* ── Left: Form ─────────────────────────────────────────────── */}
            <div className="w-full lg:flex-1 space-y-5">

              {/* Delivery Details Card */}
              <div className="bg-white rounded-2xl border border-[#083028]/10 shadow-sm overflow-hidden">
                <div className="bg-[#083028]/5 border-b border-[#083028]/10 px-5 py-4 flex items-center gap-2">
                  <MapPin size={18} className="text-[#B8860B]" />
                  <h2 className="font-semibold text-[#083028] text-base">Delivery Details</h2>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputField
                    label="Full Name"
                    id="fullName"
                    value={form.fullName}
                    onChange={updateField('fullName')}
                    placeholder="Priya Sharma"
                    required
                    error={errors.fullName}
                    icon={User}
                  />
                  <InputField
                    label="Phone Number"
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={updateField('phone')}
                    placeholder="9876543210"
                    required
                    maxLength={10}
                    error={errors.phone}
                    icon={Phone}
                  />
                  <div className="sm:col-span-2">
                    <InputField
                      label="Address Line 1"
                      id="addressLine1"
                      value={form.addressLine1}
                      onChange={updateField('addressLine1')}
                      placeholder="House / Flat / Block No., Street Name"
                      required
                      error={errors.addressLine1}
                      icon={MapPin}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <InputField
                      label="Address Line 2"
                      id="addressLine2"
                      value={form.addressLine2}
                      onChange={updateField('addressLine2')}
                      placeholder="Landmark, Area (optional)"
                    />
                  </div>
                  <InputField
                    label="City"
                    id="city"
                    value={form.city}
                    onChange={updateField('city')}
                    placeholder="Mumbai"
                    required
                    error={errors.city}
                  />
                  <SelectField
                    label="State"
                    id="state"
                    value={form.state}
                    onChange={updateField('state')}
                    options={INDIAN_STATES}
                    required
                    error={errors.state}
                  />
                  <InputField
                    label="Pincode"
                    id="pincode"
                    type="tel"
                    value={form.pincode}
                    onChange={updateField('pincode')}
                    placeholder="400001"
                    required
                    maxLength={6}
                    error={errors.pincode}
                  />
                </div>
              </div>

              {/* Payment Method Card */}
              <div className="bg-white rounded-2xl border border-[#083028]/10 shadow-sm overflow-hidden">
                <div className="bg-[#083028]/5 border-b border-[#083028]/10 px-5 py-4 flex items-center gap-2">
                  <CreditCard size={18} className="text-[#B8860B]" />
                  <h2 className="font-semibold text-[#083028] text-base">Payment Method</h2>
                </div>

                <div className="p-5 space-y-3">
                  {/* COD */}
                  <div
                    onClick={() => { if (isCodAllowed) setPaymentMethod('cod'); }}
                    className={`border-2 rounded-xl p-4 transition-all select-none
                      ${!isCodAllowed
                        ? 'border-gray-200 bg-gray-100 opacity-60 cursor-not-allowed'
                        : paymentMethod === 'cod'
                          ? 'border-[#083028] bg-[#083028]/5 cursor-pointer'
                          : 'border-[#083028]/15 hover:border-[#083028]/40 cursor-pointer'
                      }`}
                  >
                    <div className="flex items-center gap-4">
                      <input
                        type="radio"
                        name="payment"
                        value="cod"
                        disabled={!isCodAllowed}
                        checked={paymentMethod === 'cod' && isCodAllowed}
                        onChange={() => { if (isCodAllowed) setPaymentMethod('cod'); }}
                        className="accent-[#083028] w-4 h-4 disabled:cursor-not-allowed"
                      />
                      <Truck size={22} className="text-[#083028] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[#083028]">
                          Cash on Delivery (COD) {shipping > 0 ? '+ Advance Transport Charge' : ''}
                        </p>
                        <p className="text-xs text-[#083028]/55">
                          {isCodAllowed
                            ? 'Pay when your order arrives / डिलीवरी पर भुगतान'
                            : 'COD is disabled for this zone (Online payment only)'}
                        </p>
                      </div>
                      {paymentMethod === 'cod' && isCodAllowed && (
                        <CheckCircle2 size={18} className="text-[#083028] ml-auto" />
                      )}
                    </div>

                    {paymentMethod === 'cod' && isCodAllowed && shipping > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#083028]/10 space-y-2 text-xs">
                        <div className="flex items-center justify-between font-bold text-[#083028]">
                          <span>Payment Split (बिल का विभाजन)</span>
                          <span className="text-[10px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full font-bold">
                            B2B COD Policy
                          </span>
                        </div>
                        <div className="bg-white/90 rounded-xl p-3 border border-[#083028]/10 space-y-1.5 text-gray-700">
                          <div className="flex justify-between">
                            <span>Items Total (सामान का मूल्य):</span>
                            <span className="font-semibold text-gray-900">₹{subtotal.toLocaleString('en-IN')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Transportation Charges (ट्रांसपोर्ट चार्ज):</span>
                            <span className="font-semibold text-gray-900">
                              ₹{(shipping + lowMarginDeliveryTotal).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="flex justify-between pt-1 border-t border-gray-100 font-bold text-[#083028]">
                            <span>Balance to Pay on Delivery (बाकी रकम COD):</span>
                            <span className="text-emerald-800 font-black">₹{Math.max(0, total - shipping - lowMarginDeliveryTotal).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                        <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-red-900 text-[11px] leading-tight flex items-start gap-2">
                          <span className="text-red-600 font-bold text-sm shrink-0">⚠️</span>
                          <div>
                            <span className="font-bold block">Advance transport charge is strictly non-refundable.</span>
                            <span className="text-[10px] text-red-700 mt-0.5 block">
                              (एडवांस ट्रांसपोर्ट चार्ज नॉन-रिफंडेबल है - ऑर्डर कैंसिल होने पर ट्रांसपोर्ट चार्ज रिफंड नहीं होगा)
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Online Payment */}
                  <label
                    onClick={() => {
                      setPaymentMethod('online');
                      void refreshSettings();
                    }}
                    className={`flex items-center gap-4 border-2 rounded-xl px-4 py-3.5 cursor-pointer transition-all select-none
                      ${paymentMethod === 'online'
                        ? 'border-[#083028] bg-[#083028]/5'
                        : 'border-[#083028]/15 hover:border-[#083028]/40'
                      }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value="online"
                      checked={paymentMethod === 'online'}
                      onChange={() => {
                        setPaymentMethod('online');
                        void refreshSettings();
                      }}
                      className="accent-[#083028] w-4 h-4"
                    />
                    <CreditCard size={22} className="text-[#083028] shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[#083028]">Online Payment (UPI / Card)</p>
                        {zoneOnlineDiscountPercent > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black bg-blue-600 text-white px-2 py-0.5 rounded-full shadow-xs animate-pulse">
                            🔥 {zoneOnlineDiscountPercent}% Extra OFF
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#083028]/55">
                        {zoneOnlineDiscountPercent > 0 
                          ? `Pay online & save an extra ₹${Math.round((Math.max(0, checkoutSubtotal - checkoutDiscount) * zoneOnlineDiscountPercent) / 100).toLocaleString('en-IN')} on this order!`
                          : 'Secure digital payment'}
                      </p>
                    </div>
                    {paymentMethod === 'online' && (
                      <CheckCircle2 size={18} className="text-[#083028] ml-auto shrink-0" />
                    )}
                  </label>
                </div>
              </div>

              {/* Mobile & Tablet Order Summary (exact same component & UI as Desktop) */}
              <div className="lg:hidden">
                <OrderSummary
                  items={checkoutItems}
                  metaMap={metaMap}
                  subtotal={subtotal}
                  standardSubtotal={standardSubtotal}
                  couponDiscount={checkoutDiscount}
                  couponCode={appliedCoupon?.code}
                  shipping={shipping}
                  shippingReady={Boolean(shippingSettings)}
                  total={total}
                  totalWeightKg={totalWeightKg}
                  weightUnit={weightUnit}
                  onWeightUnitChange={setWeightUnit}
                  gstDetails={gstDetails}
                  onGstChange={updateGstDetails}
                  gstErrors={gstErrors}
                  zoneResult={checkoutZoneResult}
                  lowMarginDeliveryTotal={lowMarginDeliveryTotal}
                  onlineDiscountAmount={onlineDiscountAmount}
                  onlineDiscountPercent={zoneOnlineDiscountPercent}
                />
              </div>

              {/* Zone Closed Banner / Kill Switch */}
              {checkoutZoneResult.isClosed && (
                <div className="mb-4 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-900 shadow-sm flex items-start gap-3">
                  <span className="text-2xl shrink-0 mt-0.5">🚫</span>
                  <div>
                    <h4 className="text-sm font-black text-red-900">
                      Delivery Temporarily Closed / आपके क्षेत्र में सेवा अभी बंद है
                    </h4>
                    <p className="text-xs text-red-700 mt-1 leading-relaxed">
                      {checkoutZoneResult.closedMessage || 'Delivery is temporarily closed for this area. Orders cannot be placed at this time.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Dynamic Zone Return Badge (Payment / Order confirmation touchpoint) */}
              {!checkoutZoneResult.isClosed && (
                (checkoutZoneResult.zone.isReturnEnabled !== false && (checkoutZoneResult.zone.returnWindowDays ?? 0) > 0) ? (
                  <div className="mb-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/95 p-3.5 shadow-sm flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 font-bold shadow-xs">
                      <CheckCircle2 size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-emerald-950 leading-snug">
                        {checkoutZoneResult.zone.returnWindowDays}-Day Easy Return Applicable / इस ऑर्डर पर {checkoutZoneResult.zone.returnWindowDays} दिन की आसान वापसी उपलब्ध है
                      </p>
                      <p className="text-[11px] sm:text-xs text-emerald-800 font-medium mt-0.5">
                        (ऑर्डर मिलने के बाद {checkoutZoneResult.zone.returnWindowDays} दिन के अंदर वापस कर सकते हैं)
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mb-4 rounded-2xl border-2 border-red-300 bg-red-50/95 p-3.5 shadow-sm flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 font-bold shadow-xs">
                      <XCircle size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-red-950 leading-snug">
                        Return Not Available for this Zone / इस क्षेत्र में वापसी उपलब्ध नहीं है
                      </p>
                      <p className="text-[11px] sm:text-xs text-red-800 font-medium mt-0.5">
                        (इस ज़ोन/पते के लिए कोई रिटर्न पॉलिसी नहीं है)
                      </p>
                    </div>
                  </div>
                )
              )}

              {/* Place Order button */}
              {shippingSettingsError && (
                <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {shippingSettingsError}
                </p>
              )}
              <button
                onClick={handlePlaceOrder}
                disabled={loading || shippingSettingsLoading || !shippingSettings || Boolean(checkoutZoneResult.isClosed)}
                className={`w-full rounded-xl py-4 font-bold text-base transition-all flex items-center justify-center gap-2 shadow-md ${
                  checkoutZoneResult.isClosed
                    ? 'bg-red-700 text-white cursor-not-allowed opacity-90 shadow-red-700/20'
                    : 'bg-[#1B5E7A] text-white hover:bg-[#14495E] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed'
                }`}
              >
                {loading || shippingSettingsLoading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    {shippingSettingsLoading
                      ? 'Loading Shipping…'
                      : paymentMethod === 'online'
                        ? 'Starting Payment…'
                        : 'Placing Order…'}
                  </>
                ) : checkoutZoneResult.isClosed ? (
                  <>
                    <XCircle size={20} /> Service Closed for this Area (ऑर्डर बंद है)
                  </>
                ) : (
                  <>
                    {paymentMethod === 'online' ? <CreditCard size={20} /> : <ShoppingBag size={20} />}
                    {paymentMethod === 'online' ? 'Pay Now' : 'Place Order'} · ₹{total.toLocaleString('en-IN')}
                  </>
                )}
              </button>

              {/* Trust badges */}
              <div className="flex flex-wrap justify-center gap-4 text-xs text-[#083028]/50 pb-2">
                <span className="flex items-center gap-1"><BadgeCheck size={13} className="text-green-500" /> Secure Checkout</span>
                <span className="flex items-center gap-1"><Truck size={13} /> Reliable Transport</span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 size={13} />{' '}
                  {checkoutZoneResult.zone.isReturnEnabled !== false && (checkoutZoneResult.zone.returnWindowDays ?? 0) > 0
                    ? `${checkoutZoneResult.zone.returnWindowDays}-Day Return`
                    : 'Non-Returnable'}
                </span>
              </div>
            </div>

            {/* ── Right: Order Summary (Desktop — exact same UI as Mobile & Tablet) ── */}
            <div className="hidden lg:block w-full lg:w-[410px] lg:sticky lg:top-24">
              <OrderSummary
                items={checkoutItems}
                metaMap={metaMap}
                subtotal={subtotal}
                standardSubtotal={standardSubtotal}
                couponDiscount={checkoutDiscount}
                couponCode={appliedCoupon?.code}
                shipping={shipping}
                shippingReady={Boolean(shippingSettings)}
                total={total}
                totalWeightKg={totalWeightKg}
                weightUnit={weightUnit}
                onWeightUnitChange={setWeightUnit}
                gstDetails={gstDetails}
                onGstChange={updateGstDetails}
                gstErrors={gstErrors}
                zoneResult={checkoutZoneResult}
                lowMarginDeliveryTotal={lowMarginDeliveryTotal}
                onlineDiscountAmount={onlineDiscountAmount}
                onlineDiscountPercent={zoneOnlineDiscountPercent}
              />
            </div>

          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
