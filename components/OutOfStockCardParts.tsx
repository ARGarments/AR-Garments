'use client';

import { Bell, Check, Loader2 } from 'lucide-react';
import { useStockNotifications } from '@/context/StockNotificationContext';

export function SoldOutImageOverlay() {
  return (
    <>
      {/* Dimming scrim */}
      <div className="pointer-events-none absolute inset-0 z-[5] bg-black/20" />

      {/* Top-left red diagonal SOLD OUT ribbon */}
      <div className="pointer-events-none absolute -left-8 top-3.5 z-10 w-28 -rotate-45 bg-[#DC2626] py-1 text-center shadow-md">
        <span className="block text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-white">
          SOLD OUT
        </span>
      </div>

      {/* Centered dark SOLD OUT badge */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <span className="rounded-lg bg-black/65 px-3 py-1 text-[11px] sm:text-xs font-extrabold uppercase tracking-widest text-white shadow-sm backdrop-blur-xs">
          SOLD OUT
        </span>
      </div>
    </>
  );
}

interface OutOfStockActionProps {
  productId: string;
  productName: string;
  productImage?: string;
  variantId?: string;
}

export function OutOfStockCardActions({
  productId,
  productName,
  productImage,
  variantId,
}: OutOfStockActionProps) {
  const { pendingProductIds, submittingProductId, requestNotify } = useStockNotifications();
  const isRequested = pendingProductIds.includes(productId);
  const isSubmitting = submittingProductId === productId;

  return (
    <div className="space-y-1.5 sm:space-y-2">
      <p className="text-center text-[11px] sm:text-xs font-bold text-[#B91C1C]">
        (Out of Stock)
      </p>
      <button
        type="button"
        disabled={isSubmitting || isRequested}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void requestNotify({
            id: productId,
            name: productName,
            image: productImage,
            variantId,
          });
        }}
        className={`w-full py-2 sm:py-2.5 px-1.5 sm:px-2.5 rounded-lg text-[9px] min-[375px]:text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-tight sm:tracking-wide transition-all duration-200 flex items-center justify-center gap-1 sm:gap-1.5 shadow-xs whitespace-nowrap overflow-hidden ${
          isRequested
            ? 'bg-emerald-50 text-[#083028] border border-emerald-300 cursor-default'
            : 'bg-[#083028] hover:bg-[#051e19] text-white'
        }`}
      >
        {isSubmitting ? (
          <>
            <Loader2 size={12} className="animate-spin shrink-0 sm:w-[13px] sm:h-[13px]" />
            <span className="whitespace-nowrap">Saving...</span>
          </>
        ) : isRequested ? (
          <>
            <Check size={12} className="shrink-0 sm:w-[13px] sm:h-[13px]" />
            <span className="whitespace-nowrap">Notify Requested</span>
          </>
        ) : (
          <>
            <Bell size={12} className="shrink-0 sm:w-[13px] sm:h-[13px]" />
            <span className="truncate whitespace-nowrap">Notify Me When Available</span>
          </>
        )}
      </button>
    </div>
  );
}
