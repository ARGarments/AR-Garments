'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Bell, CheckCheck, Phone, Mail, X } from 'lucide-react';

interface AdminNotifyItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  productImage: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: string;
  adminRead: boolean;
  createdAt: string;
  currentStock?: number;
}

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

export default function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState<AdminNotifyItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications/stock?scope=admin&_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
      setUnreadCount(Number(data?.unreadCount) || 0);
      setPendingCount(Number(data?.pendingCount) || 0);
    } catch {}
  }, []);

  useEffect(() => {
    void loadAlerts();
    const interval = setInterval(() => void loadAlerts(), 20000);
    const onFocus = () => void loadAlerts();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadAlerts]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleMarkAllRead = async () => {
    setUnreadCount(0);
    setRequests((prev) => prev.map((r) => ({ ...r, adminRead: true })));
    try {
      await fetch('/api/notifications/stock', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'admin' }),
      });
    } catch {}
  };

  const badgeNumber = unreadCount > 0 ? unreadCount : pendingCount;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void loadAlerts();
        }}
        className="relative w-9 h-9 rounded-full border border-gray-200 bg-white hover:bg-gray-50 hover:border-[#083028]/30 flex items-center justify-center text-gray-700 hover:text-[#083028] transition shadow-2xs"
        aria-label="Restock Notifications"
        title="Out-of-stock customer alerts"
      >
        <Bell size={18} />
        {badgeNumber > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white ${
              unreadCount > 0 ? 'bg-red-600' : 'bg-[#F97316]'
            }`}
          >
            {badgeNumber > 99 ? '99+' : badgeNumber}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-full sm:mt-2 w-auto sm:w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 z-50 overflow-hidden animate-in fade-in duration-150">
          {/* Header */}
          <div className="px-4 py-3 bg-[#083028] text-white flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <Bell size={13} className="text-emerald-300" />
                Restock Requests ({pendingCount} pending)
              </h3>
              <p className="text-[10px] text-white/75">
                Customers waiting for out-of-stock items
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[10px] font-bold bg-white/15 hover:bg-white/25 px-2 py-1 rounded-lg inline-flex items-center gap-1"
                >
                  <CheckCheck size={11} /> Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
                aria-label="Close notifications"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {requests.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                <Bell size={28} className="mx-auto text-gray-300 mb-2" />
                No out-of-stock notify requests yet.
              </div>
            ) : (
              requests.map((req) => (
                <div
                  key={req.id}
                  className={`p-3.5 flex items-start gap-3 transition ${
                    !req.adminRead && req.status === 'pending' ? 'bg-amber-50/60' : 'bg-white hover:bg-gray-50'
                  }`}
                >
                  <div className="relative w-11 h-12 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0">
                    {req.productImage ? (
                      <Image
                        src={req.productImage}
                        alt={req.productName}
                        fill
                        sizes="44px"
                        className="object-cover object-top"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-gray-900 line-clamp-1">
                        {req.productName}
                      </p>
                      <span
                        className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${
                          req.status === 'notified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {req.status === 'notified'
                          ? 'Notified'
                          : `Stock: ${req.currentStock ?? 0}`}
                      </span>
                    </div>

                    <p className="text-[11px] font-semibold text-gray-700">
                      {req.customerName || 'Customer'} • {formatDateOnly(req.createdAt)}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-500">
                      {req.customerPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone size={10} /> {req.customerPhone}
                        </span>
                      )}
                      {req.customerEmail && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                          <Mail size={10} /> {req.customerEmail}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
