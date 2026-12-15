'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { X, Link2, Check, MoreHorizontal, Loader2 } from 'lucide-react';
import { WhatsAppIcon } from '@/components/WhatsAppCommunity';
import { useToast } from '@/context/ToastContext';

export interface ShareProductPayload {
  productName: string;
  skuId: string;
  sizes: string;
  ratePerPiece: number;
  setSize: number;
  totalPerSet: number;
  productUrl: string;
  images: string[];
}

interface ShareProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: ShareProductPayload;
}

export function buildProductShareText(payload: ShareProductPayload): string {
  const lines = [
    `👗 *Product:* ${payload.productName}`,
    `🆔 *SKU ID:* ${payload.skuId || '—'}`,
    `📏 *Sizes:* ${payload.sizes || 'Standard'}`,
    `💰 *Rate:* ₹${payload.ratePerPiece.toLocaleString('en-IN')} / Piece (Wholesale Rate)`,
    `📦 *Set Size:* ${payload.setSize} ${payload.setSize === 1 ? 'Pc' : 'Pcs'} (Set)`,
    `💵 *Total Per Set:* ₹${payload.totalPerSet.toLocaleString('en-IN')}`,
    '',
    '🛒 *पूरा कैटलॉग देखने और ऑनलाइन ऑर्डर करने के लिए यहाँ जाएँ:*',
    payload.productUrl,
  ];
  return lines.join('\n');
}

function getProxyUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `/api/share-image?url=${encodeURIComponent(url)}`;
}

async function convertBlobToFormat(
  blob: Blob,
  targetMime: 'image/png' | 'image/jpeg'
): Promise<Blob> {
  if (blob.type === targetMime) return blob;
  const imgUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width || 800;
    canvas.height = img.naturalHeight || img.height || 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const outBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), targetMime, targetMime === 'image/jpeg' ? 0.92 : undefined)
    );
    if (!outBlob) throw new Error('Image conversion failed');
    return outBlob;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

async function fetchShareImageFiles(imageUrls: string[], baseSlug: string): Promise<File[]> {
  const uniqueUrls = Array.from(new Set(imageUrls.filter(Boolean))).slice(0, 4);
  if (uniqueUrls.length === 0) return [];

  const results = await Promise.allSettled(
    uniqueUrls.map(async (url, idx) => {
      const res = await fetch(getProxyUrl(url), { cache: 'force-cache' });
      if (!res.ok) throw new Error('Image proxy fetch failed');
      const blob = await res.blob();
      if (!blob.type.startsWith('image/')) throw new Error('Not an image');
      // Convert WebP/AVIF to standard JPEG so Web Share API (navigator.canShare) accepts it reliably
      let shareBlob = blob;
      let ext = 'jpg';
      if (blob.type !== 'image/jpeg' && blob.type !== 'image/png') {
        shareBlob = await convertBlobToFormat(blob, 'image/jpeg');
      } else {
        ext = blob.type === 'image/png' ? 'png' : 'jpg';
      }
      return new File([shareBlob], `${baseSlug || 'ar-garment'}-${idx + 1}.${ext}`, {
        type: shareBlob.type || 'image/jpeg',
      });
    })
  );

  return results
    .filter((r): r is PromiseFulfilledResult<File> => r.status === 'fulfilled')
    .map((r) => r.value);
}

async function convertBlobToPng(blob: Blob): Promise<Blob> {
  return convertBlobToFormat(blob, 'image/png');
}

