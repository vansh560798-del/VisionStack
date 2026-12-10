import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Mail,
  MessageCircle,
  Save,
  Send,
} from 'lucide-react';
import type {
  AdminAlertSettings,
  PaymentReminder,
  ReminderChannel,
  Restaurant,
  Subscription,
} from '../../types';
import { PLAN_CATALOG } from '../../lib/demoData';
import { buildWhatsAppUrl } from '../../lib/validation';

interface PaymentRemindersPanelProps {
  restaurants: Restaurant[];
  subMap: Record<string, Subscription | undefined>;
  reminders: PaymentReminder[];
  alertSettings: AdminAlertSettings;
  onSaveSettings: (next: AdminAlertSettings) => Promise<void>;
  onSendReminder: (params: {
    restaurant: Restaurant;
    subscription: Subscription | undefined;
    channel: ReminderChannel;
    message: string;
  }) => Promise<void>;
  onSendAllOverdue: () => Promise<void>;
  onResolveReminder: (reminderId: string) => Promise<void>;
}

export function isSubscriptionOverdue(sub?: Subscription): boolean {
  if (!sub) return false;
  if (sub.status === 'past_due') return true;
  if (sub.status === 'canceled') return false;
  if (sub.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(sub.dueDate)) {
    const today = new Date().toISOString().slice(0, 10);
    return sub.dueDate < today;
  }
  return false;
}

export function isDueSoon(sub?: Subscription): boolean {
  if (!sub || sub.status === 'canceled' || isSubscriptionOverdue(sub)) return false;
  if (!sub.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(sub.dueDate)) return false;
  const now = new Date();
  const due = new Date(`${sub.dueDate}T00:00:00`);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 7;
}

export function buildDefaultReminderMessage(
  restaurant: Restaurant,
  sub?: Subscription
): string {
  const amount = `₹${(sub?.monthlyPrice ?? PLAN_CATALOG.starter.price).toLocaleString('en-IN')}`;
  const planName = sub?.plan ? sub.plan[0].toUpperCase() + sub.plan.slice(1) : 'Starter';
  const duePart = sub?.dueDate ? ` (due ${sub.dueDate})` : '';
  return `Hi ${restaurant.name} team, this is a friendly reminder that your VisionStack ${planName} subscription payment of ${amount}${duePart} is overdue. Please settle your balance to keep your NFC & QR hub active.`;
}

function openExternalLink(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.click();
}

