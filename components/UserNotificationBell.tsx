'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Bell, CheckCheck, Sparkles, X, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStockNotifications } from '@/context/StockNotificationContext';
import { getProductPath } from '@/lib/productSlug';

function formatDateOnly(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function UserNotificationsList({
  onItemClick,
  compact = false,
}: {
  onItemClick?: () => void;
  compact?: boolean;
}) {
  const { notifications, unreadCount, markAsRead } = useStockNotifications();

  return (
    <div className={compact ? '' : 'space-y-3'}>
      {!compact && unreadCount > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void markAsRead()}
            className="text-xs font-bold text-[#083028] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition"
          >
            <CheckCheck size={13} /> Mark All Read ({unreadCount})
          </button>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className={`${compact ? 'p-6' : 'py-12'} text-center text-xs text-gray-500 space-y-1.5`}>
          <Bell size={compact ? 24 : 34} className="mx-auto text-gray-300" />
          <p className={`font-bold text-gray-700 ${compact ? 'text-xs' : 'text-sm'}`}>
            No restock alerts yet
          </p>
          <p className="max-w-xs mx-auto text-[11px] text-gray-400">
            Click &quot;Notify Me When Available&quot; on any sold-out product and you&apos;ll see an alert here as soon as stock returns.
          </p>
        </div>
      ) : (
        <div
          className={`divide-y divide-gray-100 ${
            compact ? '' : 'rounded-2xl border border-gray-200/80 overflow-hidden bg-white'
          }`}
        >
          {notifications.map((n) => {
            const href = n.productSlug || getProductPath({ id: n.productId, name: n.productName });
            return (
              <div
                key={n.id}
                className={`${compact ? 'p-3.5' : 'p-4'} flex items-start gap-3 transition ${
                  !n.isRead ? 'bg-emerald-50/70' : 'bg-white hover:bg-gray-50'
                }`}
              >
                <div
                  className={`relative ${
                    compact ? 'w-11 h-12 rounded-lg' : 'w-12 h-14 rounded-xl'
                  } overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0`}
                >
                  {n.productImage ? (
                    <Image
                      src={n.productImage}
                      alt={n.productName}
                      fill
                      sizes="48px"
                      className="object-cover object-top"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 uppercase whitespace-nowrap">
                      <Sparkles size={10} className="shrink-0" /> {n.title}
                    </span>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">
                      {formatDateOnly(n.createdAt)}
                    </span>
                  </div>
                  <p className={`${compact ? 'text-xs leading-snug line-clamp-2' : 'text-xs sm:text-sm leading-snug'} font-bold text-gray-900`}>
                    {n.message}
                  </p>
                  <Link
                    href={href}
                    onClick={() => {
                      if (!n.isRead) void markAsRead(n.id);
                      if (onItemClick) onItemClick();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#083028] hover:underline pt-0.5"
                  >
                    View &amp; Order <ArrowRight size={11} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function UserNotificationBell() {
  const { user, loading: authLoading } = useAuth();
  const { unreadCount, pendingProductIds, markAsRead, refreshNotifications } =
    useStockNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  // Hide notifications bell when user is not logged in
  if (authLoading || !user) {
    return null;
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void refreshNotifications();
        }}
        className="micro-icon relative w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-gray-200/80 bg-white hover:-translate-y-0.5 hover:border-[#083028]/25 hover:bg-gray-50 hover:shadow-md flex items-center justify-center text-gray-700 hover:text-[#083028] transition-all shadow-xs flex-shrink-0"
        aria-label={`Notifications (${unreadCount} unread)`}
        title="Restock Notifications"
      >
        <Bell size={16} className="sm:w-[18px] sm:h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] sm:min-w-[17px] sm:h-[17px] px-1 bg-emerald-600 text-white text-[9px] sm:text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white animate-in zoom-in-75 duration-200">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-full sm:mt-2 w-auto sm:w-96 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border border-gray-200 z-50 overflow-hidden animate-in fade-in duration-150">
          <div className="px-4 py-3 bg-[#083028] text-white flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <Bell size={13} className="text-emerald-300" />
                Notifications
              </h3>
              <p className="text-[10px] text-white/75">
                {pendingProductIds.length > 0
                  ? `${pendingProductIds.length} restock alert${pendingProductIds.length === 1 ? '' : 's'} active`
                  : 'Back-in-stock updates'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAsRead()}
                  className="text-[10px] font-bold bg-white/15 hover:bg-white/25 px-2 py-1 rounded-lg inline-flex items-center gap-1"
                >
                  <CheckCheck size={11} /> Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            <UserNotificationsList compact onItemClick={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