export default function ShareProductModal({ isOpen, onClose, payload }: ShareProductModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);
  const [preloadedFiles, setPreloadedFiles] = useState<File[]>([]);
  const [preloadedPngBlob, setPreloadedPngBlob] = useState<Blob | null>(null);
  const [loadingImages, setLoadingImages] = useState(false);
  const [desktopPasteHint, setDesktopPasteHint] = useState(false);

  const imageKey = payload.images.slice(0, 4).join('|');
  const safeBaseSlug =
    payload.productName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'ar-garment';

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingImages(true);
    setPreloadedFiles([]);
    setPreloadedPngBlob(null);
    setDesktopPasteHint(false);

    fetchShareImageFiles(payload.images, safeBaseSlug)
      .then(async (files) => {
        if (cancelled) return;
        setPreloadedFiles(files);
        if (files.length > 0) {
          try {
            const png = await convertBlobToPng(files[0]);
            if (!cancelled) setPreloadedPngBlob(png);
          } catch {
            // ignore conversion error
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingImages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, imageKey, safeBaseSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const shareText = buildProductShareText(payload);
  const thumbImage = payload.images[0] || '';

  const copyTextOnly = async (): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const ensureFilesAndPng = async (): Promise<{ files: File[]; pngBlob: Blob | null }> => {
    let files = preloadedFiles;
    if (files.length === 0) {
      files = await fetchShareImageFiles(payload.images, safeBaseSlug);
      if (files.length > 0) setPreloadedFiles(files);
    }
    let pngBlob = preloadedPngBlob;
    if (!pngBlob && files.length > 0) {
      try {
        pngBlob = await convertBlobToPng(files[0]);
        setPreloadedPngBlob(pngBlob);
      } catch {
        pngBlob = null;
      }
    }
    return { files, pngBlob };
  };

  // Copies product image only (for desktop WhatsApp where URL already pre-fills full message text)
  const copyImageOnlyToClipboard = async (): Promise<boolean> => {
    const { pngBlob } = await ensureFilesAndPng();
    if (
      pngBlob &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': pngBlob }),
        ]);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  };

  const tryNativeShareImmediate = async (
    files: File[]
  ): Promise<'shared' | 'aborted' | 'unsupported'> => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return 'unsupported';
    }
    try {
      if (
        files.length > 0 &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files })
      ) {
        await navigator.share({
          title: payload.productName,
          text: shareText,
          files,
        });
        return 'shared';
      }
      return 'unsupported';
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'aborted';
      }
      return 'unsupported';
    }
  };

  const handleCopyLink = async () => {
    // WhatsApp Web discards text/plain if image/png is present in ClipboardItem,
    // so Copy Link must copy full product details + URL cleanly.
    const textCopied = await copyTextOnly();
    if (textCopied) {
      setCopied(true);
      toast.success('Product details, rate, sizes & link copied!', {
        title: 'Copied to Clipboard',
      });
      setTimeout(() => setCopied(false), 2400);
    } else {
      toast.error('Unable to copy automatically.', { title: 'Copy Failed' });
    }
  };

  const handleWhatsAppShare = async () => {
    // 1. Mobile / Share Sheet: send all product photos + product info text natively
    if (
      preloadedFiles.length > 0 &&
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: preloadedFiles })
    ) {
      setSharingNative(true);
      const outcome = await tryNativeShareImmediate(preloadedFiles);
      setSharingNative(false);
      if (outcome === 'shared' || outcome === 'aborted') {
        return;
      }
    }

    // 2. Desktop WhatsApp Web: pre-fill all product info via ?text= AND copy product photo for Ctrl+V
    setSharingNative(true);
    const imageCopied = await copyImageOnlyToClipboard();
    if (!imageCopied) {
      await copyTextOnly();
    }
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setSharingNative(false);

    if (imageCopied) {
      setDesktopPasteHint(true);
      toast.info(
        'Message pre-filled in WhatsApp & product photo copied — press Ctrl+V in chat to attach the photo.',
        { title: 'WhatsApp Share Ready' }
      );
    } else {
      toast.info('Product details & link opened in WhatsApp.', { title: 'WhatsApp Share' });
    }
  };

  const handleFacebookShare = async () => {
    await copyTextOnly();
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(payload.productUrl)}&quote=${encodeURIComponent(shareText)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
    toast.info('Product details & link copied — paste into your Facebook post.', {
      title: 'Facebook Share',
    });
  };

  const triggerNativeShare = async (fallbackOpenUrl?: string, fallbackToast?: string) => {
    // Preserve user gesture by calling navigator.share synchronously before any async work
    if (
      preloadedFiles.length > 0 &&
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: preloadedFiles })
    ) {
      setSharingNative(true);
      const outcome = await tryNativeShareImmediate(preloadedFiles);
      setSharingNative(false);
      if (outcome === 'shared' || outcome === 'aborted') {
        return;
      }
    }

    setSharingNative(true);
    const { files } = await ensureFilesAndPng();
    if (files.length > 0) {
      const outcome = await tryNativeShareImmediate(files);
      if (outcome === 'shared' || outcome === 'aborted') {
        setSharingNative(false);
        return;
      }
    }

    await copyTextOnly();
    setSharingNative(false);

    if (fallbackOpenUrl) {
      window.open(fallbackOpenUrl, '_blank', 'noopener,noreferrer');
    }
    toast.success(fallbackToast || 'Product details, rate & link copied!', { title: 'Ready to Share' });
  };

  const handleInstagramShare = () => {
    void triggerNativeShare(
      'https://www.instagram.com/',
      'Product photo & details copied! Paste in Instagram DM or post.'
    );
  };

  const handleMoreShare = () => {
    void triggerNativeShare(undefined, 'Product photo & details copied to clipboard!');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-200 overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-base font-extrabold text-gray-900">Share Product</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition"
            aria-label="Close share dialog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Product Preview */}
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#FAF8F3] border border-[#E9E2D6]">
            <div className="relative w-14 h-16 rounded-xl overflow-hidden bg-gray-200 flex-shrink-0 border border-gray-200">
              {thumbImage ? (
                <Image
                  src={thumbImage}
                  alt={payload.productName}
                  fill
                  sizes="56px"
                  className="object-cover object-top"
                />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-gray-900 truncate">{payload.productName}</p>
              <p className="text-[11px] text-[#083028] font-medium truncate mt-0.5">{payload.productUrl}</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-bold text-gray-700">
                <span className="bg-white px-2 py-0.5 rounded-md border border-gray-200">
                  SKU: {payload.skuId}
                </span>
                <span className="bg-white px-2 py-0.5 rounded-md border border-gray-200">
                  ₹{payload.ratePerPiece.toLocaleString('en-IN')}/pc
                </span>
                <span className="bg-white px-2 py-0.5 rounded-md border border-gray-200">
                  Set: {payload.setSize} Pcs (₹{payload.totalPerSet.toLocaleString('en-IN')})
                </span>
              </div>
            </div>
          </div>

          {/* Compact Details Included Badge */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 text-[11px] text-emerald-900">
            <span className="font-bold">Included when shared:</span>{' '}
            {loadingImages
              ? 'Preparing product photo...'
              : preloadedFiles.length > 0
                ? `${preloadedFiles.length} Product Photo${preloadedFiles.length > 1 ? 's' : ''} + `
                : ''}
            Product Name, SKU ID, Sizes ({payload.sizes || 'Standard'}), Rate/Pc, Set Size, Total Per Set &amp; Link.
          </div>

          {desktopPasteHint && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] text-amber-900 font-medium">
              Desktop WhatsApp Web opened with the product message. Because browsers do not let a website auto-attach files to WhatsApp Web URLs, your product photo has been copied to clipboard—press <strong>Ctrl+V</strong> in the WhatsApp chat before sending.
            </div>
          )}

          {/* Platform Buttons Grid */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            {/* WhatsApp */}
            <button
              type="button"
              onClick={handleWhatsAppShare}
              disabled={sharingNative}
              className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-emerald-50/70 transition disabled:opacity-60"
            >
              <span className="w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <WhatsAppIcon className="w-6 h-6 fill-current" />
              </span>
              <span className="text-xs font-bold text-gray-800">WhatsApp</span>
            </button>

            {/* Instagram */}
            <button
              type="button"
              onClick={handleInstagramShare}
              disabled={sharingNative}
              className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-pink-50/70 transition disabled:opacity-60"
            >
              <span className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="text-xs font-bold text-gray-800">Instagram</span>
            </button>

            {/* Facebook */}
            <button
              type="button"
              onClick={handleFacebookShare}
              className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-blue-50/70 transition"
            >
              <span className="w-12 h-12 rounded-full bg-[#1877F2] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M13.5 12.5H15.5L16 9.5H13.5V8C13.5 7.2 13.8 6.5 15 6.5H16.2V4.1C15.6 4 14.8 4 14 4C11.5 4 10 5.5 10 8.3V9.5H7.5V12.5H10V20H13.5V12.5Z" />
                </svg>
              </span>
              <span className="text-xs font-bold text-gray-800">Facebook</span>
            </button>

            {/* Copy Link & Image */}
            <button
              type="button"
              onClick={handleCopyLink}
              className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-gray-100 transition"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm group-hover:scale-105 transition-all ${
                  copied ? 'bg-[#083028] text-white' : 'bg-gray-600 text-white'
                }`}
              >
                {copied ? <Check size={20} /> : <Link2 size={20} />}
              </span>
              <span className="text-xs font-bold text-gray-800">
                {copied ? 'Copied!' : 'Copy Link'}
              </span>
            </button>

            {/* More (Multi-image OS Share Sheet) */}
            <button
              type="button"
              onClick={handleMoreShare}
              disabled={sharingNative}
              className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl hover:bg-gray-100 transition disabled:opacity-60"
            >
              <span className="w-12 h-12 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                {sharingNative ? <Loader2 size={20} className="animate-spin" /> : <MoreHorizontal size={22} />}
              </span>
              <span className="text-xs font-bold text-gray-800">More</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
