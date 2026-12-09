import QRCode from 'qrcode';

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const CARD_CODE_REGEX = /^[a-zA-Z0-9_-]{2,40}$/;
export const UPI_REGEX = /^[a-zA-Z0-9._-]{2,80}@[a-zA-Z0-9.-]{2,40}$/;

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
}

export function isValidSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 80 && SLUG_REGEX.test(slug);
}

export function isValidCardCode(code: string): boolean {
  return CARD_CODE_REGEX.test(code.trim());
}

export function isValidUpiId(upiId: string): boolean {
  if (!upiId.trim()) return true;
  return UPI_REGEX.test(upiId.trim());
}

/**
 * Validates and sanitizes external URLs, blocking javascript:, data:, and vbscript: schemes.
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('tel:') || trimmed.startsWith('mailto:')) {
    return trimmed;
  }

  // Allow relative internal paths starting with /
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidExternalUrl(raw: string): boolean {
  return sanitizeExternalUrl(raw) !== null;
}

export function isValidImageSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed.length <= 120000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildWhatsAppUrl(phoneOrUrl: string, prefillMessage?: string): string | null {
  const trimmed = phoneOrUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const safe = sanitizeExternalUrl(trimmed);
    if (!safe) return null;
    if (prefillMessage?.trim()) {
      const url = new URL(safe);
      if (!url.searchParams.has('text')) {
        url.searchParams.set('text', prefillMessage.trim());
      }
      return url.toString();
    }
    return safe;
  }
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length < 7) return null;
  const msg = prefillMessage?.trim() ? `?text=${encodeURIComponent(prefillMessage.trim())}` : '';
  return `https://wa.me/${digits}${msg}`;
}

export function buildTelUrl(phone: string): string | null {
  const cleaned = phone.trim().replace(/^tel:/i, '').replace(/[^0-9+]/g, '');
  if (cleaned.length < 5) return null;
  return `tel:${cleaned}`;
}

export function getPublicRestaurantUrl(
  slug: string,
  options?: { source?: 'nfc' | 'qr'; cardCode?: string }
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://visionstack.app';
  const url = new URL(`${origin}/r/${encodeURIComponent(slug)}`);
  if (options?.source) {
    url.searchParams.set('src', options.source);
  }
  if (options?.cardCode) {
    url.searchParams.set('card', options.cardCode);
  }
  return url.toString();
}

export async function generateQrDataUrl(
  content: string,
  options?: { width?: number; dark?: string; light?: string }
): Promise<string> {
  return QRCode.toDataURL(content, {
    width: options?.width ?? 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: options?.dark ?? '#111315',
      light: options?.light ?? '#FFFFFF',
    },
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_STORED_DATA_URL_LEN = 110000; // Fits safely under 120KB rule cap

/**
 * Validates an uploaded image file and compresses it to a clean JPEG/WebP data URL
 * suitable for persistent Firestore storage.
 */
export async function validateAndCompressImage(
  file: File,
  maxDimension = 720
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable in this browser.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Keep crisp lossless PNG if it already fits under the Firestore string limit (ideal for QR codes & logos)
    if (file.type === 'image/png') {
      const pngUrl = canvas.toDataURL('image/png');
      if (pngUrl.length <= MAX_STORED_DATA_URL_LEN) {
        return pngUrl;
      }
    }

    const qualities = [0.9, 0.82, 0.72, 0.6, 0.48, 0.36];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/webp', q);
      if (dataUrl.startsWith('data:image/webp;base64,') && dataUrl.length <= MAX_STORED_DATA_URL_LEN) {
        return dataUrl;
      }
      const jpegUrl = canvas.toDataURL('image/jpeg', q);
      if (jpegUrl.length <= MAX_STORED_DATA_URL_LEN) {
        return jpegUrl;
      }
    }

    // Final resize pass if image is highly detailed
    canvas.width = Math.round(width * 0.65);
    canvas.height = Math.round(height * 0.65);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const smaller = canvas.toDataURL('image/jpeg', 0.6);
    if (smaller.length > MAX_STORED_DATA_URL_LEN) {
      throw new Error('Image is too detailed to store inline. Try a smaller image or paste an HTTPS URL.');
    }
    return smaller;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateKeyDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'mobile';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function getAnonymousVisitorId(): string {
  if (typeof window === 'undefined') return 'anon-ssr';
  const key = 'visionstack_anon_vid';
  try {
    let existing = sessionStorage.getItem(key);
    if (!existing) {
      const rand = Math.random().toString(36).slice(2, 12);
      existing = `v_${getTodayDateKey().replace(/-/g, '')}_${rand}`;
      sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `v_${Date.now().toString(36)}`;
  }
}

export function normalizeCurrencySymbol(symbol?: string): string {
  const trimmed = (symbol ?? '').trim();
  if (!trimmed || trimmed === '$' || trimmed.toUpperCase() === 'USD') {
    return '₹';
  }
  return symbol!;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safeSymbol = normalizeCurrencySymbol(symbol);
  const formatted = amount.toLocaleString(safeSymbol === '₹' ? 'en-IN' : undefined, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${safeSymbol}${formatted}`;
}
