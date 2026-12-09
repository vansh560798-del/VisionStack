import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink } from 'lucide-react';
import type { Restaurant } from '../../types';
import { updateRestaurant } from '../../lib/firestoreService';
import { getPublicRestaurantUrl, isValidExternalUrl, isValidSlug, normalizeCurrencySymbol, slugify } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';

interface RestaurantProfileTabProps {
  restaurant: Restaurant;
  onRestaurantChange: (next: Restaurant) => void;
}

export function RestaurantProfileTab({ restaurant, onRestaurantChange }: RestaurantProfileTabProps) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: restaurant.name,
    slug: restaurant.slug,
    tagline: restaurant.tagline || '',
    description: restaurant.description || '',
    cuisineType: restaurant.cuisineType || '',
    address: restaurant.address || '',
    openingHours: restaurant.openingHours || '',
    phone: restaurant.phone || '',
    contactEmail: restaurant.contactEmail || '',
    instagramUrl: restaurant.instagramUrl || '',
    whatsappNumber: restaurant.whatsappNumber || '',
    websiteUrl: restaurant.websiteUrl || '',
    googleMapsUrl: restaurant.googleMapsUrl || '',
    currencySymbol: normalizeCurrencySymbol(restaurant.currencySymbol),
    isActive: restaurant.isActive,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm({
      name: restaurant.name,
      slug: restaurant.slug,
      tagline: restaurant.tagline || '',
      description: restaurant.description || '',
      cuisineType: restaurant.cuisineType || '',
      address: restaurant.address || '',
      openingHours: restaurant.openingHours || '',
      phone: restaurant.phone || '',
      contactEmail: restaurant.contactEmail || '',
      instagramUrl: restaurant.instagramUrl || '',
      whatsappNumber: restaurant.whatsappNumber || '',
      websiteUrl: restaurant.websiteUrl || '',
      googleMapsUrl: restaurant.googleMapsUrl || '',
      currencySymbol: normalizeCurrencySymbol(restaurant.currencySymbol),
      isActive: restaurant.isActive,
    });
  }, [restaurant]);

  const publicUrl = getPublicRestaurantUrl(form.slug || restaurant.slug);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = form.name.trim();
    const cleanSlug = slugify(form.slug);
    if (!cleanName) {
      setError('Restaurant name is required.');
      return;
    }
    if (!isValidSlug(cleanSlug)) {
      setError('Slug must be 2–80 characters using lowercase letters, numbers, and hyphens.');
      return;
    }

    const urlFields: [string, string][] = [
      ['Instagram URL', form.instagramUrl],
      ['Google Maps URL', form.googleMapsUrl],
    ];
    for (const [label, val] of urlFields) {
      if (val.trim() && !isValidExternalUrl(val)) {
        setError(`${label} must be a valid http:// or https:// link.`);
        return;
      }
    }

    setSaving(true);
    try {
      const patch = {
        name: cleanName,
        slug: cleanSlug,
        tagline: form.tagline.trim(),
        description: form.description.trim(),
        cuisineType: form.cuisineType.trim(),
        address: form.address.trim(),
        openingHours: form.openingHours.trim(),
        phone: form.phone.trim(),
        contactEmail: form.contactEmail.trim(),
        instagramUrl: form.instagramUrl.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        websiteUrl: form.websiteUrl.trim(),
        googleMapsUrl: form.googleMapsUrl.trim(),
        currencySymbol: normalizeCurrencySymbol(form.currencySymbol),
        isActive: form.isActive,
      };
      await updateRestaurant(restaurant.id, patch, restaurant.slug, restaurant.ownerId);
      onRestaurantChange({ ...restaurant, ...patch });
      toast.success('Restaurant profile saved.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save restaurant profile.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">My Restaurant Page</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Update business details, public URL, hours, contact info, and social links.
          </p>
        </div>
        <Link
          to={`/r/${encodeURIComponent(restaurant.slug)}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-[#111315] hover:bg-neutral-50 self-start sm:self-auto whitespace-nowrap"
        >
          <span>View live page</span>
          <ExternalLink className="w-3.5 h-3.5 text-neutral-500" />
        </Link>
      </div>

      {/* Permanent URL Banner */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-neutral-500">Permanent NFC public URL</p>
          <p className="text-sm font-mono text-[#111315] truncate mt-0.5">{publicUrl}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 text-xs font-medium text-[#111315] hover:bg-neutral-50 shrink-0 self-start sm:self-auto"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#0F6E52]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied URL' : 'Copy URL'}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Restaurant name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">URL slug</label>
            <div className="flex items-center rounded-lg border border-neutral-200 focus-within:border-[#0F6E52] overflow-hidden">
              <span className="px-2.5 py-2 bg-neutral-50 border-r border-neutral-200 text-xs font-mono text-neutral-500">
                /r/
              </span>
              <input
                type="text"
                required
                maxLength={80}
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))}
                className="flex-1 px-2.5 py-2 text-sm font-mono focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-neutral-500 mt-1">
              Note: keep your slug fixed once printed on NFC cards so tags keep routing here.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Tagline</label>
            <input
              type="text"
              maxLength={160}
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="All-Day Bistro & Espresso Bar"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-[#111315] mb-1.5">Cuisine type</label>
              <input
                type="text"
                maxLength={80}
                value={form.cuisineType}
                onChange={(e) => setForm((p) => ({ ...p, cuisineType: e.target.value }))}
                placeholder="Cafe & Bistro"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111315] mb-1.5">Currency</label>
              <select
                value={form.currencySymbol}
                onChange={(e) => setForm((p) => ({ ...p, currencySymbol: e.target.value }))}
                className="w-full px-2.5 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
              >
                <option value="₹">₹ INR</option>
                <option value="€">€ EUR</option>
                <option value="£">£ GBP</option>
                <option value="AED ">AED</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#111315] mb-1.5">Short description</label>
          <textarea
            rows={3}
            maxLength={600}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Tell guests what makes your kitchen special..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Street address</label>
            <input
              type="text"
              maxLength={300}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="214 Keizersgracht, Canal District"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Opening hours</label>
            <input
              type="text"
              maxLength={200}
              value={form.openingHours}
              onChange={(e) => setForm((p) => ({ ...p, openingHours: e.target.value }))}
              placeholder="Daily · 8:00 AM – 10:30 PM"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Phone number</label>
            <input
              type="tel"
              maxLength={40}
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+1 (212) 555-0194"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Contact email</label>
            <input
              type="email"
              maxLength={254}
              value={form.contactEmail}
              onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
              placeholder="hello@yourrestaurant.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">Instagram URL</label>
            <input
              type="url"
              maxLength={500}
              value={form.instagramUrl}
              onChange={(e) => setForm((p) => ({ ...p, instagramUrl: e.target.value }))}
              placeholder="https://instagram.com/yourrestaurant"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#111315] mb-1.5">
              WhatsApp number
            </label>
            <input
              type="text"
              maxLength={40}
              value={form.whatsappNumber}
              onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
              placeholder="+12125550194"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-[#111315] mb-1.5">
              Google Maps URL
            </label>
            <input
              type="url"
              maxLength={1000}
              value={form.googleMapsUrl}
              onChange={(e) => setForm((p) => ({ ...p, googleMapsUrl: e.target.value }))}
              placeholder="https://maps.google.com/?q=..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-neutral-700 pt-2">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
            className="rounded border-neutral-300 text-[#0F6E52] focus:ring-[#0F6E52]"
          />
          <span>Public page is active and visible to customers</span>
        </label>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="pt-4 border-t border-neutral-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving changes...' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
