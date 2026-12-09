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
      <div className="min-h-screen bg-[#f5eedc] flex items-center justify-center">
        <p className="text-sm text-[#5c4f3d]">Verifying administrator access...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f5eedc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#faf4e8] border border-[#3d3123]/15 rounded-3xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#a96346]/15 text-[#a96346] flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-editorial italic text-2xl font-semibold text-[#29251d]">
            Administrator access required
          </h1>
          <p className="text-sm text-[#5c4f3d] mt-2 mb-6 leading-relaxed">
            Your account does not have super administrator privileges for this platform.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex px-4 py-2 rounded-xl bg-[#29251d] text-[#eadfc7] text-sm font-medium hover:bg-[#3a382b]"
          >
            Return to Owner Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5eedc] text-[#29251d]">
      <header className="sticky top-0 z-30 h-16 bg-[#1d1a15] text-[#eee2ca] border-b border-[#c3a47b]/15 px-6 lg:px-10 flex items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/"
            className="font-editorial italic text-xl font-semibold tracking-tight text-[#c3a47b] whitespace-nowrap"
          >
            VisionStack Admin
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#c5b79e]">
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
                section === key ? 'text-[#eadfc7] font-semibold' : 'hover:text-white'
              }`}
            >
              <span>{label}</span>
              {key === 'reminders' && overdueRestaurants.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-md bg-[#a96346] text-[#faf4e8] leading-none tabular-nums">
                  {overdueRestaurants.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#c3a47b]/25 bg-[#29251d] text-xs font-medium text-[#eadfc7] hover:bg-[#3a382b] whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#c3a47b]" />
          <span>Owner View</span>
        </Link>
      </header>

      <main className="max-w-7xl mx-auto px-6 lg:px-10 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial italic text-3xl font-semibold tracking-tight text-[#29251d]">
              Super Admin Console
            </h1>
            <p className="text-sm text-[#5c4f3d] mt-0.5">
              Monitor registered venues, activate/deactivate pages, and manage subscription plans.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#3d3123]/20 bg-[#faf4e8] text-xs font-medium text-[#29251d] hover:bg-[#eadfc7] self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Overdue Payment Alert Banner */}
        {overdueRestaurants.length > 0 && section !== 'reminders' && (
          <div className="rounded-2xl bg-[#a96346]/12 border border-[#a96346]/35 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-[#5a2815]">
              <AlertTriangle className="w-4 h-4 text-[#a96346] shrink-0 mt-0.5 sm:mt-0" />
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#a96346] text-[#faf4e8] text-xs font-medium hover:bg-[#945a3e] self-start sm:self-auto whitespace-nowrap cursor-pointer"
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
            { label: 'Overdue Payments', value: overdueRestaurants.length, alert: overdueRestaurants.length > 0 },
            { label: 'Total Page Views', value: totals.totalViews },
            { label: 'Active MRR', value: `₹${totals.mrr.toLocaleString('en-IN')}` },
          ].map((k) => (
            <div
              key={k.label}
              className={`border rounded-2xl p-5 ${
                k.alert
                  ? 'border-[#a96346]/40 bg-[#a96346]/10'
                  : 'bg-[#faf4e8] border-[#3d3123]/15'
              }`}
            >
              <p className="text-xs font-medium text-[#5c4f3d]">{k.label}</p>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                  k.alert ? 'text-[#8b4528]' : 'text-[#29251d]'
                }`}
              >
                {k.value}
              </p>
            </div>
          ))}
        </div>

        {/* Mobile section tabs */}
        <div className="flex md:hidden items-center gap-1 p-1 bg-[#eadfc7] rounded-xl overflow-x-auto">
          {(
            [
              ['restaurants', 'Restaurants'],
              ['reminders', overdueRestaurants.length > 0 ? `Reminders (${overdueRestaurants.length})` : 'Reminders'],
              ['users', 'Accounts'],
              ['activity', 'Activity'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                section === key ? 'bg-[#29251d] text-[#eadfc7]' : 'text-[#5c4f3d]'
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
          <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-[#3d3123]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#6c5e4a] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurant, slug, or owner..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#3d3123]/18 bg-white focus:outline-none focus:border-[#5f684f]"
                />
              </div>
              <div className="inline-flex items-center p-1 bg-[#eadfc7] rounded-xl self-start">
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
                    className={`px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap ${
                      statusFilter === s ? 'bg-[#29251d] text-[#eadfc7]' : 'text-[#5c4f3d]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRestaurants.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6c5e4a]">
                {loading ? 'Loading restaurants...' : 'No restaurants match this filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#eadfc7]/55 border-b border-[#3d3123]/12 text-xs text-[#5c4f3d]">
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
                  <tbody className="divide-y divide-[#3d3123]/10">
                    {filteredRestaurants.map((r) => {
                      const sub = subMap[r.id];
                      const stats = statsByRestaurant[r.id] || { views: 0, clicks: 0, cards: 0 };
                      const overdue = isSubscriptionOverdue(sub);
                      return (
                        <tr key={r.id} className="hover:bg-[#eadfc7]/35">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#29251d]">{r.name}</p>
                            <Link
                              to={`/r/${encodeURIComponent(r.slug)}`}
                              className="inline-flex items-center gap-1 text-xs font-mono text-[#a96346] hover:underline"
                            >
                              <span>/r/{r.slug}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#5c4f3d]">
                            {r.ownerEmail || r.ownerId}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs">
                            <span className="text-[#29251d] font-medium">{stats.views}</span>
                            <span className="text-[#8c7d65]"> / </span>
                            <span className="text-[#5c4f3d]">{stats.clicks}</span>
                            <p className="text-[11px] text-[#7c6d56]">{stats.cards} cards</p>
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
                              className="px-2 py-1 text-xs rounded-lg border border-[#3d3123]/20 bg-white capitalize"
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
                                  ? 'border-[#a96346] text-[#8b4528] font-medium'
                                  : 'border-[#3d3123]/20'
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
                                overdue ? 'border-[#a96346] text-[#8b4528]' : 'border-[#3d3123]/20 text-[#29251d]'
                              }`}
                              aria-label={`Due date for ${r.name}`}
                            />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => void toggleRestaurantActive(r)}
                              className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                r.isActive
                                  ? 'border-[#5f684f]/35 text-[#3f4634] bg-[#5f684f]/10 hover:bg-[#5f684f]/20'
                                  : 'border-[#3d3123]/25 text-[#5c4f3d] hover:bg-[#eadfc7]'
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
          <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#eadfc7]/55 border-b border-[#3d3123]/12 text-xs text-[#5c4f3d]">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Name</th>
                    <th className="text-left font-medium px-5 py-3">Email</th>
                    <th className="text-left font-medium px-5 py-3">Role</th>
                    <th className="text-right font-medium px-5 py-3">Restaurants</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3d3123]/10">
                  {users.map((u) => {
                    const count = restaurants.filter((r) => r.ownerId === u.uid).length;
                    return (
                      <tr key={u.uid} className="hover:bg-[#eadfc7]/35">
                        <td className="px-5 py-3 font-medium text-[#29251d]">{u.displayName}</td>
                        <td className="px-5 py-3 text-[#5c4f3d]">{u.email}</td>
                        <td className="px-5 py-3 text-xs capitalize text-[#43392b]">{u.role}</td>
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
          <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
            {activities.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6c5e4a]">
                No platform activity logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#eadfc7]/55 border-b border-[#3d3123]/12 text-xs text-[#5c4f3d]">
                    <tr>
                      <th className="text-left font-medium px-5 py-3">Action</th>
                      <th className="text-left font-medium px-5 py-3">Target</th>
                      <th className="text-left font-medium px-5 py-3">Actor</th>
                      <th className="text-right font-medium px-5 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3d3123]/10">
                    {activities.map((a) => (
                      <tr key={a.id} className="hover:bg-[#eadfc7]/35">
                        <td className="px-5 py-3 font-medium text-[#29251d]">{a.action}</td>
                        <td className="px-5 py-3 text-[#5c4f3d]">{a.targetName}</td>
                        <td className="px-5 py-3 text-xs text-[#6c5e4a]">{a.actorEmail}</td>
                        <td className="px-5 py-3 text-right text-xs font-mono tabular-nums text-[#6c5e4a] whitespace-nowrap">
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
