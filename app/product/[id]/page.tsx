'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ShoppingCart, ShoppingBag, Share2, ShieldCheck, Truck, RotateCcw,
  CheckCircle2, ChevronRight, ChevronDown, ArrowLeft, Loader2, Sparkles,
  Minus, Plus, CreditCard, Tag, Ticket, Check, AlertCircle, Percent, RefreshCw, Star, User, Heart,
  PackageCheck, BadgeCheck, Package, Info, Ruler, X, Layers
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ProductCard from '@/components/ProductCard';
import SocialChannelsBar from '@/components/SocialChannelsBar';
import ShareProductModal, { ShareProductPayload } from '@/components/ShareProductModal';
import { OutOfStockCardActions } from '@/components/OutOfStockCardParts';
import { getProductPath } from '@/lib/productSlug';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useWishlist } from '@/context/WishlistContext';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { useZonePriceRules } from '@/context/ZonePriceRulesContext';
import { calculateZoneDelivery, DEFAULT_ZONE_SETTINGS, DetectedZoneResult, resolveStorefrontZone } from '@/lib/zoneShipping';
import { MapPin, Navigation, TrendingUp, TrendingDown } from 'lucide-react';

interface ProductVariant {
  id: string;
  productId: string;
  variantType: 'set_size' | 'individual';
  size: string;
  piecesPerSet: number;
  pricePerPiece: number;
  totalSetPrice: number;
  availableSets: number;
  totalStockPieces: number;
  availablePieces: number;
  weight: string;
  weightUnit: string;
  gstRate: string;
  skuId: string;
  purchasePrice: number;
  hsnCode: string;
  colour: string;
  fabric: string;
  work: string;
  fitShape: string;
  sleeveLength: string;
  length: string;
  occasion: string;
  description?: string;
  images: string[];
  sizeChart?: {
    metrics: string[];
    rows: Array<{ size: string; values: Record<string, string> }>;
  };
  customSpecifications?: Array<{ label: string; value: string }>;
  youtubeUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  deliveryType?: 'standard' | 'low_margin';
  deliveryChargeAmount?: number;
  isNonReturnable?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isPremium?: boolean;
  isGold?: boolean;
  tags?: string[];
  active?: boolean;
}

interface ProductData {
  id: string;
  name: string;
  price: string;
  numericPrice?: number;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  image: string;
  images?: string[];
  description?: string;
  specification?: string;
  shippingCare?: string;
  stock?: number;
  active: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isPremium?: boolean;
  isGold?: boolean;
  tags?: string[];
  youtubeUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  deliveryType?: 'standard' | 'low_margin';
  deliveryChargeAmount?: number;
  isNonReturnable?: boolean;
  fabric?: string;
  colour?: string;
  work?: string;
  length?: string;
  occasion?: string;
  fitShape?: string;
  sleeveLength?: string;
  size?: string;
  piecesPerSet?: number;
  pricePerPiece?: number;
  totalSetPrice?: number;
  hsnCode?: string;
  skuId?: string;
  weight?: string;
  weightUnit?: string;
  sizeChart?: {
    metrics: string[];
    rows: Array<{ size: string; values: Record<string, string> }>;
  };
}

interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  userEmail: string;
  rating: number;
  title?: string;
  comment: string;
  status: 'approved' | 'pending' | 'rejected';
  createdAt: string;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;
  const { addToCart, totalCount: cartTotalCount, items: cartItems } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { settings: shippingSettings, zoneSettings } = useShippingSettings();
  const { getZonePrice } = useZonePriceRules();
  const [deliveryPincode, setDeliveryPincode] = useState<string>('');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [detectedLocationName, setDetectedLocationName] = useState('');

  const [product, setProduct] = useState<ProductData | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [showSizeChartModal, setShowSizeChartModal] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<ProductData[]>([]);
  const [productRefreshVersion, setProductRefreshVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [isZoomActive, setIsZoomActive] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const touchStartPosition = useRef<{ x: number; y: number } | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'specifications' | 'shipping' | 'reviews'>('description');
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [showMobileDetails, setShowMobileDetails] = useState(false);

  // Automatically initialize pincode with top priority on live location so refresh does not overwrite
  useEffect(() => {
    try {
      const pinInfo = localStorage.getItem('ar_user_pincode_info');
      if (pinInfo) {
        const parsed = JSON.parse(pinInfo);
        if (parsed.pincode || parsed.city) {
          setDeliveryPincode(parsed.pincode || '');
          setDetectedLocationName(parsed.city || ('Pin ' + parsed.pincode));
          return;
        }
      }
    } catch {}

    if (user?.pincode) {
      setDeliveryPincode(user.pincode);
      setDetectedLocationName(user.city || 'Your Account');
      return;
    }

    try {
      const saved = localStorage.getItem('ar_user_address');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.pincode) {
          setDeliveryPincode(parsed.pincode);
          setDetectedLocationName(parsed.city || 'Saved Address');
        }
      }
    } catch {}
  }, [user]);

  // Listen for live location updates from Header navigation or Pincode modal
  useEffect(() => {
    const handleLocationChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ pincode?: string; city?: string }>;
      if (customEvent.detail?.pincode) {
        setDeliveryPincode(customEvent.detail.pincode);
      }
      if (customEvent.detail?.city) {
        setDetectedLocationName(customEvent.detail.city);
      }
    };
    window.addEventListener('ar_location_changed', handleLocationChange);
    return () => window.removeEventListener('ar_location_changed', handleLocationChange);
  }, []);

  const handleDetectLiveLocation = () => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation is not supported by your browser.');
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + pos.coords.latitude + '&lon=' + pos.coords.longitude);
          const data = await res.json();
          const pin = data?.address?.postcode;
          const city = data?.address?.city || data?.address?.state_district || data?.address?.state || '';
          if (pin) {
            const cleanPin = String(pin).replace(/\D/g, '').slice(0, 6);
            setDeliveryPincode(cleanPin);
            setDetectedLocationName(city || 'Live Location');
            toast.success('Location detected: ' + (city || cleanPin));
          } else {
            toast.info('Could not pinpoint pincode. Please enter your 6-digit pincode.');
          }
        } catch {
          toast.info('Could not resolve location. Please enter pincode manually.');
        } finally {
          setIsDetectingLocation(false);
        }
      },
      () => {
        setIsDetectingLocation(false);
        toast.info('Location access denied. Please enter pincode manually.');
      }
    );
  };

  const effectivePrice = (product?.numericPrice || 0) * (quantity || 1);
  const activeZoneList = zoneSettings && zoneSettings.length > 0 ? zoneSettings : DEFAULT_ZONE_SETTINGS;
  const storefrontZone = resolveStorefrontZone(
    { pincode: deliveryPincode, city: detectedLocationName },
    activeZoneList
  );
  const currentZoneResult = calculateZoneDelivery(
    effectivePrice,
    deliveryPincode,
    activeZoneList
  );
  const isZoneDeliveryActive = Boolean(storefrontZone.isActive);

  // Reviews states
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsSummary, setReviewsSummary] = useState<{
    average: number;
    total: number;
    breakdown: Record<number, number>;
  }>({
    average: 0,
    total: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [reviewTitleInput, setReviewTitleInput] = useState('');
  const [reviewCommentInput, setReviewCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Coupon & Discount states
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
    applicableCategory: string;
    discountAmount: number;
    isFreeShipping?: boolean;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [availableOffers, setAvailableOffers] = useState<any[]>([]);

  const currentLiveStock = selectedVariant
    ? (selectedVariant.variantType === 'individual'
        ? (typeof selectedVariant.availablePieces === 'number' && selectedVariant.availablePieces >= 0
            ? selectedVariant.availablePieces
            : typeof selectedVariant.totalStockPieces === 'number' ? selectedVariant.totalStockPieces : 0)
        : (typeof selectedVariant.availableSets === 'number' && selectedVariant.availableSets >= 0
            ? selectedVariant.availableSets
            : typeof selectedVariant.totalStockPieces === 'number' ? selectedVariant.totalStockPieces : 0))
    : (typeof product?.stock === 'number' ? product.stock : 0);

  // Keep quantity within valid bounds whenever stock changes
  useEffect(() => {
    if (currentLiveStock > 0 && quantity > currentLiveStock) {
      setQuantity(currentLiveStock);
    }
  }, [currentLiveStock, quantity]);

  useEffect(() => {
    if (!productId) return;
    if (productRefreshVersion === 0) setLoading(true);
    setError('');

    // Fetch product details strictly from DB — cache-busting timestamp to always get latest live stock
    fetch(`/api/products/${encodeURIComponent(productId)}?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Product not found in database');
        return res.json();
      })
      .then((data: Record<string, unknown>) => {
        const databaseImages = Array.isArray(data.images)
          ? (data.images as string[]).filter(Boolean)
          : [];
        const primaryImage = (data.image as string) || databaseImages[0] || '';
        const orderedImages = [
          primaryImage,
          ...databaseImages.filter((image) => image !== primaryImage),
        ].filter(Boolean);

        // Parse tags safely from array, JSON string, or Postgres text[] format
        const rawTags = data.tags;
        let parsedTags: string[] = [];
        if (Array.isArray(rawTags)) {
          parsedTags = rawTags.map(String).filter(Boolean);
        } else if (typeof rawTags === 'string' && rawTags.trim()) {
          try {
            const json = JSON.parse(rawTags);
            if (Array.isArray(json)) parsedTags = json.map(String).filter(Boolean);
            else if (json) parsedTags = [String(json)];
          } catch {
            parsedTags = rawTags
              .replace(/^\{|\}$/g, '')
              .split(',')
              .map((s) => s.trim().replace(/^"|"$/g, ''))
              .filter(Boolean);
          }
        }

        const mapped: ProductData = {
          id: data.id as string,
          name: data.name as string,
          price: data.price as string,
          numericPrice: data.numeric_price as number,
          category: (data.category as string) || 'Ethnic Wear',
          categoryId: (data.category_id as string) || undefined,
          subcategoryId: (data.subcategory_id as string) || undefined,
          image: primaryImage,
          images: orderedImages,
          description: (data.description as string) || '',
          specification: (data.specification as string) || '',
          shippingCare: (data.shipping_care as string) || (data.shippingCare as string) || '',
          stock: typeof data.stock === 'number' ? (data.stock as number) : 0,
          active: (data.active as boolean) ?? true,
          isNewArrival: (data.is_new_arrival as boolean) ?? false,
          isBestSeller: (data.is_best_seller as boolean) ?? false,
          isPremium: (data.is_premium as boolean) ?? false,
          isGold: (data.is_gold as boolean) ?? false,
          tags: parsedTags,
          youtubeUrl: (data.youtube_url as string) || (data.youtubeUrl as string) || '',
          facebookUrl: (data.facebook_url as string) || (data.facebookUrl as string) || '',
          instagramUrl: (data.instagram_url as string) || (data.instagramUrl as string) || '',
          deliveryType: (data.delivery_type === 'low_margin' ? 'low_margin' : 'standard') as 'standard' | 'low_margin',
          deliveryChargeAmount: Number(data.delivery_charge_amount ?? 0),
          isNonReturnable: Boolean(data.is_non_returnable ?? data.isNonReturnable ?? false),
          fabric: (data.fabric as string) || '',
          colour: (data.colour as string) || '',
          work: (data.work as string) || '',
          length: (data.length as string) || '',
          occasion: (data.occasion as string) || '',
          fitShape: (data.fit_shape as string) || '',
          sleeveLength: (data.sleeve_length as string) || '',
          size: ((data.size as string) || '').split(',').map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== 'free size').join(', '),
          piecesPerSet: Number(data.pieces_per_set || 1),
          pricePerPiece: Number(data.price_per_piece || 0),
          totalSetPrice: Number(data.total_set_price || 0),
          hsnCode: (data.hsn_code as string) || '',
          skuId: (data.sku_id as string) || '',
          weight: (data.weight as string) || '',
          weightUnit: (data.weight_unit as string) || 'kg',
          sizeChart: (data.size_chart && typeof data.size_chart === 'object') ? (data.size_chart as ProductData['sizeChart']) : undefined,
        };

        setProduct(mapped);
        setSelectedImage(mapped.image || mapped.images?.[0] || '');

        // Upgrade legacy /product/prod-... URL to clean product-name URL in browser bar
        if (typeof window !== 'undefined' && mapped.name) {
          const cleanPath = getProductPath({ id: mapped.id, name: mapped.name });
          if (cleanPath && window.location.pathname !== cleanPath) {
            window.history.replaceState(null, '', cleanPath);
          }
        }

        // Fetch variants for this product
        fetch(`/api/products/${mapped.id}/variants`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : []))
          .then((rawList) => {
            if (Array.isArray(rawList)) {
              const parsedVariants: ProductVariant[] = rawList.map((v: Record<string, unknown>) => ({
                id: String(v.id),
                productId: String(v.product_id || mapped.id),
                variantType: (v.variant_type as 'set_size' | 'individual') || 'set_size',
                size: String(v.size || '').split(',').map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== 'free size').join(', '),
                piecesPerSet: Number(v.pieces_per_set || 1),
                pricePerPiece: Number(v.price_per_piece || 0),
                totalSetPrice: Number(v.total_set_price || 0),
                availableSets: Number(v.available_sets || 0),
                totalStockPieces: Number(v.total_stock_pieces || 0),
                availablePieces: Number(v.available_pieces || 0),
                weight: String(v.weight || ''),
                weightUnit: String(v.weight_unit || 'kg'),
                gstRate: String(v.gst_rate || '5%'),
                skuId: String(v.sku_id || ''),
                purchasePrice: Number(v.purchase_price || 0),
                hsnCode: String(v.hsn_code || ''),
                colour: String(v.colour || ''),
                fabric: String(v.fabric || ''),
                work: String(v.work || ''),
                fitShape: String(v.fit_shape || ''),
                sleeveLength: String(v.sleeve_length || ''),
                length: String(v.length || ''),
                occasion: String(v.occasion || ''),
                description: String(v.description || ''),
                images: Array.isArray(v.images) ? v.images : [],
                sizeChart: v.size_chart && typeof v.size_chart === 'object' ? (v.size_chart as ProductVariant['sizeChart']) : undefined,
                customSpecifications: Array.isArray(v.custom_specifications) ? v.custom_specifications : [],
                youtubeUrl: typeof v.youtube_url === 'string' ? v.youtube_url : undefined,
                facebookUrl: typeof v.facebook_url === 'string' ? v.facebook_url : undefined,
                instagramUrl: typeof v.instagram_url === 'string' ? v.instagram_url : undefined,
                deliveryType: (v.delivery_type as 'standard' | 'low_margin') || undefined,
                deliveryChargeAmount: typeof v.delivery_charge_amount === 'number' ? v.delivery_charge_amount : undefined,
                isNonReturnable: typeof v.is_non_returnable === 'boolean' ? v.is_non_returnable : undefined,
                isNewArrival: typeof v.is_new_arrival === 'boolean' ? v.is_new_arrival : undefined,
                isBestSeller: typeof v.is_best_seller === 'boolean' ? v.is_best_seller : undefined,
                isPremium: typeof v.is_premium === 'boolean' ? v.is_premium : undefined,
                isGold: typeof v.is_gold === 'boolean' ? v.is_gold : undefined,
                tags: Array.isArray(v.tags) ? (v.tags as string[]) : undefined,
                active: typeof v.active === 'boolean' ? v.active : true,
              }));
              setVariants(parsedVariants);
              // Preserve selected variant if user previously selected one and it still exists
              setSelectedVariant((prev) => {
                if (!prev) return null;
                const stillExists = parsedVariants.find((pv) => pv.id === prev.id);
                return stillExists || null;
              });
            }
          })
          .catch(() => {});

        if (mapped.subcategoryId) {
          fetch('/api/categories?active=true', { cache: 'no-store' })
            .then((response) => (response.ok ? response.json() : []))
            .then((categories: { id: string; name: string }[]) => {
              const subcategory = categories.find((category) => category.id === mapped.subcategoryId);
              if (subcategory) {
                setProduct((current) => current ? { ...current, subcategoryName: subcategory.name } : current);
              }
            })
            .catch(() => {});
        }

        // Fetch coupons applicable to this product category & storewide
        fetch('/api/coupons?active=true', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : []))
          .then((list) => {
            if (Array.isArray(list)) {
              const cat = mapped.category.toLowerCase();
              const applicable = list.filter((c: Record<string, unknown>) => {
                const cCat = String(c.applicableCategory || '').toLowerCase();
                return cCat === 'all' || cCat === cat;
              });
              // Sort category-specific to the top
              applicable.sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
                if (a.applicableCategory !== 'All' && b.applicableCategory === 'All') return -1;
                if (b.applicableCategory !== 'All' && a.applicableCategory === 'All') return 1;
                return 0;
              });
              setAvailableOffers(applicable);
            }
          })
          .catch(() => {});

        // Fetch related products from DB from same category — no-store
        fetch('/api/products', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : []))
          .then((all: Record<string, unknown>[]) => {
            const related = all
              .filter((p) => (
                p.id !== mapped.id
                && p.active !== false
                && (mapped.subcategoryId
                  ? p.subcategory_id === mapped.subcategoryId
                  : p.category === mapped.category)
              ))
              .slice(0, 4)
              .map((p) => ({
                id: p.id as string,
                name: p.name as string,
                price: p.price as string,
                numericPrice: p.numeric_price as number,
                pricePerPiece: Number(p.price_per_piece || 0),
                piecesPerSet: Number(p.pieces_per_set || 1),
                totalSetPrice: Number(p.total_set_price || 0),
                category: p.category as string,
                image: p.image as string,
                active: p.active as boolean,
                deliveryType: ((p.delivery_type === 'low_margin' || p.deliveryType === 'low_margin') ? 'low_margin' : 'standard') as 'standard' | 'low_margin',
                delivery_type: ((p.delivery_type === 'low_margin' || p.deliveryType === 'low_margin') ? 'low_margin' : 'standard') as 'standard' | 'low_margin',
              }));
            setRelatedProducts(related);
          })
          .catch(() => {});
      })
      .catch((err) => {
        setError(err.message || 'Product could not be loaded from database.');
      })
      .finally(() => setLoading(false));
  }, [productId, productRefreshVersion]);

  useEffect(() => {
    setLoading(true);
  }, [productId]);

  useEffect(() => {
    const refreshProduct = () => {
      if (document.visibilityState === 'visible') {
        setProductRefreshVersion((version) => version + 1);
      }
    };

    window.addEventListener('focus', refreshProduct);
    window.addEventListener('pageshow', refreshProduct);
    document.addEventListener('visibilitychange', refreshProduct);

    return () => {
      window.removeEventListener('focus', refreshProduct);
      window.removeEventListener('pageshow', refreshProduct);
      document.removeEventListener('visibilitychange', refreshProduct);
    };
  }, []);

  // ─── Fetch Product Reviews ────────────────────────────────────────────────
  const canonicalProductId = product?.id || productId;

  const fetchReviews = () => {
    if (!canonicalProductId) return;
    setReviewsLoading(true);
    fetch(`/api/reviews?productId=${encodeURIComponent(canonicalProductId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.reviews)) {
          setReviews(data.reviews);
          if (data.summary) setReviewsSummary(data.summary);
        }
      })
      .catch(() => {})
      .finally(() => setReviewsLoading(false));
  };

  useEffect(() => {
    fetchReviews();
  }, [canonicalProductId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!reviewCommentInput.trim()) {
      setReviewError('Please write your review feedback.');
      return;
    }

    setSubmittingReview(true);
    setReviewError('');
    setReviewSuccess('');

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: canonicalProductId,
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          rating: ratingInput,
          title: reviewTitleInput.trim(),
          comment: reviewCommentInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit review');
      }

      setReviewSuccess('Thank you! Your review has been submitted.');
      setReviewTitleInput('');
      setReviewCommentInput('');
      setRatingInput(5);
      fetchReviews();
      toast.success('Thank you! Your review has been submitted.', { title: 'Product Review' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error submitting review';
      setReviewError(msg);
      toast.error(msg, { title: 'Review Error' });
    } finally {
      setSubmittingReview(false);
    }
  };

  // ── Zone Price Markup & Pricing Calculations ──────────────────────────────
  // When a variant is selected, use its price; otherwise fall back to product's price
  const baseItemPrice = selectedVariant
    ? (selectedVariant.totalSetPrice || selectedVariant.pricePerPiece || 0)
    : (product ? (product.numericPrice || parseInt(product.price.replace(/[^\d]/g, '') || '0', 10)) : 0);

  const rawUnitPrice = baseItemPrice;
  const zonePrice = getZonePrice(
    rawUnitPrice,
    {
      categoryId: product?.categoryId,
      categoryName: product?.category,
      category: product?.category,
      subcategoryId: product?.subcategoryId,
      subcategoryName: product?.subcategoryName,
    },
    product?.subcategoryId || null,
    { pincode: deliveryPincode, city: detectedLocationName }
  );
  const hasZoneMarkup = Boolean(product) && zonePrice.hasRule && zonePrice.displayPrice !== rawUnitPrice;
  const showZoneDiscount =
    hasZoneMarkup &&
    (zonePrice.discountPercent > 0 || zonePrice.markupDirection === 'decrease');
  const effectiveUnitPrice = hasZoneMarkup ? zonePrice.displayPrice : rawUnitPrice;
  const quantityTotal = effectiveUnitPrice * quantity;
  const discountedTotal = appliedCoupon
    ? Math.max(0, quantityTotal - appliedCoupon.discountAmount)
    : quantityTotal;

  // Handle Apply Coupon with category validation
  const handleApplyCoupon = async (codeToUse?: string) => {
    if (!product) return;
    const targetCode = (codeToUse || couponInput).trim();
    if (!targetCode) {
      setCouponError('Please enter a coupon code.');
      toast.error('Please enter a coupon code.', { title: 'Coupon' });
      return;
    }

    setCouponLoading(true);
    setCouponError('');
    setCouponSuccess('');

    const orderTotal = quantityTotal;

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: targetCode,
          category: product.category,
          orderAmount: orderTotal,
        }),
      });

      const result = await res.json();

      if (result.valid) {
        setAppliedCoupon({
          code: result.coupon.code,
          discountType: result.coupon.discountType,
          discountValue: result.coupon.discountValue,
          applicableCategory: result.coupon.applicableCategory,
          discountAmount: result.discountAmount,
          isFreeShipping: result.isFreeShipping,
        });
        setCouponSuccess(result.message);
        setCouponInput(result.coupon.code);
        setCouponError('');
        toast.success(result.message || `Coupon "${result.coupon.code}" applied!`, { title: 'Coupon Applied' });
      } else {
        const msg = result.message || 'Coupon could not be applied.';
        setCouponError(msg);
        setCouponSuccess('');
        toast.error(msg, { title: 'Invalid Coupon' });
      }
    } catch {
      setCouponError('Failed to validate coupon. Please try again.');
      toast.error('Failed to validate coupon. Please try again.', { title: 'Coupon Error' });
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponSuccess('');
    setCouponError('');
    setCouponInput('');
    toast.info('Coupon has been removed', { title: 'Coupon' });
  };

  const handleRefreshCoupons = async () => {
    if (!product) return;
    try {
      const res = await fetch('/api/coupons?active=true', { cache: 'no-store' });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) {
          const cat = product.category.toLowerCase();
          const applicable = list.filter((c: Record<string, unknown>) => {
            const cCat = String(c.applicableCategory || '').toLowerCase();
            return cCat === 'all' || cCat === cat;
          });
          applicable.sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
            if (a.applicableCategory !== 'All' && b.applicableCategory === 'All') return -1;
            if (b.applicableCategory !== 'All' && a.applicableCategory === 'All') return 1;
            return 0;
          });
          setAvailableOffers(applicable);
        }
      }
    } catch {}
  };

  const handleAddToCart = () => {
    if (!product || isOutOfStock) {
      if (isOutOfStock) {
        toast.error('This product is currently out of stock.', { title: 'Out of Stock' });
      }
      return;
    }
    const itemName = selectedVariant
      ? `${product.name} - ${selectedVariant.colour || ''}${selectedSize ? ` (${selectedSize})` : selectedVariant.size ? ` (${selectedVariant.size})` : ''}`.trim()
      : `${product.name}${selectedSize ? ` (${selectedSize})` : ''}`.trim();
    const itemImage = (selectedVariant && selectedVariant.images && selectedVariant.images[0])
      ? selectedVariant.images[0]
      : (selectedVariant ? '' : product.image);

    const rawWeight = selectedVariant?.weight || product.weight || '';
    const parsedWeight = parseFloat(String(rawWeight).replace(/[^0-9.]/g, '')) || undefined;
    const rawWeightUnit = selectedVariant?.weightUnit || product.weightUnit || 'kg';

    addToCart({
      id: selectedVariant ? `${product.id}-${selectedVariant.id}` : product.id,
      name: itemName,
      price: hasZoneMarkup ? `₹${effectiveUnitPrice.toLocaleString('en-IN')}` : `₹${effectiveUnitPrice}`,
      numericPrice: effectiveUnitPrice,
      originalNumericPrice: rawUnitPrice,
      image: itemImage,
      category: product.category,
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId,
      subcategoryName: product.subcategoryName,
      deliveryType: effectiveDeliveryType,
      deliveryChargeAmount: effectiveDeliveryChargeAmount,
      isNonReturnable: effectiveIsNonReturnable,
      stock: effectiveStock,
      size: activeSelectedSize || (selectedVariant ? selectedVariant.size : product.size) || undefined,
      weight: parsedWeight,
      weightUnit: rawWeightUnit,
    }, quantity);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleShare = () => {
    setShowShareModal(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 size={40} className="animate-spin text-[#083028]" />
          <p className="text-gray-600 font-medium text-sm">Loading product details from database...</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
        <Header />
        <div className="flex-1 max-w-xl mx-auto px-4 py-20 text-center">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 font-bold text-2xl">
            !
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h1>
          <p className="text-gray-600 text-sm mb-6">
            The requested product (ID: <span className="font-mono">{productId}</span>) was not found in the database.
          </p>
          <Link
            href="/category"
            className="inline-flex items-center gap-2 bg-[#083028] text-white px-6 py-3 rounded-xl font-semibold text-sm hover:bg-[#051e19] transition-colors"
          >
            <ArrowLeft size={16} /> Browse All Collections
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const effectiveIsNewArrival = selectedVariant
    ? (selectedVariant.isNewArrival ?? product.isNewArrival)
    : product.isNewArrival;
  const effectiveIsBestSeller = selectedVariant
    ? (selectedVariant.isBestSeller ?? product.isBestSeller)
    : product.isBestSeller;
  const effectiveIsPremium = selectedVariant
    ? (selectedVariant.isPremium ?? product.isPremium)
    : product.isPremium;
  const effectiveIsGold = selectedVariant
    ? (selectedVariant.isGold ?? product.isGold)
    : product.isGold;
  const effectiveTags = selectedVariant?.tags !== undefined
    ? (selectedVariant.tags || [])
    : (product.tags || []);
  const effectiveYoutubeUrl = selectedVariant?.youtubeUrl !== undefined && selectedVariant.youtubeUrl.trim() !== ''
    ? selectedVariant.youtubeUrl
    : product.youtubeUrl;
  const effectiveFacebookUrl = selectedVariant?.facebookUrl !== undefined && selectedVariant.facebookUrl.trim() !== ''
    ? selectedVariant.facebookUrl
    : product.facebookUrl;
  const effectiveInstagramUrl = selectedVariant?.instagramUrl !== undefined && selectedVariant.instagramUrl.trim() !== ''
    ? selectedVariant.instagramUrl
    : product.instagramUrl;
  const effectiveIsNonReturnable = selectedVariant?.isNonReturnable !== undefined
    ? selectedVariant.isNonReturnable
    : product.isNonReturnable;
  const effectiveDeliveryType = selectedVariant?.deliveryType !== undefined
    ? selectedVariant.deliveryType
    : product.deliveryType;
  const effectiveDeliveryChargeAmount = selectedVariant?.deliveryChargeAmount !== undefined
    ? selectedVariant.deliveryChargeAmount
    : product.deliveryChargeAmount;
  const effectiveStock = currentLiveStock;
  const isOutOfStock = effectiveStock <= 0;

  const rawSizeSource = selectedVariant ? selectedVariant.size : product.size;
  const availableSizes = Array.from(
    new Set(
      (rawSizeSource || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  const activeSelectedSize =
    selectedSize && availableSizes.includes(selectedSize)
      ? selectedSize
      : availableSizes[0] || '';

  const effectiveSkuId = selectedVariant?.skuId || product.skuId || product.id;
  const effectiveSetSize = selectedVariant ? (selectedVariant.piecesPerSet || 1) : (product.piecesPerSet || 1);
  const effectiveRatePerPiece = hasZoneMarkup
    ? effectiveSetSize > 0
      ? Math.round(effectiveUnitPrice / effectiveSetSize)
      : effectiveUnitPrice
    : (selectedVariant?.pricePerPiece || product.pricePerPiece) ||
      (effectiveSetSize > 0 ? Math.round(effectiveUnitPrice / effectiveSetSize) : effectiveUnitPrice);
  const effectiveTotalSetDisplay = appliedCoupon ? discountedTotal : quantityTotal;

  const activeVariantImages = selectedVariant?.images && selectedVariant.images.length > 0
    ? selectedVariant.images
    : [];

  const galleryImages = selectedVariant
    ? activeVariantImages
    : [
        product.image,
        ...(product.images || []).filter((image) => image !== product.image),
      ].filter(Boolean);
  // If selectedImage is not in current gallery, reset to first
  if (galleryImages.length > 0 && !galleryImages.includes(selectedImage)) {
    // handled reactively below
  }
  const selectedImageIndex = Math.max(0, galleryImages.indexOf(selectedImage) === -1 ? 0 : galleryImages.indexOf(selectedImage));

  const selectGalleryImage = (index: number) => {
    const image = galleryImages[index];
    if (!image) return;
    setIsZoomActive(false);
    setSelectedImage(image);
  };

  const handleGalleryPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top) / bounds.height) * 100;
    setZoomPosition({
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    });
  };

  const handleGalleryPointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || window.innerWidth < 1024) return;
    handleGalleryPointerMove(event);
    setIsZoomActive(true);
  };

  const handleGalleryTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStartPosition.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleGalleryTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartPosition.current;
    const touch = event.changedTouches[0];
    touchStartPosition.current = null;
    if (!start || !touch || galleryImages.length < 2) return;

    const horizontalDistance = touch.clientX - start.x;
    const verticalDistance = touch.clientY - start.y;
    const isHorizontalSwipe = Math.abs(horizontalDistance) > 45
      && Math.abs(horizontalDistance) > Math.abs(verticalDistance);
    if (!isHorizontalSwipe) return;

    const nextIndex = horizontalDistance < 0
      ? Math.min(galleryImages.length - 1, selectedImageIndex + 1)
      : Math.max(0, selectedImageIndex - 1);
    selectGalleryImage(nextIndex);
  };

  const renderVariantCards = () => {
    if (variants.length === 0) return null;
    const basePiecePrice = Number(product.pricePerPiece || 0);
    const baseTotalSetPrice = Number(product.totalSetPrice || 0);
    const baseSetCount = Math.max(1, Number(product.piecesPerSet || 1));
    const mainSinglePrice =
      basePiecePrice > 0
        ? basePiecePrice
        : baseTotalSetPrice > 0 && baseSetCount > 1
        ? Math.round(baseTotalSetPrice / baseSetCount)
        : Number(product.numericPrice || 0);

    return (
      <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Main Product Variant Card */}
        <button
          type="button"
          onClick={() => {
            setSelectedVariant(null);
            setSelectedImage(product.image || (product.images && product.images[0]) || '');
          }}
          className={`group relative flex flex-col flex-shrink-0 w-[92px] sm:w-[104px] rounded-xl border-2 p-1.5 transition-all text-left bg-white ${
            !selectedVariant
              ? 'border-[#083028] shadow-sm ring-1 ring-[#083028]/20'
              : 'border-gray-200 hover:border-gray-400'
          }`}
        >
          <div className="relative w-full h-24 sm:h-24 rounded-lg overflow-hidden bg-gray-50 mb-1.5">
            <Image
              src={product.image || '/placeholder.png'}
              alt={product.name}
              fill
              sizes="104px"
              className="object-cover object-top transition-transform group-hover:scale-105"
            />
          </div>
          <span className="w-full text-xs font-extrabold text-gray-900 truncate" title={product.name}>
            {product.colour || product.name}
          </span>
          <span className="w-full text-[11px] font-semibold text-gray-700 mt-0.5">
            {mainSinglePrice > 0 ? `₹${mainSinglePrice.toLocaleString('en-IN')}` : product.price}
          </span>
        </button>

        {/* Variant Cards — show single price per piece of the set */}
        {variants.map((v) => {
          const isSelected = selectedVariant?.id === v.id;
          const thumb = (v.images && v.images[0]) || '';
          const priceVal =
            v.pricePerPiece > 0
              ? v.pricePerPiece
              : v.totalSetPrice > 0
              ? Math.round(v.totalSetPrice / Math.max(1, v.piecesPerSet || 1))
              : 0;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setSelectedVariant(v);
                if (v.images && v.images.length > 0) {
                  setSelectedImage(v.images[0]);
                } else {
                  setSelectedImage('');
                }
              }}
              className={`group relative flex flex-col flex-shrink-0 w-[92px] sm:w-[104px] rounded-xl border-2 p-1.5 transition-all text-left bg-white ${
                isSelected
                  ? 'border-[#083028] shadow-sm ring-1 ring-[#083028]/20'
                  : 'border-gray-200 hover:border-gray-400'
              }`}
            >
              <div className="relative w-full h-24 sm:h-24 rounded-lg overflow-hidden bg-gray-50 mb-1.5">
                {thumb ? (
                  <Image
                    src={thumb}
                    alt={v.colour || 'Variant'}
                    fill
                    sizes="104px"
                    className="object-cover object-top transition-transform group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-gray-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  </div>
                )}
              </div>
              <span className="w-full text-xs font-extrabold text-gray-900 truncate">
                {v.colour || 'Variant'}
              </span>
              <span className="w-full text-[11px] font-semibold text-gray-700 mt-0.5">
                ₹{priceVal.toLocaleString('en-IN')}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderSizeSelector = () => {
    if (availableSizes.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs sm:text-sm font-bold text-gray-900">Select Size:</p>
        <div className="flex flex-wrap items-center gap-2">
          {availableSizes.map((sz) => {
            const isSelected = activeSelectedSize === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`min-w-[46px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border transition-all ${
                  isSelected
                    ? 'bg-[#083028] text-white border-[#083028] shadow-xs'
                    : 'bg-white text-gray-900 border-gray-300 hover:border-[#083028]/60'
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderSizeChart = () => {
    const activeChart = selectedVariant?.sizeChart || product.sizeChart;
    if (!activeChart || !activeChart.metrics || activeChart.metrics.length === 0 || !activeChart.rows || activeChart.rows.length === 0) return null;
    if (availableSizes.length === 0) return null;
    const lowerSizes = availableSizes.map((s) => s.toLowerCase());
    const filteredRows = activeChart.rows.filter((row) => lowerSizes.includes((row.size || '').trim().toLowerCase()));
    if (filteredRows.length === 0) return null;

    return (
      <div className="rounded-2xl border border-[#083028]/15 bg-white overflow-hidden shadow-xs">
        <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#E8F5E9] border-b border-[#083028]/10">
          <Ruler size={15} className="text-[#083028]" />
          <span className="text-xs font-black text-[#083028] uppercase tracking-wide">Size Chart</span>
          <span className="text-[11px] text-gray-600 ml-auto truncate">
            {selectedVariant?.colour ? `${product.name} — ${selectedVariant.colour}` : product.name}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] sm:text-xs text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-700 border-b border-gray-200">
                <th className="py-2 px-3 font-bold sticky left-0 bg-gray-50 z-10 border-r border-gray-100">Size</th>
                {activeChart.metrics.map((m, idx) => (
                  <th key={idx} className="py-2 px-3 font-semibold text-center border-r border-gray-100 last:border-r-0 whitespace-nowrap">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredRows.map((row, rIdx) => {
                const isRowActive = activeSelectedSize && row.size.trim().toLowerCase() === activeSelectedSize.toLowerCase();
                return (
                  <tr key={rIdx} className={isRowActive ? 'bg-[#083028]/10 font-bold' : 'bg-white font-semibold'}>
                    <td className="py-2 px-3 font-bold text-gray-900 sticky left-0 bg-white z-10 border-r border-gray-100 whitespace-nowrap">
                      {row.size}
                      {isRowActive && (
                        <span className="ml-1.5 rounded-full bg-[#083028] px-1.5 py-0.5 text-[8px] font-bold text-white">Selected</span>
                      )}
                    </td>
                    {activeChart.metrics.map((m, cIdx) => (
                      <td key={cIdx} className="py-2 px-3 text-center text-gray-700 border-r border-gray-100 last:border-r-0 whitespace-nowrap">
                        {row.values?.[m] || '-'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderDetailsTabs = () => (
    <div className="min-w-0">
      <div className="mb-4 flex items-center gap-4 overflow-x-auto border-b border-gray-200 pb-2 text-xs font-bold uppercase tracking-wider [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('description')}
          className={`-mb-2 shrink-0 whitespace-nowrap border-b-2 pb-2 transition-colors ${
            activeTab === 'description'
              ? 'border-[#083028] text-[#083028]'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          Description
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('specifications')}
          className={`-mb-2 shrink-0 whitespace-nowrap border-b-2 pb-2 transition-colors ${
            activeTab === 'specifications'
              ? 'border-[#083028] text-[#083028]'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          Specifications
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('shipping')}
          className={`-mb-2 shrink-0 whitespace-nowrap border-b-2 pb-2 transition-colors ${
            activeTab === 'shipping'
              ? 'border-[#083028] text-[#083028]'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          Shipping &amp; Care
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`-mb-2 flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2 transition-colors ${
            activeTab === 'reviews'
              ? 'border-[#083028] text-[#083028]'
              : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          <span>Customer Reviews</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            activeTab === 'reviews' ? 'bg-[#083028] text-white' : 'bg-gray-100 text-gray-600'
          }`}>
            {reviews.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Description from DB */}
      {activeTab === 'description' && (
        <div className="text-sm text-gray-700 space-y-3 leading-relaxed">
          {(selectedVariant?.description || product.description) ? (
            <div
              className="bg-[#FAF8F3] p-4 rounded-2xl border border-gray-200/80 leading-relaxed whitespace-pre-line [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#083028] [&_a]:underline"
              dangerouslySetInnerHTML={{ __html: selectedVariant?.description || product.description || '' }}
            />
          ) : (
            <p className="text-xs text-gray-400 italic">
              No description has been added for this product in the admin panel yet.
            </p>
          )}
        </div>
      )}

      {/* Tab 2: Specifications from DB & Selected Variant */}
      {activeTab === 'specifications' && (
        <div className="text-xs text-gray-700 space-y-3">
          <div className="divide-y divide-gray-100 bg-white border border-gray-100 rounded-xl p-3 shadow-xs">
            <div className="flex gap-3 py-1.5">
              <span className="font-semibold text-gray-500">Category</span>
              <span className="ml-auto break-words text-right font-medium text-gray-900">{product.category}</span>
            </div>
            {product.subcategoryName && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Subcategory</span>
                <span className="ml-auto break-words text-right font-medium text-gray-900">{product.subcategoryName}</span>
              </div>
            )}
            <div className="flex gap-3 py-1.5">
              <span className="font-semibold text-gray-500">Product Code</span>
              <span className="ml-auto break-all text-right font-mono text-gray-700">{product.id}</span>
            </div>
            {(selectedVariant?.skuId || product.skuId) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">SKU / Item Code</span>
                <span className="ml-auto break-all text-right font-mono text-gray-700">{selectedVariant?.skuId || product.skuId}</span>
              </div>
            )}
            {(selectedVariant?.colour || product.colour) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Colour</span>
                <span className="ml-auto font-bold text-[#083028]">{selectedVariant?.colour || product.colour}</span>
              </div>
            )}
            {availableSizes.length > 0 && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Size</span>
                <span className="ml-auto font-bold text-[#083028]">{availableSizes.join(', ')}</span>
              </div>
            )}
            {(selectedVariant?.fabric || product.fabric) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Fabric</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.fabric || product.fabric}</span>
              </div>
            )}
            {(selectedVariant?.piecesPerSet || product.piecesPerSet) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Pieces Per Set</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.piecesPerSet || product.piecesPerSet} pcs</span>
              </div>
            )}
            {(selectedVariant?.work || product.work) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Work / Pattern</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.work || product.work}</span>
              </div>
            )}
            {(selectedVariant?.fitShape || product.fitShape) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Fit / Shape</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.fitShape || product.fitShape}</span>
              </div>
            )}
            {(selectedVariant?.sleeveLength || product.sleeveLength) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Sleeve Length</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.sleeveLength || product.sleeveLength}</span>
              </div>
            )}
            {(selectedVariant?.length || product.length) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Length</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.length || product.length}</span>
              </div>
            )}
            {(selectedVariant?.occasion || product.occasion) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">Occasion</span>
                <span className="ml-auto font-medium text-gray-900">{selectedVariant?.occasion || product.occasion}</span>
              </div>
            )}
            {(selectedVariant?.hsnCode || product.hsnCode) && (
              <div className="flex gap-3 py-1.5">
                <span className="font-semibold text-gray-500">HSN Code</span>
                <span className="ml-auto font-mono text-gray-700">{selectedVariant?.hsnCode || product.hsnCode}</span>
              </div>
            )}
            {selectedVariant?.customSpecifications && selectedVariant.customSpecifications.length > 0 && (
              selectedVariant.customSpecifications.map((cs, idx) => (
                <div key={idx} className="flex gap-3 py-1.5">
                  <span className="font-semibold text-gray-500">{cs.label}</span>
                  <span className="ml-auto font-medium text-gray-900">{cs.value}</span>
                </div>
              ))
            )}
          </div>

          {product.specification && (
            <div className="bg-[#FAF8F3] p-4 rounded-2xl border border-gray-200/80 leading-relaxed whitespace-pre-line text-sm text-gray-800">
              {product.specification}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Shipping & Care from DB */}
      {activeTab === 'shipping' && (
        <div className="text-xs text-gray-700 space-y-3 leading-relaxed">
          {product.shippingCare ? (
            <div className="bg-[#FAF8F3] p-4 rounded-2xl border border-gray-200/80 whitespace-pre-line text-sm text-gray-800 leading-relaxed">
              {product.shippingCare}
            </div>
          ) : (
            <p className="text-xs text-gray-400 italic">
              No specific care instructions have been added for this product yet.
            </p>
          )}
        </div>
      )}

      {/* Tab 4: Customer Reviews */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          {reviews.length > 0 ? (
            <div className="bg-[#FAF8F3] p-5 rounded-2xl border border-gray-200/80 flex flex-col sm:flex-row items-center gap-6">
              <div className="text-center sm:text-left shrink-0">
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <span className="text-4xl font-extrabold text-gray-900">
                    {reviewsSummary.average}
                  </span>
                  <div className="flex text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={18}
                        className={
                          i < Math.round(reviewsSummary.average)
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-gray-300'
                        }
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1 font-medium">
                  Based on {reviewsSummary.total} customer review{reviewsSummary.total === 1 ? '' : 's'}
                </p>
              </div>

              <div className="flex-1 w-full space-y-1.5 border-t sm:border-t-0 sm:border-l border-gray-200 pt-4 sm:pt-0 sm:pl-6">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviewsSummary.breakdown[star] || 0;
                  const pct = reviewsSummary.total > 0 ? (count / reviewsSummary.total) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs text-gray-600">
                      <span className="w-4 font-bold">{star}</span>
                      <Star size={11} className="text-amber-500 fill-amber-400 shrink-0" />
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-7 text-right text-gray-400 text-[11px] font-mono">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-[#FAF8F3] p-5 rounded-2xl border border-gray-200/80 text-center">
              <Star size={24} className="text-amber-400 fill-amber-400/30 mx-auto mb-1.5" />
              <p className="text-sm font-bold text-gray-900">No reviews yet</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Be the first to share your thoughts on this outfit!
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs sm:p-5">
            {user ? (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                  <h4 className="text-sm font-bold text-gray-900">Write a Customer Review</h4>
                  <span className="text-[11px] text-gray-500">
                    Posting as <strong className="text-[#083028]">{user.name || user.email}</strong>
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase">Rating *</label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        className="p-1 hover:scale-115 transition-transform"
                        title={`${star} Star${star > 1 ? 's' : ''}`}
                      >
                        <Star
                          size={24}
                          className={
                            star <= ratingInput
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-gray-300 hover:text-amber-200'
                          }
                        />
                      </button>
                    ))}
                    <span className="w-full text-xs font-bold text-gray-700 sm:ml-2 sm:w-auto">
                      {ratingInput === 5 && 'Outstanding! (5/5)'}
                      {ratingInput === 4 && 'Very Good (4/5)'}
                      {ratingInput === 3 && 'Average (3/5)'}
                      {ratingInput === 2 && 'Below Expectations (2/5)'}
                      {ratingInput === 1 && 'Poor (1/5)'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Headline / Title</label>
                  <input
                    type="text"
                    value={reviewTitleInput}
                    onChange={(e) => setReviewTitleInput(e.target.value)}
                    placeholder="e.g. Beautiful fabric and vibrant color!"
                    className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 uppercase">Your Review *</label>
                  <textarea
                    required
                    rows={3}
                    value={reviewCommentInput}
                    onChange={(e) => setReviewCommentInput(e.target.value)}
                    placeholder="Write your honest review about quality, fit, embroidery, or delivery..."
                    className="w-full px-3.5 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] resize-none"
                  />
                </div>

                {reviewError && (
                  <div className="p-3 bg-red-50 text-red-700 text-xs font-semibold rounded-xl border border-red-200 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{reviewError}</span>
                  </div>
                )}
                {reviewSuccess && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 flex items-center gap-2">
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                    <span>{reviewSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="bg-[#083028] hover:bg-[#051e19] text-white px-5 py-2 rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-60 inline-flex items-center gap-2"
                >
                  {submittingReview && <Loader2 size={13} className="animate-spin" />}
                  Submit Review
                </button>
              </form>
            ) : (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                <div>
                  <p className="text-xs font-bold text-amber-900 flex items-center justify-center sm:justify-start gap-1.5">
                    <User size={14} className="text-amber-700" />
                    Only logged-in customers can submit reviews
                  </p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Sign in to your AR Garment account to rate this item and share your feedback.
                  </p>
                </div>
                <Link
                  href={`/login?redirect=${encodeURIComponent(getProductPath({ id: product.id, name: product.name }))}`}
                  className="bg-[#083028] hover:bg-[#051e19] text-white text-xs font-bold px-4 py-2 rounded-xl whitespace-nowrap transition shadow-xs shrink-0"
                >
                  Sign In to Review →
                </Link>
              </div>
            )}
          </div>

          {reviews.length > 0 && (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Customer Feedback ({reviews.length})
              </h4>
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 bg-white border border-gray-100 rounded-2xl shadow-2xs hover:border-gray-200 transition"
                  >
                    <div className="mb-2 flex flex-col items-start justify-between gap-2 min-[380px]:flex-row">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#083028]/10 text-[#083028] font-bold text-xs flex items-center justify-center">
                          {rev.userName ? rev.userName[0].toUpperCase() : 'C'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-xs font-bold text-gray-900">{rev.userName}</span>
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                              Verified Buyer
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400">
                            {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex text-amber-500">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            size={13}
                            className={i < rev.rating ? 'fill-amber-400 text-amber-500' : 'text-gray-200'}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.title && <p className="text-xs font-bold text-gray-900 mb-1">{rev.title}</p>}
                    <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F3]">
      <Header />

      {/* Compact Back Navigation Bar */}
      <div className="border-b border-gray-100 bg-white/90 backdrop-blur-sm">
        <div className="container mx-auto max-w-7xl px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.history.length > 1) {
                  router.back();
                } else {
                  router.push('/category');
                }
              }}
              aria-label="Go back"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-2xs transition hover:border-[#083028]/40 hover:bg-[#F4FBF7] hover:text-[#083028]"
            >
              <ArrowLeft size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Product Section */}
      <main className="container mx-auto max-w-7xl px-2.5 py-4 sm:px-4 sm:py-8 lg:py-10">
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(400px,0.95fr)] lg:gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(420px,0.92fr)] xl:gap-6">

          {/* LEFT SIDE: Image Gallery from DB */}
          <div className="flex min-w-0 flex-col gap-2.5 sm:gap-3 lg:sticky lg:top-24">
            <div className="flex min-w-0 gap-3">
              {/* Desktop vertical thumbnail rail */}
              {galleryImages.length > 1 && (
                <div className="hidden h-[620px] w-[82px] shrink-0 flex-col gap-2 overflow-y-auto pr-1 scrollbar-thin lg:flex xl:h-[680px]">
                  {galleryImages.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => selectGalleryImage(index)}
                      aria-label={`Show product image ${index + 1}`}
                      aria-pressed={selectedImageIndex === index}
                      className={`relative h-24 w-full shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-all ${
                        selectedImageIndex === index
                          ? 'border-[#083028] shadow-md ring-2 ring-[#083028]/15'
                          : 'border-gray-200 opacity-75 hover:border-[#083028]/50 hover:opacity-100'
                      }`}
                    >
                      <Image
                        src={image}
                        alt={`${product.name} thumbnail ${index + 1}`}
                        fill
                        className="object-cover object-top"
                        sizes="82px"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Main image: cursor zoom on desktop, touch swipe on mobile */}
              <div
                className={`relative h-[clamp(360px,118vw,520px)] min-w-0 flex-1 touch-pan-y select-none overflow-hidden rounded-[1.5rem] border border-[#E8E1D4] bg-[#EDE8DF] shadow-sm sm:h-[clamp(500px,75vw,650px)] sm:rounded-[1.75rem] lg:h-[620px] xl:h-[680px] ${
                  isZoomActive ? 'lg:cursor-zoom-out' : 'lg:cursor-zoom-in'
                }`}
                onPointerEnter={handleGalleryPointerEnter}
                onPointerMove={handleGalleryPointerMove}
                onPointerLeave={() => setIsZoomActive(false)}
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
                onTouchCancel={() => { touchStartPosition.current = null; }}
              >
                {selectedImage ? (
                  <Image
                    src={selectedImage}
                    alt={product.name}
                    fill
                    priority
                    draggable={false}
                    className="pointer-events-none object-cover object-top will-change-transform"
                    sizes="(max-width: 1023px) 100vw, (max-width: 1279px) 55vw, 620px"
                    style={{
                      transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                      transform: isZoomActive ? 'scale(2)' : 'scale(1)',
                      transition: isZoomActive ? 'transform 160ms ease-out' : 'transform 260ms ease-out',
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-gray-400">
                    No image available in database
                  </div>
                )}

                {/* Badges & Tags Overlay */}
                <div className="pointer-events-none absolute left-3 top-3 sm:left-4 sm:top-4 z-10 flex flex-col gap-1.5 items-start">
                  {effectiveIsNewArrival && (
                    <span className="flex items-center gap-1 rounded-full bg-[#083028] px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      <Sparkles size={11} /> New Arrival
                    </span>
                  )}
                  {effectiveIsBestSeller && (
                    <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      ★ Best Seller
                    </span>
                  )}
                  {effectiveIsPremium && (
                    <span className="flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      👑 Premium
                    </span>
                  )}
                  {effectiveIsGold && (
                    <span className="flex items-center gap-1 rounded-full bg-yellow-500 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      ⭐ Gold
                    </span>
                  )}
                  {/* Custom DB Tags — small compact badges */}
                  {Array.isArray(effectiveTags) && effectiveTags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 rounded-full bg-[#083028]/95 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-white shadow-xs backdrop-blur-xs border border-white/20"
                    >
                      <Tag size={10} /> {tag}
                    </span>
                  ))}
                </div>

                {galleryImages.length > 0 && (
                  <span className="pointer-events-none absolute bottom-4 right-4 z-10 rounded-full bg-gray-900/65 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
                    {selectedImageIndex + 1}/{galleryImages.length}
                  </span>
                )}
              </div>
            </div>

            {/* Mobile swipe position indicator; no previous/next buttons */}
            {galleryImages.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 py-0.5 lg:hidden" aria-hidden="true">
                {galleryImages.map((image, index) => (
                  <span
                    key={`${image}-indicator-${index}`}
                    className={`h-1.5 rounded-full transition-all ${
                      selectedImageIndex === index ? 'w-5 bg-[#083028]' : 'w-1.5 bg-gray-300'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Social Media Channels Bar (right after product image, before variants) */}
            <div>
              <SocialChannelsBar
                compact
                youtubeUrl={effectiveYoutubeUrl}
                facebookUrl={effectiveFacebookUrl}
                instagramUrl={effectiveInstagramUrl}
              />
            </div>

            {/* Mobile Product Experience (Variants -> Select Size -> Product Details Accordion -> Info Card) */}
            <section className="space-y-2.5 sm:hidden">
              {/* 1. Variant Cards Row */}
              {variants.length > 0 && (
                <div className="rounded-2xl border border-[#E5E2DA] bg-white p-2.5 shadow-2xs">
                  {renderVariantCards()}
                </div>
              )}

              {/* 2. Select Size UI */}
              {availableSizes.length > 0 && (
                <div className="rounded-2xl border border-[#E5E2DA] bg-white px-3 py-2.5 shadow-2xs">
                  {renderSizeSelector()}
                </div>
              )}

              {/* 3. Collapsible Product Details Accordion (Description, Specifications, Shipping & Care, Customer Reviews, Size Chart) */}
              <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-2xs">
                <button
                  type="button"
                  onClick={() => setShowMobileDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between bg-[#F3F4F6] px-3.5 py-2.5 text-left transition-colors hover:bg-[#EAECEF]"
                  aria-expanded={showMobileDetails}
                >
                  <span className="text-sm font-extrabold tracking-tight text-gray-900">
                    Product Details
                  </span>
                  <ChevronDown
                    size={18}
                    className={`text-gray-700 transition-transform duration-200 ${
                      showMobileDetails ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showMobileDetails && (
                  <div className="space-y-4 border-t border-gray-200 bg-white p-3.5">
                    {renderSizeChart()}
                    {renderDetailsTabs()}
                  </div>
                )}
              </div>

              {/* 4. Main Mobile Product Info Card */}
              <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-[0_10px_28px_rgba(20,45,38,0.07)]">
                <div className="p-3.5">
                  {/* Top Bar: Category & SKU ID + Share & Wishlist */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-gray-800">
                        {product.category}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold text-gray-700">
                        SKU ID : {effectiveSkuId}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleShare}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-gray-300 bg-white px-2.5 text-[11px] font-semibold text-gray-800 transition hover:bg-gray-50"
                        aria-label="Share this product"
                      >
                        <Share2 size={12} />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist({
                          id: product.id,
                          name: product.name,
                          price: product.price,
                          numericPrice: product.numericPrice,
                          image: product.image,
                          category: product.category,
                        })}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                          isInWishlist(product.id)
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-gray-300 bg-white text-gray-600'
                        }`}
                        aria-label={isInWishlist(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                      >
                        <Heart size={16} className={isInWishlist(product.id) ? 'fill-current' : ''} />
                      </button>
                    </div>
                  </div>

                  {/* Product Name */}
                  <h1 className="mt-2 text-2xl font-black leading-[1.12] tracking-tight text-gray-950">
                    {product.name}
                  </h1>

                  {/* Rating & Reviews Link */}
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                      <Star size={14} className="fill-[#16A34A] text-[#16A34A]" />
                      {reviewsSummary.total > 0 ? reviewsSummary.average.toFixed(1) : 'New'}
                    </span>
                    <span className="text-gray-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileDetails(true);
                        setActiveTab('reviews');
                      }}
                      className="font-semibold text-gray-600 hover:text-[#083028]"
                    >
                      {reviewsSummary.total > 0
                        ? `(${reviewsSummary.total} Review${reviewsSummary.total === 1 ? '' : 's'})`
                        : '(No Reviews)'}
                    </button>
                  </div>

                  {/* Single-Line Rate Per Piece & Stock Status */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-baseline gap-1">
                      <span className="text-[1.6rem] font-black leading-none tracking-tight text-gray-950">
                        ₹{effectiveRatePerPiece.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-semibold text-gray-600">/ Piece</span>
                    </div>
                    {isOutOfStock ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600">
                        <AlertCircle size={14} className="text-red-600" />
                        Out of Stock
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#16A34A]">
                        <CheckCircle2 size={15} className="fill-[#16A34A] text-white" />
                        <span>In Stock</span>
                        <span className="font-medium text-gray-700">
                          ({effectiveStock > 0 ? `${effectiveStock} available` : 'Available'})
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Discount / Coupon Badges if active (never show price increase badge) */}
                  {((!appliedCoupon && showZoneDiscount) || appliedCoupon) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {!appliedCoupon && showZoneDiscount && (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          zonePrice.discountPercent > 0
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {zonePrice.discountPercent > 0 ? (
                            <>{zonePrice.discountPercent}% OFF</>
                          ) : (
                            <><TrendingDown size={10} />-{zonePrice.markupPercent}% Discount</>
                          )}
                        </span>
                      )}
                      {appliedCoupon && (
                        <span className="inline-flex rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          Coupon {appliedCoupon.code}: Saved ₹{appliedCoupon.discountAmount}
                        </span>
                      )}
                    </div>
                  )}

                  {/* SET SIZE | TOTAL PER SET Split Box */}
                  <div className="mt-2.5 grid grid-cols-2 divide-x divide-gray-200 rounded-xl border border-gray-200 bg-white px-3 py-2">
                    <div className="min-w-0 pr-2">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                        SET SIZE
                      </span>
                      <span className="mt-0.5 block text-sm font-black text-gray-950">
                        {effectiveSetSize} {effectiveSetSize === 1 ? 'Pc' : 'Pcs'}
                      </span>
                    </div>
                    <div className="min-w-0 pl-3">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                        TOTAL PER SET
                      </span>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                        <span className="text-sm font-black text-gray-950">
                          ₹{(appliedCoupon ? discountedTotal : effectiveTotalSetDisplay).toLocaleString('en-IN')}
                        </span>
                        {appliedCoupon && (
                          <span className="text-[11px] font-semibold text-gray-400 line-through">
                            ₹{effectiveTotalSetDisplay.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const nextQuantity = Math.max(1, quantity - 1);
                        setQuantity(nextQuantity);
                        if (appliedCoupon) handleApplyCoupon(appliedCoupon.code);
                      }}
                      disabled={isOutOfStock || quantity <= 1}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16A34A] text-white shadow-2xs transition hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={16} strokeWidth={2.5} />
                    </button>
                    <span className="min-w-[26px] text-center text-base font-black text-gray-950">
                      {isOutOfStock ? 0 : quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextQuantity = Math.min(effectiveStock, quantity + 1);
                        setQuantity(nextQuantity);
                        if (appliedCoupon) handleApplyCoupon(appliedCoupon.code);
                      }}
                      disabled={isOutOfStock || quantity >= effectiveStock}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16A34A] text-white shadow-2xs transition hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus size={16} strokeWidth={2.5} />
                    </button>
                    {quantity > 1 && !isOutOfStock && (
                      <span className="ml-auto text-xs font-bold text-[#083028]">
                        Total ({quantity} sets): ₹{(appliedCoupon ? discountedTotal : quantityTotal).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {/* NON-RETURNABLE BADGE */}
                  {effectiveIsNonReturnable && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2.5 text-red-900">
                      <span className="mt-0.5 text-base leading-none">🚫</span>
                      <div>
                        <span className="block text-[11px] font-black uppercase tracking-wide text-red-700">
                          NON-RETURNABLE (यह सामान वापस नहीं होगा)
                        </span>
                        <span className="mt-0.5 block text-[10px] font-medium leading-snug text-red-800">
                          This item cannot be returned or replaced due to hygiene and clearance policy.
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Wholesale Collections Highlight Strip */}
                <div className="border-y border-emerald-100 bg-gradient-to-r from-[#ECFDF5] via-[#F0FDF4] to-[#ECFDF5] px-3 py-2 text-center text-[11px] font-bold text-[#083028]">
                  ✨ Wholesale Collections • Pan India Delivery ✨
                </div>

                {/* Zone Delivery Info Strip (hidden when zone is turned OFF in admin) */}
                {isZoneDeliveryActive && (
                  <div className="px-3.5 pt-2">
                    {effectiveDeliveryType === 'low_margin' || !currentZoneResult.isFreeDelivery ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-orange-200/70 bg-orange-50 px-2 py-1 text-orange-700">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100">
                          <Package size={11} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[9.5px] font-black leading-none">+ Delivery</p>
                          {effectiveDeliveryType === 'low_margin' ? (
                            <div className="mt-0.5 text-[8px] font-medium text-orange-700 leading-tight">
                              <p>Item value does not count for free delivery</p>
                              <p>फ्री डिलीवरी में इस सामान की वैल्यू नहीं जुड़ेगी।</p>
                            </div>
                          ) : (
                            <p className="mt-0.5 text-[8.5px] font-medium text-orange-700 leading-tight">
                              {currentZoneResult.zone.freeDeliveryThreshold > 0
                                ? `Add ₹${Math.max(0, currentZoneResult.zone.freeDeliveryThreshold - effectivePrice).toLocaleString('en-IN')} more for Free Delivery`
                                : 'Standard delivery charges apply'}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl bg-[#EAF8F1] px-2.5 py-2 text-[#07523F]">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D8F2E4]">
                          <Truck size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-black leading-tight">
                            {currentZoneResult.isFreeDelivery
                              ? 'FREE Transport'
                              : 'Transport Charges: ₹' + currentZoneResult.deliveryFee}
                          </p>
                          <p className="text-[9px] font-medium text-gray-600">
                            {currentZoneResult.isFreeDelivery
                              ? 'Free transport applied'
                              : currentZoneResult.baseDeliveryFee === 0 && currentZoneResult.extraTransportCharge > 0
                              ? 'Advance transport charge'
                              : currentZoneResult.zone.freeDeliveryThreshold > 0
                              ? 'Free transport above ₹' + currentZoneResult.zone.freeDeliveryThreshold.toLocaleString('en-IN')
                              : 'Standard transport charges apply'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3-Column Trust Row */}
                <div className="grid grid-cols-3 divide-x divide-gray-200 px-2 py-2.5">
                  <div className="flex min-w-0 items-center gap-1.5 pr-1.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-[#F4FBF7] text-[#07523F]">
                      <ShieldCheck size={15} />
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-[9px] font-black text-gray-900">Secure Payments</span>
                      <span className="block truncate text-[8px] font-semibold text-gray-500">100% Safe</span>
                    </div>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 px-1.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-[#F4FBF7] text-[#07523F]">
                      <PackageCheck size={15} />
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-[9px] font-black text-gray-900">
                        {effectiveIsNonReturnable || currentZoneResult.zone.isReturnEnabled === false || (currentZoneResult.zone.returnWindowDays ?? 0) <= 0
                          ? 'Wholesale Ready'
                          : 'Easy Returns'}
                      </span>
                      <span className="block truncate text-[8px] font-semibold text-[#0B5B47]">
                        {effectiveIsNonReturnable || currentZoneResult.zone.isReturnEnabled === false || (currentZoneResult.zone.returnWindowDays ?? 0) <= 0
                          ? 'Perfect for Resellers'
                          : `${currentZoneResult.zone.returnWindowDays} Day Policy`}
                      </span>
                    </div>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 pl-1.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-[#F4FBF7] text-[#07523F]">
                      <BadgeCheck size={15} />
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-[9px] font-black text-gray-900">Premium Quality</span>
                      <span className="block truncate text-[8px] font-semibold text-gray-500">Trusted Brand</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT SIDE: Product Name, Price, Actions, Information from DB */}
          <div className="flex min-w-0 flex-col gap-4 overflow-hidden rounded-[1.5rem] border border-[#E5E2DA] bg-white p-3.5 shadow-[0_12px_35px_rgba(20,45,38,0.08)] sm:gap-5 sm:rounded-[1.75rem] sm:p-6 xl:p-7">
            
            {/* Header / Category, SKU ID & Actions (Desktop) */}
            <div className="hidden sm:block">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3F4F6] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B5B47]">
                    <Tag size={14} /> {product.category}
                  </span>
                  <span className="inline-flex items-center rounded-lg bg-[#F3F4F6] px-2.5 py-1 text-xs font-bold text-gray-700">
                    SKU ID : {effectiveSkuId}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3.5 text-xs font-bold text-gray-800 transition hover:border-[#0B5B47]/40 hover:bg-[#F4FBF7] hover:text-[#0B5B47]"
                    aria-label="Share this product"
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => product && toggleWishlist({
                      id: product.id,
                      name: product.name,
                      price: product.price,
                      numericPrice: product.numericPrice,
                      image: product.image,
                      category: product.category,
                    })}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all ${
                      product && isInWishlist(product.id)
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'
                    }`}
                    title={product && isInWishlist(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                    aria-label="Toggle Wishlist"
                  >
                    <Heart
                      size={20}
                      className={product && isInWishlist(product.id) ? 'fill-white' : ''}
                    />
                  </button>
                </div>
              </div>

              <h1 className="text-[1.35rem] font-black leading-tight tracking-tight text-gray-950 min-[380px]:text-2xl sm:text-3xl">
                {product.name}
              </h1>

              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                  <Star size={14} className="fill-[#16A34A] text-[#16A34A]" />
                  {reviewsSummary.total > 0 ? reviewsSummary.average.toFixed(1) : 'New'}
                </span>
                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="font-semibold text-gray-500 transition hover:text-[#083028]"
                >
                  {reviewsSummary.total > 0
                    ? `(${reviewsSummary.total} Review${reviewsSummary.total === 1 ? '' : 's'})`
                    : '(No Reviews)'}
                </button>
              </div>
            </div>

            {/* Variants & Select Size (Desktop) */}
            {variants.length > 0 && (
              <div className="hidden rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-2xs sm:block">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-700">
                    Colour: <span className="font-bold text-[#083028]">{selectedVariant?.colour || product.colour || 'Original'}</span>
                  </p>
                </div>
                {renderVariantCards()}
              </div>
            )}

            {availableSizes.length > 0 && (
              <div className="hidden rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-2xs sm:block">
                {renderSizeSelector()}
              </div>
            )}

            {/* Inline Size Chart (Desktop only) */}
            <div className="hidden sm:block">
              {renderSizeChart()}
            </div>

            {/* Price, Rate/Piece, Set Size & Stock Showcase (Desktop) */}
            <div className="hidden space-y-3 sm:block">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-black tracking-tight text-gray-950">
                      ₹{effectiveRatePerPiece.toLocaleString('en-IN')}
                    </span>
                    <span className="text-sm font-semibold text-gray-600">/ Piece</span>
                    {!appliedCoupon && showZoneDiscount && (
                      <span className="text-xs font-semibold text-gray-400 line-through">
                        {product.price}
                      </span>
                    )}
                  </div>
                  {((!appliedCoupon && showZoneDiscount) || appliedCoupon) ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {!appliedCoupon && showZoneDiscount && (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          zonePrice.discountPercent > 0
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {zonePrice.discountPercent > 0 ? (
                            <>{zonePrice.discountPercent}% OFF</>
                          ) : (
                            <><TrendingDown size={11} />-{zonePrice.markupPercent}% Discount</>
                          )}
                        </span>
                      )}
                      {appliedCoupon && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          <Sparkles size={11} /> Saved ₹{appliedCoupon.discountAmount} ({appliedCoupon.code})
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-[11px] font-medium text-gray-500">Inclusive of all taxes</p>
                  )}
                </div>

                {isOutOfStock ? (
                  <div className="flex shrink-0 flex-col justify-center rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-800 shadow-xs">
                    <span className="flex items-center gap-1.5 text-sm font-black text-red-600">
                      <AlertCircle size={18} className="text-red-600" /> Out of Stock
                    </span>
                    <span className="mt-0.5 text-[10px] font-semibold text-red-700">
                      Currently unavailable
                    </span>
                  </div>
                ) : (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#ECF9F1] px-3 py-2 text-xs font-bold text-[#16A34A]">
                    <CheckCircle2 size={17} className="fill-[#16A34A] text-white" />
                    <span>In Stock</span>
                    <span className="font-semibold text-gray-700">
                      ({effectiveStock > 0 ? `${effectiveStock} available` : 'Available'})
                    </span>
                  </div>
                )}
              </div>

              {/* SET SIZE | TOTAL PER SET Split Box */}
              <div className="grid grid-cols-2 divide-x divide-gray-200 rounded-xl border border-gray-200 bg-[#FAFCFB] px-4 py-2.5">
                <div className="min-w-0 pr-3">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                    SET SIZE
                  </span>
                  <span className="mt-0.5 block text-base font-black text-gray-950">
                    {effectiveSetSize} {effectiveSetSize === 1 ? 'Pc' : 'Pcs'}
                  </span>
                </div>
                <div className="min-w-0 pl-4">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                    TOTAL PER SET
                  </span>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                    <span className="text-base font-black text-gray-950">
                      ₹{(appliedCoupon ? discountedTotal : effectiveTotalSetDisplay).toLocaleString('en-IN')}
                    </span>
                    {appliedCoupon && (
                      <span className="text-xs font-semibold text-gray-400 line-through">
                        ₹{effectiveTotalSetDisplay.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Quantity Selector (Desktop) */}
            <div className="hidden items-center justify-between rounded-xl border border-gray-200 bg-[#F9FBF9] px-3.5 py-2.5 sm:flex">
              <div className="flex items-center gap-2">
                <label className="text-xs font-black uppercase tracking-wide text-[#0B5B47]">
                  Quantity
                </label>
                {quantity > 1 && !isOutOfStock && (
                  <span className="text-xs font-bold text-gray-600">
                    ({quantity} sets = ₹{(appliedCoupon ? discountedTotal : quantityTotal).toLocaleString('en-IN')})
                  </span>
                )}
              </div>
              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextQ = Math.max(1, quantity - 1);
                    setQuantity(nextQ);
                    if (appliedCoupon) handleApplyCoupon(appliedCoupon.code);
                  }}
                  disabled={isOutOfStock || quantity <= 1}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16A34A] text-white transition hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} strokeWidth={2.5} />
                </button>
                <span className="w-8 text-center text-sm font-black text-gray-950">{isOutOfStock ? 0 : quantity}</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextQ = Math.min(effectiveStock, quantity + 1);
                    setQuantity(nextQ);
                    if (appliedCoupon) handleApplyCoupon(appliedCoupon.code);
                  }}
                  disabled={isOutOfStock || quantity >= effectiveStock}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16A34A] text-white transition hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Increase quantity"
                >
                  <Plus size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* NON-RETURNABLE BADGE (Desktop Product Page) */}
            {effectiveIsNonReturnable && (
              <div className="hidden mt-1 rounded-2xl border-2 border-red-300 bg-red-50 p-3.5 text-red-900 shadow-xs sm:flex items-start gap-2.5">
                <span className="text-lg leading-none mt-0.5">🚫</span>
                <div>
                  <span className="text-xs font-black tracking-wide uppercase text-red-700 block">
                    NON-RETURNABLE (यह सामान वापस नहीं होगा)
                  </span>
                  <span className="text-[11px] text-red-800 font-medium leading-relaxed block mt-0.5">
                    This item cannot be returned or replaced due to hygiene and clearance policy.
                  </span>
                </div>
              </div>
            )}

            {/* Action Buttons (Desktop: single row rounded-xl) */}
            <div className="hidden sm:block">
              {isOutOfStock ? (
                <OutOfStockCardActions
                  productId={product.id}
                  productName={selectedVariant?.colour ? `${product.name} (${selectedVariant.colour})` : product.name}
                  productImage={selectedImage || product.image}
                  variantId={selectedVariant?.id}
                />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-black shadow-xs transition-all duration-200 hover:-translate-y-0.5 ${
                      addedToCart
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#115E3C] text-white hover:bg-[#0C482E] hover:shadow-md'
                    }`}
                  >
                    <ShoppingCart size={18} />
                    <span>{addedToCart ? 'Added to Cart ✓' : 'Add to Cart'}</span>
                    <ChevronRight size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleAddToCart();
                      router.push('/cart');
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#EFE2C0] bg-[#FDF3D7] px-5 py-3.5 text-sm font-black text-gray-950 shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#FAF0CD] hover:shadow-md"
                  >
                    <CreditCard size={18} />
                    <span>Buy Now</span>
                    <ChevronRight size={17} />
                  </button>
                </div>
              )}
            </div>

            {/* Delivery info box - Hidden completely when customer's Zone is OFF */}
            {isZoneDeliveryActive && (
              effectiveDeliveryType === 'low_margin' ? (
                <div className="hidden items-center gap-2 rounded-xl border border-[#EA8C1E] bg-[#FFF3DF] px-2.5 py-1.5 text-[#7C2D12] sm:flex">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/80 text-[#D97706] shadow-2xs">
                    <Package size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-black leading-none text-[#8A3B08]">+ Delivery</p>
                    <p className="mt-0.5 text-[9.5px] font-medium text-[#7C2D12] leading-tight">
                      Item value does not count for free delivery
                    </p>
                    <p className="text-[9.5px] font-medium text-[#7C2D12] leading-tight">
                      फ्री डिलीवरी में इस सामान की वैल्यू नहीं जुड़ेगी।
                    </p>
                  </div>
                </div>
              ) : (
                <div className="hidden items-center gap-3 rounded-2xl border border-emerald-100 bg-gradient-to-r from-[#EAF9F1] to-[#F4FBF7] px-4 py-3 text-[#07523F] sm:flex">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                    <Truck size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black">
                      {currentZoneResult.isFreeDelivery
                        ? 'FREE Transport'
                        : 'Transport Charges: ₹' + currentZoneResult.deliveryFee}
                    </p>
                    <p className="text-[10px] font-medium text-gray-500">
                      {currentZoneResult.isFreeDelivery
                        ? 'Free transport applied'
                        : currentZoneResult.baseDeliveryFee === 0 && currentZoneResult.extraTransportCharge > 0
                        ? 'Advance transport charge'
                        : currentZoneResult.zone.freeDeliveryThreshold > 0
                        ? 'Free transport on orders above ₹' + currentZoneResult.zone.freeDeliveryThreshold.toLocaleString('en-IN')
                        : 'Standard transport fee applies'}
                    </p>
                  </div>
                  <ChevronRight size={18} />
                </div>
              )
            )}

            {/* Trust Points */}
            <div className="hidden grid-cols-3 divide-x divide-gray-200 rounded-2xl border border-gray-100 bg-white px-0.5 py-3 text-center sm:grid sm:px-1">
              <div className="flex min-w-0 flex-col items-center gap-1 px-1 sm:px-2">
                <CreditCard size={20} className="text-[#083028]" />
                <span className="text-xs font-black text-gray-800">Secure Payments</span>
                <span className="text-[10px] text-gray-500">100% Safe</span>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-1 px-1 sm:px-2">
                <RotateCcw size={20} className="text-[#083028]" />
                <span className="text-[10px] font-black text-gray-800">
                  {effectiveIsNonReturnable || currentZoneResult.zone.isReturnEnabled === false || (currentZoneResult.zone.returnWindowDays ?? 0) <= 0
                    ? 'No Returns'
                    : `${currentZoneResult.zone.returnWindowDays} Day${currentZoneResult.zone.returnWindowDays === 1 ? '' : 's'} Return`}
                </span>
                <span className="text-[9px] text-gray-500">
                  {effectiveIsNonReturnable || currentZoneResult.zone.isReturnEnabled === false || (currentZoneResult.zone.returnWindowDays ?? 0) <= 0
                    ? 'Non-returnable item'
                    : 'Hassle-free pickups'}
                </span>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-1 px-1 sm:px-2">
                <ShieldCheck size={20} className="text-[#083028]" />
                <span className="text-[10px] font-black text-gray-800">100% Authentic</span>
                <span className="text-[9px] text-gray-500">Quality assured</span>
              </div>
            </div>

            {/* AVAILABLE DISCOUNT TICKETS SECTION — REALISTIC VOUCHER STUBS */}
            <div className="space-y-4 pt-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#083028] text-amber-300 flex items-center justify-center shadow-xs">
                    <Ticket size={17} />
                  </div>
                  <div>
                    <h3 className="flex flex-wrap items-center gap-1.5 text-sm font-bold leading-tight text-gray-900">
                      <span>Discount Tickets &amp; Vouchers</span>
                      <span className="text-[10px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded-full">
                        {product.category}
                      </span>
                    </h3>
                    <p className="text-xs leading-relaxed text-gray-500 sm:text-sm">Apply active voucher tickets to save instantly</p>
                  </div>
                </div>

                <button
                  onClick={handleRefreshCoupons}
                  title="Check for new coupons"
                  className="p-1.5 text-gray-400 hover:text-[#083028] rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors shadow-2xs"
                >
                  <RefreshCw size={13} />
                </button>
              </div>

              {/* Status & Error Alerts */}
              {couponError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs font-semibold rounded-2xl border border-red-200 flex items-start gap-2 animate-in fade-in">
                  <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-red-600" />
                  <span className="leading-tight">{couponError}</span>
                </div>
              )}

              {couponSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-2xl border border-emerald-200 flex items-center justify-between animate-in fade-in shadow-xs">
                  <div className="flex items-center gap-2">
                    <Check size={16} className="text-emerald-700" />
                    <span>{couponSuccess}</span>
                  </div>
                  <button
                    onClick={handleRemoveCoupon}
                    className="text-xs text-red-600 hover:text-red-800 underline font-semibold ml-2"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* LIST OF TICKET VOUCHERS */}
              {availableOffers.length === 0 ? (
                <div className="p-5 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                  <Ticket size={24} className="mx-auto text-gray-300 mb-1" />
                  <p className="text-xs font-semibold text-gray-600">No active tickets for this collection</p>
                  <p className="text-[11px] text-gray-400">You can still enter a custom coupon code below.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {availableOffers.map((offer) => {
                    const isCatMatch = offer.applicableCategory && offer.applicableCategory !== 'All';
                    const isStorewide = offer.applicableCategory === 'All';
                    const isCurrentlyApplied = appliedCoupon?.code === offer.code;

                    return (
                      <div
                        key={offer.id || offer.code}
                        className={`relative rounded-2xl border-2 transition-all duration-200 overflow-hidden ${
                          isCurrentlyApplied
                            ? 'bg-gradient-to-r from-emerald-50 via-white to-emerald-50/80 border-emerald-600 shadow-md ring-2 ring-emerald-500/20'
                            : isCatMatch
                            ? 'bg-gradient-to-r from-purple-50/70 via-white to-amber-50/40 border-dashed border-purple-300 hover:border-purple-400 shadow-xs hover:shadow-md'
                            : 'bg-gradient-to-r from-amber-50/60 via-white to-emerald-50/40 border-dashed border-[#B8860B]/40 hover:border-[#B8860B]/70 shadow-xs hover:shadow-md'
                        }`}
                      >
                        {/* Perforated Ticket Notches (Left & Right) */}
                        <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-dashed border-gray-300 z-10" />
                        <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-dashed border-gray-300 z-10" />

                        <div className="px-4 py-3.5 sm:px-6 sm:py-4">
                          {/* Ticket Top Ribbon */}
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            {isCatMatch ? (
                              <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 bg-purple-100 border border-purple-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                <Sparkles size={11} className="text-purple-600" />
                                Exclusive for {offer.applicableCategory}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                                🌐 Storewide Voucher
                              </span>
                            )}

                            {offer.minOrderValue > 0 && (
                              <span className="text-[10px] font-semibold text-gray-500">
                                Min. ₹{offer.minOrderValue}
                              </span>
                            )}
                          </div>

                          {/* Ticket Body: Discount & Code Button */}
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center sm:gap-3">
                            {/* Left: Discount amount & info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-xl sm:text-2xl font-black text-[#083028] tracking-tight">
                                  {offer.discountType === 'percentage'
                                    ? `${offer.discountValue}% OFF`
                                    : offer.discountType === 'flat'
                                    ? `₹${offer.discountValue} FLAT OFF`
                                    : 'FREE SHIPPING'}
                                </span>
                                {offer.maxDiscountAmount && (
                                  <span className="text-[11px] font-medium text-gray-500">
                                    (up to ₹{offer.maxDiscountAmount})
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 break-words text-xs font-semibold leading-relaxed text-gray-800">
                                {offer.title}
                              </p>
                              {offer.description && (
                                <p className="break-words text-[11px] leading-relaxed text-gray-500">
                                  {offer.description}
                                </p>
                              )}
                            </div>

                            {/* Ticket Perforated Divider (Desktop) */}
                            <div className="hidden sm:block border-l-2 border-dashed border-gray-200 h-10 mx-1" />

                            {/* Right: Code Chip & Action Button */}
                            <div className="flex min-w-0 flex-shrink-0 items-center justify-between gap-1.5 border-t border-gray-100 pt-2 sm:flex-col sm:items-end sm:gap-2 sm:border-t-0 sm:pt-0">
                              {/* Monospace Code Pill */}
                              <div className="inline-flex min-w-0 items-center gap-1 rounded-lg border border-[#083028]/20 bg-[#083028]/10 px-2 py-1">
                                <Tag size={11} className="text-[#083028]" />
                                <span className="truncate font-mono text-[11px] font-black tracking-wide text-[#083028] sm:text-xs sm:tracking-wider">
                                  {offer.code}
                                </span>
                              </div>

                              {/* Apply / Applied Button */}
                              {isCurrentlyApplied ? (
                                <button
                                  onClick={handleRemoveCoupon}
                                  className="group/btn inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-all hover:bg-red-600 sm:px-3.5 sm:text-xs"
                                >
                                  <Check size={13} className="group-hover/btn:hidden" />
                                  <span className="group-hover/btn:hidden">Applied ✓</span>
                                  <span className="hidden group-hover/btn:inline">Remove ×</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => {
                                    setCouponInput(offer.code);
                                    handleApplyCoupon(offer.code);
                                  }}
                                  disabled={couponLoading}
                                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#083028] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-all hover:scale-102 hover:bg-[#051e19] disabled:opacity-50 sm:px-4 sm:text-xs"
                                >
                                  <Ticket size={12} />
                                  Apply Coupon
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>


            {/* Information Tabs — Desktop only (Mobile uses collapsible Product Details accordion) */}
            <div className="hidden min-w-0 border-t border-gray-100 pt-4 sm:block">
              {renderDetailsTabs()}
            </div>

          </div>
        </div>

        {/* RELATED PRODUCTS FROM DB */}
        {relatedProducts.length > 0 && (
          <section className="mt-10 border-t border-gray-200 pt-8 sm:mt-20 sm:pt-12">
            <div className="mb-5 flex items-end justify-between gap-3 sm:mb-8">
              <div className="min-w-0">
                <h2 className="text-xl font-bold leading-tight text-gray-900 sm:text-2xl">More From {product.category}</h2>
                <p className="mt-1 text-sm leading-relaxed text-gray-500 sm:text-base">Live recommendations from database</p>
              </div>
              <Link
                href={`/category?category=${encodeURIComponent(product.category)}`}
                className="shrink-0 text-xs font-bold text-[#083028] hover:underline"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-4">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </main>

      <ShareProductModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        payload={(() => {
          const setSize = selectedVariant ? (selectedVariant.piecesPerSet || 1) : (product.piecesPerSet || 1);
          const totalPerSet = effectiveUnitPrice;
          const ratePerPiece = hasZoneMarkup
            ? (setSize > 0 ? Math.round(totalPerSet / setSize) : totalPerSet)
            : ((selectedVariant?.pricePerPiece || product.pricePerPiece) || (setSize > 0 ? Math.round(totalPerSet / setSize) : totalPerSet));
          const rawSizes = selectedVariant ? selectedVariant.size : product.size;
          const uniqueSizes = Array.from(new Set((rawSizes || '').split(',').map((s) => s.trim()).filter(Boolean)));
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.argarment.com';
          const cleanUrl = `${origin}${getProductPath({ id: product.id, name: product.name })}`;
          const sharePayload: ShareProductPayload = {
            productName: selectedVariant?.colour ? `${product.name} (${selectedVariant.colour})` : product.name,
            skuId: selectedVariant?.skuId || product.skuId || product.id,
            sizes: uniqueSizes.length > 0 ? uniqueSizes.join(', ') : 'Standard',
            ratePerPiece,
            setSize,
            totalPerSet,
            productUrl: cleanUrl,
            images: galleryImages,
          };
          return sharePayload;
        })()}
      />

      <Footer />

      {/* Spacer for fixed mobile/tablet Delivery + Add to Cart & Buy Now bar */}
      <div className="h-[108px] lg:hidden" aria-hidden="true" />

      {/* Fixed Bottom Delivery Bar + Add to Cart / Center Cart Icon / Buy Now (Product Details Mobile/Tablet Only) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E2DA] bg-white/95 backdrop-blur-md shadow-[0_-6px_26px_rgba(0,0,0,0.09)] lg:hidden">
        {(() => {
          const freeThreshold = currentZoneResult.zone.freeDeliveryThreshold || 0;
          const eligibleCartTotal = cartItems.reduce(
            (sum, item) =>
              item.deliveryType === 'low_margin'
                ? sum
                : sum + (item.effectivePrice ?? item.numericPrice ?? 0) * (item.quantity || 1),
            0
          );
          const remainingForFree = Math.max(0, freeThreshold - eligibleCartTotal);
          const progressPct =
            freeThreshold > 0
              ? Math.min(100, Math.round((eligibleCartTotal / freeThreshold) * 100))
              : 0;

          if (isZoneDeliveryActive && freeThreshold > 0) {
            return (
              <div className="border-b border-[#EFE6D5] bg-[#FAF6EC] px-2.5 sm:px-3 py-1.5">
                <div className="mx-auto flex max-w-lg items-center gap-1.5 min-[360px]:gap-2 text-[10px] min-[360px]:text-[11px]">
                  <Truck
                    size={15}
                    className={`shrink-0 ${
                      remainingForFree === 0 ? 'text-[#16A34A]' : 'text-[#EA580C]'
                    }`}
                  />
                  <span className="shrink-0 whitespace-nowrap font-semibold text-gray-800">
                    {remainingForFree === 0 ? (
                      <span className="font-bold text-[#16A34A]">FREE Delivery!</span>
                    ) : (
                      <>
                        Add{' '}
                        <strong className="font-extrabold text-[#D97706]">
                          ₹{remainingForFree.toLocaleString('en-IN')}
                        </strong>{' '}
                        for <strong className="font-extrabold text-gray-900">FREE Delivery</strong>
                      </>
                    )}
                  </span>
                  <div className="h-1.5 min-w-[28px] flex-1 overflow-hidden rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-bold text-gray-800">
                    ₹{eligibleCartTotal.toLocaleString('en-IN')}{' '}
                    <span className="font-normal text-gray-400">
                      / ₹{freeThreshold.toLocaleString('en-IN')}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      toast.info(
                        `Orders of ₹${freeThreshold.toLocaleString('en-IN')} or more on eligible items qualify for FREE transport.`,
                        { title: 'Free Delivery Progress' }
                      )
                    }
                    className="shrink-0 text-gray-500 hover:text-[#083028]"
                    aria-label="Free delivery threshold info"
                  >
                    <Info size={13} />
                  </button>
                </div>
              </div>
            );
          }

          return null;
        })()}

        <div className="mx-auto max-w-lg px-2.5 py-2">
          {isOutOfStock ? (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <OutOfStockCardActions
                  productId={product.id}
                  productName={selectedVariant?.colour ? `${product.name} (${selectedVariant.colour})` : product.name}
                  productImage={selectedImage || product.image}
                  variantId={selectedVariant?.id}
                />
              </div>
              <Link
                href="/cart"
                aria-label="Open Cart"
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white bg-gradient-to-b from-[#E7BC49] to-[#C89420] text-white shadow-md transition active:scale-95"
              >
                <ShoppingBag size={19} strokeWidth={2.2} />
                {cartTotalCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-white bg-[#083028] px-1 text-[9px] font-black leading-none text-white">
                    {cartTotalCount > 99 ? '99+' : cartTotalCount}
                  </span>
                )}
              </Link>
            </div>
          ) : (
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={handleAddToCart}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl rounded-r-md py-3 pl-2.5 pr-4 text-[13px] min-[380px]:text-sm font-bold shadow-xs transition active:scale-[0.98] whitespace-nowrap ${
                  addedToCart
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#115E3C] text-white hover:bg-[#0C482E]'
                }`}
              >
                <ShoppingCart size={16} className="shrink-0" />
                <span>{addedToCart ? 'Added ✓' : 'Add to Cart'}</span>
                <ChevronRight size={14} className="shrink-0" />
              </button>

              {/* Center Circular Cart Icon Button */}
              <Link
                href="/cart"
                aria-label="View Cart"
                className="relative z-10 -mx-2.5 -my-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3.5px] border-white bg-gradient-to-b from-[#E7BC49] to-[#C89420] text-white shadow-md transition hover:brightness-105 active:scale-95"
              >
                <ShoppingBag size={20} strokeWidth={2.2} />
                {cartTotalCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-white bg-[#083028] px-1 text-[9px] font-black leading-none text-white">
                    {cartTotalCount > 99 ? '99+' : cartTotalCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => {
                  handleAddToCart();
                  router.push('/cart');
                }}
                className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl rounded-l-md border border-[#EFE2C0] bg-[#FDF3D7] py-3 pl-4 pr-2.5 text-[13px] min-[380px]:text-sm font-bold text-gray-950 shadow-xs transition hover:bg-[#FAF0CD] active:scale-[0.98] whitespace-nowrap"
              >
                <CreditCard size={16} className="shrink-0" />
                <span>Buy Now</span>
                <ChevronRight size={14} className="shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
