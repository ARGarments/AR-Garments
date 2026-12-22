'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  AlarmClock,
  Check,
  FileText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Package,
  RotateCcw,
  Loader2,
  X,
  Star,
  CheckSquare,
} from 'lucide-react';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { resolveZoneByPincode } from '@/lib/zoneShipping';
import OrderInvoiceModal from '@/components/invoice/OrderInvoiceModal';
import {
  OrderFulfillmentProgress,
  OrderShipmentTracking,
  OrderTotals,
} from '@/components/account/CustomerOrderCard';
import ReturnReasonModal, {
  ReturnTargetOrder,
  SubmittedReturnResult,
  loadReturnModalDraft,
  clearReturnModalDraft,
} from '@/components/account/ReturnReasonModal';
import {
  canCustomerCancelOrder,
  type Order,
  type OrderItem,
  type OrderStatus,
  type ReturnItemSelection,
} from '@/lib/orders';

const ORDERS_PER_PAGE = 5;

interface MyOrdersViewProps {
  orders: Order[];
  loading: boolean;
  error: string | null;
  onBack?: () => void;
  onOrdersUpdated: (updater: (prev: Order[]) => Order[]) => void;
}

const STATUS_BADGE_MAP: Record<OrderStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-sky-100 text-sky-800',
  Processing: 'bg-sky-100 text-sky-800',
  Packed: 'bg-violet-100 text-violet-800',
  Shipped: 'bg-blue-100 text-blue-800',
  'Out for Delivery': 'bg-orange-100 text-orange-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-red-100 text-red-800',
};

function formatOrderId(id: string): string {
  const clean = String(id || '').trim();
  if (!clean) return '#ORD';
  return clean.startsWith('#') ? clean : `#${clean}`;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function formatItemPrice(item: OrderItem): string {
  if (typeof item.numericPrice === 'number') return formatCurrency(item.numericPrice);
  if (typeof item.price === 'number') return formatCurrency(item.price);
  if (typeof item.price === 'string' && item.price.trim()) {
    return item.price.includes('₹') ? item.price : `₹${item.price}`;
  }
  return '₹0';
}

function splitItemTitleAndVariant(item: OrderItem): { title: string; subtitle: string } {
  const raw = item.name || 'Garment Item';
  const parenMatch = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    return {
      title: parenMatch[1].trim(),
      subtitle: item.category ? `${item.category}, ${parenMatch[2].trim()}` : parenMatch[2].trim(),
    };
  }
  const dashParts = raw.split(' - ');
  if (dashParts.length > 1) {
    return {
      title: dashParts[0].trim(),
      subtitle: dashParts.slice(1).join(' • ').trim(),
    };
  }
  return {
    title: raw,
    subtitle: item.category || 'Wholesale Garment',
  };
}

