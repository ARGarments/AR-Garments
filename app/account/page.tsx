'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Heart,
  Package,
  MapPin,
  Phone,
  Info,
  ShieldCheck,
  RotateCcw,
  LogOut,
  ChevronRight,
  X,
  Edit3,
  ArrowRight,
  User,
  ShoppingBag,
  Loader2,
  Factory,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useStockNotifications } from '@/context/StockNotificationContext';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MyOrdersView from '@/components/account/MyOrdersView';
import { loadReturnModalDraft } from '@/components/account/ReturnReasonModal';
import ManufacturerForm from '@/components/account/ManufacturerForm';
import { UserNotificationsList } from '@/components/UserNotificationBell';
import { WHATSAPP_CHANNEL_URL, WhatsAppIcon } from '@/components/WhatsAppCommunity';
import SocialChannelsBar from '@/components/SocialChannelsBar';
import type { Order } from '@/lib/orders';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Address {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Jammu & Kashmir', 'Ladakh',
];

type SectionTab =
  | 'orders'
  | 'notifications'
  | 'address'
  | 'manufacturer'
  | 'editProfile'
  | 'privacy'
  | 'return';

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout, loading: authLoading, updateUser } = useAuth();
  const { toast } = useToast();
  const { unreadCount: restockUnreadCount } = useStockNotifications();

  // Active view on desktop
  const [activeTab, setActiveTab] = useState<SectionTab>('orders');

  // Active modal on mobile
  type ModalType = SectionTab | 'logoutConfirm' | null;
  const [activeModal, setActiveModal] = useState<ModalType>(null);

  // Sync tab from URL ?tab= or open return draft after refresh
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'orders' || tabParam === 'address') {
      setActiveTab(tabParam as SectionTab);
      setActiveModal(tabParam as SectionTab);
      return;
    }
    const draft = loadReturnModalDraft();
    if (draft?.isOpen && draft.targets.length > 0) {
      setActiveTab('orders');
      setActiveModal('orders');
    }
  }, [searchParams]);

  // Redirect if not logged in after auth finishes loading
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login?redirect=/account');
    }
  }, [authLoading, user, router]);

  // Profile data from real logged in user
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
      setProfileEmail(user.email || '');
    }
  }, [user]);

  // Saved Address from Database & localStorage (NO mock data)
  const [savedAddress, setSavedAddress] = useState<Address | null>(null);
  const [addressEditForm, setAddressEditForm] = useState<Address>({
    fullName: user?.name || '',
    phone: user?.phone || '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: 'Uttar Pradesh',
    pincode: '',
  });

  useEffect(() => {
    if (!user?.id) return;

    // Load from DB first
    fetch(`/api/user/address?userId=${encodeURIComponent(user.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.address) {
          const addr = data.address as Address;
          setSavedAddress(addr);
          setAddressEditForm(addr);
          localStorage.setItem('ar_user_address', JSON.stringify(addr));
        } else {
          // Check localStorage fallback
          const stored = localStorage.getItem('ar_user_address');
          if (stored) {
            try {
              const parsed = JSON.parse(stored) as Address;
              setSavedAddress(parsed);
              setAddressEditForm(parsed);
            } catch {}
          }
        }
      })
      .catch(() => {
        const stored = localStorage.getItem('ar_user_address');
        if (stored) {
          try {
            const parsed = JSON.parse(stored) as Address;
            setSavedAddress(parsed);
            setAddressEditForm(parsed);
          } catch {}
        }
      });
  }, [user]);


  // Real Orders from Database (NO mock data)
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    setOrdersError(null);
    const token = localStorage.getItem('ar_token');
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(`/api/orders?userId=${encodeURIComponent(user.id)}`, {
      headers,
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to load your orders.');
        }
        return data;
      })
      .then((data) => {
        const list: Order[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.orders)
            ? data.orders
            : [];
        setOrders(list);
      })
      .catch((error: unknown) => {
        setOrders([]);
        setOrdersError(
          error instanceof Error ? error.message : 'Unable to load your orders.'
        );
      })
      .finally(() => {
        setOrdersLoading(false);
      });
  }, [user?.id]);

  const handleOrderCancelled = (orderId: string, update: Partial<Order>) => {
    setOrders((currentOrders) =>
      currentOrders.map((order) =>
        order.id === orderId ? { ...order, ...update } : order
      )
    );

    if (update.refundStatus === 'failed') {
      toast.warning('Order cancelled. Your refund needs support review.', {
        title: 'Refund action required',
      });
      return;
    }
    if (update.refundStatus === 'pending' || update.refundStatus === 'processed') {
      toast.success('Order cancelled and your refund was submitted.', {
        title: 'Cancellation confirmed',
      });
      return;
    }
    toast.success('Your order was cancelled successfully.', {
      title: 'Order cancelled',
    });
  };

  // Save profile handler — calls API to update DB, then syncs AuthContext + localStorage
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('ar_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          name: profileName.trim(),
          phone: profilePhone.trim(),
          email: profileEmail.trim(),
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        toast.error(data?.error || 'Could not save profile. Please try again.', {
          title: 'Update Failed',
        });
        return;
      }

      // Persist new token (refreshed JWT with updated name/phone)
      if (data.token) {
        localStorage.setItem('ar_token', data.token);
      }

      // Sync the in-memory AuthContext user immediately
      updateUser({
        name: profileName.trim(),
        phone: profilePhone.trim(),
        email: profileEmail.trim(),
      });

      toast.success(
        data.dbUpdated
          ? 'Profile saved to database successfully! ✓'
          : 'Profile updated locally. Will sync when connection is available.',
        { title: 'Profile Updated' }
      );
      setActiveModal(null);
    } catch (err) {
      toast.error('Network error. Please check your connection and try again.', {
        title: 'Update Failed',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Save address handler (syncs to DB and localStorage)
  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedAddress(addressEditForm);
    try {
      localStorage.setItem('ar_user_address', JSON.stringify(addressEditForm));
    } catch {}

    if (user?.id) {
      try {
        await fetch('/api/user/address', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            address: addressEditForm,
          }),
        });
      } catch {}
    }

    toast.success('Delivery address saved successfully! ✓', { title: 'Address Saved' });
    setActiveModal(null);
  };

  const handleLogoutAction = () => {
    logout();
    toast.info('You have been logged out successfully.', { title: 'Signed Out' });
    setActiveModal(null);
    router.push('/login');
  };

  const handleMenuClick = (tab: SectionTab) => {
    setActiveTab(tab);
    setActiveModal(tab);
  };

  // Show loading spinner while determining auth state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-between">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 size={36} className="animate-spin text-[#083028]" />
          <p className="text-xs text-gray-500 font-medium">Loading your account...</p>
        </div>
        <Footer />
      </div>
    );
  }

  const displayName = profileName || user?.name || user?.email?.split('@')[0] || 'My Account';
  const displayPhone = profilePhone || user?.phone || user?.email || '';

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-between">
      <Header />

      <main className="flex-1 py-4 sm:py-8 lg:py-10 px-3 sm:px-6 lg:px-12">
        <div className="max-w-6xl mx-auto">
          {/* Breadcrumb (Desktop) */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-gray-500 mb-6">
            <Link href="/" className="hover:text-[#083028] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-semibold">My Account</span>
          </div>

          {/* Responsive Layout: Single column on Mobile, 2-Column on Desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* ────────────────────────────────────────────────────────── */}
            {/* LEFT COLUMN: Profile Header + Menu Navigation             */}
            {/* ────────────────────────────────────────────────────────── */}
            <div className="lg:col-span-4 xl:col-span-4 space-y-3.5">
              {/* TOP PROFILE HEADER BANNER (Vibrant Red) */}
              <div className="bg-[#D81A24] text-white rounded-3xl p-5 sm:p-6 shadow-md relative overflow-hidden flex items-center justify-between">
                <div className="space-y-1 z-10 min-w-0 pr-3">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight truncate">
                    {displayName}
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-white/95 tracking-wide truncate">
                    {displayPhone}
                  </p>
                  <button
                    onClick={() => handleMenuClick('editProfile')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white pt-1 transition-colors"
                  >
                    <span>Edit Profile</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="relative z-10 flex-shrink-0">
                  <button
                    onClick={() => handleMenuClick('editProfile')}
                    className="w-16 h-16 sm:w-18 sm:h-18 rounded-full border-[3px] border-white overflow-hidden shadow-md bg-white/20 text-white flex items-center justify-center font-bold text-2xl uppercase hover:scale-105 transition-transform"
                    title="Edit Profile"
                  >
                    {displayName.charAt(0).toUpperCase()}
                  </button>
                </div>

                <div className="absolute -bottom-8 -right-8 w-32 h-32 bg-white/10 rounded-full pointer-events-none" />
                <div className="absolute -top-10 left-1/3 w-28 h-28 bg-white/5 rounded-full pointer-events-none" />
              </div>

              {/* MOBILE ONLY: Attractive Join WhatsApp Channel Button between Red Profile Box & My Wishlist */}
              <div className="lg:hidden">
                <a
                  href={WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-gradient-to-r from-[#DCFCE7] via-[#E9FDF1] to-[#D1FAE5] border border-[#86EFAC] hover:border-[#4ADE80] rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs active:scale-[0.99] transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#25D366] text-white flex items-center justify-center flex-shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                      <WhatsAppIcon className="w-6 h-6 fill-current" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-gray-900 text-sm leading-tight">
                        Join WhatsApp Channel
                      </p>
                      <p className="text-[11px] font-semibold text-gray-700 leading-snug mt-0.5">
                        नए होलसेल डिज़ाइन व ऑफ़र्स के लिए
                      </p>
                      <p className="text-[11px] text-gray-600 leading-snug">
                        (Get New Wholesale Designs &amp; Offers)
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-[#16A34A] flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </a>
              </div>

              {/* QUICK ACTION CARD: Wishlist */}
              <div>
                {/* Wishlist Card */}
                <Link
                  href="/wishlist"
                  className="bg-[#FFF0F2] border border-[#FFE0E4] hover:border-[#FFCCD3] rounded-2xl p-4 flex items-center justify-between shadow-2xs hover:shadow-xs transition-all duration-200 group"
                >
                  <div className="flex items-center gap-2.5">
                    <Heart
                      size={22}
                      className="text-[#E11D48] stroke-[2.2] group-hover:scale-110 transition-transform"
                    />
                    <span className="font-bold text-gray-900 text-sm">
                      My Wishlist
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>

              {/* MAIN MENU CARD LIST (Bank and Language removed as requested) */}
              <div className="bg-white rounded-3xl border border-gray-200/80 shadow-xs divide-y divide-gray-100 overflow-hidden">
                {/* 1. My Orders */}
                <button
                  onClick={() => handleMenuClick('orders')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'orders' ? 'bg-gray-100/80 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Package size={20} className={activeTab === 'orders' ? 'text-[#083028]' : 'text-gray-600'} />
                    <span className={`text-sm ${activeTab === 'orders' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                      My Orders
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* 1b. Notifications (Back in Stock Alerts) */}
                <button
                  onClick={() => handleMenuClick('notifications')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'notifications' ? 'bg-emerald-50/90 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Bell size={20} className={activeTab === 'notifications' ? 'text-[#083028]' : 'text-gray-600'} />
                    <span className={`text-sm ${activeTab === 'notifications' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                      Notifications
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {restockUnreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                        {restockUnreadCount}
                      </span>
                    )}
                    <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* 2. Saved Addresses */}
                <button
                  onClick={() => handleMenuClick('address')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'address' ? 'bg-gray-100/80 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <MapPin size={20} className={activeTab === 'address' ? 'text-[#083028]' : 'text-gray-600'} />
                    <span className={`text-sm ${activeTab === 'address' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                      Saved Addresses
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* 3. Contact Us */}
                <Link
                  href="/contact"
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left hover:bg-gray-50/80 transition-colors group"
                >
                  <div className="flex items-center gap-3.5">
                    <Phone size={20} className="text-gray-600 group-hover:text-[#083028]" />
                    <span className="font-semibold text-gray-800 text-sm">
                      Contact Us
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </Link>

                {/* 3b. DESKTOP ONLY: Join WhatsApp Channel right after Contact Us */}
                <a
                  href={WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden lg:flex w-full px-4 sm:px-5 py-3.5 items-center justify-between text-left hover:bg-emerald-50/70 transition-colors group"
                >
                  <div className="flex items-center gap-3.5">
                    <WhatsAppIcon className="w-5 h-5 fill-[#25D366] flex-shrink-0" />
                    <span className="font-semibold text-gray-800 group-hover:text-[#083028] text-sm">
                      Join WhatsApp Channel
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-[#25D366] group-hover:translate-x-0.5 transition-transform" />
                </a>

                {/* 4. Manufacturer / Sell to AR Garment */}
                <button
                  onClick={() => handleMenuClick('manufacturer')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'manufacturer' ? 'bg-emerald-50/90 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Factory size={20} className={activeTab === 'manufacturer' ? 'text-[#083028]' : 'text-amber-700'} />
                    <div>
                      <span className={`block text-sm ${activeTab === 'manufacturer' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                        Sell to AR Garment
                      </span>
                      <span className="block text-[10px] font-medium text-amber-700">
                        Manufacturer / Wholesaler Form
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* 5. About us */}
                <Link
                  href="/about"
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left hover:bg-gray-50/80 transition-colors group"
                >
                  <div className="flex items-center gap-3.5">
                    <Info size={20} className="text-gray-600 group-hover:text-[#083028]" />
                    <span className="font-semibold text-gray-800 text-sm">
                      About us
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </Link>

                {/* 5. Privacy Policy */}
                <button
                  onClick={() => handleMenuClick('privacy')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'privacy' ? 'bg-gray-100/80 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <ShieldCheck size={20} className={activeTab === 'privacy' ? 'text-[#083028]' : 'text-gray-600'} />
                    <span className={`text-sm ${activeTab === 'privacy' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                      Privacy Policy
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* 6. Return Policy */}
                <button
                  onClick={() => handleMenuClick('return')}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left transition-colors group ${
                    activeTab === 'return' ? 'bg-gray-100/80 font-bold' : 'hover:bg-gray-50/80'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <RotateCcw size={20} className={activeTab === 'return' ? 'text-[#083028]' : 'text-gray-600'} />
                    <span className={`text-sm ${activeTab === 'return' ? 'font-bold text-gray-900' : 'font-semibold text-gray-800'}`}>
                      Return Policy
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* 7. Logout */}
                <button
                  onClick={() => setActiveModal('logoutConfirm')}
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-left hover:bg-red-50/50 transition-colors group"
                >
                  <div className="flex items-center gap-3.5">
                    <LogOut size={20} className="text-[#DC2626] stroke-[2.2]" />
                    <span className="font-bold text-[#DC2626] text-sm">
                      Logout
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-red-300 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              {/* BOTTOM SOCIAL & BRANDING */}
              <div className="pt-3 pb-4 flex flex-col items-center justify-center gap-3">
                <div className="w-full">
                  <SocialChannelsBar
                    compact
                    youtubeUrl="https://youtube.com/@argarment_official?si=lTLuPwFemnqcMBHx"
                    facebookUrl="https://www.facebook.com/share/1ChbjmZUFF/"
                    instagramUrl="https://www.instagram.com/argarment_official/"
                  />
                </div>
                <p className="text-[11px] font-black tracking-widest text-gray-900 uppercase">
                  <span className="text-red-500">❤️</span> AR GARMENT <span className="text-red-500">❤️</span>
                </p>
              </div>
            </div>

            {/* ────────────────────────────────────────────────────────── */}
            {/* RIGHT COLUMN (DESKTOP ONLY): Full Dashboard Detail View   */}
            {/* ────────────────────────────────────────────────────────── */}
            <div className="hidden lg:block lg:col-span-8 xl:col-span-8">
              {/* 1. ORDERS PANE (Real DB Orders Only — Unified UI for Mobile, Tablet & Desktop) */}
              {activeTab === 'orders' && (
                <MyOrdersView
                  orders={orders}
                  loading={ordersLoading}
                  error={ordersError}
                  onOrdersUpdated={setOrders}
                />
              )}

              {/* 1b. NOTIFICATIONS PANE (Desktop) */}
              {activeTab === 'notifications' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <Bell size={22} className="text-[#083028]" />
                      <span>Back-in-Stock Notifications</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Alerts when products you requested are restocked by AR Garment
                    </p>
                  </div>

                  <UserNotificationsList />
                </div>
              )}

              {/* 2. SAVED ADDRESSES PANE (Real User Address Only) */}
              {activeTab === 'address' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <MapPin size={22} className="text-[#083028]" />
                      <span>Saved Delivery Address</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Manage your delivery address for fast checkout
                    </p>
                  </div>

                  {/* Address Display or Empty State */}
                  {savedAddress && savedAddress.addressLine1 ? (
                    <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 relative">
                      <span className="absolute top-4 right-4 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                        Current Delivery Address
                      </span>
                      <h3 className="font-bold text-gray-900 text-sm">{savedAddress.fullName}</h3>
                      <p className="text-xs text-gray-600 mt-1">{savedAddress.phone}</p>
                      <p className="text-xs text-gray-700 mt-2 leading-relaxed">
                        {savedAddress.addressLine1}
                        {savedAddress.addressLine2 && `, ${savedAddress.addressLine2}`}
                        <br />
                        {savedAddress.city}, {savedAddress.state} - {savedAddress.pincode}
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 text-xs text-amber-800">
                      No saved delivery address found. Please enter your address details below.
                    </div>
                  )}

                  {/* Edit / Update Form */}
                  <form onSubmit={handleSaveAddress} className="space-y-4 pt-2">
                    <h4 className="text-sm font-bold text-gray-900">
                      {savedAddress?.addressLine1 ? 'Update Address Details' : 'Add New Address'}
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Full Name</label>
                        <input
                          type="text"
                          value={addressEditForm.fullName}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, fullName: e.target.value })}
                          required
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Phone Number</label>
                        <input
                          type="text"
                          value={addressEditForm.phone}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, phone: e.target.value })}
                          required
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block font-bold text-gray-700 mb-1">Address Line 1</label>
                        <input
                          type="text"
                          value={addressEditForm.addressLine1}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, addressLine1: e.target.value })}
                          required
                          placeholder="Flat, House no., Building, Street"
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block font-bold text-gray-700 mb-1">Address Line 2 (Optional)</label>
                        <input
                          type="text"
                          value={addressEditForm.addressLine2 || ''}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, addressLine2: e.target.value })}
                          placeholder="Landmark, Area"
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">City</label>
                        <input
                          type="text"
                          value={addressEditForm.city}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, city: e.target.value })}
                          required
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">Pincode</label>
                        <input
                          type="text"
                          value={addressEditForm.pincode}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, pincode: e.target.value })}
                          required
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block font-bold text-gray-700 mb-1">State</label>
                        <select
                          value={addressEditForm.state}
                          onChange={(e) => setAddressEditForm({ ...addressEditForm, state: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-3 bg-[#083028] hover:bg-[#051e19] text-white font-bold text-xs rounded-xl transition-colors shadow-sm"
                    >
                      Save Delivery Address
                    </button>
                  </form>
                </div>
              )}


              {/* 3. MANUFACTURER / SELL TO AR GARMENT PANE (Desktop) */}
              {activeTab === 'manufacturer' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <Factory size={22} className="text-[#083028]" />
                      <span>Manufacturer — Sell to AR Garment</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Submit your factory/company details and the products you want to supply to AR Garment
                    </p>
                  </div>

                  <ManufacturerForm
                    userId={user?.id}
                    defaultOwnerName={profileName}
                    defaultPhone={profilePhone}
                    defaultEmail={profileEmail}
                    indianStates={INDIAN_STATES}
                  />
                </div>
              )}

              {/* 4. EDIT PROFILE PANE */}
              {activeTab === 'editProfile' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-6">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <Edit3 size={22} className="text-[#D81A24]" />
                      <span>Edit Personal Profile</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Keep your contact and login details updated
                    </p>
                  </div>

                  <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md text-xs">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#D81A24]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Phone Number</label>
                      <input
                        type="text"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="e.g. +91 9876543210"
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#D81A24]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={profileEmail}
                        onChange={(e) => setProfileEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#D81A24]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#D81A24] hover:bg-[#b8141d] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl transition-colors shadow-sm"
                    >
                      {savingProfile && (
                        <Loader2 size={14} className="animate-spin" />
                      )}
                      {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                    </button>
                  </form>
                </div>
              )}

              {/* 5. PRIVACY POLICY PANE */}
              {activeTab === 'privacy' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-5 text-xs text-gray-600 leading-relaxed">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <ShieldCheck size={22} className="text-[#083028]" />
                      <span>Privacy &amp; Security Policy</span>
                    </h2>
                  </div>
                  <p className="font-bold text-gray-900 text-sm">AR Garment Customer Privacy Policy</p>
                  <p>
                    At AR Garment, we value the trust you place in us. We are committed to protecting your personal information and wholesale trade credentials.
                  </p>
                  <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wider">1. Information We Collect</h4>
                  <p>
                    We collect your name, phone number, delivery address, and order history strictly to fulfill your orders and provide express wholesale customer support.
                  </p>
                  <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wider">2. Data Security &amp; Encryption</h4>
                  <p>
                    All your payment and contact information is encrypted through SSL/TLS protocols and never shared with unauthorized parties.
                  </p>
                </div>
              )}

              {/* 6. RETURN POLICY PANE */}
              {activeTab === 'return' && (
                <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 shadow-xs space-y-5 text-xs text-gray-600 leading-relaxed">
                  <div className="pb-4 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2.5">
                      <RotateCcw size={22} className="text-[#083028]" />
                      <span>Zone Return &amp; Exchange Policy</span>
                    </h2>
                  </div>
                  <p className="font-bold text-gray-900 text-sm">Hassle-Free Returns at AR Garment</p>
                  <p>
                    We stand behind the quality of every garment we supply. If you are not satisfied with your purchase, you can initiate a return or exchange within the active return window of your delivery zone from the date of delivery.
                  </p>
                  <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wider">1. Eligibility</h4>
                  <p>
                    Items must be unused, unwashed, with all original brand tags and packaging intact.
                  </p>
                  <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wider">2. Free Doorstep Pickup</h4>
                  <p>
                    Our courier partner will arrange doorstep pickup from your registered address within 24-48 business hours.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ────────────────────────────────────────────────────────── */}
      {/* MOBILE POPUP MODALS (Active only on small screens)         */}
      {/* ────────────────────────────────────────────────────────── */}

      {/* 1. EDIT PROFILE MODAL (Mobile) */}
      {activeModal === 'editProfile' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Edit3 size={18} className="text-[#D81A24]" />
                <span>Edit Profile</span>
              </h2>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="e.g. +91 9876543210"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-[#D81A24] text-white font-bold text-sm rounded-xl transition-colors shadow-md"
              >
                Save Profile
              </button>
            </form>
          </div>
        </div>
      )}


      {/* 3. ORDERS FULLSCREEN VIEW (Mobile) */}
      {activeModal === 'orders' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#F8FAFC] overflow-y-auto overscroll-contain">
          <div className="min-h-full pb-6">
            <MyOrdersView
              orders={orders}
              loading={ordersLoading}
              error={ordersError}
              onBack={() => setActiveModal(null)}
              onOrdersUpdated={setOrders}
            />
          </div>
        </div>
      )}

      {/* 3b. NOTIFICATIONS MODAL (Mobile) */}
      {activeModal === 'notifications' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Bell size={18} className="text-[#083028]" />
                <span>Notifications</span>
              </h2>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <UserNotificationsList onItemClick={() => setActiveModal(null)} />
            </div>
          </div>
        </div>
      )}

      {/* 4. ADDRESS MODAL (Mobile) */}
      {activeModal === 'address' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-xs">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <MapPin size={18} className="text-[#083028]" />
                <span>Saved Address</span>
              </h2>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveAddress} className="p-4 overflow-y-auto space-y-3">
              <div>
                <label className="block font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  value={addressEditForm.fullName}
                  onChange={(e) => setAddressEditForm({ ...addressEditForm, fullName: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-gray-50 border rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Phone</label>
                <input
                  type="text"
                  value={addressEditForm.phone}
                  onChange={(e) => setAddressEditForm({ ...addressEditForm, phone: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-gray-50 border rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Address Line 1</label>
                <input
                  type="text"
                  value={addressEditForm.addressLine1}
                  onChange={(e) => setAddressEditForm({ ...addressEditForm, addressLine1: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-gray-50 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">City</label>
                  <input
                    type="text"
                    value={addressEditForm.city}
                    onChange={(e) => setAddressEditForm({ ...addressEditForm, city: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Pincode</label>
                  <input
                    type="text"
                    value={addressEditForm.pincode}
                    onChange={(e) => setAddressEditForm({ ...addressEditForm, pincode: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border rounded-xl"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-[#083028] text-white font-bold rounded-xl"
              >
                Save Delivery Address
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4b. MANUFACTURER MODAL (Mobile) */}
      {activeModal === 'manufacturer' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Factory size={18} className="text-[#083028]" />
                <span>Manufacturer — Sell to AR Garment</span>
              </h2>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <ManufacturerForm
                userId={user?.id}
                defaultOwnerName={profileName}
                defaultPhone={profilePhone}
                defaultEmail={profileEmail}
                indianStates={INDIAN_STATES}
                onClose={() => setActiveModal(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* 5. PRIVACY MODAL (Mobile) */}
      {activeModal === 'privacy' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[80vh] flex flex-col shadow-2xl p-5 text-xs text-gray-600 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="text-base font-bold text-gray-900">Privacy Policy</h2>
              <button onClick={() => setActiveModal(null)}><X size={16} /></button>
            </div>
            <p>At AR Garment, your data is securely stored and protected with SSL encryption.</p>
          </div>
        </div>
      )}

      {/* 6. RETURN MODAL (Mobile) */}
      {activeModal === 'return' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[80vh] flex flex-col shadow-2xl p-5 text-xs text-gray-600 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="text-base font-bold text-gray-900">Return Policy</h2>
              <button onClick={() => setActiveModal(null)}><X size={16} /></button>
            </div>
            <p>Enjoy hassle-free returns within your zone&apos;s applicable return window of delivery with doorstep pickup.</p>
          </div>
        </div>
      )}

      {/* LOGOUT CONFIRMATION MODAL (Both Mobile & Desktop) */}
      {activeModal === 'logoutConfirm' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl text-center space-y-3">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-2">
              <LogOut size={26} strokeWidth={2.2} />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Sign Out?</h3>
            <p className="text-xs text-gray-500">
              Are you sure you want to sign out of your AR Garment account?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setActiveModal(null)}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleLogoutAction}
                className="flex-1 py-2.5 bg-[#DC2626] hover:bg-[#b91c1c] text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-[#083028] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
