'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Ticket,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  X,
  Lock,
  Heart,
  ChevronLeft,
  ChevronRight,
  Check,
  ShoppingCart,
  CreditCard,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { useCart } from '@/context/CartContext';
import { getProductPath } from '@/lib/productSlug';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { Coupon, Product, defaultUnifiedProducts } from '@/lib/adminData';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { calculateZoneDelivery, DEFAULT_ZONE_SETTINGS } from '@/lib/zoneShipping';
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
} from '@/components/checkout/CheckoutSummaryUI';

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    items,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    totalCount,
    subtotal,
    shipping,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    discountAmount,
    finalTotal,
    shippingSettings,
    shippingSettingsLoading,
    shippingSettingsError,
  } = useCart();

  const { isInWishlist, toggleWishlist } = useWishlist();

  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const { zoneSettings } = useShippingSettings();
  const [activeCartPincode, setActiveCartPincode] = useState('');

  useEffect(() => {
    const syncPin = (e?: Event) => {
      try {
        if (e && 'detail' in e) {
          const detail = (e as CustomEvent<{ pincode?: string }>).detail;
          if (detail?.pincode) {
            setActiveCartPincode(detail.pincode);
            return;
          }
        }
        const pinInfo = localStorage.getItem('ar_user_pincode_info');
        if (pinInfo) {
          const parsed = JSON.parse(pinInfo);
          if (parsed.pincode) {
            setActiveCartPincode(parsed.pincode);
            return;
          }
        }
        const addr = localStorage.getItem('ar_user_address');
        if (addr) {
          const parsed = JSON.parse(addr);
          if (parsed.pincode) {
            setActiveCartPincode(parsed.pincode);
            return;
          }
        }
      } catch {}
    };

    syncPin();
    window.addEventListener('storage', syncPin);
    window.addEventListener('ar_location_changed', syncPin);
    return () => {
      window.removeEventListener('storage', syncPin);
      window.removeEventListener('ar_location_changed', syncPin);
    };
  }, []);

  // Low-margin items get a fixed delivery charge; only standard items count towards free delivery threshold
  const lowMarginDeliveryTotal = items.reduce((sum, item) => {
    if (item.deliveryType === 'low_margin') {
      return sum + (item.deliveryChargeAmount ?? 0) * item.quantity;
    }
    return sum;
  }, 0);
  const standardSubtotal = items.reduce((sum, item) => {
    if (item.deliveryType !== 'low_margin') {
      const uPrice = item.effectivePrice ?? item.numericPrice;
      return sum + uPrice * item.quantity;
    }
    return sum;
  }, 0);
  const hasLowMarginItems = items.some((item) => item.deliveryType === 'low_margin');

  const cartActiveZone = calculateZoneDelivery(
    subtotal, // dynamic cart subtotal for threshold check
    activeCartPincode,
    zoneSettings && zoneSettings.length > 0 ? zoneSettings : DEFAULT_ZONE_SETTINGS
  );
  const [couponLoading, setCouponLoading] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);
  const [showCouponsList, setShowCouponsList] = useState(false);

  // Recommendations / Catalog state
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogPage, setCatalogPage] = useState(1);
  const [selectedCatalogCategory, setSelectedCatalogCategory] = useState<string>('All');
  const [addedCatalogMap, setAddedCatalogMap] = useState<Record<string, boolean>>({});

  const pageSize = 4; // 4 items per page for clean desktop & mobile row layout

  // Live product & variant metadata (stock, weight, size) from DB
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
    return calculateCartWeightKg(items, metaMap);
  }, [items, metaMap]);

  // Fetch available coupons
  useEffect(() => {
    fetch('/api/coupons?active=true')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setAvailableCoupons(data);
        }
      })
      .catch(() => setAvailableCoupons([]));
  }, []);

  // Fetch catalog products
  useEffect(() => {
    setCatalogLoading(true);
    fetch('/api/products')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped: Product[] = data.map((d: Record<string, unknown>) => ({
            id: (d.id as string) || `prod-${Math.random()}`,
            name: (d.name as string) || 'Ethnic Wear',
            price: (d.price as string) || '₹999',
            numericPrice:
              (d.numeric_price as number) ||
              parseInt(String(d.price || '').replace(/[^\d]/g, '') || '999', 10),
            category: (d.category as string) || 'Sarees',
            image: (d.image as string) || '/home-images/Embroidered Saree.jpg',
            active: d.active !== false,
            isNewArrival: Boolean(d.is_new_arrival),
            isBestSeller: Boolean(d.is_best_seller),
            order: (d.sort_order as number) || 0,
            weight: d.weight ? String(d.weight) : undefined,
            weightUnit: d.weight_unit ? String(d.weight_unit) : 'kg',
            size: d.size ? String(d.size) : undefined,
          }));
          const actives = mapped.filter((p) => p.active);
          setCatalogProducts(actives.length > 0 ? actives : defaultUnifiedProducts);
        } else {
          setCatalogProducts(defaultUnifiedProducts);
        }
      })
      .catch(() => {
        setCatalogProducts(defaultUnifiedProducts);
      })
      .finally(() => {
        setCatalogLoading(false);
      });
  }, []);

  // Filter catalog products by category
  const filteredCatalog = useMemo(() => {
    if (selectedCatalogCategory === 'All') {
      return catalogProducts;
    }
    return catalogProducts.filter(
      (p) => p.category?.toLowerCase() === selectedCatalogCategory.toLowerCase()
    );
  }, [catalogProducts, selectedCatalogCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / pageSize));

  // Current page slice
  const paginatedCatalog = useMemo(() => {
    const startIndex = (catalogPage - 1) * pageSize;
    return filteredCatalog.slice(startIndex, startIndex + pageSize);
  }, [filteredCatalog, catalogPage, pageSize]);

  // Extract unique categories for quick tabs
  const catalogCategories = useMemo(() => {
    const cats = new Set<string>();
    catalogProducts.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return ['All', ...Array.from(cats)];
  }, [catalogProducts]);

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = (codeToApply || couponCodeInput).trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    setCouponLoading(true);
    setCouponError(null);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          orderValue: subtotal,
          category: 'All',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.valid) {
        setCouponError(data.message || 'Invalid or expired coupon code.');
      } else {
        applyCoupon(data.coupon);
        setCouponCodeInput('');
        setCouponError(null);
        setShowCouponsList(false);
      }
    } catch {
      setCouponError('Failed to validate coupon. Please try again.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleCheckout = () => {
    if (gstDetails.enabled) {
      const nextErr: { companyName?: string; gstin?: string } = {};
      if (!gstDetails.companyName.trim()) {
        nextErr.companyName = 'Please enter Firm / Company Name.';
      }
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstDetails.gstin.trim())) {
        nextErr.gstin = 'Enter a valid 15-character GSTIN (e.g. 09AAAAA0000A1Z5).';
      }
      if (nextErr.companyName || nextErr.gstin) {
        setGstErrors(nextErr);
        return;
      }
    }
    if (!user) {
      router.push('/login?redirect=/checkout');
      return;
    }
    router.push('/checkout');
  };

  const handleAddCatalogItem = (product: Product) => {
    const numericPrice =
      product.numericPrice || parseInt(product.price.replace(/[^\d]/g, '') || '0', 10);
    const parsedW = parseFloat(String(product.weight || '').replace(/[^0-9.]/g, '')) || undefined;
    addToCart(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        numericPrice,
        image: product.image,
        category: product.category,
        size: product.size,
        weight: parsedW,
        weightUnit: product.weightUnit,
      },
      1
    );

    setAddedCatalogMap((prev) => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedCatalogMap((prev) => ({ ...prev, [product.id]: false }));
    }, 1800);
  };

  const handleBuyNowCatalogItem = (product: Product) => {
    const numericPrice =
      product.numericPrice || parseInt(product.price.replace(/[^\d]/g, '') || '0', 10);
    const parsedW = parseFloat(String(product.weight || '').replace(/[^0-9.]/g, '')) || undefined;
    addToCart(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        numericPrice,
        image: product.image,
        category: product.category,
        size: product.size,
        weight: parsedW,
        weightUnit: product.weightUnit,
      },
      1
    );
    // Smooth scroll to top / order summary or checkout
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col justify-between">
      <Header />

      <main className="flex-1 container mx-auto px-3 sm:px-6 lg:px-12 py-6 sm:py-10">
        {/* Breadcrumb & Title */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
            <Link href="/" className="hover:text-[#083028] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-semibold">Shopping Bag</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
              <span>Shopping Bag</span>
              <span className="text-xs sm:text-sm font-semibold bg-[#083028] text-white px-2.5 py-0.5 rounded-full">
                {totalCount} {totalCount === 1 ? 'item' : 'items'}
              </span>
            </h1>
            {items.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-red-600 hover:text-red-700 hover:underline font-semibold flex items-center gap-1"
              >
                <Trash2 size={13} />
                <span>Clear Bag</span>
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl sm:rounded-3xl p-8 sm:p-14 text-center max-w-lg mx-auto shadow-sm border border-gray-100 my-6">
            <div className="w-20 h-20 bg-[#F5F1E8] text-[#083028] rounded-full flex items-center justify-center mx-auto mb-5 shadow-xs">
              <ShoppingBag size={36} strokeWidth={1.5} />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
              Your Shopping Bag is Empty
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mb-6 leading-relaxed">
              Looks like you haven&apos;t added any beautiful ethnic wear to your bag yet. Browse
              our new catalog below and add your favorite items in one click!
            </p>
            <Link
              href="/category"
              className="inline-flex items-center gap-2 bg-[#083028] hover:bg-[#051e19] text-white px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <span>Explore All Collections</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          /* Unified Responsive Layout (same visual structure across mobile, tablet & desktop) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* LEFT: Target Banner & Items List (7 cols on desktop) */}
            <div className="lg:col-span-7 space-y-3 sm:space-y-4">
              {/* Green Free Delivery Target Card */}
              <FreeDeliveryTargetBanner
                eligibleAmount={standardSubtotal}
                targetAmount={cartActiveZone.zone.freeDeliveryThreshold}
                isActive={cartActiveZone.zone.isActive}
                isFreeDeliveryEnabled={cartActiveZone.zone.isFreeDeliveryEnabled !== false}
              />

              {/* Cart Item Cards (Unified across Mobile, Tablet & Desktop) */}
              {items.map((item) => {
                const maxStock = metaMap[item.id]?.stock ?? item.stock ?? 999;
                const unitPrice = item.effectivePrice ?? item.numericPrice;
                const originalPrice = item.originalNumericPrice || item.numericPrice;
                const hasZoneDiff = item.zonePrice?.hasRule && unitPrice !== originalPrice;
                const sizeLabel = extractSizeFromItem(item, metaMap);

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-gray-200/90 bg-white p-3.5 sm:p-4 shadow-2xs transition-shadow hover:shadow-sm"
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      {/* Thumbnail */}
                      <Link
                        href={getProductPath({ id: item.id, name: item.name.split(' - ')[0] })}
                        className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100 border border-gray-100"
                      >
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          className="object-cover object-top transition-transform hover:scale-105"
                        />
                      </Link>

                      {/* Right Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={getProductPath({ id: item.id, name: item.name.split(' - ')[0] })}
                            className="text-sm sm:text-base font-bold text-gray-950 hover:text-[#083028] transition-colors line-clamp-2 leading-snug"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                            aria-label="Remove item"
                            title="Remove item"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Price + Free Delivery / Transport Eligibility Pill */}
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-sm sm:text-base font-black text-gray-950">
                            ₹{(unitPrice * item.quantity).toLocaleString('en-IN')}
                          </span>
                          {hasZoneDiff && (
                            <span className="text-xs text-gray-400 line-through">
                              ₹{(originalPrice * item.quantity).toLocaleString('en-IN')}
                            </span>
                          )}
                          {item.deliveryType === 'low_margin' ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-red-700">
                              📦 + Transport (Excluded)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                              ✓ Eligible for Free Delivery
                            </span>
                          )}
                        </div>

                        {/* Qty Steppers + Size */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-medium text-gray-600">
                              Qty: <strong className="font-bold text-gray-900">{item.quantity}</strong>
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                disabled={item.quantity >= maxStock}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                aria-label="Increase quantity"
                              >
                                <Plus size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-200 transition-colors"
                                aria-label="Decrease quantity"
                              >
                                <Minus size={13} />
                              </button>
                            </div>
                          </div>

                          <span className="text-xs sm:text-sm text-gray-600 font-medium">
                            Size: <strong className="font-semibold text-gray-900">{sizeLabel}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Continue Shopping Link */}
              <div className="pt-1">
                <Link
                  href="/category"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#083028] hover:underline"
                >
                  <ArrowLeft size={14} />
                  <span>Continue Shopping</span>
                </Link>
              </div>
            </div>

            {/* RIGHT: Coupon + GST Invoice + Bill Summary + Proceed CTA (5 cols on desktop) */}
            <div className="lg:col-span-5 space-y-3.5 lg:sticky lg:top-24">
              {/* Coupon Input Card */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                {appliedCoupon ? (
                  <div className="bg-[#FAF8F3] border border-[#083028]/20 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#083028] text-white flex items-center justify-center">
                        <Ticket size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          {appliedCoupon.code} Applied!
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {appliedCoupon.discountType === 'percentage'
                            ? `${appliedCoupon.discountValue}% OFF`
                            : `Flat ₹${appliedCoupon.discountValue} OFF`}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={removeCoupon}
                      className="text-gray-400 hover:text-red-500 p-1 transition-colors"
                      title="Remove coupon"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <Ticket size={13} className="text-[#083028]" />
                      Apply Coupon Code
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponCodeInput}
                        onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                        placeholder="e.g. WELCOME10"
                        className="flex-1 min-w-0 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-semibold uppercase placeholder:normal-case placeholder:font-normal focus:outline-none focus:ring-1 focus:ring-[#083028]"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyCoupon()}
                        disabled={couponLoading || !couponCodeInput}
                        className="px-3.5 py-2 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        {couponLoading ? '...' : 'Apply'}
                      </button>
                    </div>

                    {couponError && (
                      <p className="text-[11px] text-red-600 mt-1.5 font-medium">
                        {couponError}
                      </p>
                    )}

                    {availableCoupons.length > 0 && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => setShowCouponsList(!showCouponsList)}
                          className="text-[11px] text-[#083028] font-bold hover:underline flex items-center gap-1"
                        >
                          <span>🏷️ View available offers ({availableCoupons.length})</span>
                        </button>

                        {showCouponsList && (
                          <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                            {availableCoupons.map((coupon) => (
                              <div
                                key={coupon.id}
                                className="border border-dashed border-[#083028]/30 rounded-lg p-2 bg-[#FAF8F3] flex items-center justify-between text-xs"
                              >
                                <div>
                                  <span className="font-mono font-bold text-[#083028] text-xs">
                                    {coupon.code}
                                  </span>
                                  <p className="text-[10px] text-gray-500 line-clamp-1">
                                    {coupon.title}
                                  </p>
                                </div>
                                <button
                                  onClick={() => handleApplyCoupon(coupon.code)}
                                  className="text-[10px] bg-[#083028] text-white font-bold px-2 py-1 rounded hover:bg-[#051e19]"
                                >
                                  Apply
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Collapsible GST Invoice Card (Closed / Open states matching screenshots) */}
              <GstInvoiceAccordion
                enabled={gstDetails.enabled}
                onToggle={(enabled) => updateGstDetails({ enabled })}
                companyName={gstDetails.companyName}
                onCompanyNameChange={(companyName) => updateGstDetails({ companyName })}
                gstin={gstDetails.gstin}
                onGstinChange={(gstin) => updateGstDetails({ gstin })}
                errors={gstErrors}
              />

              {shippingSettingsError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {shippingSettingsError}
                </p>
              )}

              {/* Bill Summary Card with Transportation Charges & Product Weight kg/g toggle */}
              <BillSummaryCard
                subtotal={subtotal}
                transportationCharges={shipping}
                couponDiscount={discountAmount}
                couponCode={appliedCoupon?.code}
                total={finalTotal}
                totalWeightKg={totalWeightKg}
                weightUnit={weightUnit}
                onWeightUnitChange={setWeightUnit}
                shippingReady={!shippingSettingsLoading && Boolean(shippingSettings)}
                isZoneClosed={Boolean(cartActiveZone.isClosed)}
                zoneClosedMessage={cartActiveZone.closedMessage}
                ctaSlot={
                  <button
                    type="button"
                    onClick={handleCheckout}
                    disabled={shippingSettingsLoading || !shippingSettings || Boolean(cartActiveZone.isClosed)}
                    className="w-full rounded-xl bg-[#1B5E7A] hover:bg-[#14495E] text-white py-3.5 px-4 font-bold text-base shadow-md transition-all flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>Proceed to Checkout</span>
                    <ChevronRight size={18} />
                  </button>
                }
              />
            </div>
          </div>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* NEW CATALOG PRODUCTS RECOMMENDATION SECTION WITH PAGINATION   */}
        {/* User can discover items, buy again, and add directly to cart  */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section className="mt-12 sm:mt-16 pt-8 border-t border-gray-200/90">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083028] bg-[#083028]/10 px-2.5 py-1 rounded-full mb-1.5">
                <Sparkles size={12} />
                <span>New Catalog Recommendations</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight">
                Add More To Your Shopping Bag
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Handpicked popular pieces to pair with your order. Click &apos;Add to Bag&apos; to instantly include in your cart.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {catalogCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCatalogCategory(cat);
                    setCatalogPage(1);
                  }}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-all whitespace-nowrap ${
                    selectedCatalogCategory === cat
                      ? 'bg-[#083028] text-white shadow-xs'
                      : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Products Grid */}
          {catalogLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl p-4 border border-gray-100 animate-pulse space-y-3"
                >
                  <div className="aspect-square bg-gray-200 rounded-xl w-full" />
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-4 bg-gray-200 rounded w-1/2" />
                  <div className="h-9 bg-gray-200 rounded-xl w-full" />
                </div>
              ))}
            </div>
          ) : paginatedCatalog.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-gray-500 border border-gray-200">
              <p className="text-sm">No products found in this category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
              {paginatedCatalog.map((prod) => {
                const wishlisted = isInWishlist(prod.id);
                const isAdded = Boolean(addedCatalogMap[prod.id]);

                return (
                  <div
                    key={prod.id}
                    className="group bg-white rounded-2xl border border-gray-200/80 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
                  >
                    {/* Image Area */}
                    <div className="relative aspect-square bg-white px-3.5 py-1.5 sm:px-4 sm:py-2 overflow-hidden">
                      <Link href={getProductPath({ id: prod.id, name: prod.name })} className="relative block w-full h-full">
                        <Image
                          src={prod.image}
                          alt={prod.name}
                          fill
                          className="object-contain object-center"
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        />
                      </Link>

                      {/* Wishlist Heart Toggle */}
                      <button
                        onClick={() =>
                          toggleWishlist({
                            id: prod.id,
                            name: prod.name,
                            price: prod.price,
                            numericPrice: prod.numericPrice,
                            image: prod.image,
                            category: prod.category,
                          })
                        }
                        className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full shadow-sm flex items-center justify-center transition-colors ${
                          wishlisted
                            ? 'bg-rose-600 text-white'
                            : 'bg-white/90 hover:bg-white text-gray-600 hover:text-rose-600'
                        }`}
                        title={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                        aria-label="Wishlist toggle"
                      >
                        <Heart
                          size={15}
                          className={wishlisted ? 'fill-white text-white' : ''}
                        />
                      </button>

                      {/* Tag Badge */}
                      {prod.isNewArrival ? (
                        <span className="absolute top-2.5 left-2.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-[#083028] text-white px-2 py-0.5 rounded shadow-xs">
                          New
                        </span>
                      ) : prod.isBestSeller ? (
                        <span className="absolute top-2.5 left-2.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-amber-600 text-white px-2 py-0.5 rounded shadow-xs">
                          Best Seller
                        </span>
                      ) : null}

                      {/* Category Label */}
                      {prod.category && (
                        <span className="absolute bottom-2.5 left-2.5 text-[10px] font-semibold text-white bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded">
                          {prod.category}
                        </span>
                      )}
                    </div>

                    {/* Card Content & Action Buttons */}
                    <div className="p-3 sm:p-4 flex flex-col justify-between flex-1">
                      <div>
                        <Link
                          href={getProductPath({ id: prod.id, name: prod.name })}
                          className="font-bold text-xs sm:text-sm text-gray-900 line-clamp-2 hover:text-[#083028] transition-colors leading-snug"
                        >
                          {prod.name}
                        </Link>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-sm sm:text-base font-extrabold text-[#083028]">
                            {prod.price}
                          </span>
                        </div>
                      </div>

                      {/* Two Action Buttons: Add to Bag + Buy Now */}
                      <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col gap-1.5">
                        <button
                          onClick={() => handleAddCatalogItem(prod)}
                          className={`w-full py-2 px-2.5 rounded-xl font-bold text-xs transition-all duration-200 flex items-center justify-center gap-1.5 ${
                            isAdded
                              ? 'bg-[#083028] text-white'
                              : 'bg-[#F5F1E8] hover:bg-[#083028] text-gray-800 hover:text-white border border-gray-200 hover:border-[#083028]'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check size={14} />
                              <span>Added to Bag!</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart size={13} strokeWidth={2} />
                              <span>Add to Bag</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => handleBuyNowCatalogItem(prod)}
                          className="w-full bg-[#083028] hover:bg-[#051e19] text-white py-1.5 sm:py-2 px-2.5 rounded-xl font-bold text-[11px] sm:text-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <CreditCard size={13} />
                          <span>Buy Now</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center">
              {/* Prev / Page numbers / Next */}
              <div className="flex items-center gap-1.5 bg-white p-2 sm:p-2.5 rounded-2xl border border-gray-200/80 shadow-xs">
                <button
                  onClick={() => setCatalogPage((prev) => Math.max(1, prev - 1))}
                  disabled={catalogPage === 1}
                  className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-700"
                  aria-label="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                    <button
                      key={pg}
                      onClick={() => setCatalogPage(pg)}
                      className={`min-w-[34px] h-8 text-xs font-bold rounded-xl transition-colors ${
                        catalogPage === pg
                          ? 'bg-[#083028] text-white shadow-xs'
                          : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                      }`}
                    >
                      {pg}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setCatalogPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={catalogPage === totalPages}
                  className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-700"
                  aria-label="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
