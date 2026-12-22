'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronDown,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  Truck,
  ExternalLink,
  Save,
  Printer,
  FileText,
  XCircle,
  Ban,
  RotateCcw,
} from 'lucide-react';
import ShippingLabelModal from '@/components/admin/ShippingLabelModal';
import OrderInvoiceModal from '@/components/invoice/OrderInvoiceModal';
import AdminOrderCancelModal from '@/components/admin/AdminOrderCancelModal';
import {
  OrderFulfillmentProgress,
  OrderShipmentTracking,
} from '@/components/account/CustomerOrderCard';
import { useToast } from '@/context/ToastContext';
import type { Order, OrderItem, OrderStatus } from '@/lib/orders';

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const STATUS_STYLES: Record<OrderStatus, string> = {
  Pending: 'border-orange-200 bg-orange-100 text-orange-700',
  Confirmed: 'border-sky-200 bg-sky-100 text-sky-700',
  Processing: 'border-amber-200 bg-amber-100 text-amber-700',
  Packed: 'border-violet-200 bg-violet-100 text-violet-700',
  Shipped: 'border-blue-200 bg-blue-100 text-blue-700',
  'Out for Delivery': 'border-cyan-200 bg-cyan-100 text-cyan-700',
  Delivered: 'border-green-200 bg-green-100 text-green-700',
  Cancelled: 'border-red-200 bg-red-100 text-red-700',
};

const STATUS_DOT: Record<OrderStatus, string> = {
  Pending: 'bg-orange-500',
  Confirmed: 'bg-sky-500',
  Processing: 'bg-amber-500',
  Packed: 'bg-violet-500',
  Shipped: 'bg-blue-500',
  'Out for Delivery': 'bg-cyan-500',
  Delivered: 'bg-green-500',
  Cancelled: 'bg-red-500',
};

