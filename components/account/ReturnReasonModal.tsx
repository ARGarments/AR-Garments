'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import type { RefundStatus, ReturnItemSelection } from '@/lib/orders';

export const RETURN_REASON_OPTIONS = [
  'Damaged in transit / Transit damage',
  'Wrong item or SKU received',
  'Quality issue / Not as per sample',
  'Manufacturing defect',
  'Quantity mismatch / Short shipment',
] as const;

export const CANCEL_REASON_OPTIONS = [
  'Ordered by mistake',
  'Need to change delivery address or contact',
  'Wrong size, colour, or item selected',
  'Found a better price / another product',
  'Delivery is taking too long',
  'Other reason',
] as const;

export interface ReturnTargetOrder {
  orderId: string;
  actionType: 'return' | 'cancel';
  items: ReturnItemSelection[];
}

export interface SubmittedReturnResult {
  orderId: string;
  actionType: 'return' | 'cancel';
  status?: 'Cancelled';
  cancelledAt?: string;
  cancellationReason?: string;
  refundStatus?: RefundStatus;
  refundId?: string;
  refundedAt?: string;
  returnStatus?: 'requested';
  returnReason?: string;
  returnComments?: string;
  returnImages?: string[];
  returnItems?: ReturnItemSelection[];
  returnRequestedAt?: string;
}

export const RETURN_DRAFT_STORAGE_KEY = 'ar_return_modal_draft';

export interface ReturnModalDraft {
  isOpen: boolean;
  targets: ReturnTargetOrder[];
  selectedReason: string;
  comments: string;
  uploadedUrls: string[];
}

function getTargetsSignature(targets: ReturnTargetOrder[]): string {
  return targets
    .map((t) => `${t.orderId}:${t.actionType}:${t.items.map((i) => `${i.id}-${i.quantity}`).join(',')}`)
    .sort()
    .join('|');
}

export function loadReturnModalDraft(): ReturnModalDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(RETURN_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReturnModalDraft>;
    if (!parsed || !Array.isArray(parsed.targets) || parsed.targets.length === 0) {
      return null;
    }
    return {
      isOpen: Boolean(parsed.isOpen),
      targets: parsed.targets,
      selectedReason:
        typeof parsed.selectedReason === 'string' && parsed.selectedReason
          ? parsed.selectedReason
          : RETURN_REASON_OPTIONS[0],
      comments: typeof parsed.comments === 'string' ? parsed.comments : '',
      uploadedUrls: Array.isArray(parsed.uploadedUrls)
        ? parsed.uploadedUrls.map((u) => String(u)).filter(Boolean).slice(0, 5)
        : [],
    };
  } catch {
    return null;
  }
}

export function saveReturnModalDraft(draft: ReturnModalDraft): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RETURN_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {}
}

export function clearReturnModalDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RETURN_DRAFT_STORAGE_KEY);
  } catch {}
}

interface ReturnReasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  targets: ReturnTargetOrder[];
  onSubmitted: (results: SubmittedReturnResult[]) => void;
}

