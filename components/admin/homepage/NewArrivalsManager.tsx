'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ExternalLink,
  Plus,
  Search,
  ArrowUp,
  ArrowDown,
  Check,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Product } from '@/lib/adminData';

export default function NewArrivalsManager() {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPicker, setShowPicker] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      const data: Record<string, unknown>[] = await res.json();
      if (!Array.isArray(data)) {
        setAllProducts([]);
        return;
      }
      setAllProducts(
        data.map((d) => ({
          id: String(d.id || ''),
          name: String(d.name || ''),
          price: String(d.price || ''),
          pricePerPiece: Number(d.price_per_piece || 0),
          category: String(d.category || ''),
          image: String(d.image || ''),
          active: d.active !== false,
          isNewArrival: Boolean(d.is_new_arrival),
          isBestSeller: Boolean(d.is_best_seller),
          order: typeof d.sort_order === 'number' ? d.sort_order : Number(d.sort_order || 0),
        }))
      );
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const newArrivals = useMemo(
    () =>
      allProducts
        .filter((p) => p.isNewArrival)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [allProducts]
  );

  const availableToAdd = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts
      .filter((p) => !p.isNewArrival)
      .filter((p) =>
        !q
          ? true
          : p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q)
      );
  }, [allProducts, searchQuery]);

  const addToSection = async (product: Product) => {
    setSavingId(product.id);
    const maxOrder = newArrivals.reduce((max, p) => Math.max(max, p.order ?? 0), 0);
    const nextOrder = maxOrder + 1;
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isNewArrival: true, order: nextOrder }),
      });
      if (!res.ok) throw new Error('Failed');
      setAllProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, isNewArrival: true, order: nextOrder } : p
        )
      );
      flash('✓ Added to New Arrivals!');
    } catch {
      alert('Failed to add product to New Arrivals.');
    } finally {
      setSavingId(null);
    }
  };

  const moveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newArrivals.length) return;

    const reordered = [...newArrivals];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    // Assign clean sequential sort_order numbers starting from 1
    const updatedOrderMap = new Map<string, number>();
    reordered.forEach((item, idx) => {
      updatedOrderMap.set(item.id, idx + 1);
    });

    setAllProducts((prev) =>
      prev.map((p) =>
        updatedOrderMap.has(p.id) ? { ...p, order: updatedOrderMap.get(p.id)! } : p
      )
    );

    try {
      await Promise.all(
        reordered.map((item, idx) =>
          fetch(`/api/products?id=${encodeURIComponent(item.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order: idx + 1 }),
          })
        )
      );
      flash('✓ Order saved for Home Page!');
    } catch {
      alert('Failed to save display order.');
    }
  };

  const toggleActive = async (product: Product) => {
    setSavingId(product.id);
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !product.active }),
      });
      if (!res.ok) throw new Error('Failed');
      setAllProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, active: !p.active } : p))
      );
      flash('✓ Visibility updated!');
    } catch {
      alert('Failed to update product.');
    } finally {
      setSavingId(null);
    }
  };

  const removeFromSection = async (product: Product) => {
    if (!confirm(`Remove "${product.name}" from New Arrivals section?`)) return;
    setSavingId(product.id);
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isNewArrival: false }),
      });
      if (!res.ok) throw new Error('Failed');
      setAllProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isNewArrival: false } : p))
      );
      flash('✓ Removed from New Arrivals!');
    } catch {
      alert('Failed to remove product.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">New Arrivals (Home Page Section)</h2>
          <p className="text-sm text-gray-500">
            {loading
              ? 'Loading...'
              : `${newArrivals.filter((p) => p.active).length} active · ${newArrivals.length} selected for home page`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {savedMsg && (
            <span className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full font-semibold">
              {savedMsg}
            </span>
          )}
          <button
            type="button"
            onClick={load}
            className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-500"
            title="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => setShowPicker((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#083028] text-white px-3.5 py-2 rounded-xl hover:bg-[#051e19] transition-colors"
          >
            <Plus size={14} /> {showPicker ? 'Hide Product Picker' : 'Add Products'}
          </button>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#083028] border border-[#083028] px-3 py-2 rounded-xl hover:bg-[#083028] hover:text-white transition-colors"
          >
            <ExternalLink size={13} /> Full Catalog
          </Link>
        </div>
      </div>

      {/* Selected Products shown in Landing Page New Arrivals */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Shown on Landing Page (In Display Order)
          </h3>
          <span className="text-[11px] text-gray-400">Use ▲ ▼ arrows to change homepage order</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 gap-3 text-gray-400">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">Loading from database...</span>
          </div>
        ) : newArrivals.length === 0 ? (
          <div className="text-center py-10 text-gray-400 bg-gray-50 rounded-2xl border border-gray-100">
            <p className="text-sm font-medium">No New Arrivals selected yet.</p>
            <p className="text-xs mt-1">Select any product below to show it in the landing page New Arrivals section.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {newArrivals.map((product, idx) => (
              <div
                key={product.id}
                className={`flex items-center gap-2.5 sm:gap-4 p-3 sm:p-3.5 rounded-xl border transition-all ${
                  product.active ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100 opacity-60'
                }`}
              >
                <span className="text-xs font-extrabold text-[#083028] bg-[#083028]/10 w-6 h-6 rounded-full flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 relative">
                  <Image
                    src={product.image || '/home-images/logo.png'}
                    alt={product.name}
                    fill
                    className="object-contain"
                    sizes="52px"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 text-xs sm:text-sm truncate">{product.name}</p>
                  <p className="text-xs font-bold text-[#083028]">
                    {product.pricePerPiece && product.pricePerPiece > 0
                      ? `₹${product.pricePerPiece.toLocaleString('en-IN')} / pc`
                      : product.price}
                    {product.category ? ` • ${product.category}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOrder(idx, 'up')}
                    title="Move Up"
                    className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === newArrivals.length - 1}
                    onClick={() => moveOrder(idx, 'down')}
                    title="Move Down"
                    className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={savingId === product.id}
                    onClick={() => toggleActive(product)}
                    title={product.active ? 'Hide from storefront' : 'Show on storefront'}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                      product.active
                        ? 'bg-green-50 text-green-600 hover:bg-green-100'
                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                    }`}
                  >
                    {product.active ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <button
                    type="button"
                    disabled={savingId === product.id}
                    onClick={() => removeFromSection(product)}
                    title="Remove from New Arrivals"
                    className="w-8 h-8 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-700 flex items-center justify-center transition-colors text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Products Picker */}
      {showPicker && !loading && (
        <div className="pt-4 border-t border-gray-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Add Any Product to New Arrivals ({availableToAdd.length} available)
            </h3>
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products or category..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
            </div>
          </div>

          {availableToAdd.length === 0 ? (
            <p className="text-xs text-gray-400 py-4 text-center bg-gray-50 rounded-xl">
              {searchQuery ? 'No matching products found.' : 'All products are already included in New Arrivals.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {availableToAdd.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-200 bg-gray-50/50 hover:bg-white transition"
                >
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-white border border-gray-100 shrink-0 relative">
                    <Image
                      src={product.image || '/home-images/logo.png'}
                      alt={product.name}
                      fill
                      className="object-contain"
                      sizes="40px"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-900 truncate">{product.name}</p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {product.pricePerPiece && product.pricePerPiece > 0
                        ? `₹${product.pricePerPiece.toLocaleString('en-IN')} / pc`
                        : product.price}
                      {product.category ? ` • ${product.category}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingId === product.id}
                    onClick={() => addToSection(product)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#083028] hover:bg-[#051e19] text-white text-[11px] font-bold shrink-0 disabled:opacity-50"
                  >
                    {savingId === product.id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Check size={12} />
                    )}
                    <span>Add</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