const PAYMENT_STATUS_STYLES: Record<Order['paymentStatus'], string> = {
  pending: 'bg-amber-100 text-amber-700',
  paid: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
};

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function itemUnitPrice(item: OrderItem): number | null {
  if (typeof item.numericPrice === 'number') return item.numericPrice;
  if (typeof item.price === 'number') return item.price;

  const parsed = Number(item.price.replace(/[^0-9.-]+/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatItemPrice(item: OrderItem): string {
  const price = itemUnitPrice(item);
  if (price !== null) return formatCurrency(price);
  return String(item.price || 'Price unavailable');
}

function applyOptimisticStatus(order: Order, status: OrderStatus): Order {
  const now = new Date().toISOString();
  const updatedOrder: Order = { ...order, status, updatedAt: now };

  if (status === 'Confirmed' || status === 'Processing') updatedOrder.confirmedAt = now;
  if (status === 'Packed') updatedOrder.packedAt = now;
  if (status === 'Shipped') updatedOrder.shippedAt = now;
  if (status === 'Out for Delivery') updatedOrder.outForDeliveryAt = now;
  if (status === 'Delivered') updatedOrder.deliveredAt = now;
  if (status === 'Cancelled') updatedOrder.cancelledAt = now;

  return updatedOrder;
}

function ReturnEvidenceBlock({
  order,
  tone,
}: {
  order: Order;
  tone: 'red' | 'amber';
}) {
  const headingClass = tone === 'red' ? 'text-red-800' : 'text-amber-900';
  const borderClass = tone === 'red' ? 'border-red-200' : 'border-amber-300';
  const dividerClass = tone === 'red' ? 'border-red-100' : 'border-amber-100';
  const chipClass =
    tone === 'red'
      ? 'border-red-200 bg-red-50 text-red-900'
      : 'border-amber-200 bg-amber-50 text-amber-800';
  const reasonText =
    tone === 'red'
      ? order.cancellationReason || 'No specific reason provided by customer.'
      : order.returnReason || 'No return message provided.';

  return (
    <div className={`mt-2 rounded-xl bg-white/95 border ${borderClass} p-3 shadow-xs space-y-2.5`}>
      <div>
        <p className={`text-[11px] font-black uppercase tracking-wider ${headingClass}`}>
          Why Customer is Returning:
        </p>
        <p className="mt-1 text-sm font-bold text-gray-950 whitespace-pre-wrap">
          {reasonText}
        </p>
        {order.returnComments && (
          <p className={`mt-1 text-xs text-gray-700 whitespace-pre-wrap rounded-lg border px-2.5 py-1.5 ${chipClass}`}>
            <strong>Customer Comments:</strong> {order.returnComments}
          </p>
        )}
      </div>

      {order.returnItems && order.returnItems.length > 0 && (
        <div className={`border-t ${dividerClass} pt-2`}>
          <p className={`text-[11px] font-black uppercase tracking-wider ${headingClass} mb-1.5`}>
            Items Selected for Return ({order.returnItems.length}):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {order.returnItems.map((retItem, rIdx) => (
              <span
                key={`${retItem.id || retItem.name}-${rIdx}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold text-gray-900 ${chipClass}`}
              >
                <span>{retItem.name}</span>
                <span className="text-[11px] font-bold">× {retItem.quantity}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {order.returnImages && order.returnImages.length > 0 && (
        <div className={`border-t ${dividerClass} pt-2.5`}>
          <p className={`text-[11px] font-black uppercase tracking-wider ${headingClass} mb-2`}>
            Uploaded Product / Damage Photos ({order.returnImages.length}):
          </p>
          <div className="flex flex-wrap gap-2.5">
            {order.returnImages.map((imgUrl, idx) => {
              const isPdf = /\.pdf($|\?)/i.test(imgUrl);
              return (
                <a
                  key={`${imgUrl}-${idx}`}
                  href={imgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group relative h-20 w-20 overflow-hidden rounded-xl border-2 bg-gray-50 shadow-2xs transition hover:border-[#083028] ${borderClass}`}
                  title="Click to view full file"
                >
                  {isPdf ? (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-red-50 text-red-700 p-1">
                      <FileText size={22} />
                      <span className="mt-1 text-[10px] font-bold">Open PDF</span>
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imgUrl}
                      alt={`Customer uploaded proof ${idx + 1}`}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1 text-[9px] font-bold text-white">
                    <ExternalLink size={10} />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const normalized = ALL_STATUSES.includes(status) ? status : 'Pending';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${STATUS_STYLES[normalized]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[normalized]}`} />
      {normalized}
    </span>
  );
}

function DetailCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4">
      <div className="flex items-center gap-2 text-[#8A6414]">
        {icon}
        <h3 className="text-[11px] font-black uppercase tracking-wider">{title}</h3>
      </div>
      <div className="mt-3 space-y-1 text-xs text-gray-600">{children}</div>
    </section>
  );
}

function OrderedProducts({ order }: { order: Order }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200">
      <div className="border-b border-gray-100 bg-gray-50/70 px-4 py-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-[#8A6414]">
          Ordered products
        </h3>
      </div>

      <div className="divide-y divide-gray-100 px-4">
        {order.items.length === 0 ? (
          <p className="py-5 text-sm text-gray-500">No product information is available.</p>
        ) : (
          order.items.map((item, index) => {
            const unitPrice = itemUnitPrice(item);
            const lineTotal = unitPrice === null ? null : unitPrice * item.quantity;

            return (
              <div
                key={`${item.id || item.name}-${index}`}
                className="flex items-center gap-3 py-4"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-[#FAF8F3]">
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <Package className="absolute inset-0 m-auto text-[#C9972B]" size={25} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-gray-900">{item.name}</p>
                  {item.category && <p className="mt-0.5 text-xs text-gray-400">{item.category}</p>}
                  <p className="mt-1 text-xs text-gray-500">
                    Quantity {item.quantity} × {formatItemPrice(item)}
                  </p>
                </div>

                <p className="shrink-0 text-sm font-black text-gray-900">
                  {lineTotal === null ? formatItemPrice(item) : formatCurrency(lineTotal)}
                </p>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2 border-t border-gray-200 bg-[#FAF8F3]/50 px-4 py-4 text-xs">
        <div className="flex justify-between gap-4 text-gray-600">
          <span>Subtotal</span>
          <span className="font-bold text-gray-800">{formatCurrency(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between gap-4 text-emerald-700">
            <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
            <span className="font-bold">−{formatCurrency(order.discount)}</span>
          </div>
        )}
        <div className="flex justify-between gap-4 text-gray-600">
          <span>Delivery charge</span>
          <span className="font-bold text-gray-800">
            {order.shipping === 0 ? 'Free' : formatCurrency(order.shipping)}
          </span>
        </div>
        <div className="flex justify-between gap-4 border-t border-gray-200 pt-2 text-sm font-black text-gray-900">
          <span>Final payable</span>
          <span>{formatCurrency(order.total)}</span>
        </div>
      </div>
    </section>
  );
}

function AdminOrderCard({
  order,
  expanded,
  updating,
  onToggle,
  onStatusChange,
  onOpenShippingLabel,
  onOpenInvoice,
  onOpenCancelModal,
}: {
  order: Order;
  expanded: boolean;
  updating: boolean;
  onToggle: () => void;
  onStatusChange: (orderId: string, status: OrderStatus) => Promise<void>;
  onOpenShippingLabel: (order: Order) => void;
  onOpenInvoice: (order: Order) => void;
  onOpenCancelModal: (order: Order) => void;
}) {
  const address = order.shippingAddress;
  const paymentLabel = order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment (Razorpay)';

  return (
    <article className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${expanded ? 'border-[#C9972B]/60' : 'border-gray-200 hover:border-[#C9972B]/40'}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="group flex w-full items-start justify-between gap-4 px-4 py-4 text-left sm:items-center sm:px-6 sm:py-5"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-black text-[#9A6B0A]">{order.id}</p>
            {order.deliveryZoneName && (
              <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                📍 {order.deliveryZoneName}
              </span>
            )}
            <span
              className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${
                order.dispatchType === 'external'
                  ? 'bg-blue-50 text-blue-800 border border-blue-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              🚚 {order.deliveryPartnerName || order.courierName || 'In-House Rider'}
            </span>
          </div>
          <p className="mt-1 truncate text-base font-black text-gray-900 sm:text-lg">{order.userName}</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {formatDateTime(order.createdAt)} • {address.city || 'No City'}{address.pincode ? ` (${address.pincode})` : ''}
          </p>
          {order.status === 'Cancelled' && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-xl max-w-xl">
              <Ban size={13} className="shrink-0 text-red-600" />
              <span className="truncate">
                {order.returnStatus && order.returnStatus !== 'none'
                  ? 'Returned / Cancelled'
                  : 'Cancelled'}
                : {order.cancellationReason || 'No reason specified'}
                {order.returnImages && order.returnImages.length > 0
                  ? ` • 📷 ${order.returnImages.length} file${order.returnImages.length === 1 ? '' : 's'}`
                  : ''}
              </span>
            </div>
          )}
          {order.returnStatus === 'requested' && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl max-w-xl">
              <RotateCcw size={13} className="shrink-0 text-amber-600" />
              <span className="truncate">
                Return Requested: {order.returnReason || 'Customer requested return'}
                {order.returnImages && order.returnImages.length > 0
                  ? ` • 📷 ${order.returnImages.length} file${order.returnImages.length === 1 ? '' : 's'}`
                  : ''}
              </span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-black text-[#083028] sm:inline">
              {formatCurrency(order.total)}
            </span>
            <StatusBadge status={order.status} />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8A6414]">
            {expanded ? 'Hide details' : 'View details'}
            <ChevronDown
              size={15}
              className={`transition-transform ${expanded ? 'rotate-180' : 'group-hover:translate-y-0.5'}`}
            />
          </span>
        </div>
      </button>

      {expanded && (
        <div className="space-y-5 border-t border-gray-100 px-4 py-5 sm:px-6">
          {/* Header Action Bar: Generate & Print Shipping Label */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-emerald-50/80 via-white to-amber-50/60 rounded-2xl border border-emerald-200/80 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                <Printer size={16} />
              </div>
              <div>
                <p className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                  Order Dispatch &amp; Label System
                </p>
                <p className="text-[11px] text-gray-500">
                  Generate local hand-to-hand ticket or automated 3rd-party carrier AWB slip.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenInvoice(order)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#083028] border border-emerald-300 rounded-xl text-xs font-black shadow-xs transition hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <FileText size={14} className="text-emerald-700" />
                <span>Download Tax Invoice</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenShippingLabel(order)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-black shadow-md transition hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Printer size={14} className="text-[#C9972B]" />
                <span>Generate &amp; Print Shipping Label</span>
              </button>
              {order.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => onOpenCancelModal(order)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black shadow-md transition hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <XCircle size={15} />
                  <span>Cancel Order</span>
                </button>
              )}
            </div>
          </div>

          {/* Cancellation / Return Info Banner */}
          {order.status === 'Cancelled' && (
            <div className="rounded-2xl border-2 border-red-300 bg-red-50/80 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 font-bold shadow-sm">
                  <Ban size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-red-950 uppercase tracking-wide">
                      {order.returnStatus && order.returnStatus !== 'none'
                        ? 'Order Returned / Cancelled'
                        : 'Order Cancelled'}
                    </h4>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
                      By {order.cancelledBy || 'Customer'}
                    </span>
                  </div>
                  <ReturnEvidenceBlock order={order} tone="red" />
                  {order.paymentMethod === 'online' && order.paymentStatus === 'paid' && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-bold text-gray-700">Online Refund Status:</span>
                      <span className="font-black text-amber-700 uppercase bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                        {(order.refundStatus || 'pending').replace('_', ' ')}
                      </span>
                      {order.refundId && (
                        <span className="text-gray-500 font-mono text-[11px]">Refund ID: {order.refundId}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Customer Return Request Banner */}
          {(order.returnStatus === 'requested' || order.returnReason) && (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/90 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 font-bold shadow-sm">
                  <RotateCcw size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                      <span>Customer Return Request</span>
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                        Status: {order.returnStatus || 'requested'}
                      </span>
                      {order.returnRequestedAt && (
                        <span className="text-[11px] text-amber-800 font-medium">
                          {formatDateTime(order.returnRequestedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ReturnEvidenceBlock order={order} tone="amber" />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <p className="text-xs text-amber-900 font-medium">
                      Review customer reason and proceed with pickup or return processing.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <DetailCard icon={<Mail size={16} />} title="Customer">
              <p className="font-bold text-gray-900">{address.fullName || order.userName}</p>
              <p className="break-all">{order.userEmail}</p>
              <p className="flex items-center gap-1.5">
                <Phone size={12} /> {address.phone || 'Phone not provided'}
              </p>
            </DetailCard>

            <DetailCard icon={<CreditCard size={16} />} title="Payment">
              <p className="font-bold text-gray-900">{paymentLabel}</p>
              <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-black uppercase ${PAYMENT_STATUS_STYLES[order.paymentStatus]}`}>
                {order.paymentStatus}
              </span>
              {order.paymentMethod === 'online' && (
                <>
                  <p className="break-all">Payment ID: {order.razorpayPaymentId || 'Not available'}</p>
                  <p className="break-all">Razorpay order: {order.razorpayOrderId || 'Not available'}</p>
                </>
              )}
              {order.status === 'Cancelled' && (
                <>
                  <p className="font-bold text-red-700">
                    Cancelled by: {order.cancelledBy || 'Not recorded'}
                  </p>
                  <p>Reason: {order.cancellationReason || 'Not provided'}</p>
                  {order.paymentMethod === 'online' && order.paymentStatus === 'paid' && (
                    <p className="font-bold text-amber-700">
                      Refund: {(order.refundStatus || 'pending').replace('_', ' ')}
                    </p>
                  )}
                  {order.refundId && <p className="break-all">Refund ID: {order.refundId}</p>}
                </>
              )}
            </DetailCard>

            <DetailCard icon={<Truck size={16} />} title="Delivery & Dispatch">
              <div className="font-bold text-gray-900 flex items-center justify-between gap-1">
                <span>{order.deliveryPartnerName || order.courierName || 'In-House Rider'}</span>
                <span className={`text-[9px] px-2 py-0.5 rounded font-black uppercase ${
                  order.dispatchType === 'external' ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}>
                  {order.dispatchType === 'external' ? 'External Courier' : 'Internal Rider'}
                </span>
              </div>
              <div className="text-[11px] text-[#B8860B] font-bold bg-amber-50 px-2 py-1 rounded border border-amber-200/60 mt-1">
                📍 Zone: {order.deliveryZoneName || (order.shippingAddress?.pincode?.startsWith('211') ? 'Allahabad City' : order.shippingAddress?.pincode?.startsWith('212') ? 'Allahabad Rural' : 'Outside Allahabad / Pan India')}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                <span>Dispatch Status: </span>
                <span className="font-bold uppercase text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-800">
                  {order.dispatchStatus || order.trackingStatus || 'Pending'}
                </span>
              </div>
              {order.dispatchNotes && (
                <p className="text-[10px] text-gray-500 italic mt-0.5">{order.dispatchNotes}</p>
              )}
              <div className="mt-2 pt-2 border-t border-gray-200/60">
                <p className="text-[10px] font-bold uppercase text-gray-500">AWB Tracking</p>
                {order.awbNumber ? (
                  <div className="mt-1 flex items-center justify-between gap-2 bg-white px-2 py-1.5 rounded-lg border border-gray-200">
                    <span className="font-mono text-xs font-bold text-gray-900">{order.awbNumber}</span>
                    {order.trackingUrl ? (
                      <a
                        href={order.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
                      >
                        Track <ExternalLink size={10} />
                      </a>
                    ) : (
                      <span className="text-[10px] text-gray-400">Assigned</span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic mt-0.5">AWB not yet assigned</p>
                )}
              </div>
            </DetailCard>

            <DetailCard icon={<MapPin size={16} />} title="Shipping address">
              <p className="font-bold text-gray-900">{address.addressLine1 || 'Address not available'}</p>
              {address.addressLine2 && <p>{address.addressLine2}</p>}
              <p>
                {[address.city, address.state].filter(Boolean).join(', ')}
                {address.pincode ? ` ${address.pincode}` : ''}
              </p>
            </DetailCard>
          </div>

          <OrderedProducts order={order} />

          <section className="space-y-4 rounded-2xl border border-gray-200 p-4 sm:p-5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[#8A6414]">
                Order tracking
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Update fulfillment progress and review the live Shiprocket delivery information.
              </p>
            </div>

            <OrderFulfillmentProgress order={order} />

            <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label htmlFor={`status-${order.id}`} className="text-xs font-bold text-gray-900">
                  Fulfillment status
                </label>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  Customers see this update in their My Orders section.
                </p>
              </div>
              <select
                id={`status-${order.id}`}
                value={order.status}
                disabled={updating}
                onChange={(event) => void onStatusChange(order.id, event.target.value as OrderStatus)}
                className="min-w-48 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-bold text-gray-800 outline-none transition focus:border-[#C9972B] focus:ring-2 focus:ring-[#C9972B]/20 disabled:cursor-wait disabled:opacity-60"
              >
                {ALL_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <OrderShipmentTracking order={order} />
          </section>
        </div>
      )}
    </article>
  );
}

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<'all' | 'returns'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Shipping Label Generator Modal State
  const [selectedOrderForLabel, setSelectedOrderForLabel] = useState<Order | null>(null);
  const [labelModalOpen, setLabelModalOpen] = useState(false);

  // Official Tax Invoice Modal State
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  // Cancellation Modal State
  const [selectedOrderForCancel, setSelectedOrderForCancel] = useState<Order | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  useEffect(() => {
    async function fetchOrders() {
      try {
        const response = await fetch('/api/orders?all=true', { cache: 'no-store' });
        if (!response.ok) throw new Error('The orders API request failed.');

        const data = await response.json();
        const orderList: Order[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.orders)
            ? data.orders
            : [];

        setOrders(orderList);
      } catch {
        setError('Failed to fetch orders from the database.');
        setOrders([]);
      } finally {
        setLoading(false);
      }
    }

    void fetchOrders();
  }, []);

  async function handleStatusChange(orderId: string, newStatus: OrderStatus): Promise<void> {
    const previousOrder = orders.find((order) => order.id === orderId);
    if (!previousOrder || previousOrder.status === newStatus) return;

    setUpdatingOrderId(orderId);
    setOrders((currentOrders) =>
      currentOrders.map((order) =>
        order.id === orderId ? applyOptimisticStatus(order, newStatus) : order
      )
    );

    try {
      const response = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success === false) {
        throw new Error(result?.error || 'The order status could not be saved.');
      }

      toast.success(`Order ${orderId} is now ${newStatus}.`, { title: 'Order Status Updated' });
    } catch (statusError) {
      setOrders((currentOrders) =>
        currentOrders.map((order) => (order.id === orderId ? previousOrder : order))
      );
      toast.error(
        statusError instanceof Error ? statusError.message : 'The order status could not be saved.',
        { title: 'Status Update Failed' }
      );
    } finally {
      setUpdatingOrderId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#A77510]">
            Customer fulfillment
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-gray-900">
            <Package className="text-[#083028]" size={26} />
            Orders
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {loading
              ? 'Loading orders from the database...'
              : `${orders.length} order${orders.length === 1 ? '' : 's'} stored in the database`}
          </p>
        </div>

        <Link
          href="/admin"
          className="flex items-center gap-1.5 self-start rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-xs transition hover:bg-gray-50 sm:self-auto"
        >
          <ArrowLeft size={14} />
          Back to Dashboard
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-700">
          {error}
        </div>
      )}

      {/* Filter Pills: All Orders vs Return Requests */}
      {!loading && orders.length > 0 && (() => {
        const isReturnOrProofOrder = (o: Order) =>
          (o.returnStatus && o.returnStatus !== 'none') ||
          Boolean(o.returnReason) ||
          Boolean(o.returnImages && o.returnImages.length > 0);
        const returnOrdersCount = orders.filter(isReturnOrProofOrder).length;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOrderFilter('all')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                orderFilter === 'all'
                  ? 'bg-[#083028] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              All Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderFilter('returns')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                orderFilter === 'returns'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white border border-amber-300 text-amber-900 hover:bg-amber-50'
              }`}
            >
              <RotateCcw size={13} />
              <span>Return Requests ({returnOrdersCount})</span>
            </button>
          </div>
        );
      })()}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#083028] border-t-transparent" />
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
          <Package size={48} className="mx-auto mb-3 text-gray-300" />
          <h2 className="text-base font-bold text-gray-800">No Orders in Database</h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-gray-500">
            Customer orders will appear here after they are placed on the storefront.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders
            .filter((order) =>
              orderFilter === 'returns'
                ? (order.returnStatus && order.returnStatus !== 'none') ||
                  Boolean(order.returnReason) ||
                  Boolean(order.returnImages && order.returnImages.length > 0)
                : true
            )
            .map((order) => (
            <AdminOrderCard
              key={order.id}
              order={order}
              expanded={expandedOrderId === order.id}
              updating={updatingOrderId === order.id}
              onToggle={() =>
                setExpandedOrderId((currentId) => (currentId === order.id ? null : order.id))
              }
              onStatusChange={handleStatusChange}
              onOpenShippingLabel={(o) => {
                setSelectedOrderForLabel(o);
                setLabelModalOpen(true);
              }}
              onOpenInvoice={(o) => {
                setSelectedOrderForInvoice(o);
                setInvoiceModalOpen(true);
              }}
              onOpenCancelModal={(o) => {
                setSelectedOrderForCancel(o);
                setCancelModalOpen(true);
              }}
            />
          ))}
        </div>
      )}

      {/* Interactive Desktop Thermal Shipping Label Generator Modal */}
      {selectedOrderForLabel && (
        <ShippingLabelModal
          order={selectedOrderForLabel}
          isOpen={labelModalOpen}
          onClose={() => {
            setLabelModalOpen(false);
            setSelectedOrderForLabel(null);
          }}
        />
      )}

      {/* Official Order Tax Invoice (Bill) Modal */}
      {selectedOrderForInvoice && (
        <OrderInvoiceModal
          order={selectedOrderForInvoice}
          isOpen={invoiceModalOpen}
          onClose={() => {
            setInvoiceModalOpen(false);
            setSelectedOrderForInvoice(null);
          }}
        />
      )}

      {/* Admin Order Cancellation Modal with Dynamic Stock Control */}
      {selectedOrderForCancel && (
        <AdminOrderCancelModal
          order={selectedOrderForCancel}
          isOpen={cancelModalOpen}
          onClose={() => {
            setCancelModalOpen(false);
            setSelectedOrderForCancel(null);
          }}
          onSuccess={(cancelledId, details) => {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === cancelledId
                  ? {
                      ...o,
                      status: 'Cancelled',
                      cancelledAt: new Date().toISOString(),
                      cancelledBy: 'admin',
                      cancellationReason: details.reason,
                    }
                  : o
              )
            );
            toast.success(
              details.stockRestored
                ? `Order #${cancelledId} cancelled. Stock restored to inventory and customer notified!`
                : `Order #${cancelledId} cancelled (Out of Stock). Inventory was not restored & customer notified!`,
              { title: 'Order Cancelled' }
            );
          }}
        />
      )}
    </div>
  );
}
