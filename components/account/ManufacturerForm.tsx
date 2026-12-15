'use client';

import { useState } from 'react';
import { Factory, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { useToast } from '@/context/ToastContext';

const PRODUCT_CATEGORY_CHIPS = [
  'Sarees',
  'Kurtis & Sets',
  'Suits & Dress Material',
  'Top & T-Shirt',
  'Men Fashion',
  'Kids Fashion',
  'Blouse',
  'Dupatta',
  'Bottomwear',
];

interface ManufacturerFormProps {
  userId?: string;
  defaultOwnerName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  indianStates: string[];
  onClose?: () => void;
}

export default function ManufacturerForm({
  userId = '',
  defaultOwnerName = '',
  defaultPhone = '',
  defaultEmail = '',
  indianStates,
  onClose,
}: ManufacturerFormProps) {
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState('');
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Uttar Pradesh');
  const [pincode, setPincode] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [productsNote, setProductsNote] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [minOrderQty, setMinOrderQty] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const combinedProducts = [
      selectedCategories.length > 0 ? selectedCategories.join(', ') : '',
      productsNote.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    if (!combinedProducts) {
      setErrorMsg('Please select or describe the products you want to sell to AR Garment.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/manufacturers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          companyName: companyName.trim(),
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: pincode.trim(),
          productsToSell: combinedProducts,
          gstNumber: gstNumber.trim(),
          minOrderQty: minOrderQty.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit form');
      }

      setSubmitted(true);
      toast.success('Your manufacturer details have been submitted to AR Garment!', {
        title: 'Application Submitted',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setErrorMsg(msg);
      toast.error(msg, { title: 'Submission Error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setCompanyName('');
    setAddress('');
    setCity('');
    setPincode('');
    setSelectedCategories([]);
    setProductsNote('');
    setGstNumber('');
    setMinOrderQty('');
    setErrorMsg(null);
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="py-8 px-4 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 size={30} />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900">Manufacturer Request Submitted!</h3>
          <p className="text-xs text-gray-600 mt-1 max-w-md mx-auto">
            Thank you for applying to supply products to AR Garment. Our procurement team will review your company and product details and contact you soon.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleResetForm}
            className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
          >
            Submit Another Application
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[#083028] text-white text-xs font-bold hover:bg-[#051e19] transition"
            >
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 flex items-start gap-2.5">
        <Factory size={18} className="text-[#083028] flex-shrink-0 mt-0.5" />
        <p className="text-gray-700 leading-relaxed">
          Are you a garment manufacturer or wholesaler? Fill in your factory &amp; product details below to supply products directly to <strong>AR Garment</strong>.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 font-medium">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block font-bold text-gray-700 mb-1">
            Company / Factory Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
            placeholder="e.g. Shree Balaji Textiles Pvt Ltd"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">
            Owner Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            required
            placeholder="e.g. Rajesh Kumar"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">
            Phone / WhatsApp Number <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            placeholder="10-digit mobile number"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="company@example.com"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block font-bold text-gray-700 mb-1">
            Factory / Wholesale Address <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            placeholder="Plot No., Market / Textile Park, Street, Landmark"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">
            City <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            placeholder="e.g. Surat"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">
            Pincode <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={pincode}
            onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
            placeholder="6-digit pincode"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          />
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">State</label>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
          >
            {indianStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-gray-700 mb-1">GST Number (Optional)</label>
          <input
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
            placeholder="e.g. 24ABCDE1234F1Z5"
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028] uppercase"
          />
        </div>
      </div>

      {/* Products to sell to AR Garment */}
      <div className="space-y-2 pt-1">
        <label className="block font-bold text-gray-700">
          What Products Do You Want to Sell to AR Garment? <span className="text-red-500">*</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {PRODUCT_CATEGORY_CHIPS.map((cat) => {
            const active = selectedCategories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                  active
                    ? 'bg-[#083028] text-white border-[#083028]'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-[#083028]/40'
                }`}
              >
                {active ? `✓ ${cat}` : cat}
              </button>
            );
          })}
        </div>
        <textarea
          rows={3}
          value={productsNote}
          onChange={(e) => setProductsNote(e.target.value)}
          placeholder="Describe your garments, fabric types, wholesale price range, or catalog details (e.g. Cotton Printed Kurtis ₹220-₹450, Banarasi Sarees, etc.)"
          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
        />
      </div>

      <div>
        <label className="block font-bold text-gray-700 mb-1">
          Minimum Order Qty / Supply Capacity (Optional)
        </label>
        <input
          type="text"
          value={minOrderQty}
          onChange={(e) => setMinOrderQty(e.target.value)}
          placeholder="e.g. Min 50 sets / 500 pieces per week"
          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-1 focus:ring-[#083028]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto px-6 py-3 bg-[#083028] hover:bg-[#051e19] disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-colors shadow-sm inline-flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            <span>Submitting...</span>
          </>
        ) : (
          <>
            <Factory size={15} />
            <span>Submit Manufacturer Form</span>
          </>
        )}
      </button>
    </form>
  );
}
