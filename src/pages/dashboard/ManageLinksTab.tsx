import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { LinkCardStyle, LinkType, PaymentMethod, Restaurant, RestaurantLink } from '../../types';
import { LINK_TYPE_META, VISIBLE_LINK_TYPES } from '../../lib/demoData';
import { ICON_OPTIONS, LinkIcon } from '../../components/LinkIcon';
import { ImageUploader } from '../../components/ImageUploader';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  createRestaurantLink,
  deleteRestaurantLink,
  reorderRestaurantLinks,
  savePaymentMethod,
  updateRestaurantLink,
} from '../../lib/firestoreService';
import { isValidExternalUrl } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';

interface ManageLinksTabProps {
  restaurant: Restaurant;
  links: RestaurantLink[];
  paymentMethod: PaymentMethod | null;
  onLinksChange: (next: RestaurantLink[]) => void;
  onPaymentChange: (next: PaymentMethod) => void;
  onOpenPaymentTab: () => void;
}

interface LinkFormState {
  id?: string;
  type: LinkType;
  title: string;
  subtitle: string;
  url: string;
  icon: string;
  customIconUrl: string;
  cardStyle: LinkCardStyle;
  prefillMessage: string;
  enabled: boolean;
}

const EMPTY_FORM: LinkFormState = {
  type: 'custom',
  title: '',
  subtitle: '',
  url: '',
  icon: 'ExternalLink',
  customIconUrl: '',
  cardStyle: 'default',
  prefillMessage: '',
  enabled: true,
};

