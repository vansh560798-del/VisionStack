import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Link2, Trash2, Upload } from 'lucide-react';
import { CURATED_GALLERY } from '../lib/demoData';
import { isValidImageSrc, validateAndCompressImage } from '../lib/validation';

interface ImageUploaderProps {
  label: string;
  value?: string;
  onChange: (nextUrl: string) => void;
  aspectClass?: string;
  maxDimension?: number;
  helperText?: string;
  galleryCategory?: 'banner' | 'dish' | 'all';
}

export function ImageUploader({
  label,
  value = '',
  onChange,
  aspectClass = 'aspect-[16/9]',
  maxDimension = 760,
  helperText = 'PNG, JPG, or WebP up to 5 MB (auto-optimized).',
  galleryCategory = 'all',
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'upload' | 'url' | 'gallery'>('upload');
  const [urlInput, setUrlInput] = useState(value.startsWith('http') ? value : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const gallery =
    galleryCategory === 'all'
      ? CURATED_GALLERY
      : CURATED_GALLERY.filter((g) => g.category === galleryCategory);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const compressed = await validateAndCompressImage(file, maxDimension);
      onChange(compressed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const applyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onChange('');
      setError(null);
      return;
    }
    if (!isValidImageSrc(trimmed)) {
      setError('Enter a valid https:// image URL.');
      return;
    }
    setError(null);
    onChange(trimmed);
  };

  const hasValidPreview = isValidImageSrc(value);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium text-[#111315]">{label}</label>
        <div className="flex items-center gap-1 bg-neutral-100 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-2 py-1 rounded-md font-medium transition-colors ${
              mode === 'upload' ? 'bg-white text-[#111315] shadow-xs' : 'text-neutral-600 hover:text-[#111315]'
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2 py-1 rounded-md font-medium transition-colors ${
              mode === 'url' ? 'bg-white text-[#111315] shadow-xs' : 'text-neutral-600 hover:text-[#111315]'
            }`}
          >
            URL
          </button>
          <button
            type="button"
            onClick={() => setMode('gallery')}
            className={`px-2 py-1 rounded-md font-medium transition-colors ${
              mode === 'gallery' ? 'bg-white text-[#111315] shadow-xs' : 'text-neutral-600 hover:text-[#111315]'
            }`}
          >
            Library
          </button>
        </div>
      </div>

      {hasValidPreview && (
        <div className={`relative w-full ${aspectClass} max-h-48 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100`}>
          <img
            src={value}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={() => {
              onChange('');
              setUrlInput('');
            }}
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/80 transition-colors"
            aria-label={`Remove ${label}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {mode === 'upload' && (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-neutral-300 text-sm text-neutral-700 hover:border-[#0F6E52] hover:bg-neutral-50 transition-colors disabled:opacity-60"
          >
            <Upload className="w-4 h-4 text-neutral-500" />
            <span>{busy ? 'Optimizing image...' : hasValidPreview ? 'Replace image' : 'Choose image file'}</span>
          </button>
          <p className="text-xs text-neutral-500 mt-1.5">{helperText}</p>
        </div>
      )}

      {mode === 'url' && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <button
            type="button"
            onClick={applyUrl}
            className="px-3.5 py-2 rounded-lg bg-[#111315] text-white text-sm font-medium hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            Apply
          </button>
        </div>
      )}

      {mode === 'gallery' && (
        <div className="grid grid-cols-3 gap-2">
          {gallery.map((item) => (
            <button
              key={item.url}
              type="button"
              onClick={() => {
                onChange(item.url);
                setError(null);
              }}
              className={`group relative aspect-[4/3] rounded-lg overflow-hidden border transition-all ${
                value === item.url ? 'border-[#0F6E52] ring-2 ring-[#0F6E52]/25' : 'border-neutral-200 hover:border-neutral-400'
              }`}
            >
              <img
                src={item.url}
                alt={item.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span className="sr-only">{item.label}</span>
            </button>
          ))}
        </div>
      )}

      {!hasValidPreview && mode === 'upload' && (
        <div className="sr-only">
          <ImageIcon />
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
