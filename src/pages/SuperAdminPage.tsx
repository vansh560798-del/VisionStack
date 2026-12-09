import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  adminUpdateSubscription,
  createPaymentReminder,
  getAdminAlertSettings,
  getAdminPaymentReminders,
  getAdminPlatformSnapshot,
  logPlatformActivity,
  resolvePaymentReminder,
  saveAdminAlertSettings,
  updateRestaurant,
} from '../lib/firestoreService';
import { ADMIN_EMAIL } from '../lib/firebase';
import { PLAN_CATALOG } from '../lib/demoData';
import {
  buildDefaultReminderMessage,
  isSubscriptionOverdue,
  PaymentRemindersPanel,
} from '../components/admin/PaymentRemindersPanel';
import type {
  AdminAlertSettings,
  PaymentReminder,
  PlatformActivity,
  ReminderChannel,
  Restaurant,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  UserProfile,
} from '../types';

export function SuperAdminPage() {
  const { firebaseUser, isAdmin, authReady } = useAuth();
  const toast = useToast();

  const [section, setSection] = useState<'restaurants' | 'reminders' | 'users' | 'activity'>(
    'restaurants'
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'past_due'>('all');
  const [loading, setLoading] = useState(true);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [activities, setActivities] = useState<PlatformActivity[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [alertSettings, setAlertSettings] = useState<AdminAlertSettings>({
    adminEmail: ADMIN_EMAIL,
    adminWhatsApp: '',
    autoRemindOnPastDue: true,
  });
  const [statsByRestaurant, setStatsByRestaurant] = useState<
    Record<string, { views: number; clicks: number; cards: number }>
  >({});

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const [snap, nextReminders, nextSettings] = await Promise.all([
        getAdminPlatformSnapshot(),
        getAdminPaymentReminders(),
        getAdminAlertSettings(),
      ]);
      setRestaurants(snap.restaurants);
      setUsers(snap.users);
      setSubscriptions(snap.subscriptions);
      setActivities(snap.activities);
      setStatsByRestaurant(snap.statsByRestaurant);
      setReminders(nextReminders);
      setAlertSettings(nextSettings);
    } catch {
      toast.error('Failed to load platform admin snapshot.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) {
      void loadSnapshot();
    }
  }, [authReady, firebaseUser, isAdmin, loadSnapshot]);

  const subMap = useMemo(
    () => Object.fromEntries(subscriptions.map((s) => [s.restaurantId, s])),
    [subscriptions]
  );

  const totals = useMemo(() => {
    const activeCount = restaurants.filter((r) => r.isActive).length;
    const totalViews = Object.values(statsByRestaurant).reduce((sum, s) => sum + s.views, 0);
    const totalClicks = Object.values(statsByRestaurant).reduce((sum, s) => sum + s.clicks, 0);
    const mrr = subscriptions
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + s.monthlyPrice, 0);
    return { activeCount, totalViews, totalClicks, mrr };
  }, [restaurants, statsByRestaurant, subscriptions]);

  const overdueRestaurants = useMemo(
    () => restaurants.filter((r) => isSubscriptionOverdue(subMap[r.id])),
    [restaurants, subMap]
  );

  const filteredRestaurants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (statusFilter === 'active' && !r.isActive) return false;
      if (statusFilter === 'paused' && r.isActive) return false;
      if (statusFilter === 'past_due' && !isSubscriptionOverdue(subMap[r.id])) return false;
      if (q) {
        const hay = `${r.name} ${r.slug} ${r.ownerEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [restaurants, search, statusFilter, subMap]);

  const toggleRestaurantActive = async (r: Restaurant) => {
    const next = !r.isActive;
    try {
      await updateRestaurant(r.id, { isActive: next }, r.slug, r.ownerId);
      setRestaurants((prev) => prev.map((x) => (x.id === r.id ? { ...x, isActive: next } : x)));
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: next ? 'Activated restaurant page' : 'Deactivated restaurant page',
          targetName: r.name,
          restaurantId: r.id,
        });
      }
      toast.success(next ? `Activated ${r.name}.` : `Paused ${r.name}.`);
    } catch {
      toast.error('Failed to update restaurant status.');
    }
  };

  const handleSendReminder = async (params: {
    restaurant: Restaurant;
    subscription: Subscription | undefined;
    channel: ReminderChannel;
    message: string;
  }) => {
    if (!firebaseUser?.email) return;
    try {
      const created = await createPaymentReminder({
        restaurantId: params.restaurant.id,
        restaurantName: params.restaurant.name,
        ownerId: params.restaurant.ownerId,
        ownerEmail: params.restaurant.contactEmail || params.restaurant.ownerEmail || '',
        ownerPhone: params.restaurant.whatsappNumber || params.restaurant.phone || '',
        adminEmail: alertSettings.adminEmail || ADMIN_EMAIL,
        amountDue: params.subscription?.monthlyPrice ?? PLAN_CATALOG.starter.price,
        dueDate: params.subscription?.dueDate || '',
        channel: params.channel,
        audience: 'both',
        message: params.message,
        status: 'unread',
        sentByUid: firebaseUser.uid,
        sentByEmail: firebaseUser.email,
      });
      setReminders((prev) => [created, ...prev]);
      void logPlatformActivity({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email,
        action: `Sent ${params.channel === 'in_app' ? 'in-app' : params.channel} payment reminder`,
        targetName: params.restaurant.name,
        restaurantId: params.restaurant.id,
      });
      toast.success(
        params.channel === 'in_app'
          ? `Reminder posted to ${params.restaurant.name}'s dashboard.`
          : `Logged reminder & opened ${params.channel === 'email' ? 'email' : 'WhatsApp'} draft.`
      );
    } catch {
      toast.error('Could not save payment reminder.');
    }
  };

  const handleSendAllOverdue = async () => {
    if (!firebaseUser?.email || overdueRestaurants.length === 0) return;
    let count = 0;
    for (const r of overdueRestaurants) {
      const sub = subMap[r.id];
      try {
        const created = await createPaymentReminder({
          restaurantId: r.id,
          restaurantName: r.name,
          ownerId: r.ownerId,
          ownerEmail: r.contactEmail || r.ownerEmail || '',
          ownerPhone: r.whatsappNumber || r.phone || '',
          adminEmail: alertSettings.adminEmail || ADMIN_EMAIL,
          amountDue: sub?.monthlyPrice ?? PLAN_CATALOG.starter.price,
          dueDate: sub?.dueDate || '',
          channel: 'in_app',
          audience: 'both',
          message: buildDefaultReminderMessage(r, sub),
          status: 'unread',
          sentByUid: firebaseUser.uid,
          sentByEmail: firebaseUser.email,
        });
        setReminders((prev) => [created, ...prev]);
        count += 1;
      } catch {
        // continue with remaining overdue accounts
      }
    }
    if (count > 0) {
      toast.success(`Posted late-payment reminders to ${count} overdue restaurant${count > 1 ? 's' : ''}.`);
    } else {
      toast.error('Could not send reminders.');
    }
  };

  const handleSaveAlertSettings = async (next: AdminAlertSettings) => {
    try {
      await saveAdminAlertSettings(next);
      setAlertSettings(next);
      toast.success('Admin alert settings saved.');
    } catch {
      toast.error('Could not save alert settings.');
    }
  };

  const handleResolveReminder = async (reminderId: string) => {
    try {
      await resolvePaymentReminder(reminderId);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminderId ? { ...r, status: 'resolved' } : r))
      );
      toast.success('Reminder marked as paid & resolved.');
    } catch {
      toast.error('Could not resolve reminder.');
    }
  };

  const handlePlanChange = async (
    restaurant: Restaurant,
    plan: SubscriptionPlan,
    status: SubscriptionStatus,
    dueDate?: string
  ) => {
    const prevStatus = subMap[restaurant.id]?.status;
    const effectiveDueDate = dueDate !== undefined ? dueDate : subMap[restaurant.id]?.dueDate;
    try {
      await adminUpdateSubscription(restaurant.id, plan, status, effectiveDueDate);
      const spec = PLAN_CATALOG[plan];
      const nextSub: Subscription = {
        restaurantId: restaurant.id,
        ownerId: restaurant.ownerId,
        plan,
        status,
        nfcCardLimit: spec.nfcCardLimit,
        monthlyPrice: spec.price,
        dueDate: effectiveDueDate || '',
      };
      setSubscriptions((prev) =>
        prev.map((s) => (s.restaurantId === restaurant.id ? { ...s, ...nextSub } : s))
      );
      if (firebaseUser?.email) {
        void logPlatformActivity({
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email,
          action: `Updated plan to ${plan} (${status})`,
          targetName: restaurant.name,
          restaurantId: restaurant.id,
        });

        if (
          status === 'past_due' &&
          prevStatus !== 'past_due' &&
          alertSettings.autoRemindOnPastDue
        ) {
          await handleSendReminder({
            restaurant,
            subscription: nextSub,
            channel: 'in_app',
            message: buildDefaultReminderMessage(restaurant, nextSub),
          });
          return;
        }
      }
      toast.success(`Updated subscription for ${restaurant.name}.`);
    } catch {
      toast.error('Could not update subscription.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center">
        <p className="text-sm text-neutral-500">Verifying administrator access...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#111315]">Administrator access required</h1>
          <p className="text-sm text-neutral-500 mt-2 mb-6 leading-relaxed">
            Your account does not have super administrator privileges for this platform.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex px-4 py-2 rounded-xl bg-[#111315] text-white text-sm font-medium hover:bg-neutral-800"
          >
            Return to Owner Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#111315]">
      <header className="sticky top-0 z-30 h-16 bg-[#111315] text-white border-b border-neutral-800 px-6 lg:px-10 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            <span className="w-6 h-6 rounded-md bg-[#0F6E52] text-white text-xs font-bold flex items-center justify-center">
              V
            </span>
            <span>VisionStack Admin</span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-400">
          {(
            [
              ['restaurants', 'Restaurants'],
              ['reminders', 'Reminders'],
              ['users', 'Accounts'],
              ['activity', 'Activity'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                section === key ? 'text-white font-semibold' : 'hover:text-neutral-200'
              }`}
            >
              <span>{label}</span>
              {key === 'reminders' && overdueRestaurants.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-md bg-red-600 text-white leading-none tabular-nums">
                  {overdueRestaurants.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 text-xs font-medium text-neutral-200 hover:bg-neutral-800 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
          <span>Owner View</span>
        </Link>
      </header>

      <main className="max-w-7xl mx-auto px-6 lg:px-10 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111315]">
              Super Admin Console
            </h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              Monitor registered venues, activate/deactivate pages, and manage subscription plans.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Overdue Payment Alert Banner */}
        {overdueRestaurants.length > 0 && section !== 'reminders' && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-red-900">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
              <p className="text-xs sm:text-sm font-medium">
                {overdueRestaurants.length} restaurant
                {overdueRestaurants.length > 1 ? 's have' : ' has'} an overdue payment (
                {overdueRestaurants
                  .slice(0, 3)
                  .map((r) => r.name)
                  .join(', ')}
                {overdueRestaurants.length > 3 ? ` +${overdueRestaurants.length - 3} more` : ''}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('reminders')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 self-start sm:self-auto whitespace-nowrap cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Send Reminders</span>
            </button>
          </div>
        )}

        {/* Platform KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Total Restaurants', value: restaurants.length },
            { label: 'Active Hubs', value: totals.activeCount },
            {
              label: 'Overdue Payments',
              value: overdueRestaurants.length,
              alert: overdueRestaurants.length > 0,
            },
            { label: 'Total Page Views', value: totals.totalViews },
            { label: 'Active MRR', value: `₹${totals.mrr.toLocaleString('en-IN')}` },
          ].map((k) => (
            <div
              key={k.label}
              className={`border rounded-xl p-5 ${
                k.alert
                  ? 'border-red-200 bg-red-50'
                  : 'bg-white border-neutral-200'
              }`}
            >
              <p className="text-xs font-medium text-neutral-500">{k.label}</p>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                  k.alert ? 'text-red-700' : 'text-[#111315]'
                }`}
              >
                {k.value}
              </p>
            </div>
          ))}
        </div>

        {/* Mobile section tabs */}
        <div className="flex md:hidden items-center gap-1 p-1 bg-white border border-neutral-200 rounded-xl overflow-x-auto">
          {(
            [
              ['restaurants', 'Restaurants'],
              [
                'reminders',
                overdueRestaurants.length > 0
                  ? `Reminders (${overdueRestaurants.length})`
                  : 'Reminders',
              ],
              ['users', 'Accounts'],
              ['activity', 'Activity'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                section === key ? 'bg-[#111315] text-white' : 'text-neutral-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {section === 'reminders' && (
          <PaymentRemindersPanel
            restaurants={restaurants}
            subMap={subMap}
            reminders={reminders}
            alertSettings={alertSettings}
            onSaveSettings={handleSaveAlertSettings}
            onSendReminder={handleSendReminder}
            onSendAllOverdue={handleSendAllOverdue}
            onResolveReminder={handleResolveReminder}
          />
        )}

        {section === 'restaurants' && (
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurant, slug, or owner..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                />
              </div>
              <div className="inline-flex items-center p-1 bg-neutral-100 rounded-lg self-start">
                {(
                  [
                    ['all', 'All'],
                    ['active', 'Active'],
                    ['paused', 'Paused'],
                    ['past_due', 'Past due'],
                  ] as const
                ).map(([s, label]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      statusFilter === s ? 'bg-white text-[#111315] shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRestaurants.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-500">
                {loading ? 'Loading restaurants...' : 'No restaurants match this filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="text-left font-medium px-5 py-3">Restaurant</th>
                      <th className="text-left font-medium px-5 py-3">Owner</th>
                      <th className="text-right font-medium px-5 py-3">Views / Clicks</th>
                      <th className="text-left font-medium px-5 py-3">Plan</th>
                      <th className="text-left font-medium px-5 py-3">Billing</th>
                      <th className="text-left font-medium px-5 py-3">Due Date</th>
                      <th className="text-right font-medium px-5 py-3">Page Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredRestaurants.map((r) => {
                      const sub = subMap[r.id];
                      const stats = statsByRestaurant[r.id] || { views: 0, clicks: 0, cards: 0 };
                      const overdue = isSubscriptionOverdue(sub);
                      return (
                        <tr key={r.id} className="hover:bg-neutral-50">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#111315]">{r.name}</p>
                            <Link
                              to={`/r/${encodeURIComponent(r.slug)}`}
                              className="inline-flex items-center gap-1 text-xs font-mono text-[#0F6E52] hover:underline"
                            >
                              <span>/r/{r.slug}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-neutral-600">
                            {r.ownerEmail || r.ownerId}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs">
                            <span className="text-[#111315] font-medium">{stats.views}</span>
                            <span className="text-neutral-400"> / </span>
                            <span className="text-neutral-600">{stats.clicks}</span>
                            <p className="text-[11px] text-neutral-400">{stats.cards} cards</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <select
                              value={sub?.plan ?? 'starter'}
                              onChange={(e) =>
                                void handlePlanChange(
                                  r,
                                  e.target.value as SubscriptionPlan,
                                  sub?.status ?? 'trial'
                                )
                              }
                              className="px-2 py-1 text-xs rounded-lg border border-neutral-200 bg-white capitalize"
                            >
                              <option value="starter">
                                Starter (₹{PLAN_CATALOG.starter.price.toLocaleString('en-IN')})
                              </option>
                              <option value="growth">
                                Growth (₹{PLAN_CATALOG.growth.price.toLocaleString('en-IN')})
                              </option>
                              <option value="enterprise">
                                Enterprise (₹{PLAN_CATALOG.enterprise.price.toLocaleString('en-IN')})
                              </option>
                            </select>
                          </td>
                          <td className="px-5 py-3.5">
                            <select
                              value={sub?.status ?? 'trial'}
                              onChange={(e) =>
                                void handlePlanChange(
                                  r,
                                  sub?.plan ?? 'starter',
                                  e.target.value as SubscriptionStatus
                                )
                              }
                              className={`px-2 py-1 text-xs rounded-lg border bg-white capitalize ${
                                overdue
                                  ? 'border-red-300 text-red-700 font-medium'
                                  : 'border-neutral-200'
                              }`}
                            >
                              <option value="trial">Trial</option>
                              <option value="active">Active</option>
                              <option value="past_due">Past due</option>
                              <option value="canceled">Canceled</option>
                            </select>
                          </td>
                          <td className="px-5 py-3.5">
                            <input
                              type="date"
                              value={sub?.dueDate || ''}
                              onChange={(e) =>
                                void handlePlanChange(
                                  r,
                                  sub?.plan ?? 'starter',
                                  sub?.status ?? 'trial',
                                  e.target.value
                                )
                              }
                              className={`px-2 py-1 text-xs font-mono rounded-lg border bg-white ${
                                overdue ? 'border-red-300 text-red-700' : 'border-neutral-200 text-[#111315]'
                              }`}
                              aria-label={`Due date for ${r.name}`}
                            />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => void toggleRestaurantActive(r)}
                              className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                                r.isActive
                                  ? 'border-emerald-200 text-[#0F6E52] bg-emerald-50 hover:bg-emerald-100'
                                  : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                              }`}
                            >
                              {r.isActive ? 'Active · Pause' : 'Paused · Activate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {section === 'users' && (
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Name</th>
                    <th className="text-left font-medium px-5 py-3">Email</th>
                    <th className="text-left font-medium px-5 py-3">Role</th>
                    <th className="text-right font-medium px-5 py-3">Restaurants</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.map((u) => {
                    const count = restaurants.filter((r) => r.ownerId === u.uid).length;
                    return (
                      <tr key={u.uid} className="hover:bg-neutral-50">
                        <td className="px-5 py-3 font-medium text-[#111315]">{u.displayName}</td>
                        <td className="px-5 py-3 text-neutral-600">{u.email}</td>
                        <td className="px-5 py-3 text-xs capitalize text-neutral-700">{u.role}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums">{count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'activity' && (
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {activities.length === 0 ? (
              <div className="p-10 text-center text-sm text-neutral-500">
                No platform activity logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="text-left font-medium px-5 py-3">Action</th>
                      <th className="text-left font-medium px-5 py-3">Target</th>
                      <th className="text-left font-medium px-5 py-3">Actor</th>
                      <th className="text-right font-medium px-5 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {activities.map((a) => (
                      <tr key={a.id} className="hover:bg-neutral-50">
                        <td className="px-5 py-3 font-medium text-[#111315]">{a.action}</td>
                        <td className="px-5 py-3 text-neutral-600">{a.targetName}</td>
                        <td className="px-5 py-3 text-xs text-neutral-500">{a.actorEmail}</td>
                        <td className="px-5 py-3 text-right text-xs font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                          {a.createdAt ? a.createdAt.toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