export function ManageLinksTab({
  restaurant,
  links,
  paymentMethod,
  onLinksChange,
  onPaymentChange,
  onOpenPaymentTab,
}: ManageLinksTabProps) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<LinkFormState>(EMPTY_FORM);
  const [inlineQrUrl, setInlineQrUrl] = useState('');
  const [inlineUpiId, setInlineUpiId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RestaurantLink | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const openCreate = (presetType?: LinkType) => {
    const type = presetType ?? 'custom';
    const meta = LINK_TYPE_META[type];
    setForm({
      type,
      title: presetType ? meta.defaultTitle : '',
      subtitle: presetType ? meta.defaultSubtitle : '',
      url: meta.internalAction ? meta.placeholderUrl : '',
      icon: meta.icon,
      customIconUrl: '',
      cardStyle: type === 'menu' ? 'featured' : 'default',
      prefillMessage:
        type === 'whatsapp'
          ? `Hi! I am visiting ${restaurant.name} and had a quick question.`
          : '',
      enabled: true,
    });
    setInlineQrUrl(paymentMethod?.qrImageUrl || '');
    setInlineUpiId(paymentMethod?.upiId || '');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (link: RestaurantLink) => {
    setForm({
      id: link.id,
      type: link.type,
      title: link.title,
      subtitle: link.subtitle || '',
      url: link.url,
      icon: link.icon,
      customIconUrl: link.customIconUrl || '',
      cardStyle: link.cardStyle,
      prefillMessage: link.prefillMessage || '',
      enabled: link.enabled,
    });
    setInlineQrUrl(paymentMethod?.qrImageUrl || '');
    setInlineUpiId(paymentMethod?.upiId || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleTypeChange = (nextType: LinkType) => {
    const meta = LINK_TYPE_META[nextType];
    setForm((prev) => ({
      ...prev,
      type: nextType,
      icon: meta.icon,
      title: prev.id ? prev.title : meta.defaultTitle,
      subtitle: prev.id ? prev.subtitle : meta.defaultSubtitle,
      url: meta.internalAction ? meta.placeholderUrl : prev.url === '#menu' || prev.url === '#pay' ? '' : prev.url,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const title = form.title.trim();
    if (!title) {
      setFormError('Link title is required.');
      return;
    }

    const meta = LINK_TYPE_META[form.type];
    let url = form.url.trim();
    if (meta.internalAction) {
      url = meta.placeholderUrl;
    } else if (form.type === 'call' || form.type === 'whatsapp') {
      if (url.length < 5) {
        setFormError('Enter a valid phone number with country code.');
        return;
      }
    } else if (!url || !isValidExternalUrl(url)) {
      setFormError('Enter a valid http:// or https:// destination URL.');
      return;
    }

    setSaving(true);
    try {
      if (form.id) {
        await updateRestaurantLink(restaurant.id, form.id, {
          type: form.type,
          title,
          subtitle: form.subtitle.trim(),
          url,
          icon: form.icon,
          customIconUrl: form.customIconUrl,
          cardStyle: form.cardStyle,
          prefillMessage: form.prefillMessage.trim(),
          enabled: form.enabled,
        });
        onLinksChange(
          links.map((l) =>
            l.id === form.id
              ? {
                  ...l,
                  type: form.type,
                  title,
                  subtitle: form.subtitle.trim(),
                  url,
                  icon: form.icon,
                  customIconUrl: form.customIconUrl,
                  cardStyle: form.cardStyle,
                  prefillMessage: form.prefillMessage.trim(),
                  enabled: form.enabled,
                }
              : l
          )
        );
        toast.success('Link updated and published.');
      } else {
        const created = await createRestaurantLink(restaurant.id, {
          type: form.type,
          title,
          subtitle: form.subtitle.trim(),
          url,
          icon: form.icon,
          customIconUrl: form.customIconUrl,
          cardStyle: form.cardStyle,
          prefillMessage: form.prefillMessage.trim(),
          enabled: form.enabled,
          sortOrder: links.length,
        });
        onLinksChange([...links, created]);
        toast.success('Link added to your restaurant hub.');
      }

      if (
        form.type === 'pay_online' &&
        (inlineQrUrl !== (paymentMethod?.qrImageUrl || '') ||
          inlineUpiId.trim() !== (paymentMethod?.upiId || ''))
      ) {
        const payPayload = {
          type: 'upi' as const,
          merchantName: paymentMethod?.merchantName || restaurant.name,
          upiId: inlineUpiId.trim(),
          qrImageUrl: inlineQrUrl,
          instructions:
            paymentMethod?.instructions ||
            'Enter your table number in the payment note and show confirmation to your server.',
          isActive: true,
        };
        await savePaymentMethod(restaurant.id, payPayload);
        onPaymentChange({ id: 'upi-primary', ...payPayload });
      }

      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save link.');
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (link: RestaurantLink) => {
    const nextEnabled = !link.enabled;
    onLinksChange(links.map((l) => (l.id === link.id ? { ...l, enabled: nextEnabled } : l)));
    try {
      await updateRestaurantLink(restaurant.id, link.id, { enabled: nextEnabled });
      toast.info(nextEnabled ? `"${link.title}" enabled.` : `"${link.title}" hidden from public page.`);
    } catch {
      onLinksChange(links);
      toast.error('Could not update link visibility.');
    }
  };

  const applyOrder = async (ordered: RestaurantLink[]) => {
    const reindexed = ordered.map((l, idx) => ({ ...l, sortOrder: idx }));
    onLinksChange(reindexed);
    try {
      await reorderRestaurantLinks(
        restaurant.id,
        reindexed.map((l) => l.id)
      );
    } catch {
      onLinksChange(links);
      toast.error('Could not save link order.');
    }
  };

  const moveIndex = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    void applyOrder(copy);
  };

  const handleDropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const fromIdx = links.findIndex((l) => l.id === dragId);
    const toIdx = links.findIndex((l) => l.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...links];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDragId(null);
    void applyOrder(copy);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRestaurantLink(restaurant.id, deleteTarget.id);
      onLinksChange(links.filter((l) => l.id !== deleteTarget.id));
      toast.success(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete link.');
    } finally {
      setDeleting(false);
    }
  };

  const sorted = [...links]
    .filter((l) => l.type !== 'reservation' && l.type !== 'website')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Manage Links</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Drag cards to reorder. Changes appear instantly on your live NFC URL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Link</span>
        </button>
      </div>

      {/* Quick-add preset buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {VISIBLE_LINK_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => openCreate(type)}
            className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:border-neutral-400 hover:text-[#111315] transition-colors whitespace-nowrap shrink-0"
          >
            + {LINK_TYPE_META[type].label}
          </button>
        ))}
      </div>

      {/* Link Cards List */}
      {sorted.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-[#111315]">No link cards yet</p>
          <p className="text-sm text-neutral-500 mt-1 mb-5">
            Add cards for your digital menu, Google Reviews, UPI payment QR, WhatsApp, or any URL.
          </p>
          <button
            type="button"
            onClick={() => openCreate('menu')}
            className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
          >
            Add your first link
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((link, idx) => (
            <div
              key={link.id}
              draggable
              onDragStart={() => setDragId(link.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOn(link.id)}
              onDragEnd={() => setDragId(null)}
              className={`bg-white border rounded-xl p-3.5 sm:p-4 flex items-center gap-3 transition-all ${
                dragId === link.id
                  ? 'border-[#0F6E52] opacity-60'
                  : 'border-neutral-200 hover:border-neutral-300'
              } ${!link.enabled ? 'opacity-65' : ''}`}
            >
              <div
                className="text-neutral-400 hover:text-neutral-700 cursor-grab active:cursor-grabbing p-1 hidden sm:block"
                title="Drag to reorder"
              >
                <GripVertical className="w-4 h-4" />
              </div>

              <div className="w-10 h-10 rounded-xl bg-neutral-100 text-[#0F6E52] flex items-center justify-center shrink-0">
                <LinkIcon
                  name={link.icon}
                  customIconUrl={link.customIconUrl}
                  className="w-5 h-5"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm text-[#111315] truncate">{link.title}</p>
                </div>
                <p className="text-xs text-neutral-500 truncate mt-0.5">
                  {LINK_TYPE_META[link.type]?.label ?? link.type}
                  {' · '}
                  {link.cardStyle}
                  {!LINK_TYPE_META[link.type]?.internalAction && link.url ? ` · ${link.url}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveIndex(idx, -1)}
                  disabled={idx === 0}
                  className="p-2 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveIndex(idx, 1)}
                  disabled={idx === sorted.length - 1}
                  className="p-2 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleEnabled(link)}
                  className="p-2 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                  aria-label={link.enabled ? 'Disable link' : 'Enable link'}
                  title={link.enabled ? 'Visible on public page' : 'Hidden'}
                >
                  {link.enabled ? (
                    <Eye className="w-4 h-4 text-[#0F6E52]" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-neutral-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(link)}
                  className="p-2 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                  aria-label="Edit link"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(link)}
                  className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50"
                  aria-label="Delete link"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Link Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#111315]">
                {form.id ? 'Edit link card' : 'Add link card'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">Link type</label>
                <select
                  value={form.type}
                  onChange={(e) => handleTypeChange(e.target.value as LinkType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                >
                  {VISIBLE_LINK_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {LINK_TYPE_META[t].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">Title</label>
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="View Digital Menu"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    Card style
                  </label>
                  <select
                    value={form.cardStyle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cardStyle: e.target.value as LinkCardStyle }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  >
                    <option value="default">Default (follows theme)</option>
                    <option value="featured">Featured (brand accent fill)</option>
                    <option value="outline">Outline</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">
                  Subtitle <span className="text-neutral-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="Short supporting line under the title"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              {!LINK_TYPE_META[form.type].internalAction && (
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    {form.type === 'call'
                      ? 'Phone number'
                      : form.type === 'whatsapp'
                      ? 'WhatsApp number (with country code)'
                      : 'Destination URL'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={1500}
                    value={form.url}
                    onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                    placeholder={LINK_TYPE_META[form.type].placeholderUrl}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              )}

              {form.type === 'pay_online' && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#111315]">Your payment QR code</p>
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        onOpenPaymentTab();
                      }}
                      className="text-xs font-medium text-[#0F6E52] hover:underline"
                    >
                      Open full QR settings
                    </button>
                  </div>
                  <ImageUploader
                    label="Upload your own payment QR"
                    value={inlineQrUrl}
                    onChange={setInlineQrUrl}
                    aspectClass="aspect-square max-w-[160px]"
                    maxDimension={720}
                    helperText="Upload your Google Pay, PhonePe, Paytm, or bank QR image."
                  />
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      UPI ID (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={inlineUpiId}
                      onChange={(e) => setInlineUpiId(e.target.value)}
                      placeholder="yourcafe@okaxis"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                    />
                  </div>
                </div>
              )}

              {form.type === 'whatsapp' && (
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    Pre-filled WhatsApp message
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={form.prefillMessage}
                    onChange={(e) => setForm((p) => ({ ...p, prefillMessage: e.target.value }))}
                    placeholder="Hi! I would like to place a takeaway order..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              )}

              {/* Icon Picker */}
              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">Icon</label>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                  {ICON_OPTIONS.map((opt) => {
                    const Icon = opt.Component;
                    const active = form.icon === opt.id && !form.customIconUrl;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, icon: opt.id, customIconUrl: '' }))}
                        title={opt.label}
                        className={`h-10 rounded-lg border flex items-center justify-center transition-colors ${
                          active
                            ? 'border-[#0F6E52] bg-[#0F6E52]/10 text-[#0F6E52]'
                            : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <ImageUploader
                label="Custom icon image (optional)"
                value={form.customIconUrl}
                onChange={(url) => setForm((p) => ({ ...p, customIconUrl: url }))}
                aspectClass="aspect-square max-w-[96px]"
                maxDimension={192}
                helperText="Overrides the predefined icon above."
              />

              <label className="flex items-center gap-2.5 text-sm text-neutral-700 pt-1">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
                  className="rounded border-neutral-300 text-[#0F6E52] focus:ring-[#0F6E52]"
                />
                <span>Show this link card on the public restaurant page</span>
              </label>

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : form.id ? 'Save changes' : 'Add link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete link card?"
        description={`"${deleteTarget?.title ?? ''}" will be removed from your public restaurant hub immediately.`}
        confirmLabel="Delete link"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
