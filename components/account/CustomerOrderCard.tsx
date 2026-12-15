'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  Ban, ExternalLink, Loader2, MapPin, Package, Truck, X, FileText,
  CheckCircle2, RotateCcw, Clock, XCircle, AlertCircle
} from 'lucide-react';
import OrderInvoiceModal from '@/components/invoice/OrderInvoiceModal';
import { useShippingSettings } from '@/context/ShippingSettingsContext';
import { resolveZoneByPincode } from '@/lib/zoneShipping';
import {
  canCustomerCancelOrder,
  type Order,
  type OrderItem,
  type OrderStatus,
  type RefundStatus,
} from '@/lib/orders';

interface CancellationUpdate {
  status: 'Cancelled';
  cancelledAt: string;
  cancellationReason: string;
  refundStatus: RefundStatus;
  refundId?: string;
  refundedAt?: string;
}

interface CustomerOrderCardProps {
  order: Order;
  onCancelled: (orderId: string, update: CancellationUpdate) => void;
}

const CANCELLATION_REASONS = [
  'Ordered by mistake',
  'Need to change the delivery address',
  'Found another product',
  'Delivery is taking too long',
  'Payment or pricing issue',
  'Other',
] as const;

type MilestoneTimestampKey =
  | 'createdAt'
  | 'confirmedAt'
  | 'packedAt'
  | 'shippedAt'
  | 'outForDeliveryAt'
  | 'deliveredAt';

interface FulfillmentStep {
  label: string;
  timestampKey: MilestoneTimestampKey;
}

const FULFILLMENT_STEPS: FulfillmentStep[] = [
  { label: 'Order placed', timestampKey: 'createdAt' },
  { label: 'Confirmed', timestampKey: 'confirmedAt' },
  { label: 'Packed', timestampKey: 'packedAt' },
  { label: 'Shipped', timestampKey: 'shippedAt' },
  { label: 'Out for delivery', timestampKey: 'outForDeliveryAt' },
  { label: 'Delivered', timestampKey: 'deliveredAt' },
];

const STATUS_STEP_INDEX: Record<OrderStatus, number> = {
  Pending: 0,
  Confirmed: 1,
  Processing: 1,
  Packed: 2,
  Shipped: 3,
  'Out for Delivery': 4,
  Delivered: 5,
  Cancelled: 0,
};

const STATUS_STYLES: Record<OrderStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-sky-100 text-sky-800',
  Processing: 'bg-sky-100 text-sky-800',
  Packed: 'bg-violet-100 text-violet-800',
  Shipped: 'bg-blue-100 text-blue-800',
  'Out for Delivery': 'bg-orange-100 text-orange-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-red-100 text-red-800',
};