export default function ReturnReasonModal({
  isOpen,
  onClose,
  targets,
  onSubmitted,
}: ReturnReasonModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>(RETURN_REASON_OPTIONS[0]);
  const [comments, setComments] = useState('');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [hydratedSignature, setHydratedSignature] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const targetsSignature = getTargetsSignature(targets);
  const isCancelMode = targets.length > 0 && targets.every((t) => t.actionType === 'cancel');
  const activeReasonOptions = isCancelMode ? CANCEL_REASON_OPTIONS : RETURN_REASON_OPTIONS;
  const defaultReason = activeReasonOptions[0];

  useEffect(() => {
    setMounted(true);
  }, []);

  // Restore saved draft when modal opens (survives page refresh with images & comments)
  useEffect(() => {
    if (!isOpen || targets.length === 0) {
      setHydratedSignature(null);
      return;
    }
    if (hydratedSignature === targetsSignature) return;

    const draft = loadReturnModalDraft();
    if (draft && getTargetsSignature(draft.targets) === targetsSignature) {
      setSelectedReason(draft.selectedReason);
      setComments(draft.comments);
      setUploadedUrls(draft.uploadedUrls);
    } else {
      setSelectedReason(defaultReason);
      setComments('');
      setUploadedUrls([]);
    }
    setError(null);
    setHydratedSignature(targetsSignature);
  }, [isOpen, targets, targetsSignature, hydratedSignature, defaultReason]);

  // Continuously sync active draft ONLY after hydratedSignature commits to state
  useEffect(() => {
    if (!mounted || !isOpen || targets.length === 0) return;
    if (hydratedSignature !== targetsSignature) return;
    saveReturnModalDraft({
      isOpen: true,
      targets,
      selectedReason,
      comments,
      uploadedUrls,
    });
  }, [mounted, isOpen, targets, targetsSignature, hydratedSignature, selectedReason, comments, uploadedUrls]);

  const handleClose = () => {
    if (submitting) return;
    clearReturnModalDraft();
    setHydratedSignature(null);
    setSelectedReason(defaultReason);
    setComments('');
    setUploadedUrls([]);
    setError(null);
    onClose();
  };

  if (!mounted || !isOpen || targets.length === 0) return null;

  const totalItemsCount = targets.reduce((sum, t) => sum + t.items.length, 0);
  const formattedSingleId = targets[0].orderId.startsWith('#')
    ? targets[0].orderId
    : `#${targets[0].orderId}`;
  const headerSubtitle =
    targets.length === 1
      ? `Order ${formattedSingleId}`
      : `${targets.length} Orders Selected • ${totalItemsCount} Items`;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = 5 - uploadedUrls.length;
    if (remainingSlots <= 0) {
      setError('Maximum 5 files can be uploaded.');
      return;
    }

    const filesToUpload = Array.from(fileList).slice(0, remainingSlots);
    setUploadingFiles(true);
    setError(null);

    try {
      const token = localStorage.getItem('ar_token');
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const newUrls: string[] = [];
      for (const file of filesToUpload) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', '/returns');

        const res = await fetch('/api/upload', {
          method: 'POST',
          headers,
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }
        newUrls.push(String(data.url));
      }

      setUploadedUrls((prev) => {
        const next = [...prev, ...newUrls].slice(0, 5);
        saveReturnModalDraft({
          isOpen: true,
          targets,
          selectedReason,
          comments,
          uploadedUrls: next,
        });
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeUploadedFile = (index: number) => {
    setUploadedUrls((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      saveReturnModalDraft({
        isOpen: true,
        targets,
        selectedReason,
        comments,
        uploadedUrls: next,
      });
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!selectedReason) {
      setError('Please select a return reason.');
      return;
    }
    if (uploadingFiles) {
      setError('Please wait for file uploads to complete.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const token = localStorage.getItem('ar_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const reasonText =
        selectedReason === 'Other reason' && comments.trim()
          ? comments.trim()
          : selectedReason;

      const results: SubmittedReturnResult[] = [];
      for (const target of targets) {
        const endpoint =
          target.actionType === 'cancel'
            ? `/api/orders/${encodeURIComponent(target.orderId)}/cancel`
            : `/api/orders/${encodeURIComponent(target.orderId)}/return`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            reason: reasonText,
            comments: comments.trim() || undefined,
            images: target.actionType === 'cancel' ? [] : uploadedUrls,
            selectedItems: target.items,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok || data.success !== true) {
          throw new Error(
            typeof data.error === 'string'
              ? data.error
              : `Failed to ${target.actionType === 'cancel' ? 'cancel Order' : 'submit return request for Order'} #${target.orderId}.`
          );
        }

        if (target.actionType === 'cancel') {
          results.push({
            orderId: target.orderId,
            actionType: 'cancel',
            status: 'Cancelled',
            cancelledAt:
              typeof data.cancelledAt === 'string'
                ? data.cancelledAt
                : new Date().toISOString(),
            cancellationReason:
              typeof data.cancellationReason === 'string'
                ? data.cancellationReason
                : reasonText,
            refundStatus: (data.refundStatus as RefundStatus) || 'not_required',
            refundId: typeof data.refundId === 'string' ? data.refundId : undefined,
            refundedAt: typeof data.refundedAt === 'string' ? data.refundedAt : undefined,
            returnComments: comments.trim() || undefined,
            returnImages: [],
            returnItems: target.items,
          });
        } else {
          results.push({
            orderId: target.orderId,
            actionType: 'return',
            returnStatus: 'requested',
            returnReason: selectedReason,
            returnComments: comments.trim() || undefined,
            returnImages: uploadedUrls,
            returnItems: target.items,
            returnRequestedAt:
              typeof data.returnRequestedAt === 'string'
                ? data.returnRequestedAt
                : new Date().toISOString(),
          });
        }
      }

      clearReturnModalDraft();
      setHydratedSignature(null);
      onSubmitted(results);
      setSelectedReason(defaultReason);
      setUploadedUrls([]);
      setComments('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isCancelMode
          ? 'Unable to cancel this order.'
          : 'Unable to submit return request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs sm:p-6">
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#F8FAFC] shadow-2xl sm:h-auto sm:max-h-[85vh] sm:max-w-lg sm:rounded-3xl sm:bg-white">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-full p-1.5 text-gray-700 hover:bg-gray-100 transition disabled:opacity-50"
            aria-label="Go back"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-base sm:text-lg font-bold text-gray-950 leading-tight">
              {isCancelMode ? 'Cancel Order' : 'Select Return Reason'}
            </h3>
            <p className="text-xs text-gray-500 font-medium truncate">
              {headerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="flex rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
            {/* Prompt */}
            <div>
              <p className="text-xs sm:text-sm text-gray-700">
                {isCancelMode
                  ? 'Why do you want to cancel this order?'
                  : 'Why are you returning this item?'}
              </p>
              <p className="text-sm sm:text-base font-bold text-gray-950 mt-0.5">
                {isCancelMode
                  ? 'Select a reason for cancellation'
                  : 'Select a reason for return'}
              </p>
            </div>

            {/* Radio Options */}
            <div className="space-y-1.5">
              {activeReasonOptions.map((option) => {
                const isSelected = selectedReason === option;
                return (
                  <label
                    key={option}
                    onClick={() => setSelectedReason(option)}
                    className="flex cursor-pointer items-center gap-2.5 py-1 select-none"
                  >
                    <span
                      className={`flex h-4 w-4 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                        isSelected
                          ? 'border-[#083028]'
                          : 'border-gray-400'
                      }`}
                    >
                      {isSelected && (
                        <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-[#083028]" />
                      )}
                    </span>
                    <span
                      className={`text-xs sm:text-sm ${
                        isSelected
                          ? 'font-semibold text-gray-950'
                          : 'font-normal text-gray-800'
                      }`}
                    >
                      {option}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* Selected Items Summary Pill */}
            {totalItemsCount > 0 && (
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 px-3 py-1.5 text-xs text-gray-600">
                <span className="font-bold text-gray-800">Selected Items ({totalItemsCount}): </span>
                <span className="line-clamp-2">
                  {targets
                    .flatMap((t) => t.items.map((it) => `${it.name} (Qty: ${it.quantity})`))
                    .join(', ')}
                </span>
              </div>
            )}

            {!isCancelMode && (
              <div className="border-t border-gray-100 pt-2.5 space-y-2.5">
                <p className="text-xs sm:text-sm font-bold text-gray-950">
                  Upload Damage Photos / Documents
                </p>

                <div className="flex items-start gap-3">
                  {/* Upload Dashed Box */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFiles || uploadedUrls.length >= 5}
                    className="flex h-20 w-20 sm:h-22 sm:w-22 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-[#F3F4F6] p-1.5 text-center transition hover:bg-gray-200/70 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {uploadingFiles ? (
                      <Loader2 size={20} className="animate-spin text-[#083028] mb-1" />
                    ) : (
                      <ImagePlus size={20} className="text-gray-500 mb-1" />
                    )}
                    <span className="text-[10px] font-medium leading-tight text-gray-600">
                      {uploadingFiles ? 'Uploading...' : 'Upload photo/document'}
                    </span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {/* Previews & Helper */}
                  <div className="min-w-0 flex-1">
                    {uploadedUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {uploadedUrls.map((url, idx) => {
                          const isPdf = /\.pdf($|\?)/i.test(url);
                          return (
                            <div
                              key={`${url}-${idx}`}
                              className="relative h-16 w-16 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 shadow-2xs"
                            >
                              {isPdf ? (
                                <div className="flex h-full w-full flex-col items-center justify-center bg-red-50 text-red-700 p-1">
                                  <FileText size={18} />
                                  <span className="text-[9px] font-bold">PDF</span>
                                </div>
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={url}
                                  alt={`Damage photo ${idx + 1}`}
                                  className="h-full w-full object-cover"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => removeUploadedFile(idx)}
                                className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600"
                                aria-label="Remove file"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-xs leading-snug text-gray-500">
                      Upload up to 5 files. Tap box to upload. ({uploadedUrls.length}/5 uploaded)
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Optional Comments */}
            <div>
              <textarea
                rows={2}
                value={comments}
                onChange={(e) => setComments(e.target.value.slice(0, 500))}
                disabled={submitting}
                placeholder={
                  isCancelMode
                    ? 'Add cancellation details or note here (optional)'
                    : 'Add comments or additional details here (optional)'
                }
                className="w-full resize-none rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs sm:text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#083028] focus:ring-2 focus:ring-[#083028]/15"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Submit CTA */}
        <div className="border-t border-gray-200 bg-white p-3 sm:p-3.5 shrink-0">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || uploadingFiles}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 sm:py-3 text-sm font-bold text-white shadow-md transition disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${
              isCancelMode
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#083028] hover:bg-[#051e19]'
            }`}
          >
            {submitting && <Loader2 size={18} className="animate-spin" />}
            <span>
              {isCancelMode
                ? submitting
                  ? 'Cancelling Order...'
                  : 'Confirm Cancel Order'
                : submitting
                ? 'Submitting Return Request...'
                : 'Submit Return Request'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
