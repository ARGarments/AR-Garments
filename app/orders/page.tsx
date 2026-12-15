'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MyOrdersView from '@/components/account/MyOrdersView';
import { useAuth } from '@/context/AuthContext';
import type { Order } from '@/lib/orders';

export default function OrdersPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/orders');
    }
  }, [authLoading, user, router]);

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

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-between">
      <Header />
      <main className="flex-1 py-4 sm:py-8 px-2.5 sm:px-6 lg:px-12">
        <div className="max-w-4xl mx-auto">
          <MyOrdersView
            orders={orders}
            loading={authLoading || ordersLoading}
            error={ordersError}
            onBack={() => router.push('/account')}
            onOrdersUpdated={setOrders}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
