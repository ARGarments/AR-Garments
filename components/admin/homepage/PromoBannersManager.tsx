'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Monitor,
  Pencil,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { PromotionalBannerItem } from '@/lib/promotionalBanners';

interface DraftBanner {
  id?: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  image: string;
  mobileImage: string;
  active: boolean;
}

export default function PromoBannersManager() {
  const [banners, setBanners] = useState<PromotionalBannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DraftBanner | null>(null);
  const [uploadingTarget, setUploadingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const formRef = useRef<HTMLDivElement>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const loadBanners = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/promotional-banners', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load promotional banners');
      setBanners(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load promotional banners.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const openEdit = (banner: PromotionalBannerItem) => {
    setEditing({
      id: banner.id,
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
      buttonLink: banner.buttonLink,
      image: banner.image,
      mobileImage: banner.mobileImage || '',
      active: banner.active,
    });
    setErrorMsg('');
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  const cancelEdit = () => {
    setEditing(null);
    setErrorMsg('');
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'desktop' | 'mobile'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 10MB limit.');
      return;
    }

    setUploadingTarget(target);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', '/promotional-banners');
      fd.append('fileName', `promo_${target}_${Date.now()}`);

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'ImageKit upload failed');
      }

      setEditing((prev) =>
        prev
          ? {
              ...prev,
              [target === 'mobile' ? 'mobileImage' : 'image']: data.url,
            }
          : null
      );
      flash(
        target === 'mobile'
          ? 'Mobile image uploaded. Click Save to publish.'
          : 'Banner image uploaded. Click Save to publish.'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingTarget(null);
      e.target.value = '';
    }
  };

  const saveBanner = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      setErrorMsg('Banner title cannot be empty.');
      return;
    }
    if (!editing.image.trim()) {
      setErrorMsg('Please upload or provide a banner image.');
      return;
    }
    if (editing.image.startsWith('blob:') || editing.mobileImage.startsWith('blob:')) {
      setErrorMsg('Temporary preview URL cannot be saved. Please re-upload to ImageKit.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/promotional-banners?id=${encodeURIComponent(editing.id || '')}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: editing.title,
            subtitle: editing.subtitle,
            buttonText: editing.buttonText || 'Shop Now',
            buttonLink: editing.buttonLink || '/category',
            image: editing.image,
            mobileImage: editing.mobileImage || '',
            active: editing.active,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      setBanners(Array.isArray(data) ? data : []);
      setEditing(null);
      flash('Promotional banner updated!');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (banner: PromotionalBannerItem) => {
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/promotional-banners?id=${encodeURIComponent(banner.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: !banner.active }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setBanners(Array.isArray(data) ? data : []);
      flash(!banner.active ? 'Banner is now visible on homepage.' : 'Banner hidden from homepage.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const deleteBanner = async (id: string) => {
    if (!confirm('Delete this promotional banner card permanently?')) return;
    setErrorMsg('');
    try {
      const res = await fetch(`/api/promotional-banners?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setBanners(Array.isArray(data) ? data : []);
      if (editing?.id === id) {
        setEditing(null);
      }
      flash('Promotional banner deleted.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete banner.');
    }
  };

  const moveBanner = async (id: string, dir: 'up' | 'down') => {
    const idx = banners.findIndex((b) => b.id === id);
    if (
      idx === -1 ||
      (dir === 'up' && idx === 0) ||
      (dir === 'down' && idx === banners.length - 1)
    ) {
      return;
    }

    const reordered = [...banners];
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    setBanners(reordered);

    try {
      const res = await fetch('/api/promotional-banners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reorder',
          orderedIds: reordered.map((b) => b.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reorder failed');
      setBanners(Array.isArray(data) ? data : reordered);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reorder banners.');
      loadBanners();
    }
  };

  const activeCount = banners.filter((b) => b.active).length;
  const previewSrc =
    previewMode === 'mobile' && editing?.mobileImage
      ? editing.mobileImage
      : editing?.image || '';
  const previewBtnLabel = editing?.buttonText?.includes('→')
    ? editing.buttonText
    : `${editing?.buttonText || 'Shop Now'} →`;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            Promotional Banners (Festive / Wedding / Everyday)
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            {loading
              ? 'Loading...'
              : `${activeCount} of ${banners.length} banner cards active on homepage.`}
          </p>
        </div>

        {statusMsg && (
          <span className="text-xs sm:text-sm text-green-700 font-medium bg-green-50 px-3 py-1.5 rounded-lg border border-green-200">
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 size={18} className="animate-spin text-[#083028]" />
          Loading promotional banners...
        </div>
      ) : banners.length === 0 ? (
        <div className="text-center py-12 px-4 border border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
          <p className="text-sm text-gray-500">No promotional banner cards found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {banners.map((banner, idx) => (
            <div
              key={banner.id}
              className={`border rounded-2xl p-3.5 sm:p-4 transition-all ${
                banner.active
                  ? 'border-gray-200 bg-white hover:border-[#D4AF37]'
                  : 'border-gray-200 bg-gray-50/70 opacity-75'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex flex-col min-[420px]:flex-row items-start min-[420px]:items-center gap-3 min-w-0 flex-1">
                  {/* Reorder + Thumbnail */}
                  <div className="flex items-center gap-2.5 w-full min-[420px]:w-auto">
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveBanner(banner.id, 'up')}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBanner(banner.id, 'down')}
                        disabled={idx === banners.length - 1}
                        aria-label="Move down"
                        className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25"
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>

                    <div className="w-full min-[420px]:w-28 h-32 min-[420px]:h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 relative border border-gray-200">
                      <Image
                        src={banner.image || '/home-images/hero-image3.jpg'}
                        alt={banner.title}
                        fill
                        className="object-cover object-top"
                        sizes="(max-width: 420px) 100vw, 112px"
                      />
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="min-w-0 w-full">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#083028]/10 text-[#083028]">
                        Card #{idx + 1}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          banner.active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {banner.active ? 'Visible' : 'Hidden'}
                      </span>
                      {banner.mobileImage ? (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          Custom Mobile Image
                        </span>
                      ) : null}
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm sm:text-base truncate">
                      {banner.title}
                    </h3>
                    {banner.subtitle && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">{banner.subtitle}</p>
                    )}
                    <p className="text-[11px] text-gray-400 mt-1 truncate">
                      Button: <span className="font-medium text-gray-600">{banner.buttonText}</span>{' '}
                      • Link: <span className="font-mono">{banner.buttonLink}</span>
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100 sm:pt-0 sm:border-t-0 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleActive(banner)}
                    title={banner.active ? 'Hide on homepage' : 'Show on homepage'}
                    className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      banner.active
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {banner.active ? <Eye size={13} /> : <EyeOff size={13} />}
                    <span className="sm:hidden">{banner.active ? 'Visible' : 'Hidden'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEdit(banner)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#083028] text-white hover:bg-[#051e19] text-xs font-semibold transition-colors"
                  >
                    <Pencil size={13} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteBanner(banner.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 text-xs font-semibold transition-colors"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Panel */}
      {editing && (
        <div
          ref={formRef}
          className="bg-gray-50 border border-[#D4AF37] rounded-2xl p-4 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-gray-900">
                {`Edit "${editing.title || 'Banner'}"`}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Upload an image to ImageKit and customize the heading, subtitle, button, and link.
              </p>
            </div>
            <button
              type="button"
              onClick={cancelEdit}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Banner Title *
              </label>
              <input
                type="text"
                value={editing.title}
                placeholder="e.g. Festive Collection"
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, title: e.target.value } : null))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Subtitle
              </label>
              <input
                type="text"
                value={editing.subtitle}
                placeholder="e.g. Celebrate in Every Thread"
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, subtitle: e.target.value } : null))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Button Text
              </label>
              <input
                type="text"
                value={editing.buttonText}
                placeholder="Shop Now"
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, buttonText: e.target.value } : null))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Button Destination URL
              </label>
              <input
                type="text"
                value={editing.buttonLink}
                placeholder="/category?category=Sarees"
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, buttonLink: e.target.value } : null))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            {/* Desktop Image Upload */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Banner Image (ImageKit CDN) *
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed text-xs sm:text-sm font-medium cursor-pointer transition-colors shrink-0 ${
                    uploadingTarget === 'desktop'
                      ? 'border-gray-300 bg-gray-100 text-gray-400 cursor-wait'
                      : 'border-[#083028]/30 bg-white hover:border-[#083028] text-[#083028]'
                  }`}
                >
                  {uploadingTarget === 'desktop' ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Uploading...
                    </>
                  ) : (
                    <>
                      <ImagePlus size={15} /> {editing.image ? 'Replace Image' : 'Upload Image'}
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => handleImageUpload(e, 'desktop')}
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={editing.image}
                  onChange={(e) =>
                    setEditing((prev) => (prev ? { ...prev, image: e.target.value } : null))
                  }
                  placeholder="https://ik.imagekit.io/... or /home-images/..."
                  className="w-full sm:flex-1 px-3.5 py-2.5 text-xs border border-gray-300 rounded-xl bg-white focus:outline-none focus:border-[#083028]"
                />
              </div>
            </div>

            {/* Optional Mobile Image Upload */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Mobile Image <span className="text-gray-400 font-normal">(Optional — auto-scales desktop image if empty)</span>
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed text-xs sm:text-sm font-medium cursor-pointer transition-colors shrink-0 ${
                    uploadingTarget === 'mobile'
                      ? 'border-gray-300 bg-gray-100 text-gray-400 cursor-wait'
                      : 'border-gray-300 bg-white hover:border-[#083028] text-gray-700'
                  }`}
                >
                  {uploadingTarget === 'mobile' ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Uploading...
                    </>
                  ) : (
                    <>
                      <Smartphone size={15} />{' '}
                      {editing.mobileImage ? 'Replace Mobile Image' : 'Upload Mobile Image'}
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => handleImageUpload(e, 'mobile')}
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={editing.mobileImage}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, mobileImage: e.target.value } : null
                    )
                  }
                  placeholder="Optional mobile-specific image URL"
                  className="w-full sm:flex-1 px-3.5 py-2.5 text-xs border border-gray-300 rounded-xl bg-white focus:outline-none focus:border-[#083028]"
                />

                {editing.mobileImage && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditing((prev) => (prev ? { ...prev, mobileImage: '' } : null))
                    }
                    className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 shrink-0"
                  >
                    Clear Mobile
                  </button>
                )}
              </div>
            </div>

            {/* Active Toggle */}
            <div className="md:col-span-2 flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  setEditing((prev) => (prev ? { ...prev, active: !prev.active } : null))
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  editing.active ? 'bg-[#083028]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    editing.active ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-gray-700">
                {editing.active ? 'Visible on Homepage' : 'Hidden from Homepage'}
              </span>
            </div>

            {/* Responsive Live Preview */}
            {previewSrc && (
              <div className="md:col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-gray-600">
                    Responsive Live Preview
                  </label>
                  <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('desktop')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        previewMode === 'desktop'
                          ? 'bg-[#083028] text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Monitor size={12} /> Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('mobile')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        previewMode === 'mobile'
                          ? 'bg-[#083028] text-white'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      <Smartphone size={12} /> Mobile
                    </button>
                  </div>
                </div>

                <div
                  className={`relative rounded-2xl overflow-hidden bg-[#1e1d1a] transition-all ${
                    previewMode === 'mobile' ? 'max-w-[360px] mx-auto border-4 border-gray-800' : 'w-full max-w-md'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewSrc}
                    alt={editing.title || 'Preview'}
                    className={`w-full object-cover object-top ${
                      previewMode === 'mobile'
                        ? 'h-auto min-h-[155px] max-h-[260px]'
                        : 'h-48'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/25 to-transparent p-4 flex flex-col justify-between">
                    <div className="max-w-[65%]">
                      <p className="text-white font-bold text-base leading-tight">
                        {editing.title || 'Banner Title'}
                      </p>
                      {editing.subtitle && (
                        <p className="text-white/85 text-xs mt-1 line-clamp-2">
                          {editing.subtitle}
                        </p>
                      )}
                    </div>
                    <div>
                      <span className="inline-block text-xs font-semibold bg-[#083028] border border-white/30 text-white px-3.5 py-1.5 rounded-lg">
                        {previewBtnLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save / Cancel */}
          <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={saveBanner}
              disabled={saving || uploadingTarget !== null || !editing.title.trim() || !editing.image.trim()}
              className="flex items-center gap-2 bg-[#083028] hover:bg-[#051e19] disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save size={15} /> Save Changes
                </>
              )}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="text-sm text-gray-600 hover:text-gray-800 px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
