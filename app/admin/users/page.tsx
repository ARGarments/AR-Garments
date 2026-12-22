'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Mail,
  Phone,
  Factory,
  MapPin,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Package,
  Loader2,
  RefreshCw,
} from 'lucide-react';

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

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
] as const;

function formatDate(iso: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name: string) {
  if (!name) return 'M';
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

export default function AdminManufacturersPage() {
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchManufacturers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/manufacturers', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load manufacturers');
      const data = await res.json();
      setManufacturers(Array.isArray(data?.manufacturers) ? data.manufacturers : []);
    } catch {
      setError('Failed to load manufacturer applications.');
      setManufacturers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManufacturers();
  }, []);

  const handleStatusChange = async (id: string, nextStatus: string) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch('/api/manufacturers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not update status');
      }
      setManufacturers((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: nextStatus } : m))
      );
      setStatusMessage(`✓ Manufacturer status updated to "${nextStatus}"`);
      setTimeout(() => setStatusMessage(''), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { all: manufacturers.length, pending: 0, reviewed: 0, approved: 0, rejected: 0 };
    for (const m of manufacturers) {
      const s = (m.status || 'pending').toLowerCase();
      if (s === 'approved') counts.approved += 1;
      else if (s === 'reviewed') counts.reviewed += 1;
      else if (s === 'rejected') counts.rejected += 1;
      else counts.pending += 1;
    }
    return counts;
  }, [manufacturers]);

  const filteredManufacturers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return manufacturers.filter((m) => {
      const st = (m.status || 'pending').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return [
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
        .includes(q);
    });
  }, [manufacturers, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
            <Factory className="text-[#083028]" size={26} />
            Manufacturers (Sell to AR Garment)
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading
              ? 'Loading manufacturers...'
              : `${manufacturers.length} manufacturer application${manufacturers.length !== 1 ? 's' : ''} in database`}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {statusMessage && (
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl">
              {statusMessage}
            </span>
          )}
          <button
            type="button"
            onClick={fetchManufacturers}
            className="p-2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-xl transition shadow-xs"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          <Link
            href="/admin"
            className="flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-3.5 py-2 rounded-xl transition shadow-xs"
          >
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'pending', 'reviewed', 'approved', 'rejected'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                statusFilter === key
                  ? 'bg-[#083028] text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {key} ({statusCounts[key]})
            </button>
          ))}
        </div>

        <div className="relative w-full md:max-w-sm">
          <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search company, owner, city, phone, or products..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#083028]"
          />
        </div>
      </div>

      {error && (
        <div className="text-xs bg-amber-50 border border-amber-200 text-amber-700 px-4 py-2.5 rounded-xl">
          ⚠ {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-[#083028] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredManufacturers.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
          <Factory size={48} className="mx-auto text-gray-300 mb-3" />
          <h3 className="text-base font-bold text-gray-800">
            {searchQuery || statusFilter !== 'all'
              ? 'No matching manufacturer records'
              : 'No Manufacturer Applications Yet'}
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
                <div className="flex items-center gap-2.5 flex-wrap">
                  {getStatusBadge(m.status)}
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`mfg-status-${m.id}`}
                      className="text-[11px] font-semibold text-gray-500"
                    >
                      Update Status:
                    </label>
                    <select
                      id={`mfg-status-${m.id}`}
                      value={(m.status || 'pending').toLowerCase()}
                      disabled={updatingId === m.id}
                      onChange={(e) => handleStatusChange(m.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] disabled:opacity-50 cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {updatingId === m.id && (
                      <Loader2 size={14} className="animate-spin text-[#083028]" />
                    )}
                  </div>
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
  );
}
