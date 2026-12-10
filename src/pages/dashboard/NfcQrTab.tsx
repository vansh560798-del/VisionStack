import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Info,
  Nfc,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import type { NfcCard, PageViewEvent, Restaurant, Subscription } from '../../types';
import {
  createNfcCard,
  deleteNfcCard,
  updateNfcCard,
} from '../../lib/firestoreService';
import {
  downloadDataUrl,
  generateQrDataUrl,
  getPublicRestaurantUrl,
  isValidCardCode,
  slugify,
} from '../../lib/validation';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface NfcQrTabProps {
  restaurant: Restaurant;
  nfcCards: NfcCard[];
  pageViews: PageViewEvent[];
  subscription: Subscription | null;
  onCardsChange: (next: NfcCard[]) => void;
}

export function NfcQrTab({
  restaurant,
  nfcCards,
  pageViews,
  subscription,
  onCardsChange,
}: NfcQrTabProps) {
  const toast = useToast();
  const [masterQr, setMasterQr] = useState('');
  const [useBrandColor, setUseBrandColor] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add/Edit card modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{
    id?: string;
    label: string;
    code: string;
    locationTag: string;
    sourceType: 'nfc' | 'qr';
    isActive: boolean;
  }>({
    label: '',
    code: '',
    locationTag: '',
    sourceType: 'nfc',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NfcCard | null>(null);
  const [deleting, setDeleting] = useState(false);

  const masterUrl = getPublicRestaurantUrl(restaurant.slug);
  const masterQrUrl = getPublicRestaurantUrl(restaurant.slug, { source: 'qr' });
  const cardLimit = subscription?.nfcCardLimit ?? 10;

  useEffect(() => {
    let active = true;
    generateQrDataUrl(masterQrUrl, {
      width: 640,
      dark: useBrandColor ? restaurant.theme.primaryColor : '#111315',
      light: '#FFFFFF',
    })
      .then((url) => {
        if (active) setMasterQr(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [masterQrUrl, useBrandColor, restaurant.theme.primaryColor]);

  const tapsByCard = useMemo(() => {
    const map: Record<string, number> = {};
    pageViews.forEach((v) => {
      if (v.cardCode) {
        map[v.cardCode] = (map[v.cardCode] || 0) + 1;
      }
    });
    return map;
  }, [pageViews]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
      toast.success('URL copied to clipboard.');
    } catch {
      toast.error('Could not copy URL.');
    }
  };

  const downloadCardQr = async (card: NfcCard) => {
    const url = getPublicRestaurantUrl(restaurant.slug, {
      source: card.sourceType,
      cardCode: card.code,
    });
    const dataUrl = await generateQrDataUrl(url, {
      width: 640,
      dark: useBrandColor ? restaurant.theme.primaryColor : '#111315',
    });
    downloadDataUrl(dataUrl, `${restaurant.slug}-${card.code}-qr.png`);
    toast.success(`Downloaded QR for ${card.label}.`);
  };

  const openNewCard = () => {
    const nextNum = String(nfcCards.length + 1).padStart(2, '0');
    setForm({
      label: `Table ${nextNum} Card`,
      code: `table-${nextNum}`,
      locationTag: 'Main Dining Room',
      sourceType: 'nfc',
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditCard = (card: NfcCard) => {
    setForm({
      id: card.id,
      label: card.label,
      code: card.code,
      locationTag: card.locationTag || '',
      sourceType: card.sourceType,
      isActive: card.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const label = form.label.trim();
    const code = slugify(form.code);
    if (!label) {
      setFormError('Card label is required.');
      return;
    }
    if (!isValidCardCode(code)) {
      setFormError('Card identifier must be 2–40 characters (letters, numbers, hyphens, underscores).');
      return;
    }
    const duplicate = nfcCards.find((c) => c.code === code && c.id !== form.id);
    if (duplicate) {
      setFormError(`Identifier "${code}" is already assigned to "${duplicate.label}".`);
      return;
    }

    if (!form.id && nfcCards.length >= cardLimit) {
      setFormError(`Your current plan supports up to ${cardLimit} tracked cards.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        label,
        code,
        locationTag: form.locationTag.trim(),
        sourceType: form.sourceType,
        isActive: form.isActive,
      };
      if (form.id) {
        await updateNfcCard(restaurant.id, form.id, payload);
        onCardsChange(nfcCards.map((c) => (c.id === form.id ? { ...c, ...payload } : c)));
        toast.success('Card updated.');
      } else {
        const created = await createNfcCard(restaurant.id, payload);
        onCardsChange([created, ...nfcCards]);
        toast.success('NFC/QR card added.');
      }
      setModalOpen(false);
    } catch {
      setFormError('Failed to save card.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteNfcCard(restaurant.id, deleteTarget.id);
      onCardsChange(nfcCards.filter((c) => c.id !== deleteTarget.id));
      toast.success(`Removed "${deleteTarget.label}".`);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete card.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">NFC & QR Management</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {nfcCards.length} / {cardLimit} tracked cards · Dynamic URL updates require zero tag rewrites
          </p>
        </div>
        <button
          type="button"
          onClick={openNewCard}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add NFC / QR Card</span>
        </button>
      </div>

      {/* Master QR + Permanent URL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6 flex flex-col items-center text-center">
          <p className="text-xs font-medium text-neutral-500">Restaurant master QR code</p>
          <div className="mt-4 p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
            {masterQr ? (
              <img src={masterQr} alt="Restaurant page QR code" className="w-48 h-48 rounded-lg" />
            ) : (
              <div className="w-48 h-48 bg-neutral-200 animate-pulse rounded-lg" />
            )}
          </div>
          <label className="mt-4 flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              checked={useBrandColor}
              onChange={(e) => setUseBrandColor(e.target.checked)}
              className="rounded border-neutral-300"
            />
            <span>Tint QR with primary brand color</span>
          </label>
          <button
            type="button"
            onClick={() => masterQr && downloadDataUrl(masterQr, `${restaurant.slug}-hub-qr.png`)}
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-[#111315] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-neutral-800"
          >
            <Download className="w-4 h-4" />
            <span>Download high-res PNG</span>
          </button>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#111315]">Permanent public URL</h2>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              Write this URL to your physical NFC cards (or use a card-specific tracking URL below).
              Any menu, Google Review link, payment QR, or theme update made in this dashboard goes
              live immediately without rewriting physical tags.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <div className="flex-1 min-w-0 px-3 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs font-mono text-[#111315] truncate">
                {masterUrl}
              </div>
              <button
                type="button"
                onClick={() => copyText('master', masterUrl)}
                className="px-3.5 py-2.5 rounded-lg border border-neutral-200 text-xs font-medium hover:bg-neutral-50 inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedId === 'master' ? (
                  <Check className="w-3.5 h-3.5 text-[#0F6E52]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'master' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#0F6E52] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-[#111315]">
                  How to write your physical NFC cards
                </h2>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  Web apps cannot remotely rewrite physical NFC chips. Program each tag once using a
                  smartphone:
                </p>
                <ol className="mt-3 space-y-1.5 text-xs text-neutral-700 list-decimal list-inside leading-relaxed">
                  <li>Use compatible blank tags (NTAG213, NTAG215, or NTAG216).</li>
                  <li>Install a free writer app such as <strong>NFC Tools</strong> on iOS or Android.</li>
                  <li>Choose <strong>Write → Add a record → URL / URI</strong> and paste a card URL below.</li>
                  <li>Hold the top/back of your phone against the NFC card until confirmation appears.</li>
                  <li>Optional: enable password-protection in the writer app so guests cannot overwrite the card.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tracked Cards Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111315]">Registered cards & stands</h2>
            <p className="text-xs text-neutral-500">
              Each identifier tracks views and clicks separately in Analytics.
            </p>
          </div>
        </div>

        {nfcCards.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#111315]">No NFC or QR cards registered yet</p>
            <p className="text-xs text-neutral-500 mt-1 mb-4">
              Create identifiers like table-01, patio-04, or counter-qr to compare performance.
            </p>
            <button
              type="button"
              onClick={openNewCard}
              className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-medium"
            >
              Add your first card
            </button>
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-neutral-100">
              {nfcCards.map((card) => {
                const cardUrl = getPublicRestaurantUrl(restaurant.slug, {
                  source: card.sourceType,
                  cardCode: card.code,
                });
                const views = tapsByCard[card.code] || 0;
                return (
                  <div key={card.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {card.sourceType === 'nfc' ? (
                            <Nfc className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
                          ) : (
                            <QrCode className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                          )}
                          <p className="font-semibold text-sm text-[#111315] truncate">{card.label}</p>
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5 truncate">
                          {card.locationTag || 'Unassigned'} ·{' '}
                          <span className="font-mono">{card.code}</span>
                          {!card.isActive ? ' · Paused' : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#111315] shrink-0">
                        {views} views
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-lg px-2.5 py-1.5">
                      <span className="font-mono text-[11px] text-neutral-600 truncate">
                        /r/{restaurant.slug}?src={card.sourceType}&amp;card={card.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(card.id, cardUrl)}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-neutral-500 hover:text-[#111315] shrink-0"
                        title="Copy full URL to write to NFC tag"
                        aria-label="Copy tracking URL"
                      >
                        {copiedId === card.id ? (
                          <Check className="w-3.5 h-3.5 text-[#0F6E52]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/r/${encodeURIComponent(restaurant.slug)}?src=${encodeURIComponent(card.sourceType)}&card=${encodeURIComponent(card.code)}`}
                        className="min-h-[36px] px-2.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 inline-flex items-center gap-1 hover:bg-neutral-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void downloadCardQr(card)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 inline-flex items-center gap-1 hover:bg-neutral-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditCard(card)}
                        className="min-w-[36px] min-h-[36px] rounded-lg border border-neutral-200 text-neutral-600 flex items-center justify-center hover:bg-neutral-50"
                        aria-label="Edit card"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(card)}
                        className="min-w-[36px] min-h-[36px] rounded-lg border border-neutral-200 text-neutral-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                        aria-label="Delete card"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Card / Stand</th>
                    <th className="text-left font-medium px-5 py-3">Type</th>
                    <th className="text-left font-medium px-5 py-3">Tracking URL</th>
                    <th className="text-right font-medium px-5 py-3">Views</th>
                    <th className="text-right font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {nfcCards.map((card) => {
                    const cardUrl = getPublicRestaurantUrl(restaurant.slug, {
                      source: card.sourceType,
                      cardCode: card.code,
                    });
                    const views = tapsByCard[card.code] || 0;
                    return (
                      <tr key={card.id} className="hover:bg-neutral-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-[#111315]">{card.label}</p>
                          <p className="text-xs text-neutral-500">
                            {card.locationTag || 'Unassigned'} ·{' '}
                            <span className="font-mono">{card.code}</span>
                            {!card.isActive ? ' · Paused' : ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700">
                            {card.sourceType === 'nfc' ? (
                              <Nfc className="w-3.5 h-3.5 text-[#0F6E52]" />
                            ) : (
                              <QrCode className="w-3.5 h-3.5 text-neutral-600" />
                            )}
                            {card.sourceType.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 max-w-[260px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs text-neutral-600 truncate">
                              /r/{restaurant.slug}?src={card.sourceType}&amp;card={card.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(card.id, cardUrl)}
                              className="p-1 text-neutral-400 hover:text-[#111315] shrink-0"
                              title="Copy full URL to write to NFC tag"
                            >
                              {copiedId === card.id ? (
                                <Check className="w-3.5 h-3.5 text-[#0F6E52]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums font-medium text-[#111315]">
                          {views}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to={`/r/${encodeURIComponent(restaurant.slug)}?src=${encodeURIComponent(card.sourceType)}&card=${encodeURIComponent(card.code)}`}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                              title="Test tracked link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => void downloadCardQr(card)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                              title="Download QR PNG"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditCard(card)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                              title="Rename / edit card"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(card)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50"
                              title="Delete card"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Card Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#111315]">
                {form.id ? 'Edit card' : 'Register NFC / QR card'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCard} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">Card name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={form.label}
                  onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                  placeholder="Table 04 Matte Stand"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    Tracking code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder="table-04"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#111315] mb-1.5">
                    Source type
                  </label>
                  <select
                    value={form.sourceType}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, sourceType: e.target.value as 'nfc' | 'qr' }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  >
                    <option value="nfc">NFC Tag / Card</option>
                    <option value="qr">Printed QR Stand</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111315] mb-1.5">
                  Location / Zone (optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={form.locationTag}
                  onChange={(e) => setForm((p) => ({ ...p, locationTag: e.target.value }))}
                  placeholder="Outdoor Patio, Bar Counter..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="rounded border-neutral-300"
                />
                <span>Card active</span>
              </label>

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
                >
                  {saving ? 'Saving...' : form.id ? 'Save changes' : 'Create card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete card identifier?"
        description={`Removing "${deleteTarget?.label ?? ''}" stops listing it here. Note: the physical card will still open your restaurant hub page.`}
        confirmLabel="Remove card"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
