import React, { useEffect, useRef, useState } from 'react';
import { Download, Link2, QrCode, Trash2, Upload } from 'lucide-react';
import type { PaymentMethod, Restaurant } from '../../types';
import { savePaymentMethod } from '../../lib/firestoreService';
import {
  downloadDataUrl,
  generateQrDataUrl,
  isValidImageSrc,
  isValidUpiId,
  validateAndCompressImage,
} from '../../lib/validation';
import { useToast } from '../../context/ToastContext';

interface PaymentQrTabProps {
  restaurant: Restaurant;
  paymentMethod: PaymentMethod | null;
  onPaymentChange: (next: PaymentMethod) => void;
}

export function PaymentQrTab({ restaurant, paymentMethod, onPaymentChange }: PaymentQrTabProps) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [merchantName, setMerchantName] = useState(
    paymentMethod?.merchantName || restaurant.name
  );
  const [upiId, setUpiId] = useState(paymentMethod?.upiId || '');
  const [qrImageUrl, setQrImageUrl] = useState(paymentMethod?.qrImageUrl || '');
  const [urlInput, setUrlInput] = useState(
    paymentMethod?.qrImageUrl?.startsWith('http') ? paymentMethod.qrImageUrl : ''
  );
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [instructions, setInstructions] = useState(
    paymentMethod?.instructions ||
      'Enter your table number in the payment note and show confirmation to your server.'
  );
  const [isActive, setIsActive] = useState(paymentMethod?.isActive ?? true);
  const [autoQr, setAutoQr] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMerchantName(paymentMethod?.merchantName || restaurant.name);
    setUpiId(paymentMethod?.upiId || '');
    setQrImageUrl(paymentMethod?.qrImageUrl || '');
    setUrlInput(paymentMethod?.qrImageUrl?.startsWith('http') ? paymentMethod.qrImageUrl : '');
    setInstructions(paymentMethod?.instructions || '');
    setIsActive(paymentMethod?.isActive ?? true);
  }, [paymentMethod, restaurant.name]);

  useEffect(() => {
    let active = true;
    async function renderAuto() {
      const cleanUpi = upiId.trim();
      if (!cleanUpi || !isValidUpiId(cleanUpi)) {
        setAutoQr('');
        return;
      }
      const uri = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
        merchantName.trim() || restaurant.name
      )}`;
      try {
        const url = await generateQrDataUrl(uri, { width: 512 });
        if (active) setAutoQr(url);
      } catch {
        if (active) setAutoQr('');
      }
    }
    void renderAuto();
    return () => {
      active = false;
    };
  }, [upiId, merchantName, restaurant.name]);

  const hasCustomQr = isValidImageSrc(qrImageUrl);
  const previewQr = hasCustomQr ? qrImageUrl : autoQr;

  const persistPayment = async (overrideQr?: string) => {
    const nextQr = overrideQr !== undefined ? overrideQr : qrImageUrl;
    const payload = {
      type: 'upi' as const,
      merchantName: merchantName.trim() || restaurant.name,
      upiId: upiId.trim(),
      qrImageUrl: nextQr,
      instructions: instructions.trim(),
      isActive,
    };
    await savePaymentMethod(restaurant.id, payload);
    onPaymentChange({ id: 'upi-primary', ...payload });
  };

  const processFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const optimized = await validateAndCompressImage(file, 720);
      setQrImageUrl(optimized);
      setUrlInput('');
      await persistPayment(optimized);
      toast.success('Your payment QR code is uploaded and live!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to upload QR image.';
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleApplyUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setQrImageUrl('');
      setError(null);
      return;
    }
    if (!isValidImageSrc(trimmed)) {
      setError('Enter a valid https:// image URL for your QR code.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      setQrImageUrl(trimmed);
      await persistPayment(trimmed);
      setShowUrlInput(false);
      toast.success('Payment QR URL saved and live!');
    } catch {
      setError('Could not save payment QR URL.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveQr = async () => {
    setUploading(true);
    try {
      setQrImageUrl('');
      setUrlInput('');
      await persistPayment('');
      toast.info('Custom payment QR removed.');
    } catch {
      toast.error('Failed to remove QR code.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (upiId.trim() && !isValidUpiId(upiId)) {
      setError('Enter a valid UPI ID such as yourcafe@okaxis or merchant@upi.');
      return;
    }

    setSaving(true);
    try {
      await persistPayment();
      toast.success('Payment QR details saved.');
    } catch {
      setError('Failed to save payment settings.');
      toast.error('Failed to save payment settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Payment QR</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Upload your own UPI, Google Pay, PhonePe, Paytm, or bank payment QR code. Guests scan and
          pay your account directly—VisionStack does not process or simulate payments.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6 space-y-5"
        >
          {/* Prominent Drag & Drop Payment QR Uploader */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-sm font-semibold text-[#111315]">
                Your payment QR code image
              </label>
              <button
                type="button"
                onClick={() => setShowUrlInput((s) => !s)}
                className="text-xs font-medium text-[#0F6E52] hover:underline inline-flex items-center gap-1"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{showUrlInput ? 'Use file upload' : 'Or paste image URL'}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {!showUrlInput ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[#0F6E52] bg-[#0F6E52]/5'
                    : 'border-neutral-300 hover:border-[#0F6E52] hover:bg-neutral-50'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#0F6E52]/10 text-[#0F6E52] flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-[#111315]">
                  {uploading
                    ? 'Uploading and saving your QR...'
                    : hasCustomQr
                    ? 'Click or drop a new image to replace your QR'
                    : 'Click to upload or drag & drop your payment QR'}
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  PNG, JPG, or WebP up to 5 MB · Saves immediately to your live page
                </p>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/my-payment-qr.png"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
                <button
                  type="button"
                  onClick={() => void handleApplyUrl()}
                  disabled={uploading}
                  className="px-4 py-2 rounded-lg bg-[#111315] text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-60"
                >
                  {uploading ? 'Saving...' : 'Use URL'}
                </button>
              </div>
            )}

            {hasCustomQr && (
              <div className="mt-2.5 flex items-center justify-between text-xs text-neutral-600">
                <span className="font-medium text-[#0F6E52]">Custom payment QR active</span>
                <button
                  type="button"
                  onClick={() => void handleRemoveQr()}
                  disabled={uploading}
                  className="inline-flex items-center gap-1 text-red-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove uploaded QR</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#111315] mb-1.5">
                Merchant / Account name
              </label>
              <input
                type="text"
                maxLength={120}
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder={restaurant.name}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111315] mb-1.5">
                UPI ID <span className="text-neutral-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourcafe@okaxis"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">
              Guest payment instructions
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Add your table number in the note and show confirmation to staff."
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-neutral-300"
            />
            <span>Enable payment QR display on public page</span>
          </label>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="pt-3 border-t border-neutral-100 flex justify-end">
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2.5 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save payment details'}
            </button>
          </div>
        </form>

        {/* Live QR Preview Card */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6 text-center">
          <p className="text-xs font-medium text-neutral-500">
            {hasCustomQr ? 'Your uploaded QR (live)' : 'Auto-generated UPI QR preview'}
          </p>
          <h2 className="text-lg font-semibold text-[#111315] mt-1">
            {merchantName || restaurant.name}
          </h2>

          <div className="mt-5 p-4 rounded-2xl bg-neutral-50 border border-neutral-200 inline-flex items-center justify-center">
            {previewQr ? (
              <img
                src={previewQr}
                alt="Payment QR preview"
                referrerPolicy="no-referrer"
                className="w-56 h-56 object-contain bg-white rounded-lg p-2"
              />
            ) : (
              <div className="w-56 h-56 flex flex-col items-center justify-center text-neutral-400">
                <QrCode className="w-10 h-10 mb-2" />
                <span className="text-xs">Upload your QR image or enter a UPI ID</span>
              </div>
            )}
          </div>

          {upiId.trim() && (
            <p className="mt-4 text-xs font-mono text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-lg py-2 px-3 inline-block">
              {upiId.trim()}
            </p>
          )}

          {instructions.trim() && (
            <p className="mt-3 text-xs text-neutral-500 leading-relaxed max-w-xs mx-auto">
              {instructions.trim()}
            </p>
          )}

          {previewQr && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => downloadDataUrl(previewQr, `${restaurant.slug}-payment-qr.png`)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-[#111315] hover:bg-neutral-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download QR image</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
