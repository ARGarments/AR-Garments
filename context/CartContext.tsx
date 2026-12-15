'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Coupon } from '@/lib/adminData';
import { useToast } from '@/context/ToastContext';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { useZonePriceRules } from '@/context/ZonePriceRulesContext';
import { calculateShippingCharge, ShippingSettings } from '@/lib/shipping';
import { calculateZoneDelivery, DEFAULT_ZONE_SETTINGS } from '@/lib/zoneShipping';
import { ZonePriceResult } from '@/lib/zonePriceMarkup';

export interface CartItem {
  id: string;
  name: string;
  price: string;
  numericPrice: number;
  originalNumericPrice?: number;
  image: string;
  category?: string;
  categoryId?: string;
  subcategoryId?: string | null;
  subcategoryName?: string | null;
  quantity: number;
  deliveryType?: 'standard' | 'low_margin';
  deliveryChargeAmount?: number;
  isNonReturnable?: boolean;
  stock?: number;
  size?: string;
  weight?: number | string;
  weightUnit?: string;
  // Computed zone price info
  zonePrice?: ZonePriceResult;
  effectivePrice?: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: {
    id: string | number;
    name: string;
    price: string;
    numericPrice?: number;
    originalNumericPrice?: number;
    image: string;
    category?: string;
    categoryId?: string;
    subcategoryId?: string | null;
    subcategoryName?: string | null;
    deliveryType?: 'standard' | 'low_margin';
    deliveryChargeAmount?: number;
    isNonReturnable?: boolean;
    stock?: number;
    size?: string;
    weight?: number | string;
    weightUnit?: string;
  }, quantity?: number) => void;
  removeFromCart: (productId: string | number) => void;
  updateQuantity: (productId: string | number, quantity: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotal: number;
  shipping: number;
  appliedCoupon: Coupon | null;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
  discountAmount: number;
  finalTotal: number;
  toastMessage: string | null;
  shippingSettings: ShippingSettings | null;
  shippingSettingsLoading: boolean;
  shippingSettingsError: string | null;
  getItemZonePrice: (item: CartItem, locationOverride?: { pincode?: string; city?: string }) => ZonePriceResult;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Helper to parse numeric price
export function parsePrice(priceStr: string | number | undefined, fallback = 0): number {
  if (typeof priceStr === 'number') return priceStr;
  if (!priceStr) return fallback;
  const cleaned = String(priceStr).replace(/[^0-9]/g, '');
  const parsed = parseInt(cleaned, 10);
  return isNaN(parsed) ? fallback : parsed;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const {
    settings: shippingSettings,
    loading: shippingSettingsLoading,
    error: shippingSettingsError,
    zoneSettings,
  } = useShippingSettings();
  const { getZonePrice } = useZonePriceRules();

  const [rawItems, setRawItems] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('ar_cart');
      if (stored) {
        setRawItems(JSON.parse(stored));
      }
      const storedCoupon = localStorage.getItem('ar_applied_coupon');
      if (storedCoupon) {
        setAppliedCoupon(JSON.parse(storedCoupon));
      }
    } catch (e) {
      console.error('Failed to load cart from storage:', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem('ar_cart', JSON.stringify(rawItems));
    } catch (e) {
      console.error('Failed to save cart to storage:', e);
    }
  }, [rawItems, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      if (appliedCoupon) {
        localStorage.setItem('ar_applied_coupon', JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem('ar_applied_coupon');
      }
    } catch (e) {
      console.error('Failed to save coupon to storage:', e);
    }
  }, [appliedCoupon, isLoaded]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const getItemZonePrice = (
    item: CartItem,
    locationOverride?: { pincode?: string; city?: string }
  ): ZonePriceResult => {
    const base = item.originalNumericPrice || item.numericPrice;
    return getZonePrice(
      base,
      {
        categoryId: item.categoryId,
        categoryName: item.category,
        category: item.category,
        subcategoryId: item.subcategoryId,
        subcategoryName: item.subcategoryName,
      },
      item.subcategoryId,
      locationOverride
    );
  };

  // Dynamically enhance items with current zone price
  const items = useMemo(() => {
    return rawItems.map((item) => {
      const zPrice = getItemZonePrice(item);
      const effectivePrice = zPrice.hasRule ? zPrice.displayPrice : item.numericPrice;
      return {
        ...item,
        zonePrice: zPrice,
        effectivePrice,
      };
    });
  }, [rawItems, getZonePrice]);

  const addToCart = (
    product: {
      id: string | number;
      name: string;
      price: string;
      numericPrice?: number;
      originalNumericPrice?: number;
      image: string;
      category?: string;
      categoryId?: string;
      subcategoryId?: string | null;
      subcategoryName?: string | null;
      deliveryType?: 'standard' | 'low_margin';
      deliveryChargeAmount?: number;
      isNonReturnable?: boolean;
      stock?: number;
      size?: string;
      weight?: number | string;
      weightUnit?: string;
    },
    quantity = 1
  ) => {
    const pId = String(product.id);
    const numPrice = product.numericPrice || parsePrice(product.price);
    const origPrice = product.originalNumericPrice || numPrice;

    setRawItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.id === pId);
      if (existingIndex > -1) {
        const updated = [...prev];
        const existing = updated[existingIndex];
        const currentStock = typeof (product.stock ?? existing.stock) === 'number'
          ? (product.stock ?? existing.stock)!
          : 999;
        const targetQty = existing.quantity + quantity;
        updated[existingIndex].quantity = currentStock > 0 ? Math.min(targetQty, currentStock) : targetQty;
        if (product.stock !== undefined) {
          updated[existingIndex].stock = product.stock;
        }
        if (product.size !== undefined) {
          updated[existingIndex].size = product.size;
        }
        if (product.weight !== undefined) {
          updated[existingIndex].weight = product.weight;
        }
        if (product.weightUnit !== undefined) {
          updated[existingIndex].weightUnit = product.weightUnit;
        }
        return updated;
      } else {
        return [
          ...prev,
          {
            id: pId,
            name: product.name,
            price: product.price,
            numericPrice: numPrice,
            originalNumericPrice: origPrice,
            image: product.image,
            category: product.category || 'Ethnic Wear',
            categoryId: product.categoryId,
            subcategoryId: product.subcategoryId || null,
            subcategoryName: product.subcategoryName || null,
            quantity,
            deliveryType: product.deliveryType || 'standard',
            deliveryChargeAmount: product.deliveryChargeAmount ?? 0,
            isNonReturnable: Boolean(product.isNonReturnable),
            stock: product.stock,
            size: product.size,
            weight: product.weight,
            weightUnit: product.weightUnit,
          },
        ];
      }
    });

    showToast(`Added "${product.name}" to bag ✓`);
    toast.success(`"${product.name}" added to bag`, { title: 'Shopping Bag' });
  };

  const removeFromCart = (productId: string | number) => {
    const pId = String(productId);
    const item = rawItems.find((i) => i.id === pId);
    setRawItems((prev) => prev.filter((item) => item.id !== pId));
    showToast('Item removed from bag');
    toast.info(item ? `"${item.name}" removed from bag` : 'Item removed from bag', { title: 'Shopping Bag' });
  };

  const updateQuantity = (productId: string | number, quantity: number) => {
    const pId = String(productId);
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setRawItems((prev) =>
      prev.map((item) => {
        if (item.id === pId) {
          const maxStock = typeof item.stock === 'number' && item.stock >= 0 ? item.stock : 999;
          const cappedQty = maxStock > 0 ? Math.min(quantity, maxStock) : quantity;
          return { ...item, quantity: cappedQty };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setRawItems([]);
    setAppliedCoupon(null);
    localStorage.removeItem('ar_cart');
    localStorage.removeItem('ar_applied_coupon');
    toast.info('Cart has been cleared', { title: 'Shopping Bag' });
  };

  const applyCoupon = (coupon: Coupon) => {
    setAppliedCoupon(coupon);
    showToast(`Coupon "${coupon.code}" applied! ✓`);
    toast.success(`Coupon code "${coupon.code}" applied successfully!`, { title: 'Discount Applied' });
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    showToast('Coupon removed');
    toast.info('Coupon has been removed', { title: 'Discount' });
  };

  // Sync user's active pincode from localStorage for accurate zone delivery calculations
  const [userPincode, setUserPincode] = useState('');
  useEffect(() => {
    const syncPin = () => {
      try {
        const pinInfo = localStorage.getItem('ar_user_pincode_info');
        if (pinInfo) {
          const parsed = JSON.parse(pinInfo);
          if (parsed.pincode) {
            setUserPincode(parsed.pincode);
            return;
          }
        }
        const addr = localStorage.getItem('ar_user_address');
        if (addr) {
          const parsed = JSON.parse(addr);
          if (parsed.pincode) {
            setUserPincode(parsed.pincode);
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

  // Calculations using dynamic effective zone prices
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => {
    const unitPrice = item.effectivePrice ?? item.numericPrice;
    return sum + unitPrice * item.quantity;
  }, 0);

  const standardSubtotal = items.reduce((sum, item) => {
    return item.deliveryType !== 'low_margin'
      ? sum + (item.effectivePrice ?? item.numericPrice) * item.quantity
      : sum;
  }, 0);

  const lowMarginDeliveryTotal = items.reduce((sum, item) => {
    return item.deliveryType === 'low_margin'
      ? sum + (item.deliveryChargeAmount ?? 0) * item.quantity
      : sum;
  }, 0);

  // Unified single-source-of-truth zone delivery calculation
  const hasFreeShippingCoupon = appliedCoupon?.discountType === 'free_shipping';
  const zoneDeliveryResult = useMemo(() => {
    return calculateZoneDelivery(
      subtotal,
      userPincode,
      zoneSettings && zoneSettings.length > 0 ? zoneSettings : DEFAULT_ZONE_SETTINGS,
      hasFreeShippingCoupon
    );
  }, [subtotal, userPincode, zoneSettings, hasFreeShippingCoupon]);

  const shipping = zoneDeliveryResult.deliveryFee + lowMarginDeliveryTotal;

  // Calculate discount amount
  let discountAmount = 0;
  if (appliedCoupon && subtotal >= (appliedCoupon.minOrderValue || 0)) {
    if (appliedCoupon.discountType === 'percentage') {
      discountAmount = Math.round((subtotal * appliedCoupon.discountValue) / 100);
      if (appliedCoupon.maxDiscountAmount && discountAmount > appliedCoupon.maxDiscountAmount) {
        discountAmount = appliedCoupon.maxDiscountAmount;
      }
    } else if (appliedCoupon.discountType === 'flat') {
      discountAmount = appliedCoupon.discountValue;
    }
  }

  const finalTotal = Math.max(0, subtotal - discountAmount + shipping);

  return (
    <CartContext.Provider
      value={{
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
        toastMessage,
        shippingSettings,
        shippingSettingsLoading,
        shippingSettingsError,
        getItemZonePrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