function displayStatus(status: OrderStatus): string {
  return status === 'Processing' ? 'Confirmed' : status;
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

function formatMilestoneDate(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatItemPrice(item: OrderItem): string | null {
  if (typeof item.numericPrice === 'number') return formatCurrency(item.numericPrice);
  if (typeof item.price === 'number') return formatCurrency(item.price);
  if (typeof item.price !== 'string' || !item.price.trim()) return null;
  return item.price.includes('₹') ? item.price : `₹${item.price}`;
}

function milestoneText(order: Order, step: FulfillmentStep, stepIndex: number): string {
  const timestamp = order[step.timestampKey];
  if (timestamp) return formatMilestoneDate(timestamp);

  const currentStepIndex = STATUS_STEP_INDEX[order.status];
  if (stepIndex < currentStepIndex) return 'Completed';
  if (stepIndex === currentStepIndex && order.updatedAt) {
    return formatMilestoneDate(order.updatedAt);
  }
  return 'Awaiting update';
}

function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <div className="divide-y divide-gray-100">
      {items.map((item, index) => {
        const price = formatItemPrice(item);
        return (
          <div key={`${item.id || item.name}-${index}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-[#FAF8F3]">
              {item.image ? (
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              ) : (
                <Package className="absolute inset-0 m-auto text-[#C9972B]" size={24} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-gray-900">{item.name}</p>
              <p className="mt-0.5 text-xs text-gray-500">Quantity {item.quantity}</p>
            </div>
            {price && <span className="text-sm font-bold text-gray-900">{price}</span>}
          </div>
        );
      })}
    </div>
  );
}

export function OrderTotals({ order }: { order: Order }) {
  return (
    <div className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50/70 px-4 py-3 text-xs">
      <div className="flex justify-between gap-4 text-gray-600">
        <span>Subtotal</span>
        <span className="font-bold text-gray-900">{formatCurrency(order.subtotal)}</span>
      </div>
      {order.discount > 0 && (
        <div className="flex justify-between gap-4 text-emerald-700">
          <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
          <span className="font-bold">−{formatCurrency(order.discount)}</span>
        </div>
      )}
      <div className="flex justify-between gap-4 text-gray-600">
        <div>
          <span>Delivery charge (ट्रांसपोर्ट चार्ज)</span>
          {order.shipping > 0 && (
            <p className="text-[9.5px] text-amber-800 font-medium mt-0.5">
              Advance transport charge is non-refundable (नॉन-रिफंडेबल)
            </p>
          )}
        </div>
        <span className={`font-bold ${order.shipping === 0 ? 'text-emerald-700' : 'text-gray-900'}`}>
          {order.shipping === 0 ? 'FREE' : formatCurrency(order.shipping)}
        </span>
      </div>
      <div className="flex justify-between gap-4 border-t border-gray-200 pt-2 text-sm font-black text-gray-900">
        <span>Final payable</span>
        <span className="text-[#083028]">{formatCurrency(order.total)}</span>
      </div>
    </div>
  );
}

export function OrderFulfillmentProgress({ order }: { order: Order }) {
  if (order.status === 'Cancelled') {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
        <p className="text-xs font-black uppercase tracking-wider text-red-700">Order cancelled</p>
        <p className="mt-1 text-xs text-red-600">
          {order.cancelledAt ? formatMilestoneDate(order.cancelledAt) : 'Contact support if you need assistance.'}
        </p>
        {order.cancellationReason && (
          <p className="mt-1 text-xs text-red-600">Reason: {order.cancellationReason}</p>
        )}
        {order.shipping > 0 && (
          <p className="mt-1.5 text-[11px] text-amber-900 bg-amber-100/60 p-2 rounded-lg border border-amber-200">
            ⚠️ Advance transport charge ({formatCurrency(order.shipping)}) is non-refundable. / नोट: एडवांस ट्रांसपोर्ट चार्ज नॉन-रिफंडेबल (वापस नहीं होगा) है।
          </p>
        )}
        {order.refundStatus === 'processed' && (
          <p className="mt-2 text-xs font-bold text-emerald-700">Refund processed successfully.</p>
        )}
        {order.refundStatus === 'pending' && (
          <p className="mt-2 text-xs font-bold text-amber-700">Your refund is being processed.</p>
        )}
        {order.refundStatus === 'failed' && (
          <p className="mt-2 text-xs font-bold text-red-700">
            Automatic refund needs support review. Please contact us with this order ID.
          </p>
        )}
      </div>
    );
  }

  const currentStepIndex = STATUS_STEP_INDEX[order.status];
  return (
    <div className="rounded-2xl border border-[#E8DFC8] bg-[#FFFCF5] p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-black uppercase tracking-wider text-[#8A6414]">
          Fulfillment progress
        </p>
        <span className="rounded-full bg-[#C9972B]/15 px-2.5 py-1 text-[10px] font-black uppercase text-[#76520A]">
          {displayStatus(order.status)}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[680px] grid-cols-6">
          {FULFILLMENT_STEPS.map((step, index) => {
            const reached = index <= currentStepIndex;
            const connectorReached = index < currentStepIndex;
            return (
              <div key={step.label} className="relative pr-2 last:pr-0">
                {index < FULFILLMENT_STEPS.length - 1 && (
                  <span
                    className={`absolute left-3 top-2 h-0.5 w-full ${
                      connectorReached ? 'bg-[#D7A83B]' : 'bg-gray-200'
                    }`}
                  />
                )}
                <span
                  className={`relative z-10 block h-4 w-4 rounded-full border-2 ${
                    reached
                      ? 'border-[#D7A83B] bg-[#F6CE6C]'
                      : 'border-gray-300 bg-white'
                  }`}
                />
                <p className={`mt-2 text-[11px] font-bold ${reached ? 'text-gray-900' : 'text-gray-400'}`}>
                  {step.label}
                </p>
                <p className="mt-0.5 pr-2 text-[9px] leading-3 text-gray-500">
                  {milestoneText(order, step, index)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TrackingDetail({ label, value }: { label: string; value?: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="mt-1 break-words text-xs font-bold text-gray-800">
        {value || 'Pending assignment'}
      </p>
    </div>
  );
}

export function OrderShipmentTracking({ order }: { order: Order }) {
  const hasLiveTracking = Boolean(
    order.shiprocketShipmentId || order.awbNumber || order.trackingUrl
  );

  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-[#8A6414]">
            Shipment tracking
          </p>
          <div className="mt-1 flex items-center gap-2">
            <Truck size={18} className="text-[#083028]" />
            <p className="text-base font-black text-gray-900">
              {order.deliveryPartnerName || order.courierName || (order.dispatchType === 'internal' ? 'In-House Rider Delivery' : 'Courier Dispatch')}
            </p>
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${
            hasLiveTracking
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-amber-100 text-amber-700'
          }`}
        >
          {hasLiveTracking ? 'Live' : 'Awaiting shipment'}
        </span>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#E8DFC8] bg-[#FFFCF5] px-3 py-3">
        <div className="flex items-start gap-2">
          <MapPin size={17} className="mt-0.5 shrink-0 text-[#C9972B]" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Current location</p>
            <p className="mt-0.5 text-xs font-bold text-gray-800">
              {order.currentLocation || 'Awaiting carrier scan'}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#C9972B]/15 px-2 py-1 text-[10px] font-black uppercase text-[#76520A]">
          {order.trackingStatus || 'New'}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <TrackingDetail label="Shiprocket Order ID" value={order.shiprocketOrderId} />
        <TrackingDetail label="Shipment ID" value={order.shiprocketShipmentId} />
        <TrackingDetail label="Courier" value={order.courierName} />
        <TrackingDetail label="AWB Number" value={order.awbNumber} />
      </div>

      {order.trackingUrl && (
        <a
          href={order.trackingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#083028] hover:underline"
        >
          Open live tracking <ExternalLink size={13} />
        </a>
      )}
    </div>
  );
}

export function CustomerOrderCard({ order, onCancelled }: CustomerOrderCardProps) {
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [showCancellation, setShowCancellation] = useState(false);
  const [cancelMessage, setCancelMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellationError, setCancellationError] = useState<string | null>(null);
  const cancellable = canCustomerCancelOrder(order.status);

  // Return window and return request state
  const { zoneSettings } = useShippingSettings();
  const matchedZone = resolveZoneByPincode(order.shippingAddress?.pincode || '', zoneSettings);
  const returnWindowDays = matchedZone?.returnWindowDays ?? 0;
  const isReturnActive = matchedZone?.isReturnEnabled !== false && returnWindowDays > 0;

  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnMessage, setReturnMessage] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [currentReturnStatus, setCurrentReturnStatus] = useState<string>(order.returnStatus || 'none');
  const [currentReturnReason, setCurrentReturnReason] = useState<string>(order.returnReason || '');

  const deliveredDateStr = order.deliveredAt || order.updatedAt || order.createdAt;
  const daysSinceDelivery = (Date.now() - new Date(deliveredDateStr).getTime()) / (1000 * 60 * 60 * 24);
  const isWithinReturnWindow = isReturnActive && daysSinceDelivery <= returnWindowDays;
  const returnCloseDate = new Date(new Date(deliveredDateStr).getTime() + returnWindowDays * 24 * 60 * 60 * 1000);

  const submitCancellation = async () => {
    const selectedReason = cancelMessage.trim();
    if (selectedReason.length < 3) {
      setCancellationError('Please write a reason for cancelling (at least 3 characters) / कृपया कैंसिल करने का कारण लिखें।');
      return;
    }

    setSubmitting(true);
    setCancellationError(null);
    try {
      const token = localStorage.getItem('ar_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason: selectedReason }),
      });
      const data = (await response.json()) as Record<string, unknown>;
      if (!response.ok || data.success !== true) {
        throw new Error(
          typeof data.error === 'string' ? data.error : 'Unable to cancel this order.'
        );
      }

      onCancelled(order.id, {
        status: 'Cancelled',
        cancelledAt:
          typeof data.cancelledAt === 'string' ? data.cancelledAt : new Date().toISOString(),
        cancellationReason: selectedReason,
        refundStatus:
          data.refundStatus === 'pending' ||
          data.refundStatus === 'processed' ||
          data.refundStatus === 'failed'
            ? data.refundStatus
            : 'not_required',
        refundId: typeof data.refundId === 'string' ? data.refundId : undefined,
        refundedAt: typeof data.refundedAt === 'string' ? data.refundedAt : undefined,
      });
      setShowCancellation(false);
    } catch (error) {
      setCancellationError(
        error instanceof Error ? error.message : 'Unable to cancel this order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitReturnRequest = async () => {
    const text = returnMessage.trim();
    if (text.length < 3) {
      setReturnError('Please enter a return reason (at least 3 characters) / कृपया वापसी का कारण लिखें।');
      return;
    }

    setSubmittingReturn(true);
    setReturnError(null);
    try {
      const token = localStorage.getItem('ar_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/return`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason: text }),
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        throw new Error(data.error || 'Failed to submit return request.');
      }

      setCurrentReturnStatus('requested');
      setCurrentReturnReason(text);
      setShowReturnModal(false);
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : 'Failed to submit return request.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 bg-[#FAF8F3]/70 px-4 py-4 sm:px-5">
        <div>
          <p className="font-mono text-xs font-black text-[#8A6414]">{order.id}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-black text-gray-900">{displayStatus(order.status)}</h3>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${STATUS_STYLES[order.status]}`}>
              {displayStatus(order.status)}
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-500">Placed {formatDate(order.createdAt)}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-black text-[#083028]">{formatCurrency(order.total)}</p>
          <p className="mt-1 text-[10px] font-bold uppercase text-gray-400">
            {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <OrderItems items={order.items} />
        <OrderTotals order={order} />
        <OrderFulfillmentProgress order={order} />

        {/* Customer Tax Invoice Download Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gradient-to-r from-emerald-50/70 via-white to-amber-50/40 rounded-xl border border-emerald-200/70">
          <div>
            <p className="text-xs font-black text-emerald-950">
              Tax Invoice / बिल (Single-Page PDF)
            </p>
            <p className="text-[11px] text-gray-500">
              Download or print the official wholesale tax bill for this order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInvoiceModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 shrink-0"
          >
            <FileText size={14} className="text-[#C9972B]" />
            <span>Download Invoice / बिल</span>
          </button>
        </div>

        {/* ── Return Window Touchpoint for Delivered Orders (Image 2) ── */}
        {order.status === 'Delivered' && (
          <div className="border-t border-gray-100 pt-3">
            {currentReturnStatus === 'requested' ? (
              <div className="flex items-center gap-3 p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-amber-950">
                <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shrink-0">
                  <RotateCcw size={16} />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-amber-900">
                    Return Requested / वापसी का अनुरोध दर्ज है
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Reason: &quot;{currentReturnReason}&quot;
                  </p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    Our team is reviewing your return request and will organize pickup shortly.
                  </p>
                </div>
              </div>
            ) : isReturnActive ? (
              isWithinReturnWindow ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-emerald-50 rounded-2xl border border-emerald-300 shadow-xs">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950">
                      <Clock size={15} className="text-emerald-700 shrink-0" />
                      <span>
                        Return Available Till: {returnWindowDays} Days ({formatMilestoneDate(returnCloseDate.toISOString())}) (केवल {returnWindowDays} दिन तक रिटर्न उपलब्ध है)
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      Order delivery ke baad {returnWindowDays} din ke andar return kar sakte hain.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnError(null);
                      setShowReturnModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition shadow-xs cursor-pointer active:scale-95 shrink-0"
                  >
                    <RotateCcw size={14} />
                    <span>Return Order / वापस करें</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-500 flex items-center gap-2">
                  <Clock size={14} className="text-gray-400 shrink-0" />
                  <span>Return window closed ({returnWindowDays}-day limit passed / रिटर्न अवधि समाप्त हो चुकी है)</span>
                </div>
              )
            ) : (
              <div className="p-3.5 bg-red-50 rounded-2xl border border-red-200 text-xs text-red-900 flex items-center gap-2.5">
                <XCircle size={18} className="text-red-600 shrink-0" />
                <div>
                  <p className="font-black text-red-950">Return Not Available for this Zone / इस क्षेत्र में वापसी उपलब्ध नहीं है</p>
                  <p className="text-[11px] text-red-700">Orders in this zone/pincode are non-returnable.</p>
                </div>
              </div>
            )}
          </div>
        )}

        {cancellable && !showCancellation && (
          <div className="flex flex-col gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-gray-500">Need to stop this order before it is packed?</p>
            <button
              type="button"
              onClick={() => {
                setCancellationError(null);
                setShowCancellation(true);
              }}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
            >
              <Ban size={15} />
              Cancel order
            </button>
          </div>
        )}

        {cancellable && showCancellation && (
          <section className="rounded-2xl border border-red-200 bg-red-50/60 p-4" aria-label="Cancel order">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-gray-900">Cancel this order?</h4>
                <p className="mt-1 text-xs leading-5 text-gray-600">
                  This cannot be undone.
                  {order.paymentMethod === 'online' && order.paymentStatus === 'paid'
                    ? ' A full refund will be submitted to your original payment method.'
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCancellation(false)}
                disabled={submitting}
                aria-label="Close cancellation form"
                className="rounded-full p-1.5 text-gray-500 transition-colors hover:bg-white hover:text-gray-900 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <label htmlFor={`cancel-reason-${order.id}`} className="mt-4 block text-xs font-bold text-gray-800">
              Reason for cancellation / कैंसिल करने का कारण <span className="text-red-500">*</span>
            </label>
            <textarea
              id={`cancel-reason-${order.id}`}
              value={cancelMessage}
              onChange={(event) => {
                setCancelMessage(event.target.value.slice(0, 300));
                setCancellationError(null);
              }}
              disabled={submitting}
              rows={3}
              maxLength={300}
              placeholder="Tell us why you want to cancel this order / कृपया ऑर्डर कैंसिल करने का कारण यहाँ लिखें..."
              className="mt-1.5 w-full resize-none rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 disabled:opacity-60"
            />
            <p className="mt-1 text-[11px] text-gray-400 text-right">
              {cancelMessage.length}/300 characters
            </p>

            {cancellationError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-red-700">{cancellationError}</p>
            )}

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowCancellation(false)}
                disabled={submitting}
                className="min-h-10 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                Keep order
              </button>
              <button
                type="button"
                onClick={submitCancellation}
                disabled={submitting}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && <Loader2 size={15} className="animate-spin" />}
                {submitting ? 'Cancelling…' : 'Confirm cancellation'}
              </button>
            </div>
          </section>
        )}
      </div>
      {/* Official Tax Invoice Modal */}
      {invoiceModalOpen && (
        <OrderInvoiceModal
          order={order}
          isOpen={invoiceModalOpen}
          onClose={() => setInvoiceModalOpen(false)}
        />
      )}

      {/* ── Return Order Request Modal (Image 2 & 4) ── */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <RotateCcw size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900">Return Order / वापस करें</h3>
                  <p className="text-[11px] text-gray-500 font-mono">Order #{order.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReturnModal(false)}
                disabled={submittingReturn}
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200 text-xs text-amber-900">
              <p className="font-bold">Return Window Policy: {returnWindowDays} Days</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Return window valid till {formatMilestoneDate(returnCloseDate.toISOString())}.
              </p>
            </div>

            <div>
              <label htmlFor={`return-reason-${order.id}`} className="block text-xs font-bold text-gray-800 mb-1.5">
                Why are you returning this product? / वापसी का कारण लिखें <span className="text-red-500">*</span>
              </label>
              <textarea
                id={`return-reason-${order.id}`}
                value={returnMessage}
                onChange={(e) => {
                  setReturnMessage(e.target.value.slice(0, 400));
                  setReturnError(null);
                }}
                disabled={submittingReturn}
                rows={3}
                maxLength={400}
                placeholder="Please describe why you are returning this product (size issue, defect, wrong item, etc.)..."
                className="w-full resize-none rounded-xl border border-gray-300 p-3 text-sm text-gray-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
              <p className="mt-1 text-[11px] text-gray-400 text-right">
                {returnMessage.length}/400 characters
              </p>
            </div>

            {returnError && (
              <p className="text-xs font-semibold text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200">
                {returnError}
              </p>
            )}

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowReturnModal(false)}
                disabled={submittingReturn}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReturnRequest}
                disabled={submittingReturn}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-black shadow-md disabled:opacity-50 cursor-pointer"
              >
                {submittingReturn && <Loader2 size={14} className="animate-spin" />}
                <span>Submit Return Request / रिक्वेस्ट भेजें</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
