'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  ArrowLeft,
  Mail,
  Phone,
  Calendar,
  ShoppingBag,
  Factory,
  MapPin,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Package,
} from 'lucide-react';

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  orderCount?: number;
}

interface Manufacturer {
  id: string;
  userId: string;
  companyName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  productsToSell: string;
  gstNumber: string;
  minOrderQty: string;
  status: 'pending' | 'reviewed' | 'approved' | 'rejected' | string;
  adminNote: string;
  createdAt: string;
}

function formatDate(iso: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name: string) {
  if (!name) return 'U';
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getStatusBadge(status: string) {
  const s = (status || 'pending').toLowerCase();
  if (s === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 size={11} /> Approved
      </span>
    );
  }
  if (s === 'reviewed') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
        <Eye size={11} /> Reviewed
      </span>
    );
  }
  if (s === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
        <XCircle size={11} /> Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
      <Clock size={11} /> Pending
    </span>
  );
}

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState<'customers' | 'manufacturers'>('customers');
  const [users, setUsers] = useState<User[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [mfgLoading, setMfgLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mfgError, setMfgError] = useState<string | null>(null);
  const [mfgSearch, setMfgSearch] = useState('');

  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await fetch('/api/auth/users', { cache: 'no-store' });
        if (!res.ok) throw new Error('API error');
        const data = await res.json();
        setUsers(Array.isArray(data) ? data : []);
      } catch {
        setError('Failed to load registered users from database.');
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }

    async function fetchManufacturers() {
      try {
        const res = await fetch('/api/manufacturers', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load manufacturers');
        const data = await res.json();
        setManufacturers(Array.isArray(data?.manufacturers) ? data.manufacturers : []);
      } catch {
        setMfgError('Failed to load manufacturer applications.');
        setManufacturers([]);
      } finally {
        setMfgLoading(false);
      }
    }

    fetchUsers();
    fetchManufacturers();
  }, []);

  const filteredManufacturers = useMemo(() => {
    const q = mfgSearch.trim().toLowerCase();
    if (!q) return manufacturers;
    return manufacturers.filter((m) =>
      [
        m.companyName,
        m.ownerName,
        m.phone,
        m.email,
        m.city,
        m.state,
        m.pincode,
        m.productsToSell,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [manufacturers, mfgSearch]);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
            {activeTab === 'customers' ? (
              <Users className="text-[#083028]" size={26} />
            ) : (
              <Factory className="text-[#083028]" size={26} />
            )}
            {activeTab === 'customers' ? 'Registered Customers' : 'Manufacturers (Sell to AR Garment)'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {activeTab === 'customers'
              ? loading
                ? 'Loading users...'
                : `${users.length} registered customer${users.length !== 1 ? 's' : ''} in database`
              : mfgLoading
              ? 'Loading manufacturers...'
              : `${manufacturers.length} manufacturer application${manufacturers.length !== 1 ? 's' : ''} in database`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-3.5 py-2 rounded-xl transition shadow-xs"
          >
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </div>
      </div>

      {/* Tab Switcher: Registered Customers vs Manufacturers */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'customers'
              ? 'bg-[#083028] text-white shadow-xs'
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <Users size={14} />
          <span>Registered Customers</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              activeTab === 'customers' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            {users.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('manufacturers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'manufacturers'
              ? 'bg-[#083028] text-white shadow-xs'
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <Factory size={14} />
          <span>Manufacturers</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              activeTab === 'manufacturers' ? 'bg-amber-400 text-gray-950' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {manufacturers.length}
          </span>
        </button>
      </div>

      {/* ── TAB 1: REGISTERED CUSTOMERS ───────────────────────────────────────── */}
      {activeTab === 'customers' && (
        <>
          {error && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-700 px-4 py-2.5 rounded-xl">
              ⚠ {error}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center items-center h-48">
              <div className="w-8 h-8 border-4 border-[#083028] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
              <Users size={48} className="mx-auto text-gray-300 mb-3" />
              <h3 className="text-base font-bold text-gray-800">No Registered Users in Database</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                When users register on your website, their account details and order history will show up here directly from Supabase.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[#083028] text-white">
                    <tr>
                      <th className="text-left px-5 py-3.5 font-semibold">#</th>
                      <th className="text-left px-5 py-3.5 font-semibold">Name</th>
                      <th className="text-left px-5 py-3.5 font-semibold">Email</th>
                      <th className="text-left px-5 py-3.5 font-semibold">Phone</th>
                      <th className="text-left px-5 py-3.5 font-semibold">Joined Date</th>
                      <th className="text-left px-5 py-3.5 font-semibold">Orders Placed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user, idx) => (
                      <tr
                        key={user.id}
                        className={`border-t border-gray-100 hover:bg-[#083028]/5 transition ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'
                        }`}
                      >
                        <td className="px-5 py-4 text-gray-400 font-mono text-xs">{idx + 1}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-[#083028] text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {getInitials(user.name)}
                            </span>
                            <div>
                              <span className="font-semibold text-gray-800 block">{user.name}</span>
                              <span className="text-[11px] text-gray-400 font-mono">ID: {user.id}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-gray-600 font-medium">{user.email}</td>
                        <td className="px-5 py-4 text-gray-600">{user.phone || '—'}</td>
                        <td className="px-5 py-4 text-gray-600">{formatDate(user.createdAt)}</td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1.5 bg-[#083028]/10 text-[#083028] text-xs font-semibold px-2.5 py-1 rounded-full">
                            <ShoppingBag size={12} />
                            {user.orderCount ?? 0} {user.orderCount === 1 ? 'order' : 'orders'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-4">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-full bg-[#083028] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {getInitials(user.name)}
                      </span>
                      <div>
                        <p className="font-semibold text-gray-800">{user.name}</p>
                        <p className="text-xs text-gray-400 font-mono truncate max-w-[180px]">{user.id}</p>
                      </div>
                      <span className="ml-auto inline-flex items-center gap-1 bg-[#083028]/10 text-[#083028] text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">
                        <ShoppingBag size={11} />
                        {user.orderCount ?? 0} orders
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs text-gray-600 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-2">
                        <Mail size={13} className="text-[#B8860B] shrink-0" />
                        <span className="truncate">{user.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone size={13} className="text-[#B8860B] shrink-0" />
                        <span>{user.phone || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar size={13} className="text-[#B8860B] shrink-0" />
                        <span>Joined {formatDate(user.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* ── TAB 2: MANUFACTURERS (SELL TO AR GARMENT) ─────────────────────────── */}
      {activeTab === 'manufacturers' && (
        <div className="space-y-4">
          {mfgError && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-700 px-4 py-2.5 rounded-xl">
              ⚠ {mfgError}
            </div>
          )}

          {/* Search bar */}
          <div className="relative max-w-md">
            <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={mfgSearch}
              onChange={(e) => setMfgSearch(e.target.value)}
              placeholder="Search company, owner, city, phone, or products..."
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#083028]"
            />
          </div>

          {mfgLoading ? (
            <div className="flex justify-center items-center h-48">
              <div className="w-8 h-8 border-4 border-[#083028] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredManufacturers.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
              <Factory size={48} className="mx-auto text-gray-300 mb-3" />
              <h3 className="text-base font-bold text-gray-800">
                {mfgSearch ? 'No matching manufacturer records' : 'No Manufacturer Applications Yet'}
              </h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                When manufacturers or wholesalers submit the &quot;Sell to AR Garment&quot; form from their account sidebar, all company, owner, location, and product details will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredManufacturers.map((m) => (
                <div
                  key={m.id}
                  className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#083028] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {getInitials(m.companyName)}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-gray-900">{m.companyName}</h3>
                        <p className="text-xs text-gray-500">
                          Owner: <span className="font-semibold text-gray-800">{m.ownerName}</span> • Submitted {formatDate(m.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {getStatusBadge(m.status)}
                      {m.gstNumber && (
                        <span className="text-[11px] font-mono bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full">
                          GST: {m.gstNumber}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <p className="text-gray-400 uppercase text-[10px] font-bold tracking-wider">Contact</p>
                      <p className="font-bold text-gray-800 flex items-center gap-1.5">
                        <Phone size={13} className="text-[#083028]" /> {m.phone}
                      </p>
                      {m.email && (
                        <p className="text-gray-600 flex items-center gap-1.5">
                          <Mail size={13} className="text-[#083028]" /> {m.email}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-gray-400 uppercase text-[10px] font-bold tracking-wider">Location</p>
                      <p className="text-gray-700 flex items-start gap-1.5">
                        <MapPin size={13} className="text-[#083028] mt-0.5 flex-shrink-0" />
                        <span>
                          {m.address}, {m.city}
                          {m.state ? `, ${m.state}` : ''} — <strong>{m.pincode}</strong>
                        </span>
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                        Products to Sell to AR Garment
                      </p>
                      <p className="font-semibold text-[#083028] flex items-start gap-1.5">
                        <Package size={13} className="mt-0.5 flex-shrink-0" />
                        <span>{m.productsToSell}</span>
                      </p>
                      {m.minOrderQty && (
                        <p className="text-[11px] text-gray-500">MOQ / Capacity: {m.minOrderQty}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
