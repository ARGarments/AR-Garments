'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Bell, X, Loader2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export interface CustomerNotificationItem {
  id: string;
  userId: string;
  productId: string;
  productSlug: string;
  productName: string;
  productImage: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotifyTargetProduct {
  id: string;
  name: string;
  image?: string;
  variantId?: string;
}

interface StockNotificationContextValue {
  notifications: CustomerNotificationItem[];
  unreadCount: number;
  pendingProductIds: string[];
  submittingProductId: string | null;
  requestNotify: (product: NotifyTargetProduct) => Promise<void>;
  markAsRead: (id?: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const StockNotificationContext = createContext<StockNotificationContextValue | undefined>(undefined);

const GUEST_NOTIFY_KEY = 'ar_guest_notify_products';
const GUEST_CONTACT_KEY = 'ar_guest_notify_contact';

export function StockNotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
  const [submittingProductId, setSubmittingProductId] = useState<string | null>(null);

  // Guest modal state
  const [guestTarget, setGuestTarget] = useState<NotifyTargetProduct | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [guestSubmitting, setGuestSubmitting] = useState(false);

  const loadGuestLocalState = useCallback((): { productIds: string[]; email: string; phone: string } => {
    let productIds: string[] = [];
    let email = '';
    let phone = '';
    try {
      const savedIds = localStorage.getItem(GUEST_NOTIFY_KEY);
      if (savedIds) {
        const parsed = JSON.parse(savedIds);
        if (Array.isArray(parsed)) productIds = parsed.map(String);
      }
      const savedContact = localStorage.getItem(GUEST_CONTACT_KEY);
      if (savedContact) {
        const parsed = JSON.parse(savedContact);
        email = String(parsed.email || '');
        phone = String(parsed.phone || '');
      }
    } catch {}
    return { productIds, email, phone };
  }, []);

  const refreshNotifications = useCallback(async () => {
    const guest = loadGuestLocalState();
    const params = new URLSearchParams({ scope: 'user', _t: String(Date.now()) });

    if (user?.id) {
      params.set('userId', user.id);
      if (user.email) params.set('email', user.email);
      if (user.phone) params.set('phone', user.phone);
    } else if (guest.email || guest.phone) {
      if (guest.email) params.set('email', guest.email);
      if (guest.phone) params.set('phone', guest.phone);
    } else {
      setNotifications([]);
      setUnreadCount(0);
      setPendingProductIds(guest.productIds);
      return;
    }

    try {
      const res = await fetch(`/api/notifications/stock?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount) || 0);
      const serverPending = Array.isArray(data?.pendingProductIds)
        ? data.pendingProductIds.map(String)
        : [];
      setPendingProductIds(Array.from(new Set([...serverPending, ...guest.productIds])));
    } catch {}
  }, [user, loadGuestLocalState]);

  useEffect(() => {
    void refreshNotifications();

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    const interval = setInterval(() => {
      void refreshNotifications();
    }, 30000);

    return () => {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      clearInterval(interval);
    };
  }, [refreshNotifications]);

  const submitNotifyRequest = async (
    product: NotifyTargetProduct,
    contact: { name: string; email: string; phone: string }
  ) => {
    setSubmittingProductId(product.id);
    try {
      const res = await fetch('/api/notifications/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          variantId: product.variantId || '',
          productName: product.name,
          productImage: product.image || '',
          userId: user?.id || '',
          customerName: contact.name,
          customerEmail: contact.email,
          customerPhone: contact.phone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save notification request.');
      }

      setPendingProductIds((prev) => Array.from(new Set([...prev, product.id])));
      if (!user) {
        try {
          const existing = loadGuestLocalState().productIds;
          localStorage.setItem(
            GUEST_NOTIFY_KEY,
            JSON.stringify(Array.from(new Set([...existing, product.id])))
          );
          localStorage.setItem(
            GUEST_CONTACT_KEY,
            JSON.stringify({ name: contact.name, email: contact.email, phone: contact.phone })
          );
        } catch {}
      }

      if (data.alreadyRequested) {
        toast.info(`We already have your request for ${product.name}. We will notify you as soon as stock arrives!`, {
          title: 'Notify Request Active',
        });
      } else {
        toast.success(`Request saved! We will notify you when ${product.name} is back in stock.`, {
          title: 'Notify Me Enabled',
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to submit request.';
      toast.error(msg, { title: 'Notification Error' });
    } finally {
      setSubmittingProductId(null);
    }
  };

  const requestNotify = async (product: NotifyTargetProduct) => {
    if (user) {
      await submitNotifyRequest(product, {
        name: user.name || 'Customer',
        email: user.email || '',
        phone: user.phone || '',
      });
      return;
    }

    // Check if guest already saved contact details previously
    try {
      const saved = localStorage.getItem(GUEST_CONTACT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.email || parsed.phone) {
          await submitNotifyRequest(product, {
            name: parsed.name || 'Guest Customer',
            email: parsed.email || '',
            phone: parsed.phone || '',
          });
          return;
        }
      }
    } catch {}

    setGuestTarget(product);
  };

  const handleGuestModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestTarget) return;
    const contactVal = guestContact.trim();
    if (!contactVal) return;

    const isEmail = contactVal.includes('@');
    setGuestSubmitting(true);
    await submitNotifyRequest(guestTarget, {
      name: guestName.trim() || 'Customer',
      email: isEmail ? contactVal : '',
      phone: isEmail ? '' : contactVal,
    });
    setGuestSubmitting(false);
    setGuestTarget(null);
    setGuestName('');
    setGuestContact('');
  };

  const markAsRead = async (id?: string) => {
    const guest = loadGuestLocalState();
    setNotifications((prev) =>
      prev.map((n) => (!id || n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => (id ? Math.max(0, prev - 1) : 0));

    try {
      await fetch('/api/notifications/stock', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'user',
          id,
          userId: user?.id || '',
          email: user?.email || guest.email || '',
          phone: user?.phone || guest.phone || '',
        }),
      });
    } catch {}
  };

  return (
    <StockNotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        pendingProductIds,
        submittingProductId,
        requestNotify,
        markAsRead,
        refreshNotifications,
      }}
    >
      {children}

      {/* Guest Notify-Me Quick Modal */}
      {guestTarget && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setGuestTarget(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-gray-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-full bg-[#083028]/10 text-[#083028] flex items-center justify-center shrink-0">
                  <Bell size={18} />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
                    Notify When Available
                  </h3>
                  <p className="text-[11px] text-gray-500 line-clamp-1">
                    {guestTarget.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuestTarget(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleGuestModalSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Your Name</label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Mobile Number or Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={guestContact}
                  onChange={(e) => setGuestContact(e.target.value)}
                  placeholder="e.g. 9876543210 or name@example.com"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                />
              </div>
              <button
                type="submit"
                disabled={guestSubmitting}
                className="w-full py-2.5 bg-[#083028] hover:bg-[#051e19] text-white font-bold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {guestSubmitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Notify Me When Back in Stock</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </StockNotificationContext.Provider>
  );
}

export function useStockNotifications(): StockNotificationContextValue {
  const ctx = useContext(StockNotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      pendingProductIds: [],
      submittingProductId: null,
      requestNotify: async () => {},
      markAsRead: async () => {},
      refreshNotifications: async () => {},
    };
  }
  return ctx;
}
