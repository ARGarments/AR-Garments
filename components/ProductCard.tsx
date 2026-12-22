'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingCart, Heart, Info, Package, TrendingUp, TrendingDown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { calculateZoneDelivery, DEFAULT_ZONE_SETTINGS, resolveStorefrontZone } from '@/lib/zoneShipping';
import { Truck } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { useZonePriceRules } from '@/context/ZonePriceRulesContext';
import { getProductPath } from '@/lib/productSlug';
import { SoldOutImageOverlay, OutOfStockCardActions } from '@/components/OutOfStockCardParts';

export interface Product {
  id: number | string;
  name: string;
  price: string;
  numericPrice?: number;
  pricePerPiece?: number;
  piecesPerSet?: number;
  totalSetPrice?: number;
  category?: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  image: string;
  images?: string[];
  description?: string;
  badge?: string;
  stock?: number;
  effectiveStock?: number;
  deliveryType?: 'standard' | 'low_margin';
  delivery_type?: 'standard' | 'low_margin';
  deliveryChargeAmount?: number;
}

interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
}

export default function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const [added, setAdded] = useState(false);
  const [showDeliveryTooltip, setShowDeliveryTooltip] = useState(false);
  const [userLocation, setUserLocation] = useState<{ pincode: string; city: string }>({ pincode: '', city: '' });
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { zoneSettings } = useShippingSettings();

  const isFavorited = isInWishlist(product.id);

  // Read saved location and listen to real-time location changes
  useEffect(() => {
    try {
      const savedInfo = localStorage.getItem('ar_user_pincode_info');
      if (savedInfo) {
        const parsed = JSON.parse(savedInfo);
        setUserLocation({ pincode: parsed.pincode || '', city: parsed.city || '' });
      }
    } catch {}

    const handleLocationChange = (e: Event) => {
      const custom = e as CustomEvent<{ pincode: string; city: string }>;
      if (custom.detail) {
        setUserLocation({ pincode: custom.detail.pincode || '', city: custom.detail.city || '' });
      }
    };
    window.addEventListener('ar_location_changed', handleLocationChange);
    return () => window.removeEventListener('ar_location_changed', handleLocationChange);
  }, []);

  const numericPrice = product.numericPrice || Number(String(product.price).replace(/[^0-9.]/g, '')) || 0;
  const piecesPerSet = Math.max(1, Number(product.piecesPerSet || 1));
  const rawPerPiece =
    Number(product.pricePerPiece || 0) > 0
      ? Number(product.pricePerPiece)
      : piecesPerSet > 1 && (Number(product.totalSetPrice || 0) || numericPrice) > 0
      ? Math.round((Number(product.totalSetPrice || 0) || numericPrice) / piecesPerSet)
      : numericPrice;

  // ── Zone Price Markup ──────────────────────────────────────────────────────
  const { getZonePrice } = useZonePriceRules();
  const zonePrice = getZonePrice(
    numericPrice,
    {
      categoryId: product.categoryId,
      categoryName: product.category,
      category: product.category,
      subcategoryId: product.subcategoryId,
      subcategoryName: product.subcategoryName,
    },
    null,
    { pincode: userLocation.pincode, city: userLocation.city }
  );
  const perPieceZonePrice = getZonePrice(
    rawPerPiece,
    {
      categoryId: product.categoryId,
      categoryName: product.category,
      category: product.category,
      subcategoryId: product.subcategoryId,
      subcategoryName: product.subcategoryName,
    },
    null,
    { pincode: userLocation.pincode, city: userLocation.city }
  );
  const showZoneMarkup = zonePrice.hasRule && zonePrice.displayPrice !== numericPrice;
  const currentPrice = showZoneMarkup ? zonePrice.displayPrice : numericPrice;
  const displayPerPiece = showZoneMarkup ? perPieceZonePrice.displayPrice : rawPerPiece;

  // Dynamic Zone Free Delivery calculation using admin-set freeDeliveryThreshold
  const activeZoneSettings = zoneSettings && zoneSettings.length > 0 ? zoneSettings : DEFAULT_ZONE_SETTINGS;
  const matchedStorefrontZone = resolveStorefrontZone(userLocation, activeZoneSettings);
  const zoneResult = calculateZoneDelivery(
    currentPrice,
    userLocation.pincode,
    activeZoneSettings
  );
  const isDeliveryTagVisible = Boolean(matchedStorefrontZone.isActive);

  // Delivery type override logic:
  // 'standard' (default) -> Free Delivery green tag
  // 'low_margin' -> + Delivery orange tag
  const isLowMargin = (product.deliveryType || product.delivery_type) === 'low_margin';
  const showDiscountBadge =
    !isLowMargin &&
    showZoneMarkup &&
    (zonePrice.discountPercent > 0 || zonePrice.markupDirection === 'decrease');
  const resolvedStock =
    typeof product.effectiveStock === 'number'
      ? product.effectiveStock
      : typeof product.stock === 'number'
      ? product.stock
      : 1;
  const isOutOfStock = resolvedStock <= 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setAdded(true);
    const cartProduct = {
      ...product,
      price: showZoneMarkup ? `₹${zonePrice.displayPrice.toLocaleString('en-IN')}` : product.price,
      numericPrice: currentPrice,
      originalNumericPrice: numericPrice,
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId,
      subcategoryName: product.subcategoryName,
    };
    addToCart(cartProduct, 1);
    if (onAddToCart) onAddToCart(cartProduct);
    setTimeout(() => setAdded(false), 1500);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist({
      id: product.id,
      name: product.name,
      price: product.price,
      numericPrice: product.numericPrice,
      image: product.image,
      category: product.category,
    });
  };

  return (
    <div
      className={`premium-card group bg-white border border-gray-200 rounded-xl sm:rounded-2xl flex flex-col justify-between relative transition-all ${
        showDeliveryTooltip ? 'z-50' : 'hover:z-30 focus-within:z-30'
      }`}
    >
      <Link href={getProductPath({ id: product.id, name: product.name })} className="block flex-1">
        {/* Image area */}
        <div className="relative bg-white w-full aspect-square px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-t-xl sm:rounded-t-2xl overflow-hidden">
          {/* Optional Badge */}
          {product.badge && (
            <span className="absolute top-2.5 left-2.5 z-10 bg-[#083028] text-white text-[10px] sm:text-[11px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md uppercase tracking-wider">
              {product.badge}
            </span>
          )}

          {/* Wishlist Button */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            className={`micro-icon absolute top-2.5 right-2.5 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${
              isFavorited
                ? 'bg-rose-50 text-rose-600 scale-105'
                : 'bg-white/90 text-gray-500 hover:text-rose-600 hover:bg-white hover:scale-105'
            }`}
            title={isFavorited ? 'Remove from Wishlist' : 'Add to Wishlist'}
            aria-label={isFavorited ? 'Remove from Wishlist' : 'Add to Wishlist'}
          >
            <Heart
              size={15}
              className={`transition-colors ${isFavorited ? 'fill-rose-600 text-rose-600' : ''}`}
            />
          </button>

          {isOutOfStock && <SoldOutImageOverlay />}

          <div className="relative w-full h-full">
            <Image
              src={product.image}
              alt={product.name}
              fill
              className={`object-contain object-center ${isOutOfStock ? 'grayscale-[25%] brightness-95' : ''}`}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            />
          </div>
        </div>

        {/* Content area */}
        <div className="p-2.5 sm:p-4">
          <h3 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base leading-snug mb-1 sm:mb-2 line-clamp-2 group-hover:text-[#083028] transition-colors">
            {product.name}
          </h3>
          {/* Zone Price Row */}
          <div className="mb-1 sm:mb-2">
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                {/* Always display Per-Piece Price Rate on cards */}
                {showDiscountBadge ? (
                  <div className="flex items-baseline gap-1 flex-wrap">
                    <p className="text-xs sm:text-sm md:text-base font-black text-[#083028]">
                      ₹{displayPerPiece.toLocaleString('en-IN')}
                      <span className="text-[10px] font-semibold text-gray-500 ml-0.5">/ pc</span>
                    </p>
                    <p className="text-[9px] sm:text-[10px] font-medium text-gray-400 line-through">
                      ₹{rawPerPiece.toLocaleString('en-IN')}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm md:text-base font-bold text-[#083028]">
                    {displayPerPiece > 0
                      ? <>₹{displayPerPiece.toLocaleString('en-IN')}<span className="text-[10px] font-semibold text-gray-500 ml-0.5">/ pc</span></>
                      : product.price}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-0.5 shrink-0">
                {/* Discount badge only (never show price increase badge) */}
                {showDiscountBadge && (
                  <span className={`inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                    zonePrice.discountPercent > 0
                      ? 'text-blue-700 bg-blue-50 border-blue-200/60'
                      : 'text-red-700 bg-red-50 border-red-200/60'
                  }`}>
                    {zonePrice.discountPercent > 0 ? (
                      <>{zonePrice.discountPercent}% OFF</>
                    ) : (
                      <><TrendingDown size={9} className="shrink-0" />-{zonePrice.markupPercent}%</>
                    )}
                  </span>
                )}
                {/* Delivery badge: only shown when customer's zone is ON; green when standard, orange (+ Delivery) when low margin */}
                {isDeliveryTagVisible && (
                  !isLowMargin ? (
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                      <Truck size={10} className="shrink-0" />
                      <span>Free Delivery</span>
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowDeliveryTooltip((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-orange-700 bg-orange-50 hover:bg-orange-100 px-1.5 py-0.5 rounded border border-orange-200/70 cursor-pointer transition-colors"
                        aria-expanded={showDeliveryTooltip}
                      >
                        <Package size={10} className="shrink-0 text-orange-600" />
                        <span>+ Delivery</span>
                        <Info size={10} className="shrink-0 text-orange-500" />
                      </button>

                      {showDeliveryTooltip &&
                        typeof document !== 'undefined' &&
                        createPortal(
                          <div
                            role="dialog"
                            aria-label="Delivery eligibility notice"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setShowDeliveryTooltip(false);
                            }}
                            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/25 backdrop-blur-[1px] p-3 sm:p-4 animate-in fade-in duration-150"
                          >
                            <div className="w-full max-w-xl rounded-2xl sm:rounded-full border-2 border-[#EA8C1E] bg-[#FFF3DF] px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-2xl text-[#8A3B08]">
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                                <div className="flex items-center gap-2 shrink-0 sm:border-r sm:border-[#D97706]/40 sm:pr-3">
                                  <Package size={20} className="shrink-0 text-[#D97706]" strokeWidth={2} />
                                  <span className="h-4 w-px bg-[#D97706]/40" />
                                  <span className="text-sm font-black tracking-tight text-[#8A3B08] whitespace-nowrap">
                                    + Delivery
                                  </span>
                                </div>
                                <div className="min-w-0 text-left leading-snug">
                                  <p className="text-xs sm:text-[13px] font-semibold text-[#7C2D12]">
                                    Price/value of this item does not count for free delivery
                                  </p>
                                  <p className="text-xs sm:text-[13px] font-semibold text-[#7C2D12] mt-0.5">
                                    फ्री डिलीवरी के लिए इस सामान के रुपये / वैल्यू नहीं जुड़ेंगे।
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>,
                          document.body
                        )}
                    </>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </Link>

      <div className="px-2.5 pb-2.5 sm:px-4 sm:pb-4">
        {isOutOfStock ? (
          <OutOfStockCardActions
            productId={String(product.id)}
            productName={product.name}
            productImage={product.image}
          />
        ) : (
          <button
            onClick={handleAddToCart}
            className={`premium-button w-full border border-gray-300 py-1.5 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 flex items-center justify-center gap-1.5 ${
              added
                ? 'bg-[#083028] text-white border-[#083028]'
                : 'bg-[#F5F1E8] hover:bg-[#083028] hover:text-white hover:border-[#083028] text-gray-700'
            }`}
          >
            <ShoppingCart size={13} strokeWidth={1.5} />
            {added ? 'Added to Cart ✓' : 'Add to Cart'}
          </button>
        )}
      </div>
    </div>
  );
}