export function PaymentRemindersPanel({
  restaurants,
  subMap,
  reminders,
  alertSettings,
  onSaveSettings,
  onSendReminder,
  onSendAllOverdue,
  onResolveReminder,
}: PaymentRemindersPanelProps) {
  const [adminEmail, setAdminEmail] = useState(alertSettings.adminEmail);
  const [adminWhatsApp, setAdminWhatsApp] = useState(alertSettings.adminWhatsApp);
  const [autoRemind, setAutoRemind] = useState(alertSettings.autoRemindOnPastDue);
  const [savingSettings, setSavingSettings] = useState(false);

  const [draftMessages, setDraftMessages] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const overdueList = useMemo(
    () => restaurants.filter((r) => isSubscriptionOverdue(subMap[r.id])),
    [restaurants, subMap]
  );

  const dueSoonList = useMemo(
    () => restaurants.filter((r) => isDueSoon(subMap[r.id])),
    [restaurants, subMap]
  );

  const attentionList = useMemo(
    () => [...overdueList, ...dueSoonList],
    [overdueList, dueSoonList]
  );

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        adminEmail: adminEmail.trim(),
        adminWhatsApp: adminWhatsApp.trim(),
        autoRemindOnPastDue: autoRemind,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const getMessageFor = (r: Restaurant) =>
    draftMessages[r.id] ?? buildDefaultReminderMessage(r, subMap[r.id]);

  const handleDispatch = async (r: Restaurant, channel: ReminderChannel) => {
    const sub = subMap[r.id];
    const message = getMessageFor(r).trim() || buildDefaultReminderMessage(r, sub);
    setSendingId(`${r.id}:${channel}`);
    try {
      await onSendReminder({ restaurant: r, subscription: sub, channel, message });

      if (channel === 'whatsapp') {
        const ownerPhone = r.whatsappNumber || r.phone || '';
        const wa = buildWhatsAppUrl(ownerPhone, message);
        if (wa) openExternalLink(wa);
      } else if (channel === 'email') {
        const ownerEmail = r.contactEmail || r.ownerEmail || '';
        const subject = `Payment Reminder: ${r.name} VisionStack Subscription`;
        const ccPart = adminEmail.trim()
          ? `&cc=${encodeURIComponent(adminEmail.trim())}`
          : '';
        const mailto = `mailto:${encodeURIComponent(ownerEmail)}?subject=${encodeURIComponent(
          subject
        )}${ccPart}&body=${encodeURIComponent(message)}`;
        window.location.href = mailto;
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleAlertAdminWhatsApp = (r: Restaurant) => {
    const sub = subMap[r.id];
    const amount = `₹${(sub?.monthlyPrice ?? PLAN_CATALOG.starter.price).toLocaleString('en-IN')}`;
    const duePart = sub?.dueDate ? ` (due ${sub.dueDate})` : '';
    const ownerInfo = r.ownerEmail || r.contactEmail || 'unknown email';
    const text = `[VisionStack Late Payment Alert] ${r.name} (/r/${r.slug}) is past due for ${amount}${duePart}. Owner: ${ownerInfo}${
      r.phone ? ` · ${r.phone}` : ''
    }.`;
    const wa = buildWhatsAppUrl(adminWhatsApp, text);
    if (wa) openExternalLink(wa);
  };

  const handleBatchSend = async () => {
    setSendingAll(true);
    try {
      await onSendAllOverdue();
    } finally {
      setSendingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Alert Contact Settings */}
      <form
        onSubmit={(e) => void handleSettingsSubmit(e)}
        className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#111315]">
              Platform Alert Contacts (Notify Us + Owners)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Whenever a payment is late, owners get an in-app dashboard banner and you are CC’d on
              emails or notified via your admin WhatsApp.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111315] text-white text-xs font-medium hover:bg-neutral-800 disabled:opacity-50 self-start sm:self-auto cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Our Admin Alert Email (CC’d on reminders)
            </label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="billing@visionstack.app"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-neutral-50 text-[#111315] focus:bg-white focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Our Admin WhatsApp Number (with country code)
            </label>
            <input
              type="tel"
              value={adminWhatsApp}
              onChange={(e) => setAdminWhatsApp(e.target.value)}
              placeholder="+91 98200 12345"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-neutral-50 text-[#111315] focus:bg-white focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs text-neutral-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoRemind}
            onChange={(e) => setAutoRemind(e.target.checked)}
            className="w-4 h-4 rounded border-neutral-300 accent-[#0F6E52]"
          />
          <span>
            Automatically post an in-app payment reminder when I mark a restaurant as{' '}
            <strong className="font-semibold text-[#111315]">Past due</strong>
          </span>
        </label>
      </form>

      {/* Overdue & Due Soon Accounts */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#111315]">
                Overdue &amp; Due-Soon Payments ({overdueList.length} overdue · {dueSoonList.length} due
                soon)
              </h2>
              <p className="text-xs text-neutral-500">
                Set a restaurant’s status to <strong>Past due</strong> or assign a due date in the
                Restaurants tab to trigger reminders.
              </p>
            </div>
          </div>

          {overdueList.length > 0 && (
            <button
              type="button"
              disabled={sendingAll}
              onClick={() => void handleBatchSend()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-medium hover:bg-[#0B5640] disabled:opacity-50 self-start sm:self-auto whitespace-nowrap cursor-pointer transition-colors"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>
                {sendingAll
                  ? 'Sending...'
                  : `Send In-App Alert to All Overdue (${overdueList.length})`}
              </span>
            </button>
          )}
        </div>

        {attentionList.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#0F6E52] mx-auto mb-2 opacity-80" />
            <p className="text-sm font-medium text-[#111315]">All accounts are up to date</p>
            <p className="text-xs text-neutral-500 mt-1">
              No restaurants are currently marked past due or due within the next 7 days.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {attentionList.map((r) => {
              const sub = subMap[r.id];
              const overdue = isSubscriptionOverdue(sub);
              const ownerPhone = r.whatsappNumber || r.phone || '';
              const ownerEmail = r.contactEmail || r.ownerEmail || '';
              const msg = getMessageFor(r);

              return (
                <div key={r.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm text-[#111315]">{r.name}</p>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                            overdue
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {overdue ? 'Past due' : 'Due soon'}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-neutral-600">
                          ₹{(sub?.monthlyPrice ?? PLAN_CATALOG.starter.price).toLocaleString('en-IN')}/mo ·{' '}
                          {sub?.plan ?? 'starter'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Owner: {ownerEmail || 'No email'}
                        {ownerPhone ? ` · ${ownerPhone}` : ''}
                        {sub?.dueDate ? ` · Due ${sub.dueDate}` : ''}
                      </p>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    maxLength={600}
                    value={msg}
                    onChange={(e) =>
                      setDraftMessages((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-neutral-50 text-[#111315] focus:bg-white focus:outline-none focus:border-[#0F6E52] leading-relaxed"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sendingId === `${r.id}:in_app`}
                      onClick={() => void handleDispatch(r, 'in_app')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F6E52] text-white text-xs font-medium hover:bg-[#0B5640] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {sendingId === `${r.id}:in_app` ? 'Posting...' : 'Send In-App Reminder'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!ownerEmail || sendingId === `${r.id}:email`}
                      onClick={() => void handleDispatch(r, 'email')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 disabled:opacity-45 cursor-pointer transition-colors"
                      title={
                        ownerEmail
                          ? `Email ${ownerEmail} and CC ${adminEmail}`
                          : 'Owner email not set'
                      }
                    >
                      <Mail className="w-3.5 h-3.5 text-neutral-500" />
                      <span>Email Owner &amp; CC Us</span>
                    </button>

                    <button
                      type="button"
                      disabled={!ownerPhone || sendingId === `${r.id}:whatsapp`}
                      onClick={() => void handleDispatch(r, 'whatsapp')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 disabled:opacity-45 cursor-pointer transition-colors"
                      title={
                        ownerPhone
                          ? `Open pre-filled WhatsApp message to ${ownerPhone}`
                          : 'Owner phone/WhatsApp not set'
                      }
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#0F6E52]" />
                      <span>WhatsApp Owner</span>
                    </button>

                    {adminWhatsApp.trim() && (
                      <button
                        type="button"
                        onClick={() => handleAlertAdminWhatsApp(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-neutral-500" />
                        <span>WhatsApp Us</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reminder Delivery Log */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#111315]">
              Reminder History ({reminders.length})
            </h2>
            <p className="text-xs text-neutral-500">
              In-app reminders appear immediately inside the owner’s dashboard until acknowledged or
              resolved.
            </p>
          </div>
        </div>

        {reminders.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No payment reminders sent yet.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-neutral-100">
              {reminders.map((rem) => (
                <div key={rem.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#111315] truncate">{rem.restaurantName}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {rem.channel === 'in_app' ? 'In-App Banner' : rem.channel} ·{' '}
                        {rem.createdAt ? rem.createdAt.toLocaleDateString() : '—'}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#111315] shrink-0">
                      ₹{rem.amountDue.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 line-clamp-2">{rem.message}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span
                      className={`text-xs font-medium ${
                        rem.status === 'resolved'
                          ? 'text-[#0F6E52]'
                          : rem.status === 'acknowledged'
                          ? 'text-amber-700'
                          : 'text-red-600'
                      }`}
                    >
                      {rem.status === 'resolved'
                        ? 'Paid / Resolved'
                        : rem.status === 'acknowledged'
                        ? 'Seen by owner'
                        : 'Unread'}
                    </span>
                    {rem.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={resolvingId === rem.id}
                        onClick={async () => {
                          setResolvingId(rem.id);
                          try {
                            await onResolveReminder(rem.id);
                          } finally {
                            setResolvingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[#0F6E52] text-xs font-medium hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark Paid</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Restaurant</th>
                    <th className="text-left font-medium px-5 py-3">Channel</th>
                    <th className="text-right font-medium px-5 py-3">Amount</th>
                    <th className="text-left font-medium px-5 py-3">Status</th>
                    <th className="text-right font-medium px-5 py-3">Sent</th>
                    <th className="text-right font-medium px-5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {reminders.map((rem) => (
                    <tr key={rem.id} className="hover:bg-neutral-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#111315]">{rem.restaurantName}</p>
                        <p className="text-[11px] text-neutral-500 truncate max-w-xs">
                          {rem.ownerEmail} · {rem.message}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs capitalize text-neutral-600 whitespace-nowrap">
                        {rem.channel === 'in_app' ? 'In-App Banner' : rem.channel}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-[#111315]">
                        ₹{rem.amountDue.toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3 text-xs whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            rem.status === 'resolved'
                              ? 'text-[#0F6E52]'
                              : rem.status === 'acknowledged'
                              ? 'text-amber-700'
                              : 'text-red-600'
                          }`}
                        >
                          {rem.status === 'resolved'
                            ? 'Paid / Resolved'
                            : rem.status === 'acknowledged'
                            ? 'Seen by owner'
                            : 'Unread'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                        {rem.createdAt ? rem.createdAt.toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {rem.status !== 'resolved' ? (
                          <button
                            type="button"
                            disabled={resolvingId === rem.id}
                            onClick={async () => {
                              setResolvingId(rem.id);
                              try {
                                await onResolveReminder(rem.id);
                              } finally {
                                setResolvingId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[#0F6E52] text-xs font-medium hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Mark Paid</span>
                          </button>
                        ) : (
                          <span className="text-xs text-neutral-400">Closed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <p className="text-[11px] text-neutral-500 leading-relaxed">
        Note: In-app dashboard alerts deliver automatically via Firebase, while Email and WhatsApp
        buttons open pre-filled messages ready to send. Fully unattended background email or SMS
        delivery requires connecting a third-party messaging provider (such as Resend or Twilio).
      </p>
    </div>
  );
}
