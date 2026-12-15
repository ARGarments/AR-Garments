'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { HomepageBannerId, HomepageBannerItem } from '@/lib/homepageBanners';

export default function HomepageBannersManager() {
  const [banners, setBanners] = useState<HomepageBannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<HomepageBannerItem | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const loadBanners = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/homepage-banners', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load homepage banners');
      const data: HomepageBannerItem[] = await res.json();
      setBanners(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load banners.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    setIsUploading(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', '/homepage-banners');
      fd.append('fileName', `banner_${editing.id}_${Date.now()}`);

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'ImageKit upload failed');
      }

      setEditing((prev) => (prev ? { ...prev, image: data.url } : null));
      flash('Image uploaded to ImageKit. Click Save Changes to publish.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'ImageKit upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const saveBanner = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      setErrorMsg('Banner title cannot be empty.');
      return;
    }
    if (editing.image?.startsWith('blob:')) {
      setErrorMsg('Temporary preview URL cannot be saved. Please re-upload to ImageKit.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/homepage-banners?id=${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editing.title,
          subtitle: editing.subtitle,
          buttonText: editing.buttonText,
          buttonLink: editing.buttonLink,
          image: editing.image,
          deleted: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      setBanners(data);
      setEditing(null);
      flash('Banner updated on homepage!');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const deleteBanner = async (id: HomepageBannerId) => {
    if (!confirm('Remove this banner section from the homepage? You can restore the default anytime.')) {
      return;
    }
    setErrorMsg('');
    try {
      const res = await fetch(`/api/homepage-banners?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setBanners(data);
      if (editing?.id === id) setEditing(null);
      flash('Banner removed from homepage.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete banner.');
    }
  };

  const restoreBanner = async (id: HomepageBannerId) => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/homepage-banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      setBanners(data);
      flash('Default banner restored!');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to restore banner.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header — Edit/Delete Existing Sections Only */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Homepage Section Banners</h2>
          <p className="text-sm text-gray-500">
            Edit or delete the existing homepage promotional sections below. All uploaded images are stored in ImageKit.
          </p>
        </div>
        {statusMsg && (
          <span className="text-sm text-green-700 font-medium bg-green-50 px-3 py-1.5 rounded-lg border border-green-200">
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 size={18} className="animate-spin text-[#083028]" />
          Loading section banners...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`border rounded-2xl p-4 sm:p-5 transition-all ${
                banner.deleted
                  ? 'border-red-200 bg-red-50/40'
                  : 'border-gray-200 bg-white hover:border-[#D4AF37]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex flex-col min-[420px]:flex-row items-start min-[420px]:items-center gap-3 sm:gap-4 min-w-0">
                  <div className="w-full min-[420px]:w-28 h-32 min-[420px]:h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 relative border border-gray-200">
                    <Image
                      src={banner.image || '/home-images/hero-image2.jpg'}
                      alt={banner.title}
                      fill
                      className="object-cover object-top"
                      sizes="(max-width: 420px) 100vw, 112px"
                    />
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#083028]/10 text-[#083028]">
                        {banner.sectionLabel}
                      </span>
                      {banner.deleted ? (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          Deleted from Homepage
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                          Visible on Homepage
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-900 text-base truncate">
                      {banner.title.replace('\n', ' ')}
                    </h3>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{banner.subtitle}</p>
                    <p className="text-[11px] text-gray-400 mt-1 truncate">
                      Button: <span className="font-medium text-gray-600">{banner.buttonText}</span> • Link:{' '}
                      <span className="font-mono">{banner.buttonLink}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 flex-shrink-0 w-full sm:w-auto pt-2 border-t border-gray-100 sm:pt-0 sm:border-t-0">
                  <button
                    onClick={() => {
                      setEditing({ ...banner });
                      setErrorMsg('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#083028] text-white hover:bg-[#051e19] text-xs font-semibold transition-colors"
                  >
                    <Pencil size={13} />
                    Edit
                  </button>

                  {banner.deleted ? (
                    <button
                      onClick={() => restoreBanner(banner.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-semibold transition-colors"
                    >
                      <RotateCcw size={13} />
                      Restore Default
                    </button>
                  ) : (
                    <button
                      onClick={() => deleteBanner(banner.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 text-xs font-semibold transition-colors"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Panel */}
      {editing && (
        <div className="bg-gray-50 border border-[#D4AF37] rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900">Edit {editing.sectionLabel}</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Upload a replacement banner image to ImageKit and edit text/links below.
              </p>
            </div>
            <button
              onClick={() => setEditing(null)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Banner Heading (use Enter for line break)
              </label>
              <textarea
                rows={2}
                value={editing.title}
                onChange={(e) => setEditing((prev) => (prev ? { ...prev, title: e.target.value } : null))}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Subtitle</label>
              <textarea
                rows={2}
                value={editing.subtitle}
                onChange={(e) => setEditing((prev) => (prev ? { ...prev, subtitle: e.target.value } : null))}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Button Text</label>
              <input
                type="text"
                value={editing.buttonText}
                onChange={(e) => setEditing((prev) => (prev ? { ...prev, buttonText: e.target.value } : null))}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Button Destination URL</label>
              <input
                type="text"
                value={editing.buttonLink}
                onChange={(e) => setEditing((prev) => (prev ? { ...prev, buttonLink: e.target.value } : null))}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] bg-white"
              />
            </div>

            {/* ImageKit Upload */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Banner Image (ImageKit CDN)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed text-sm font-medium cursor-pointer transition-colors ${
                    isUploading
                      ? 'border-gray-300 bg-gray-100 text-gray-400 cursor-wait'
                      : 'border-[#083028]/30 bg-white hover:border-[#083028] text-[#083028]'
                  }`}
                >
                  {isUploading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Uploading to ImageKit...
                    </>
                  ) : (
                    <>
                      <ImagePlus size={15} /> Upload New Banner Image
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploading}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={editing.image}
                  onChange={(e) => setEditing((prev) => (prev ? { ...prev, image: e.target.value } : null))}
                  placeholder="https://ik.imagekit.io/..."
                  className="w-full sm:flex-1 sm:min-w-[220px] px-3.5 py-2.5 text-xs border border-gray-300 rounded-xl bg-white focus:outline-none focus:border-[#083028]"
                />
              </div>
            </div>

            {/* Preview */}
            {editing.image && (
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Live Preview</label>
                <div className="relative h-44 rounded-2xl overflow-hidden bg-[#1e1d1a]">
                  <Image
                    src={editing.image}
                    alt={editing.title || 'Preview'}
                    fill
                    className="object-cover object-top"
                    sizes="(max-width: 768px) 100vw, 720px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent flex items-center px-6">
                    <div className="max-w-sm">
                      <p className="text-white font-serif font-bold text-xl leading-tight whitespace-pre-line">
                        {editing.title}
                      </p>
                      <p className="text-white/85 text-xs mt-1.5 line-clamp-2">{editing.subtitle}</p>
                      <span className="inline-block mt-3 text-xs font-semibold bg-[#083028] text-white px-4 py-1.5 rounded-lg">
                        {editing.buttonText || 'Shop Collection →'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={saveBanner}
              disabled={saving || isUploading || !editing.title.trim()}
              className="flex items-center gap-2 bg-[#083028] hover:bg-[#051e19] disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors"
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
              onClick={() => setEditing(null)}
              className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
