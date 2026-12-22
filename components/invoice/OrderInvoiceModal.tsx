'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import {
  Printer,
  X,
  FileText,
  Download,
  Building2,
  Mail,
  Phone,
  MapPin,
  Package,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import type { Order } from '@/lib/orders';
import { calculateInvoice, printInvoiceDocument } from '@/lib/invoiceUtils';

interface OrderInvoiceModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function OrderInvoiceModal({
  order,
  isOpen,
  onClose,
}: OrderInvoiceModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen || !order || !mounted) return null;

  const invoiceData = calculateInvoice(order);
  const invoiceNo = `INV-${order.id.replace('#', '')}`;

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '—';
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(date);
    } catch {
      return isoString;
    }
  };

  const handlePrint = () => {
    printInvoiceDocument(order);
  };

  const address = order.shippingAddress || {
    fullName: order.userName || 'Valued Customer',
    phone: '',
    addressLine1: '',
    city: '',
    state: 'Uttar Pradesh',
    pincode: '',
  };

  const buyerState = address.state || 'Uttar Pradesh';
  const placeOfSupply = `${buyerState.toLowerCase().includes('uttar pradesh') || buyerState.toLowerCase().includes('up') ? '09 - Uttar Pradesh' : buyerState} ${address.pincode ? `(${address.pincode})` : ''}`;

  return createPortal(
    <div className="order-invoice-portal-root fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs">
      {/* Top Modal Container */}
      <div className="relative w-full max-w-4xl h-[92dvh] max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">

        {/* Modal Action Header (Excluded from Print) */}
        <div className="no-print flex items-center justify-between gap-2 px-3.5 sm:px-6 py-3 sm:py-3.5 bg-[#083028] text-white shrink-0 border-b border-emerald-900">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-[#C9972B] shrink-0">
              <FileText size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-black tracking-tight flex items-center gap-2 truncate">
                <span className="truncate">Official Order Tax Invoice</span>
                <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-300 bg-white/10 px-2 py-0.5 rounded-full shrink-0">
                  Single-Page PDF Ready
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-white/75 truncate">
                {invoiceNo} • {order.id}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            <button
              onClick={handlePrint}
              type="button"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#C9972B] hover:bg-[#b58522] text-[#083028] font-black text-[11px] sm:text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Printer size={14} />
              <span className="sm:hidden">Print / PDF</span>
              <span className="hidden sm:inline">Print / Save as PDF</span>
            </button>
            <button
              onClick={onClose}
              type="button"
              className="p-1.5 sm:p-2 text-white/75 hover:text-white hover:bg-white/10 rounded-xl transition cursor-pointer"
              aria-label="Close invoice"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Mobile Scroll Guidance Bar (Excluded from Print) */}
        <div className="no-print sm:hidden flex items-center justify-between gap-2 px-3.5 py-1.5 bg-emerald-50/90 border-b border-emerald-200/70 text-[10.5px] font-semibold text-[#083028] shrink-0">
          <span>Scroll ↕ &amp; swipe ↔ to inspect full tax invoice</span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold shrink-0">
            {invoiceData.items.length} {invoiceData.items.length === 1 ? 'Item' : 'Items'}
          </span>
        </div>

        {/* 2-Axis Scrollable Preview Area (Vertical & Horizontal Scroll for Full Bill Preview) */}
        <div className="invoice-scroll-viewport flex-1 min-h-0 overflow-auto overscroll-contain p-2.5 sm:p-6 bg-gray-100">

          {/* Printable Invoice Sheet (Full Tax Invoice layout with horizontal & vertical scroll support) */}
          <div
            id="printable-invoice"
            className="w-[700px] sm:w-full sm:min-w-[680px] max-w-[210mm] mx-auto bg-white text-gray-900 p-5 sm:p-7 shadow-sm border border-gray-300 rounded-xl flex flex-col text-[11px] leading-tight font-sans"
            style={{ boxSizing: 'border-box' }}
          >
            {/* ════════════════════ TOP HEADER: SELLER DETAILS ════════════════════ */}
            <div className="flex items-start justify-between pb-3.5 border-b-2 border-[#083028] gap-4">
              <div className="flex items-start gap-3 min-w-0">
                {/* Official Brand Logo from Public (Transparent Background) */}
                <div className="relative h-12 w-28 shrink-0 flex items-center justify-start">
                  <Image
                    src="/home-images/logo.png"
                    alt="A R Garment"
                    width={130}
                    height={48}
                    className="h-11 w-auto object-contain"
                    priority
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl font-black tracking-tight text-[#083028] uppercase leading-none">
                    A R GARMENT
                  </h1>
                  <p className="text-[10px] font-black tracking-widest text-[#8A6414] uppercase mt-0.5">
                    Wholesale Garment Partner
                  </p>
                  <p className="text-[10px] text-gray-600 mt-1 max-w-sm">
                    11A/14A, K.P. Kakkad Road, Eidgah, Prayagraj, UP - 211003
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-gray-600 mt-1">
                    <span className="whitespace-nowrap"><strong>GSTIN:</strong> 09ABCDE1234F1Z5 (State: 09 - UP)</span>
                    <span className="whitespace-nowrap"><strong>PAN:</strong> ABCDE1234F</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-gray-600 mt-0.5 whitespace-nowrap">
                    <span><strong>Email:</strong> support@argarment.com</span>
                    <span>•</span>
                    <span><strong>Phone:</strong> +91 98765 43210</span>
                  </div>
                </div>
              </div>

              {/* Title & Invoice Badge */}
              <div className="text-right shrink-0">
                <div className="inline-block bg-[#083028] text-white px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider text-center">
                  TAX INVOICE
                  <span className="block text-[8px] text-emerald-200 font-normal">Original for Recipient</span>
                </div>
                <div className="mt-2 space-y-0.5 text-[10px] whitespace-nowrap">
                  <p><span className="text-gray-500">Invoice No:</span> <strong className="font-mono text-gray-900 text-xs">{invoiceNo}</strong></p>
                  <p><span className="text-gray-500">Order ID:</span> <strong className="font-mono text-[#083028]">{order.id}</strong></p>
                  <p><span className="text-gray-500">Date &amp; Time:</span> <span className="font-medium text-gray-800">{formatDateTime(order.createdAt)}</span></p>
                </div>
              </div>
            </div>

            {/* ════════════════════ INVOICE METADATA & BUYER DETAILS ════════════════════ */}
            <div className="grid grid-cols-2 gap-3 py-3 border-b border-gray-200">
              {/* Left Column: Buyer (Bill To / Ship To) */}
              <div className="bg-gray-50/70 p-2.5 rounded-lg border border-gray-200 min-w-0">
                <p className="text-[9px] font-black uppercase tracking-wider text-[#8A6414] mb-1">
                  Buyer Details (Bill To / Ship To)
                </p>
                <p className="text-xs font-black text-gray-900 break-words">
                  {address.fullName || order.userName || 'Valued Buyer'}
                </p>
                <p className="text-[10px] text-gray-700 mt-0.5 break-words">
                  {[address.addressLine1, address.addressLine2, address.city, address.state, address.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-gray-600 mt-1">
                  <span><strong>Mobile:</strong> {address.phone || '—'}</span>
                  <span>•</span>
                  <span className="break-all"><strong>Email:</strong> {order.userEmail || '—'}</span>
                </div>
                {address.gstCompanyName && (
                  <p className="text-[10px] font-semibold text-gray-800 mt-0.5 break-words">
                    <strong>Firm Name:</strong> {address.gstCompanyName}
                  </p>
                )}
                <p className="text-[10px] text-gray-600 mt-0.5">
                  <strong>Buyer GSTIN:</strong>{' '}
                  <span className="font-mono text-gray-800 break-all">
                    {address.gstin ? address.gstin : 'Unregistered / Consumer'}
                  </span>
                </p>
              </div>

              {/* Right Column: Order & Payment Metadata */}
              <div className="bg-gray-50/70 p-2.5 rounded-lg border border-gray-200 space-y-1.5 min-w-0">
                <p className="text-[9px] font-black uppercase tracking-wider text-[#8A6414] mb-1">
                  Payment &amp; Supply Details
                </p>
                <div className="flex justify-between items-start gap-2 text-[10px]">
                  <span className="text-gray-500 shrink-0">Payment Mode:</span>
                  <span className="font-bold text-gray-900 uppercase text-right break-words min-w-0">
                    {order.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : `Razorpay Online ${order.razorpayPaymentId ? `(${order.razorpayPaymentId})` : ''}`}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2 text-[10px]">
                  <span className="text-gray-500 shrink-0">Payment Status:</span>
                  <span className={`font-black uppercase px-2 py-0.5 rounded text-[9px] shrink-0 ${order.paymentStatus === 'paid'
                    ? 'bg-emerald-100 text-emerald-800'
                    : order.status === 'Cancelled'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-amber-100 text-amber-800'
                    }`}>
                    {order.paymentStatus === 'paid' ? 'PAID' : (order.status === 'Cancelled' ? 'CANCELLED' : 'PENDING (COD)')}
                  </span>
                </div>
                <div className="flex justify-between items-start gap-2 text-[10px]">
                  <span className="text-gray-500 shrink-0">Place of Supply:</span>
                  <span className="font-bold text-gray-800 text-right break-words min-w-0">{placeOfSupply}</span>
                </div>
                {order.awbNumber && (
                  <div className="flex justify-between items-start gap-2 text-[10px]">
                    <span className="text-gray-500 shrink-0">AWB Tracking:</span>
                    <span className="font-mono font-bold text-[#083028] text-right break-all min-w-0">{order.awbNumber} ({order.courierName || 'Carrier'})</span>
                  </div>
                )}
              </div>
            </div>

            {/* ════════════════════ PRODUCT ITEMS TABLE ════════════════════ */}
            <div className="py-2.5 flex-1">
              <table className="w-full border-collapse border border-gray-300 text-left text-[10px]">
                <thead>
                  <tr className="bg-[#083028] text-white font-bold uppercase text-[9px] tracking-wider">
                    <th className="p-1.5 text-center w-7 border border-emerald-900">#</th>
                    <th className="p-1.5 text-center w-10 border border-emerald-900">Image</th>
                    <th className="p-1.5 border border-emerald-900">Item Description</th>
                    <th className="p-1.5 text-center w-14 border border-emerald-900">HSN</th>
                    <th className="p-1.5 text-center w-14 border border-emerald-900 whitespace-nowrap">Qty</th>
                    <th className="p-1.5 text-right w-16 border border-emerald-900 whitespace-nowrap">Rate (₹)</th>
                    <th className="p-1.5 text-right w-18 border border-emerald-900 whitespace-nowrap">Taxable (₹)</th>
                    <th className="p-1.5 text-right w-22 border border-emerald-900 whitespace-nowrap">
                      {invoiceData.isInterState ? 'IGST (5%)' : 'CGST+SGST'}
                    </th>
                    <th className="p-1.5 text-right w-18 border border-emerald-900 whitespace-nowrap">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {invoiceData.items.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50/50 align-top">
                      <td className="p-1.5 text-center font-bold text-gray-600 border border-gray-200">
                        {item.sNo}
                      </td>
                      <td className="p-1.5 text-center border border-gray-200">
                        {item.image ? (
                          <div className="w-8 h-8 rounded border border-gray-200 overflow-hidden mx-auto relative bg-gray-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-gray-400 mx-auto">
                            <Package size={14} />
                          </div>
                        )}
                      </td>
                      <td className="p-1.5 border border-gray-200">
                        <p className="font-black text-gray-900 text-[10.5px] leading-snug">{item.name}</p>
                        {item.category && (
                          <span className="text-[9px] text-gray-500">Category: {item.category}</span>
                        )}
                      </td>
                      <td className="p-1.5 text-center font-mono text-gray-700 border border-gray-200 whitespace-nowrap">
                        {item.hsnCode}
                      </td>
                      <td className="p-1.5 text-center font-bold text-gray-800 border border-gray-200 whitespace-nowrap">
                        {item.quantity} {item.quantity === 1 ? 'Set' : 'Sets'}
                      </td>
                      <td className="p-1.5 text-right font-mono text-gray-700 border border-gray-200 whitespace-nowrap">
                        ₹{item.ratePerSet.toLocaleString('en-IN')}
                      </td>
                      <td className="p-1.5 text-right font-mono text-gray-700 border border-gray-200 whitespace-nowrap">
                        ₹{item.taxableAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="p-1.5 text-right font-mono text-gray-600 border border-gray-200 text-[9px] whitespace-nowrap">
                        {invoiceData.isInterState ? (
                          <span>₹{item.igst.toFixed(2)}</span>
                        ) : (
                          <div className="space-y-0.5">
                            <div><span className="text-gray-400">C:</span> ₹{item.cgst.toFixed(2)}</div>
                            <div><span className="text-gray-400">S:</span> ₹{item.sgst.toFixed(2)}</div>
                          </div>
                        )}
                      </td>
                      <td className="p-1.5 text-right font-mono font-black text-gray-900 border border-gray-200 whitespace-nowrap">
                        ₹{item.lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ════════════════════ TOTALS & PAYMENT SUMMARY ════════════════════ */}
            <div className="pt-2.5 border-t border-gray-200 flex justify-between items-start gap-4">
              {/* Left Side: Amount in Words */}
              <div className="w-full max-w-xs space-y-1 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-200/80">
                <p className="text-[9px] font-black uppercase tracking-wider text-[#083028]">
                  Amount in Words (INR):
                </p>
                <p className="text-[10px] font-black italic text-gray-900 leading-snug">
                  {invoiceData.amountInWords}
                </p>
                <div className="pt-1 border-t border-emerald-200 text-[9px] text-gray-600 flex items-center gap-1">
                  <ShieldCheck size={12} className="text-emerald-700 shrink-0" />
                  <span>GST rate calculated at wholesale garment standard 5%</span>
                </div>
              </div>

              {/* Right Side: Exact Financial Calculation Breakdown */}
              <div className="w-64 shrink-0 space-y-1 text-[10px]">
                <div className="flex justify-between text-gray-600">
                  <span>Items Subtotal:</span>
                  <span className="font-mono font-bold text-gray-900">₹{invoiceData.subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Total Taxable Value:</span>
                  <span className="font-mono">₹{invoiceData.totalTaxable.toFixed(2)}</span>
                </div>
                {invoiceData.isInterState ? (
                  <div className="flex justify-between text-gray-500">
                    <span>IGST (5%):</span>
                    <span className="font-mono">₹{invoiceData.totalIgst.toFixed(2)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-gray-500">
                      <span>CGST (2.5%):</span>
                      <span className="font-mono">₹{invoiceData.totalCgst.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-gray-500">
                      <span>SGST (2.5%):</span>
                      <span className="font-mono">₹{invoiceData.totalSgst.toFixed(2)}</span>
                    </div>
                  </>
                )}
                {invoiceData.discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount Savings:</span>
                    <span className="font-mono">-₹{invoiceData.discount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Delivery / Shipping:</span>
                  <span className="font-mono font-bold text-emerald-800">
                    {invoiceData.shipping > 0 ? `₹${invoiceData.shipping}` : 'FREE'}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black pt-1.5 border-t-2 border-[#083028] text-[#083028]">
                  <span>Grand Total:</span>
                  <span className="font-mono">₹{invoiceData.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Note: Bank details, Terms, QR code and Signatory were removed as per user instruction */}
          </div>
        </div>
      </div>

      {/* ════════════════════ COMPACT 1-PAGE PRINT STYLESHEET ════════════════════ */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm !important;
          }

          html, body {
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            overflow: visible !important;
          }

          /* Hide everything outside printable invoice */
          body > *:not(.order-invoice-portal-root) {
            display: none !important;
          }

          .order-invoice-portal-root {
            position: static !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important;
          }

          .order-invoice-portal-root > div {
            height: auto !important;
            max-height: none !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            overflow: visible !important;
            background: transparent !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .invoice-scroll-viewport {
            padding: 0 !important;
            background: transparent !important;
            overflow: visible !important;
          }

          #printable-invoice {
            position: static !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: 190mm !important;
            margin: 0 auto !important;
            padding: 14px 18px !important;
            box-shadow: none !important;
            border: 1.5px solid #083028 !important;
            border-radius: 8px !important;
          }

          #printable-invoice tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>,
    document.body
  );
}