export default function MyOrdersView({
  orders,
  loading,
  error,
  onBack,
  onOrdersUpdated,
}: MyOrdersViewProps) {
  const { zoneSettings } = useShippingSettings();
  const containerRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [expandedOrderIds, setExpandedOrderIds] = useState<Set<string>>(new Set());
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Return modal state (Screenshot UI: Select Return Reason + Photo Upload)
  const [returnModalTargets, setReturnModalTargets] = useState<ReturnTargetOrder[]>([]);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);

  // Restore open Return Reason modal & uploaded draft across page refresh
  useEffect(() => {
    const draft = loadReturnModalDraft();
    if (draft?.isOpen && draft.targets.length > 0) {
      setReturnModalTargets(draft.targets);
      setIsReturnModalOpen(true);
    }
  }, []);

  const getOrderReturnMeta = (order: Order) => {
    const matchedZone = resolveZoneByPincode(order.shippingAddress?.pincode || '', zoneSettings);
    const returnWindowDays = matchedZone?.returnWindowDays ?? 0;
    const isReturnActive = matchedZone?.isReturnEnabled !== false && returnWindowDays > 0;
    const deliveredDateStr = order.deliveredAt || order.updatedAt || order.createdAt;
    const daysSinceDelivery =
      (Date.now() - new Date(deliveredDateStr).getTime()) / (1000 * 60 * 60 * 24);
    const remainingDaysExact = returnWindowDays - daysSinceDelivery;
    const isWithinWindow = isReturnActive && remainingDaysExact >= 0;
    const remainingWholeDays = Math.max(1, Math.ceil(remainingDaysExact));
    const currentReturnStatus = order.returnStatus || 'none';

    // Return window & return option appear ONLY after order is Delivered
    const isDeliveredReturnable =
      order.status === 'Delivered' && currentReturnStatus === 'none' && isWithinWindow;
    // Cancel option appears ONLY before dispatch/delivery (Pending, Confirmed, Processing)
    const isPreDispatchCancellable = canCustomerCancelOrder(order.status);
    const canReturnAction = isDeliveredReturnable;
    const actionType: 'return' | 'cancel' = isDeliveredReturnable ? 'return' : 'cancel';

    return {
      returnWindowDays,
      isReturnActive,
      isWithinWindow,
      remainingWholeDays,
      currentReturnStatus,
      isDeliveredReturnable,
      isPreDispatchReturnable: isPreDispatchCancellable,
      isPreDispatchCancellable,
      canReturnAction,
      actionType,
    };
  };

  // Urgent Return Window banner: minimum remaining days across delivered returnable orders
  const minRemainingReturnDays = useMemo(() => {
    let minDays: number | null = null;
    for (const order of orders) {
      const meta = getOrderReturnMeta(order);
      if (meta.isDeliveredReturnable) {
        if (minDays === null || meta.remainingWholeDays < minDays) {
          minDays = meta.remainingWholeDays;
        }
      }
    }
    return minDays;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, zoneSettings]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      if (order.id.toLowerCase().includes(q)) return true;
      if (order.status.toLowerCase().includes(q)) return true;
      return order.items.some(
        (it) =>
          (it.name || '').toLowerCase().includes(q) ||
          (it.category || '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery]);

  // Dynamic pagination: 5 orders per page
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedOrders = useMemo(() => {
    const startIdx = (currentPage - 1) * ORDERS_PER_PAGE;
    return filteredOrders.slice(startIdx, startIdx + ORDERS_PER_PAGE);
  }, [filteredOrders, currentPage]);

  const allReturnableKeys = useMemo(() => {
    const keys: string[] = [];
    orders.forEach((order) => {
      const meta = getOrderReturnMeta(order);
      if (!meta.canReturnAction) return;
      order.items.forEach((_, idx) => {
        keys.push(`${order.id}::${idx}`);
      });
    });
    return keys;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, zoneSettings]);

  const returnableCount = allReturnableKeys.length;

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(bounded);
    containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleItemSelection = (orderId: string, itemIdx: number) => {
    const key = `${orderId}::${itemIdx}`;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllReturnable = () => {
    if (selectedKeys.size === allReturnableKeys.length) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(allReturnableKeys));
    }
  };

  const toggleOrderExpanded = (orderId: string) => {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const openSingleOrderReturn = (order: Order, specificItem?: OrderItem) => {
    const meta = getOrderReturnMeta(order);
    if (!meta.isDeliveredReturnable && !meta.isPreDispatchCancellable) return;
    const targetItems: ReturnItemSelection[] = specificItem
      ? [
          {
            id: specificItem.id,
            name: specificItem.name,
            quantity: specificItem.quantity,
            price: specificItem.numericPrice ?? specificItem.price,
            image: specificItem.image,
          },
        ]
      : order.items.map((it) => ({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          price: it.numericPrice ?? it.price,
          image: it.image,
        }));

    setReturnModalTargets([
      {
        orderId: order.id,
        actionType: meta.isDeliveredReturnable ? 'return' : 'cancel',
        items: targetItems,
      },
    ]);
    setIsReturnModalOpen(true);
  };

  const openSelectedItemsReturn = () => {
    const grouped = new Map<
      string,
      { actionType: 'return' | 'cancel'; items: ReturnItemSelection[] }
    >();

    orders.forEach((order) => {
      const meta = getOrderReturnMeta(order);
      if (!meta.canReturnAction) return;
      order.items.forEach((item, idx) => {
        const key = `${order.id}::${idx}`;
        if (selectedKeys.has(key)) {
          const existing = grouped.get(order.id) || {
            actionType: meta.actionType,
            items: [],
          };
          existing.items.push({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.numericPrice ?? item.price,
            image: item.image,
          });
          grouped.set(order.id, existing);
        }
      });
    });

    if (grouped.size === 0) return;

    const targets: ReturnTargetOrder[] = Array.from(grouped.entries()).map(
      ([orderId, entry]) => ({
        orderId,
        actionType: entry.actionType,
        items: entry.items,
      })
    );
    setReturnModalTargets(targets);
    setIsReturnModalOpen(true);
  };

  const handleReturnSubmitted = (results: SubmittedReturnResult[]) => {
    const byId = new Map(results.map((r) => [r.orderId, r]));
    onOrdersUpdated((prev) =>
      prev.map((order) => {
        const res = byId.get(order.id);
        if (!res) return order;
        if (res.actionType === 'cancel') {
          return {
            ...order,
            status: 'Cancelled',
            cancelledAt: res.cancelledAt || new Date().toISOString(),
            cancelledBy: 'customer',
            cancellationReason: res.cancellationReason,
            refundStatus: res.refundStatus || 'not_required',
            refundId: res.refundId,
            refundedAt: res.refundedAt,
            returnComments: res.returnComments,
            returnImages: res.returnImages,
            returnItems: res.returnItems,
          };
        }
        return {
          ...order,
          returnStatus: res.returnStatus || 'requested',
          returnReason: res.returnReason,
          returnComments: res.returnComments,
          returnImages: res.returnImages,
          returnItems: res.returnItems,
          returnRequestedAt: res.returnRequestedAt,
        };
      })
    );
    setSelectedKeys(new Set());
  };

  const selectedCount = selectedKeys.size;
  const pageStart = filteredOrders.length === 0 ? 0 : (currentPage - 1) * ORDERS_PER_PAGE + 1;
  const pageEnd = Math.min(filteredOrders.length, currentPage * ORDERS_PER_PAGE);

  return (
    <div
      ref={containerRef}
      className="bg-[#F8FAFC] sm:rounded-3xl sm:border sm:border-gray-200/90 sm:bg-white sm:shadow-xs"
    >
      {/* Top Bar (Screenshot 1): Fixed/Sticky on scroll across Mobile, Tablet & Desktop */}
      <div className="sticky top-0 z-30 border-b border-gray-200 bg-white sm:rounded-t-3xl">
        <div className="flex items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-full p-1 text-gray-800 hover:bg-gray-100 transition shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft size={19} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-gray-950 leading-tight truncate">
                My Orders
              </h2>
              <p className="text-[10.5px] sm:text-xs text-gray-500 font-medium leading-tight">
                मेरा ऑर्डर्स
              </p>
            </div>
          </div>

          {/* Search Input Pill */}
          <div className="flex w-36 min-[380px]:w-44 sm:w-60 items-center gap-1.5 rounded-xl border border-gray-200 bg-[#F3F4F6] px-2.5 py-1.5 focus-within:border-[#083028] focus-within:bg-white transition-colors">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full min-w-0 bg-transparent text-xs sm:text-sm text-gray-900 placeholder:text-gray-500 outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-gray-400 hover:text-gray-700 shrink-0"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            ) : (
              <Search size={15} className="text-gray-500 shrink-0" />
            )}
          </div>
        </div>

        {/* Multi-Order Return Selection Strip (Website Theme Colors) */}
        {returnableCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 bg-[#F4FBF7] px-3 py-1.5 sm:px-4">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#083028]">
              <CheckSquare size={14} className="text-[#083028] shrink-0" />
              <span>
                Select multiple to return ({selectedCount}/{returnableCount} selected)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectAllReturnable}
                className="rounded-lg border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#083028] hover:bg-emerald-50 transition cursor-pointer"
              >
                {selectedCount === returnableCount ? 'Clear' : 'Select All'}
              </button>
              {selectedCount > 0 && (
                <button
                  type="button"
                  onClick={openSelectedItemsReturn}
                  className="rounded-lg bg-[#083028] px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-[#051e19] transition cursor-pointer"
                >
                  Return ({selectedCount})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div
        className={`space-y-2.5 p-2.5 sm:p-4 ${
          selectedCount > 0 ? 'pb-16 lg:pb-4' : ''
        }`}
      >
        {/* Urgent Return Window Banner (Screenshot 1) */}
        {minRemainingReturnDays !== null && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#FCA5A5]/70 bg-[#FEE2E2]/80 px-3 py-2 shadow-2xs">
            <AlarmClock size={18} className="shrink-0 text-[#DC2626]" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-gray-950 leading-snug">
                Return Window Closes in {minRemainingReturnDays}{' '}
                {minRemainingReturnDays === 1 ? 'Day' : 'Days'}!
              </p>
              <p className="text-[10.5px] sm:text-xs text-gray-700 leading-snug">
                (रिटर्न विंडो {minRemainingReturnDays} दिनों में बंद हो जाएगी!)
              </p>
            </div>
          </div>
        )}

        {/* Loading / Error / Empty States */}
        {loading ? (
          <div className="py-16 text-center text-gray-400 flex flex-col items-center justify-center gap-2 bg-white rounded-2xl border border-gray-200">
            <Loader2 size={28} className="animate-spin text-[#083028]" />
            <p className="text-xs font-medium">Fetching your orders from database...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-8 text-center">
            <p className="text-sm font-bold text-red-700">Unable to load your orders</p>
            <p className="mt-1 text-xs text-red-600">{error}</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-14 text-center space-y-3 bg-white rounded-2xl border border-gray-200 px-4">
            <Package size={42} className="mx-auto text-gray-300" />
            <h3 className="text-base font-bold text-gray-800">
              {searchQuery ? 'No matching orders found' : 'No orders placed yet'}
            </h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              {searchQuery
                ? 'Try searching with a different product name or Order ID.'
                : 'Explore our wholesale collections of Sarees, Suits, and Dupattas and place your order.'}
            </p>
            {!searchQuery && (
              <Link
                href="/category"
                className="inline-flex items-center gap-2 bg-[#083028] text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-[#051e19] transition-colors shadow-xs"
              >
                Start Shopping →
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedOrders.map((order) => {
              const meta = getOrderReturnMeta(order);
              const isExpanded = expandedOrderIds.has(order.id);

              return (
                <div
                  key={order.id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xs"
                >
                  {/* Order Top Metadata Strip + Download Invoice + Track/Details */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-[#F8FAFC] px-3.5 py-2.5 sm:px-4">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-black text-[#083028]">
                        {formatOrderId(order.id)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          STATUS_BADGE_MAP[order.status] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {order.status === 'Processing' ? 'Confirmed' : order.status}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        • {formatDate(order.createdAt)} •{' '}
                        <strong className="font-bold text-gray-800">
                          {formatCurrency(order.total)}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-[#083028] transition cursor-pointer"
                      >
                        <FileText size={13} className="text-[#C9972B]" />
                        <span>Download Invoice</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleOrderExpanded(order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700 transition cursor-pointer"
                      >
                        <span>{isExpanded ? 'Hide Details' : 'Track / Details'}</span>
                        <ChevronDown
                          size={13}
                          className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Submitted Return / Cancellation Evidence Summary */}
                  {(meta.currentReturnStatus !== 'none' ||
                    (order.status === 'Cancelled' &&
                      (order.cancellationReason || (order.returnImages && order.returnImages.length > 0)))) && (
                    <div
                      className={`border-b px-3.5 py-2.5 sm:px-4 ${
                        order.status === 'Cancelled' && meta.currentReturnStatus === 'none'
                          ? 'border-red-200 bg-red-50/75'
                          : 'border-amber-200 bg-amber-50/90'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <RotateCcw
                          size={16}
                          className={`mt-0.5 shrink-0 ${
                            order.status === 'Cancelled' && meta.currentReturnStatus === 'none'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-black uppercase ${
                                order.status === 'Cancelled' && meta.currentReturnStatus === 'none'
                                  ? 'text-red-900'
                                  : 'text-amber-900'
                              }`}
                            >
                              {meta.currentReturnStatus !== 'none'
                                ? `Return ${meta.currentReturnStatus}`
                                : 'Order Cancelled'}
                            </span>
                            {(order.returnRequestedAt || order.cancelledAt) && (
                              <span className="text-[10px] text-gray-600">
                                ({formatDate(order.returnRequestedAt || order.cancelledAt || '')})
                              </span>
                            )}
                          </div>
                          {(order.returnReason || order.cancellationReason) && (
                            <p className="mt-0.5 text-xs text-gray-900 font-medium">
                              Reason: {order.returnReason || order.cancellationReason}
                            </p>
                          )}
                          {order.returnComments && (
                            <p className="mt-0.5 text-[11px] text-gray-700">
                              Note: {order.returnComments}
                            </p>
                          )}
                          {order.returnImages && order.returnImages.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {order.returnImages.map((imgUrl, idx) => (
                                <a
                                  key={`${imgUrl}-${idx}`}
                                  href={imgUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-11 w-11 overflow-hidden rounded-lg border border-gray-300 bg-white block"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={imgUrl}
                                    alt={`Uploaded product proof ${idx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Order Items Rows — Unified UI for Mobile, Tablet & Desktop */}
                  <div className="divide-y divide-gray-200">
                    {order.items.map((item, idx) => {
                      const key = `${order.id}::${idx}`;
                      const isChecked = selectedKeys.has(key);
                      const { title, subtitle } = splitItemTitleAndVariant(item);

                      return (
                        <div
                          key={`${item.id || title}-${idx}`}
                          onClick={() => {
                            if (meta.canReturnAction) toggleItemSelection(order.id, idx);
                          }}
                          className={`flex items-center gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5 transition-colors ${
                            meta.canReturnAction ? 'cursor-pointer' : ''
                          } ${isChecked ? 'bg-emerald-50/50' : 'bg-white'}`}
                        >
                          {/* Product Thumbnail */}
                          <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-white">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={title}
                                fill
                                sizes="80px"
                                className="object-cover object-top"
                              />
                            ) : (
                              <Package className="m-auto h-full text-gray-300" size={24} />
                            )}
                            {order.status === 'Delivered' && (
                              <span className="absolute bottom-0.5 right-0.5 inline-flex items-center gap-0.5 rounded bg-[#16A34A] px-1 py-0.2 text-[8px] font-black text-white">
                                <Star size={7} className="fill-white" />
                              </span>
                            )}
                          </div>

                          {/* Product Name, Variant & Price | Qty */}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm sm:text-base font-bold text-gray-950 leading-snug">
                              {title}
                            </p>
                            <p className="truncate text-xs sm:text-sm text-gray-600">
                              {subtitle}
                            </p>
                            <div className="mt-1 flex items-center text-sm sm:text-base font-bold text-gray-950">
                              <span>{formatItemPrice(item)}</span>
                              <span className="mx-1.5 text-gray-300 font-normal">|</span>
                              <span className="text-xs sm:text-sm font-medium text-gray-700">
                                Qty: {item.quantity}
                              </span>
                            </div>
                          </div>

                          {/* Right Controls: Return (when Delivered) or Cancel Order (pre-dispatch) */}
                          <div
                            className="flex shrink-0 flex-col items-end justify-between gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {meta.isDeliveredReturnable ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => toggleItemSelection(order.id, idx)}
                                  aria-label={`Select ${title} to return`}
                                  className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                                    isChecked
                                      ? 'border-[#083028] bg-[#083028] text-white'
                                      : 'border-gray-400 bg-white hover:border-[#083028]'
                                  }`}
                                >
                                  {isChecked && <Check size={13} strokeWidth={3} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openSingleOrderReturn(order, item)}
                                  className="rounded-lg border border-emerald-300 bg-emerald-50/80 px-2.5 sm:px-3 py-1 text-xs font-bold text-[#083028] transition hover:bg-emerald-100 active:scale-95 whitespace-nowrap cursor-pointer"
                                >
                                  Return Order
                                </button>
                              </>
                            ) : meta.isPreDispatchCancellable && idx === 0 ? (
                              <button
                                type="button"
                                onClick={() => openSingleOrderReturn(order)}
                                className="rounded-lg border border-red-300 bg-red-50/80 px-2.5 sm:px-3 py-1 text-xs font-bold text-red-700 transition hover:bg-red-100 active:scale-95 whitespace-nowrap cursor-pointer"
                              >
                                Cancel Order
                              </button>
                            ) : meta.currentReturnStatus !== 'none' ? (
                              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-900">
                                {meta.currentReturnStatus}
                              </span>
                            ) : order.status === 'Delivered' ? (
                              <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-500">
                                {!meta.isReturnActive ? 'Non-Returnable' : 'Window Closed'}
                              </span>
                            ) : (
                              <span
                                className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                                  STATUS_BADGE_MAP[order.status] || 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {order.status}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Expanded Tracking, Totals & Cancel / Return Action */}
                  {isExpanded && (
                    <div className="space-y-4 border-t border-gray-200 bg-[#FAF8F3]/60 p-3.5 sm:p-5">
                      <OrderTotals order={order} />
                      <OrderFulfillmentProgress order={order} />
                      <OrderShipmentTracking order={order} />

                      {meta.isDeliveredReturnable && (
                        <div className="flex flex-col gap-2 border-t border-gray-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs text-gray-600">
                            Need to return this order or upload damaged product photos?
                          </p>
                          <button
                            type="button"
                            onClick={() => openSingleOrderReturn(order)}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-1.5 text-xs font-bold text-[#083028] hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <RotateCcw size={14} />
                            <span>Return Order</span>
                          </button>
                        </div>
                      )}

                      {meta.isPreDispatchCancellable && (
                        <div className="flex flex-col gap-2 border-t border-gray-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs text-gray-600">
                            Placed by mistake? You can cancel this order before dispatch.
                          </p>
                          <button
                            type="button"
                            onClick={() => openSingleOrderReturn(order)}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50/80 px-4 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 transition cursor-pointer"
                          >
                            <X size={14} />
                            <span>Cancel Order</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Dynamic Pagination (5 Orders Per Page — Mobile, Tablet & Desktop) */}
            {filteredOrders.length > ORDERS_PER_PAGE && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-2xs">
                <p className="text-xs text-gray-600 font-medium">
                  Showing <strong className="text-gray-900">{pageStart}–{pageEnd}</strong> of{' '}
                  <strong className="text-gray-900">{filteredOrders.length}</strong> orders
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={14} />
                    <span>Prev</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => handlePageChange(pg)}
                        className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition ${
                          currentPage === pg
                            ? 'bg-[#083028] text-white shadow-2xs'
                            : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {pg}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Fixed / Sticky Compact Multi-Order Return Bar — Only shown when at least 1 checkbox is selected */}
      {selectedCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200 bg-white/95 backdrop-blur-xs px-2.5 py-1.5 shadow-[0_-4px_14px_rgba(0,0,0,0.06)] lg:sticky lg:bottom-0 lg:z-20 sm:rounded-b-3xl sm:px-4 sm:py-2">
          <button
            type="button"
            onClick={openSelectedItemsReturn}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#083028] hover:bg-[#051e19] px-3 py-2 text-center text-white shadow-xs transition-all cursor-pointer active:scale-[0.99]"
          >
            <span className="text-xs sm:text-sm font-bold leading-none">
              Request Return for Selected Items ({selectedCount})
            </span>
            <span className="hidden min-[380px]:inline text-[10px] sm:text-xs font-medium text-white/90 leading-none">
              (चुने हुए आइटम्स रिटर्न करें)
            </span>
          </button>
        </div>
      )}

      {/* Invoice Download Modal */}
      {invoiceOrder && (
        <OrderInvoiceModal
          order={invoiceOrder}
          isOpen={Boolean(invoiceOrder)}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {/* Select Return Reason + Photo Upload Modal (Screenshot UI) */}
      <ReturnReasonModal
        isOpen={isReturnModalOpen}
        onClose={() => {
          clearReturnModalDraft();
          setIsReturnModalOpen(false);
        }}
        targets={returnModalTargets}
        onSubmitted={handleReturnSubmitted}
      />
    </div>
  );
}
