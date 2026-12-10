import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  ShoppingBag,
  Smartphone,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import type {
  DirectPayment,
  DirectPaymentMethod,
  MenuItem,
  PaymentMethod,
  Restaurant,
  TableOrder,
  TableOrderPaymentMethod,
  WaiterCall,
} from '../types';
import {
  createDirectPayment,
  createTableOrder,
  createWaiterCall,
} from '../lib/firestoreService';
import {
  downloadDataUrl,
  formatCurrency,
  generateQrDataUrl,
  isValidImageSrc,
  normalizeCurrencySymbol,
} from '../lib/validation';

const QUICK_TABLES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const WAITER_REASONS = [
  'Need Assistance',
  'Water & Cutlery',
  'Ready to Order',
  'Request Bill',
];

const PAYMENT_METHOD_OPTIONS: {
  id: DirectPaymentMethod;
  label: string;
  icon: typeof Smartphone;
}[] = [
  { id: 'upi_app', label: 'UPI App', icon: Smartphone },
  { id: 'upi_qr', label: 'UPI QR', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

export interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface TablePromptModalProps {
  open: boolean;
  initialTable: string;
  restaurantName: string;
  primaryColor: string;
  navigatingToMenu: boolean;
  onConfirm: (tableNumber: string) => void;
  onClose: () => void;
}

export function TablePromptModal({
  open,
  initialTable,
  restaurantName,
  primaryColor,
  navigatingToMenu,
  onConfirm,
  onClose,
}: TablePromptModalProps) {
  const [value, setValue] = useState(initialTable || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setValue(initialTable || '');
      setError('');
    }
  }, [open, initialTable]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim().slice(0, 20);
    if (!trimmed) {
      setError('Please select or enter your table number.');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="table-prompt-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#111315] border border-neutral-200 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 id="table-prompt-title" className="text-lg font-semibold">
              What is your table number?
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {navigatingToMenu
                ? `Enter your table at ${restaurantName} to order dishes or call a waiter.`
                : `Update your current table at ${restaurantName}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 shrink-0"
            aria-label="Close table prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="text-xs font-medium text-neutral-600 mb-2">Quick select table</p>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {QUICK_TABLES.map((num) => {
                const selected = value.trim() === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setValue(num);
                      setError('');
                    }}
                    style={selected ? { backgroundColor: primaryColor, borderColor: primaryColor } : undefined}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? 'text-white'
                        : 'border-neutral-200 bg-neutral-50 text-[#111315] hover:bg-neutral-100'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="custom-table-input" className="block text-xs font-medium text-neutral-600 mb-1.5">
              Or enter table / booth name
            </label>
            <input
              id="custom-table-input"
              type="text"
              maxLength={20}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError('');
              }}
              placeholder="e.g. 14, Patio 2, Counter"
              className="w-full min-h-[44px] px-3.5 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
            />
            {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="submit"
              style={{ backgroundColor: primaryColor }}
              className="flex-1 min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer"
            >
              {navigatingToMenu ? 'Confirm & Open Menu' : 'Save Table Number'}
            </button>
            {navigatingToMenu && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              >
                Browse only
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

interface CallWaiterModalProps {
  open: boolean;
  restaurant: Restaurant;
  initialTable: string;
  onClose: () => void;
  onSubmitted: (call: WaiterCall, confirmedTable: string) => void;
}

export function CallWaiterModal({
  open,
  restaurant,
  initialTable,
  onClose,
  onSubmitted,
}: CallWaiterModalProps) {
  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [reason, setReason] = useState('Need Assistance');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentCall, setSentCall] = useState<WaiterCall | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setReason('Need Assistance');
      setNote('');
      setSentCall(null);
      setError('');
    }
  }, [open, initialTable]);

  if (!open) return null;

  const primaryColor = restaurant.theme.primaryColor;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number so staff know where to come.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await createWaiterCall(restaurant.id, {
        tableNumber: cleanTable,
        reason,
        note: note.trim(),
      });
      setSentCall(created);
      onSubmitted(created, cleanTable);
    } catch {
      setError('Could not send waiter request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[74] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-waiter-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#111315] border border-neutral-200 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 id="call-waiter-title" className="text-lg font-semibold">
                Call Waiter to Table
              </h3>
              <p className="text-xs text-neutral-500">
                Notify {restaurant.name} staff immediately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 shrink-0"
            aria-label="Close call waiter modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sentCall ? (
          <div className="py-4 text-center space-y-4">
            <div
              className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-[#111315]">
                Waiter notified for Table #{sentCall.tableNumber}
              </h4>
              <p className="text-xs text-neutral-600 mt-1">
                Request: <span className="font-medium text-[#111315]">{sentCall.reason}</span>
                {sentCall.note ? ` · "${sentCall.note}"` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="waiter-table-input" className="block text-xs font-medium text-neutral-600 mb-1.5">
                Your Table Number
              </label>
              <div className="flex items-center gap-2 mb-2 overflow-x-auto no-scrollbar pb-0.5">
                {QUICK_TABLES.slice(0, 8).map((num) => {
                  const active = tableNumber.trim() === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setTableNumber(num);
                        setError('');
                      }}
                      style={active ? { backgroundColor: primaryColor, borderColor: primaryColor } : undefined}
                      className={`min-w-[40px] min-h-[40px] rounded-xl border text-xs font-semibold tabular-nums shrink-0 cursor-pointer ${
                        active
                          ? 'text-white'
                          : 'border-neutral-200 bg-neutral-50 text-[#111315] hover:bg-neutral-100'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <input
                id="waiter-table-input"
                type="text"
                maxLength={20}
                value={tableNumber}
                onChange={(e) => {
                  setTableNumber(e.target.value);
                  setError('');
                }}
                placeholder="Enter table number (e.g. 4)"
                className="w-full min-h-[44px] px-3.5 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-neutral-600 mb-2">What do you need?</p>
              <div className="grid grid-cols-2 gap-2">
                {WAITER_REASONS.map((r) => {
                  const active = reason === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r)}
                      style={
                        active
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: `${primaryColor}12`,
                              color: primaryColor,
                            }
                          : undefined
                      }
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="waiter-note-input" className="block text-xs font-medium text-neutral-600 mb-1.5">
                Quick note (optional)
              </label>
              <input
                id="waiter-note-input"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Extra glasses, child chair, sauce..."
                className="w-full min-h-[44px] px-3.5 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting ? 'Alerting waiter...' : 'Send Waiter Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface DirectPayModalProps {
  open: boolean;
  restaurant: Restaurant;
  paymentMethod: PaymentMethod | null;
  initialTable: string;
  prefillAmount?: number;
  linkedOrderId?: string;
  onClose: () => void;
  onPaymentSent: (payment: DirectPayment, confirmedTable: string) => void;
}

export function DirectPayModal({
  open,
  restaurant,
  paymentMethod,
  initialTable,
  prefillAmount,
  linkedOrderId,
  onClose,
  onPaymentSent,
}: DirectPayModalProps) {
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const primaryColor = restaurant.theme.primaryColor;

  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [amountInput, setAmountInput] = useState(
    prefillAmount && prefillAmount > 0 ? String(prefillAmount) : ''
  );
  const [method, setMethod] = useState<DirectPaymentMethod>('upi_app');
  const [referenceId, setReferenceId] = useState('');
  const [note, setNote] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [dynamicQr, setDynamicQr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<DirectPayment | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setAmountInput(prefillAmount && prefillAmount > 0 ? String(prefillAmount) : '');
      setMethod('upi_app');
      setReferenceId('');
      setNote('');
      setReceipt(null);
      setError('');
    }
  }, [open, initialTable, prefillAmount]);

  const parsedAmount = useMemo(() => {
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100) / 100;
  }, [amountInput]);

  const upiDeepLink = useMemo(() => {
    if (!paymentMethod?.upiId) return '';
    const params = new URLSearchParams({
      pa: paymentMethod.upiId,
      pn: paymentMethod.merchantName || restaurant.name,
      cu: 'INR',
      tn: `Table ${tableNumber.trim() || 'Guest'} - ${restaurant.name}`.slice(0, 60),
    });
    if (parsedAmount > 0) {
      params.set('am', String(parsedAmount));
    }
    return `upi://pay?${params.toString()}`;
  }, [paymentMethod?.upiId, paymentMethod?.merchantName, restaurant.name, tableNumber, parsedAmount]);

  useEffect(() => {
    let active = true;
    async function buildQr() {
      if (!open || !upiDeepLink || isValidImageSrc(paymentMethod?.qrImageUrl)) {
        setDynamicQr('');
        return;
      }
      try {
        const url = await generateQrDataUrl(upiDeepLink, { width: 440 });
        if (active) setDynamicQr(url);
      } catch {
        if (active) setDynamicQr('');
      }
    }
    void buildQr();
    return () => {
      active = false;
    };
  }, [open, upiDeepLink, paymentMethod?.qrImageUrl]);

  if (!open) return null;

  const effectiveQr = isValidImageSrc(paymentMethod?.qrImageUrl)
    ? paymentMethod!.qrImageUrl!
    : dynamicQr;

  const handleCopyUpi = async () => {
    if (!paymentMethod?.upiId) return;
    try {
      await navigator.clipboard.writeText(paymentMethod.upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSendPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number.');
      return;
    }
    if (parsedAmount <= 0 || parsedAmount > 1000000) {
      setError('Please enter a valid payment amount.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await createDirectPayment(restaurant.id, {
        tableNumber: cleanTable,
        orderId: linkedOrderId || undefined,
        amount: parsedAmount,
        method,
        referenceId: referenceId.trim() || undefined,
        note: note.trim() || undefined,
      });
      setReceipt(created);
      onPaymentSent(created, cleanTable);
    } catch {
      setError('Failed to submit payment confirmation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[74] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-pay-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#111315] border border-neutral-200 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 id="direct-pay-title" className="text-lg font-semibold">
              Pay {paymentMethod?.merchantName || restaurant.name}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Send your table bill amount directly through the app
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 shrink-0"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {receipt ? (
          <div className="py-3 space-y-4">
            <div className="text-center">
              <div
                className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-lg font-semibold tabular-nums">
                {formatCurrency(receipt.amount, currency)} Sent
              </h4>
              <p className="text-xs text-neutral-500 mt-0.5">
                Recorded for Table #{receipt.tableNumber} · Awaiting staff verification
              </p>
            </div>

            <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Receipt ID</span>
                <span className="font-mono text-[#111315]">{receipt.id.slice(0, 12)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Table</span>
                <span className="font-medium text-[#111315]">#{receipt.tableNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Amount</span>
                <span className="font-mono font-semibold text-[#111315] tabular-nums">
                  {formatCurrency(receipt.amount, currency)}
                </span>
              </div>
              {receipt.referenceId && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Ref / UTR</span>
                  <span className="font-mono text-[#111315]">{receipt.referenceId}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendPayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pay-table-input" className="block text-xs font-medium text-neutral-600 mb-1.5">
                  Table Number
                </label>
                <input
                  id="pay-table-input"
                  type="text"
                  maxLength={20}
                  value={tableNumber}
                  onChange={(e) => {
                    setTableNumber(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 4"
                  className="w-full min-h-[44px] px-3 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
              <div>
                <label htmlFor="pay-amount-input" className="block text-xs font-medium text-neutral-600 mb-1.5">
                  Amount ({currency})
                </label>
                <input
                  id="pay-amount-input"
                  type="number"
                  step="0.01"
                  min={1}
                  max={1000000}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setError('');
                  }}
                  placeholder="250"
                  className="w-full min-h-[44px] px-3 text-sm font-mono tabular-nums rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
            </div>

            {!prefillAmount && (
              <div className="grid grid-cols-4 gap-2">
                {[100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(preset));
                      setError('');
                    }}
                    className="min-h-[38px] px-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-[11px] sm:text-xs font-mono font-medium text-neutral-700 hover:bg-neutral-100 tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    {currency}{preset}
                  </button>
                ))}
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-neutral-600 mb-2">Payment Method</p>
              <div className="grid grid-cols-4 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMethod(opt.id)}
                      style={
                        active
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: `${primaryColor}12`,
                              color: primaryColor,
                            }
                          : undefined
                      }
                      className={`min-h-[54px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active ? '' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {effectiveQr && (
              <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-3.5 flex items-center gap-3.5">
                <img
                  src={effectiveQr}
                  alt="UPI payment QR code"
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 object-contain rounded-lg bg-white p-1 border border-neutral-200 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  {paymentMethod?.upiId && (
                    <div>
                      <p className="text-[11px] text-neutral-500">UPI ID</p>
                      <p className="text-xs font-mono font-medium truncate">{paymentMethod.upiId}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {upiDeepLink && (
                      <a
                        href={upiDeepLink}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111315] text-white text-[11px] font-medium hover:bg-neutral-800"
                      >
                        <span>Open UPI App</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {paymentMethod?.upiId && (
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                      >
                        {copiedUpi ? <Check className="w-3 h-3 text-[#0F6E52]" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(effectiveQr, `${restaurant.slug}-upi-qr.png`)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>QR</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="pay-ref-input" className="block text-xs font-medium text-neutral-600 mb-1">
                  UTR / Transaction Ref (optional)
                </label>
                <input
                  id="pay-ref-input"
                  type="text"
                  maxLength={100}
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  placeholder="e.g. 429812349012"
                  className="w-full min-h-[40px] px-3 text-xs font-mono rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
              <div>
                <label htmlFor="pay-note-input" className="block text-xs font-medium text-neutral-600 mb-1">
                  Note (optional)
                </label>
                <input
                  id="pay-note-input"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Split bill / tip"
                  className="w-full min-h-[40px] px-3 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
            </div>

            {paymentMethod?.instructions && (
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                {paymentMethod.instructions}
              </p>
            )}

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting
                ? 'Sending payment...'
                : parsedAmount > 0
                ? `Send ${formatCurrency(parsedAmount, currency)} to Restaurant`
                : 'Send Payment to Restaurant'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface OrderCheckoutSheetProps {
  open: boolean;
  restaurant: Restaurant;
  paymentMethod: PaymentMethod | null;
  initialTable: string;
  entries: CartEntry[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onClearCart: () => void;
  onOrderCreated: (order: TableOrder, payment: DirectPayment | null, confirmedTable: string) => void;
  onClose: () => void;
}

export function OrderCheckoutSheet({
  open,
  restaurant,
  paymentMethod,
  initialTable,
  entries,
  onUpdateQty,
  onClearCart,
  onOrderCreated,
  onClose,
}: OrderCheckoutSheetProps) {
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const primaryColor = restaurant.theme.primaryColor;

  const [tableNumber, setTableNumber] = useState(initialTable || '');
  const [guestName, setGuestName] = useState('');
  const [notes, setNotes] = useState('');
  const [payNow, setPayNow] = useState(true);
  const [payChannel, setPayChannel] = useState<DirectPaymentMethod>('upi_app');
  const [paymentRef, setPaymentRef] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<TableOrder | null>(null);

  const totalAmount = useMemo(
    () =>
      Math.round(
        entries.reduce((sum, e) => sum + e.item.price * e.quantity, 0) * 100
      ) / 100,
    [entries]
  );

  useEffect(() => {
    if (open) {
      setTableNumber(initialTable || '');
      setError('');
      setConfirmedOrder(null);
    }
  }, [open, initialTable]);

  const upiLink = useMemo(() => {
    if (!paymentMethod?.upiId || totalAmount <= 0) return '';
    const params = new URLSearchParams({
      pa: paymentMethod.upiId,
      pn: paymentMethod.merchantName || restaurant.name,
      am: String(totalAmount),
      cu: 'INR',
      tn: `Table ${tableNumber.trim() || 'Guest'} Order`.slice(0, 50),
    });
    return `upi://pay?${params.toString()}`;
  }, [paymentMethod?.upiId, paymentMethod?.merchantName, restaurant.name, tableNumber, totalAmount]);

  useEffect(() => {
    let active = true;
    async function loadQr() {
      if (!open || !payNow || !upiLink || isValidImageSrc(paymentMethod?.qrImageUrl)) {
        setUpiQrUrl('');
        return;
      }
      try {
        const data = await generateQrDataUrl(upiLink, { width: 320 });
        if (active) setUpiQrUrl(data);
      } catch {
        if (active) setUpiQrUrl('');
      }
    }
    void loadQr();
    return () => {
      active = false;
    };
  }, [open, payNow, upiLink, paymentMethod?.qrImageUrl]);

  if (!open) return null;

  const effectiveQr = isValidImageSrc(paymentMethod?.qrImageUrl)
    ? paymentMethod!.qrImageUrl!
    : upiQrUrl;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entries.length === 0) return;

    const cleanTable = tableNumber.trim().slice(0, 20);
    if (!cleanTable) {
      setError('Please enter your table number.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const orderPaymentMethod: TableOrderPaymentMethod = payNow
        ? payChannel === 'upi_app' || payChannel === 'upi_qr'
          ? 'upi'
          : 'app_direct'
        : 'none';

      const createdOrder = await createTableOrder(restaurant.id, {
        tableNumber: cleanTable,
        guestName: guestName.trim() || undefined,
        items: entries.map((entry) => ({
          itemId: entry.item.id,
          name: entry.item.name,
          price: entry.item.price,
          quantity: entry.quantity,
        })),
        totalAmount,
        notes: notes.trim() || undefined,
        paymentStatus: payNow ? 'payment_sent' : 'unpaid',
        paymentMethod: orderPaymentMethod,
        paymentRef: payNow && paymentRef.trim() ? paymentRef.trim() : undefined,
      });

      let createdPay: DirectPayment | null = null;
      if (payNow && totalAmount > 0) {
        createdPay = await createDirectPayment(restaurant.id, {
          tableNumber: cleanTable,
          orderId: createdOrder.id,
          amount: totalAmount,
          method: payChannel,
          referenceId: paymentRef.trim() || undefined,
          note: `Order #${createdOrder.id.slice(0, 8)}`,
        });
      }

      setConfirmedOrder(createdOrder);
      onOrderCreated(createdOrder, createdPay, cleanTable);
      onClearCart();
    } catch {
      setError('Could not place your order right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[74] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#111315] border border-neutral-200 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 id="checkout-title" className="text-lg font-semibold">
                {confirmedOrder ? 'Order Confirmed' : 'Your Table Order'}
              </h3>
              <p className="text-xs text-neutral-500">
                {confirmedOrder
                  ? `Sent to ${restaurant.name} kitchen`
                  : `Ordering directly from ${restaurant.name}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 shrink-0"
            aria-label="Close order drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="py-2 space-y-4">
            <div className="text-center py-2">
              <div
                className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-base font-semibold">
                Order placed for Table #{confirmedOrder.tableNumber}
              </h4>
              <p className="text-xs text-neutral-500 mt-1">
                {confirmedOrder.paymentStatus === 'payment_sent'
                  ? `Payment of ${formatCurrency(confirmedOrder.totalAmount, currency)} submitted to the restaurant.`
                  : `Total ${formatCurrency(confirmedOrder.totalAmount, currency)} · Pay at table or via app anytime.`}
              </p>
            </div>

            <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 space-y-2 text-xs">
              {confirmedOrder.items.map((it) => (
                <div key={it.itemId} className="flex justify-between gap-3">
                  <span className="text-[#111315]">
                    {it.quantity} × {it.name}
                  </span>
                  <span className="font-mono tabular-nums text-neutral-700">
                    {formatCurrency(it.price * it.quantity, currency)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-neutral-200 flex justify-between font-semibold text-sm">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(confirmedOrder.totalAmount, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[46px] rounded-xl text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Utensils className="w-8 h-8 text-neutral-300 mx-auto" />
            <p className="text-sm font-medium text-neutral-700">Your order is empty</p>
            <p className="text-xs text-neutral-500">Add dishes from the menu to place an order.</p>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="space-y-4">
            {/* Items list */}
            <div className="border border-neutral-200 rounded-2xl divide-y divide-neutral-100 max-h-56 overflow-y-auto">
              {entries.map(({ item, quantity }) => (
                <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#111315] truncate">{item.name}</p>
                    <p className="text-xs text-neutral-500 font-mono tabular-nums">
                      {formatCurrency(item.price, currency)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center border border-neutral-200 rounded-xl bg-neutral-50">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-l-xl cursor-pointer"
                        aria-label={`Remove one ${item.name}`}
                      >
                        {quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-red-600" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-r-xl cursor-pointer"
                        aria-label={`Add one ${item.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="w-16 text-right text-xs font-mono font-semibold tabular-nums">
                      {formatCurrency(item.price * quantity, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Table & Guest Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="order-table-input" className="block text-xs font-medium text-neutral-600 mb-1">
                  Table Number
                </label>
                <input
                  id="order-table-input"
                  type="text"
                  maxLength={20}
                  value={tableNumber}
                  onChange={(e) => {
                    setTableNumber(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. 4"
                  className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
              <div>
                <label htmlFor="order-guest-input" className="block text-xs font-medium text-neutral-600 mb-1">
                  Your Name (optional)
                </label>
                <input
                  id="order-guest-input"
                  type="text"
                  maxLength={80}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Aarav"
                  className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-notes-input" className="block text-xs font-medium text-neutral-600 mb-1">
                Kitchen Instructions (optional)
              </label>
              <input
                id="order-notes-input"
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Make it mild, serve starters first"
                className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
              />
            </div>

            {/* Payment choice */}
            <div className="border border-neutral-200 rounded-2xl p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100">
                <button
                  type="button"
                  onClick={() => setPayNow(true)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center tabular-nums transition-colors cursor-pointer ${
                    payNow ? 'bg-white text-[#111315] border border-neutral-200 shadow-xs' : 'text-neutral-600'
                  }`}
                >
                  Pay {formatCurrency(totalAmount, currency)} Now
                </button>
                <button
                  type="button"
                  onClick={() => setPayNow(false)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors cursor-pointer ${
                    !payNow ? 'bg-white text-[#111315] border border-neutral-200 shadow-xs' : 'text-neutral-600'
                  }`}
                >
                  Pay Later at Table
                </button>
              </div>

              {payNow && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAYMENT_METHOD_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = payChannel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPayChannel(opt.id)}
                          style={
                            active
                              ? {
                                  borderColor: primaryColor,
                                  backgroundColor: `${primaryColor}12`,
                                  color: primaryColor,
                                }
                              : undefined
                          }
                          className={`min-h-[46px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                            active ? '' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {effectiveQr && (
                    <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 flex items-center gap-3">
                      <img
                        src={effectiveQr}
                        alt="Order UPI QR"
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg bg-white p-1 border border-neutral-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {paymentMethod?.upiId && (
                          <p className="text-[11px] font-mono text-neutral-700 truncate">
                            {paymentMethod.upiId}
                          </p>
                        )}
                        {upiLink && (
                          <a
                            href={upiLink}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111315] text-white text-[11px] font-medium hover:bg-neutral-800"
                          >
                            <span>Pay {formatCurrency(totalAmount, currency)} in UPI App</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    maxLength={100}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="UTR / Transaction Ref (optional)"
                    className="w-full min-h-[38px] px-3 text-xs font-mono rounded-xl border border-neutral-200 focus:outline-none focus:border-[#111315]"
                  />
                </div>
              )}
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[48px] rounded-xl text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting
                ? 'Placing order...'
                : payNow
                ? `Place Order & Send ${formatCurrency(totalAmount, currency)}`
                : `Place Order · ${formatCurrency(totalAmount, currency)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface GuestActivityModalProps {
  open: boolean;
  restaurant: Restaurant;
  calls: WaiterCall[];
  orders: TableOrder[];
  payments: DirectPayment[];
  onPayOrder: (order: TableOrder) => void;
  onClose: () => void;
}

export function GuestActivityModal({
  open,
  restaurant,
  calls,
  orders,
  payments,
  onPayOrder,
  onClose,
}: GuestActivityModalProps) {
  if (!open) return null;
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);
  const primaryColor = restaurant.theme.primaryColor;

  return (
    <div
      className="fixed inset-0 z-[73] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-activity-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#111315] border border-neutral-200 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl max-h-[88dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <h3 id="guest-activity-title" className="text-base font-semibold">
                Your Table Activity
              </h3>
              <p className="text-xs text-neutral-500">Orders, waiter calls & payments sent</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 shrink-0"
            aria-label="Close table activity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {orders.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Orders ({orders.length})
              </p>
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="border border-neutral-200 rounded-2xl p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111315]">
                      Table #{order.tableNumber}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(order.totalAmount, currency)}
                    </span>
                  </div>
                  <p className="text-neutral-600">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-500">
                      {order.paymentStatus === 'payment_sent'
                        ? 'Payment sent'
                        : order.paymentStatus === 'paid'
                        ? 'Paid'
                        : 'Unpaid'}
                    </span>
                    {order.paymentStatus === 'unpaid' && (
                      <button
                        type="button"
                        onClick={() => onPayOrder(order)}
                        style={{ backgroundColor: primaryColor }}
                        className="px-3 py-1.5 rounded-lg text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Pay {formatCurrency(order.totalAmount, currency)}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {payments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Direct Payments ({payments.length})
              </p>
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="border border-neutral-200 rounded-2xl p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111315]">
                      Table #{p.tableNumber} · {p.method.replace('_', ' ').toUpperCase()}
                    </p>
                    {p.referenceId && (
                      <p className="text-[11px] font-mono text-neutral-500">Ref: {p.referenceId}</p>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-[#0F6E52] tabular-nums">
                    {formatCurrency(p.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {calls.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Waiter Calls ({calls.length})
              </p>
              {calls.map((c) => (
                <div
                  key={c.id}
                  className="border border-neutral-200 rounded-2xl p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111315]">
                      Table #{c.tableNumber} · {c.reason}
                    </p>
                    {c.note && <p className="text-neutral-500">{c.note}</p>}
                  </div>
                  <span className="text-[11px] text-neutral-500">Sent</span>
                </div>
              ))}
            </div>
          )}

          {orders.length === 0 && payments.length === 0 && calls.length === 0 && (
            <p className="text-xs text-neutral-500 text-center py-6">
              No orders, waiter calls, or payments sent in this session yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
