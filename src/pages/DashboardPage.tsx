import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Check,
  ExternalLink,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  LogOut,
  Mail,
  Menu,
  Nfc,
  Palette,
  Plus,
  QrCode,
  Settings,
  Shield,
  Smartphone,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  acknowledgePaymentReminder,
  createRestaurantWithStarterData,
  getDiningTables,
  getMenuCategories,
  getMenuItems,
  getNfcCards,
  getOwnerPaymentReminders,
  getOwnerRestaurants,
  getPaymentMethod,
  getRestaurantAnalytics,
  getRestaurantLinks,
  getRestaurantMembers,
  getRestaurantStaffAssignments,
  getSubscription,
  getWaiterAssignedRestaurants,
  subscribeDirectPayments,
  subscribeTableOrders,
  subscribeWaiterCalls,
} from '../lib/firestoreService';
import { ADMIN_EMAIL } from '../lib/firebase';
import { slugify } from '../lib/validation';
import type {
  DiningTable,
  DirectPayment,
  LinkClickEvent,
  MenuCategory,
  MenuItem,
  NfcCard,
  PageViewEvent,
  PaymentMethod,
  PaymentReminder,
  Restaurant,
  RestaurantLink,
  RestaurantMember,
  StaffAssignment,
  Subscription,
  TableOrder,
  WaiterCall,
} from '../types';
import { RestaurantHubView } from '../components/RestaurantHubView';
import { DashboardOverview } from './dashboard/DashboardOverview';
import { RestaurantProfileTab } from './dashboard/RestaurantProfileTab';
import { ManageLinksTab } from './dashboard/ManageLinksTab';
import { DigitalMenuTab } from './dashboard/DigitalMenuTab';
import { PaymentQrTab } from './dashboard/PaymentQrTab';
import { AppearanceTab } from './dashboard/AppearanceTab';
import { NfcQrTab } from './dashboard/NfcQrTab';
import { TableManagementTab } from './dashboard/TableManagementTab';
import { OrdersServiceTab } from './dashboard/OrdersServiceTab';
import { AnalyticsTab } from './dashboard/AnalyticsTab';
import { SettingsTab } from './dashboard/SettingsTab';

type TabKey =
  | 'overview'
  | 'orders'
  | 'profile'
  | 'links'
  | 'menu'
  | 'payment'
  | 'appearance'
  | 'tables'
  | 'nfc'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'orders', label: 'Live Orders & Waiter', icon: BellRing },
  { key: 'profile', label: 'My Restaurant Page', icon: Store },
  { key: 'links', label: 'Manage Links', icon: Link2 },
  { key: 'menu', label: 'Digital Menu', icon: UtensilsCrossed },
  { key: 'payment', label: 'Payment QR', icon: QrCode },
  { key: 'appearance', label: 'Appearance & Branding', icon: Palette },
  { key: 'tables', label: 'Table Management', icon: LayoutGrid },
  { key: 'nfc', label: 'NFC & QR Management', icon: Nfc },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const PREVIEW_TABS: TabKey[] = ['profile', 'links', 'menu', 'payment', 'appearance'];

export function DashboardPage() {
  const { firebaseUser, profile, isAdmin, authReady, logout } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<TabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [links, setLinks] = useState<RestaurantLink[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [nfcCards, setNfcCards] = useState<NfcCard[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [pageViews, setPageViews] = useState<PageViewEvent[]>([]);
  const [linkClicks, setLinkClicks] = useState<LinkClickEvent[]>([]);
  const [members, setMembers] = useState<RestaurantMember[]>([]);
  const [staffAssignments, setStaffAssignments] = useState<StaffAssignment[]>([]);
  const [hasWaiterAssignment, setHasWaiterAssignment] = useState(false);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [tableOrders, setTableOrders] = useState<TableOrder[]>([]);
  const [directPayments, setDirectPayments] = useState<DirectPayment[]>([]);
  const [ackingId, setAckingId] = useState<string | null>(null);

  // Create restaurant modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    slug: '',
    cuisineType: 'Cafe & Bistro',
    address: '',
    phone: '',
    seedDemoMenu: true,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const activeRestaurant = restaurants.find((r) => r.id === activeId) ?? null;

  const loadRestaurants = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingList(true);
    try {
      const list = await getOwnerRestaurants(firebaseUser.uid);
      setRestaurants(list);
      if (list.length > 0) {
        setActiveId((prev) => (list.some((r) => r.id === prev) ? prev : list[0].id));
        setHasWaiterAssignment(false);
      } else {
        setActiveId('');
        if (firebaseUser.email) {
          const waiterRes = await getWaiterAssignedRestaurants({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || firebaseUser.email,
          }).catch(() => ({ restaurants: [] as Restaurant[], assignments: [] as StaffAssignment[] }));
          setHasWaiterAssignment(waiterRes.restaurants.length > 0);
        }
      }
    } catch {
      toast.error('Could not load your restaurants.');
    } finally {
      setLoadingList(false);
    }
  }, [firebaseUser, toast]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadRestaurants();
    }
  }, [authReady, firebaseUser, loadRestaurants]);

  const loadRestaurantData = useCallback(
    async (restaurantId: string) => {
      if (!restaurantId) return;
      setLoadingDetail(true);
      try {
        const [
          nextLinks,
          nextCats,
          nextItems,
          nextPay,
          nextCards,
          nextTables,
          analytics,
          nextMembers,
          nextSub,
          nextAssignments,
        ] = await Promise.all([
          getRestaurantLinks(restaurantId),
          getMenuCategories(restaurantId),
          getMenuItems(restaurantId),
          getPaymentMethod(restaurantId),
          getNfcCards(restaurantId),
          getDiningTables(restaurantId),
          getRestaurantAnalytics(restaurantId),
          getRestaurantMembers(restaurantId),
          getSubscription(restaurantId),
          firebaseUser
            ? getRestaurantStaffAssignments(restaurantId, firebaseUser.uid).catch(
                () => [] as StaffAssignment[]
              )
            : Promise.resolve([] as StaffAssignment[]),
        ]);
        setLinks(nextLinks);
        setCategories(nextCats);
        setMenuItems(nextItems);
        setPaymentMethod(nextPay);
        setNfcCards(nextCards);
        setTables(nextTables);
        setPageViews(analytics.pageViews);
        setLinkClicks(analytics.linkClicks);
        setMembers(nextMembers);
        setSubscription(nextSub);
        setStaffAssignments(nextAssignments);

        if (firebaseUser) {
          getOwnerPaymentReminders(firebaseUser.uid)
            .then((all) => setReminders(all))
            .catch(() => setReminders([]));
        }
      } catch {
        toast.error('Could not load restaurant details.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [firebaseUser, toast]
  );

  useEffect(() => {
    if (activeId) {
      void loadRestaurantData(activeId);
    }
  }, [activeId, loadRestaurantData]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeId) {
      setWaiterCalls([]);
      setTableOrders([]);
      setDirectPayments([]);
      return;
    }

    const unsubCalls = subscribeWaiterCalls(activeId, setWaiterCalls);
    const unsubOrders = subscribeTableOrders(activeId, setTableOrders);
    const unsubPayments = subscribeDirectPayments(activeId, setDirectPayments);

    return () => {
      unsubCalls();
      unsubOrders();
      unsubPayments();
    };
  }, [authReady, firebaseUser, activeId]);

  const refreshAnalytics = useCallback(async () => {
    if (!activeId) return;
    const analytics = await getRestaurantAnalytics(activeId);
    setPageViews(analytics.pageViews);
    setLinkClicks(analytics.linkClicks);
  }, [activeId]);

  const refreshLiveService = useCallback(async () => {
    if (!activeId) return;
    const [nextTables, analytics] = await Promise.all([
      getDiningTables(activeId),
      getRestaurantAnalytics(activeId),
    ]);
    setTables(nextTables);
    setPageViews(analytics.pageViews);
    setLinkClicks(analytics.linkClicks);
  }, [activeId]);

  const handleRestaurantUpdateLocal = (next: Restaurant) => {
    setRestaurants((prev) => prev.map((r) => (r.id === next.id ? next : r)));
  };

  const handleRestaurantDeleted = (deletedId: string) => {
    const remaining = restaurants.filter((r) => r.id !== deletedId);
    setRestaurants(remaining);
    setActiveId(remaining[0]?.id ?? '');
    setTab('overview');
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    setCreateError(null);

    const name = createForm.name.trim();
    const slug = slugify(createForm.slug || name);
    if (!name) {
      setCreateError('Restaurant name is required.');
      return;
    }
    if (slug.length < 2) {
      setCreateError('URL slug must be at least 2 characters.');
      return;
    }

    setCreating(true);
    try {
      const created = await createRestaurantWithStarterData({
        ownerId: firebaseUser.uid,
        ownerEmail: firebaseUser.email,
        ownerName: profile?.displayName || firebaseUser.displayName || firebaseUser.email,
        name,
        slug,
        cuisineType: createForm.cuisineType,
        address: createForm.address,
        phone: createForm.phone,
        seedDemoMenu: createForm.seedDemoMenu,
      });
      setRestaurants((prev) => [created, ...prev]);
      setActiveId(created.id);
      setCreateOpen(false);
      setCreateForm({
        name: '',
        slug: '',
        cuisineType: 'Cafe & Bistro',
        address: '',
        phone: '',
        seedDemoMenu: true,
      });
      toast.success(`"${created.name}" is live at /r/${created.slug}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create restaurant.';
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f5eedc] flex items-center justify-center">
        <p className="text-sm text-[#5c4f3d]">Loading workspace...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!loadingList && restaurants.length === 0 && hasWaiterAssignment) {
    return <Navigate to="/waiter" replace />;
  }

  const showSidePreview = Boolean(activeRestaurant && PREVIEW_TABS.includes(tab));

  return (
    <div className="min-h-screen bg-[#f5eedc] text-[#29251d] flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1d1a15]/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Earth-Toned Walnut Umber Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#1d1a15] text-[#eee2ca] border-r border-[#c3a47b]/15 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Row */}
          <div className="h-16 px-5 border-b border-[#c3a47b]/12 flex items-center justify-between shrink-0">
            <Link
              to="/"
              className="font-editorial italic text-xl font-semibold tracking-tight text-[#c3a47b]"
            >
              VisionStack
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-[#c5b79e] hover:text-[#eee2ca]"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Restaurant Switcher */}
          <div className="p-4 border-b border-[#c3a47b]/12 shrink-0">
            <label className="block text-[11px] font-medium text-[#c5b79e] mb-1.5">
              Active restaurant
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={activeId}
                onChange={(e) => setActiveId(e.target.value)}
                disabled={restaurants.length === 0}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs font-medium rounded-xl border border-[#c3a47b]/20 bg-[#29251d] text-[#eee2ca] focus:outline-none focus:border-[#c3a47b] truncate"
              >
                {restaurants.length === 0 ? (
                  <option value="">No restaurant yet</option>
                ) : (
                  restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="p-2 rounded-xl border border-[#c3a47b]/20 bg-[#29251d] text-[#c3a47b] hover:text-[#eee2ca] hover:border-[#c3a47b]/45 shrink-0 cursor-pointer"
                title="Create new restaurant"
                aria-label="Create new restaurant"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              const attentionCount =
                item.key === 'orders'
                  ? waiterCalls.filter((c) => c.status !== 'resolved').length +
                    tableOrders.filter((o) => o.status === 'pending' || o.status === 'preparing')
                      .length +
                    directPayments.filter((p) => p.status === 'submitted').length
                  : 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    setSidebarOpen(false);
                  }}
                  disabled={!activeRestaurant}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left whitespace-nowrap disabled:opacity-40 cursor-pointer ${
                    active
                      ? 'bg-[#eadfc7] text-[#29251d] font-semibold shadow-xs'
                      : 'text-[#c5b79e] hover:bg-white/[0.06] hover:text-[#eee2ca]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {attentionCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                        active
                          ? 'bg-[#a96346] text-[#faf4e8]'
                          : 'bg-[#a96346]/25 text-[#e6aa8f]'
                      }`}
                    >
                      {attentionCount}
                    </span>
                  )}
                </button>
              );
            })}

            {isAdmin && (
              <div className="pt-3 mt-3 border-t border-[#c3a47b]/12">
                <Link
                  to="/admin"
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#c5b79e] hover:bg-white/[0.06] hover:text-[#eee2ca] transition-colors"
                >
                  <Shield className="w-4 h-4 text-[#c3a47b] shrink-0" />
                  <span>Super Admin</span>
                </Link>
              </div>
            )}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-[#c3a47b]/12 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#eee2ca] truncate">
                {profile?.displayName || firebaseUser.displayName || 'Owner'}
              </p>
              <p className="text-[11px] text-[#c5b79e] truncate">{firebaseUser.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-lg text-[#c5b79e] hover:text-[#eee2ca] hover:bg-white/10 shrink-0 cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Parchment Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#f5eedc]/90 backdrop-blur-md border-b border-[#3d3123]/12 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#29251d] hover:bg-[#3d3123]/8"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#6c5e4a] truncate">
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-md bg-[#29251d]/10 text-[#29251d] text-[11px] font-semibold uppercase tracking-wider shrink-0">
                Owner Console
              </span>
              <span className="hidden sm:inline truncate">
                {activeRestaurant?.name || 'Workspace'}
              </span>
              {activeRestaurant && <span className="hidden sm:inline">/</span>}
              <span className="font-semibold text-[#29251d] truncate">
                {NAV_ITEMS.find((n) => n.key === tab)?.label}
              </span>
            </div>
          </div>

          {activeRestaurant && (
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/waiter"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#a96346]/35 bg-[#a96346]/10 text-xs font-semibold text-[#8b4528] hover:bg-[#a96346]/20 whitespace-nowrap"
                title="Switch to the simplified floor view built for waiters"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Waiter View</span>
              </Link>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#3d3123]/20 bg-[#faf4e8] text-xs font-medium text-[#29251d] hover:bg-[#eadfc7] whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <Link
                to={`/r/${encodeURIComponent(activeRestaurant.slug)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#29251d] text-[#eadfc7] text-xs font-semibold hover:bg-[#3a382b] whitespace-nowrap"
              >
                <span className="hidden sm:inline">/r/{activeRestaurant.slug}</span>
                <span className="sm:hidden">Live</span>
                <ExternalLink className="w-3 h-3 text-[#c3a47b]" />
              </Link>
            </div>
          )}
        </header>

        {/* Body + Optional Live Mobile Preview */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {loadingList ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-56 rounded-xl bg-[#eadfc7]" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-28 rounded-2xl bg-[#eadfc7]" />
                <div className="h-28 rounded-2xl bg-[#eadfc7]" />
                <div className="h-28 rounded-2xl bg-[#eadfc7]" />
                <div className="h-28 rounded-2xl bg-[#eadfc7]" />
              </div>
            </div>
          ) : !activeRestaurant ? (
            /* Empty Onboarding State */
            <div className="max-w-lg mx-auto mt-12 bg-[#faf4e8] border border-[#3d3123]/15 rounded-3xl p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#a96346]/15 text-[#a96346] flex items-center justify-center mx-auto mb-4">
                <Store className="w-6 h-6" />
              </div>
              <h1 className="font-editorial italic text-3xl font-semibold text-[#29251d]">
                Create your first restaurant hub
              </h1>
              <p className="text-sm text-[#5c4f3d] mt-2 leading-relaxed">
                Launch a mobile-first page connected to your NFC cards and QR stands. We can pre-fill
                realistic menu dishes and default hospitality links so you can customize right away.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#29251d] text-[#eadfc7] text-sm font-semibold hover:bg-[#3a382b] cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#c3a47b]" />
                <span>Create restaurant page</span>
              </button>
            </div>
          ) : (
            <div className={showSidePreview ? 'flex gap-8 items-start' : ''}>
              <div className="flex-1 min-w-0">
                {loadingDetail ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-8 w-48 rounded-xl bg-[#eadfc7]" />
                    <div className="h-64 rounded-2xl bg-[#eadfc7]" />
                  </div>
                ) : (
                  <>
                    {(() => {
                      const activeUnreadReminders = reminders.filter(
                        (rem) =>
                          rem.restaurantId === activeRestaurant.id && rem.status === 'unread'
                      );
                      const today = new Date().toISOString().slice(0, 10);
                      const isOverdueSub =
                        subscription?.status === 'past_due' ||
                        (subscription?.status !== 'canceled' &&
                          Boolean(subscription?.dueDate) &&
                          (subscription?.dueDate ?? '') < today);

                      if (activeUnreadReminders.length === 0 && !isOverdueSub) return null;

                      const latest = activeUnreadReminders[0];
                      const supportEmail = latest?.adminEmail || ADMIN_EMAIL;

                      return (
                        <div className="mb-6 rounded-2xl bg-[#a96346]/12 border border-[#a96346]/35 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#a96346]/20 text-[#8b4528] flex items-center justify-center shrink-0 mt-0.5">
                              <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#5a2815]">
                                Payment Reminder ·{' '}
                                <span className="font-mono tabular-nums">
                                  ₹{(latest?.amountDue ?? subscription?.monthlyPrice ?? 1499).toLocaleString('en-IN')}
                                </span>
                                {(latest?.dueDate || subscription?.dueDate) && (
                                  <span className="font-normal text-[#783c24]">
                                    {' '}
                                    (due {latest?.dueDate || subscription?.dueDate})
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#6e351f] mt-1 leading-relaxed">
                                {latest?.message ||
                                  `Your VisionStack subscription for ${activeRestaurant.name} is past due. Please contact billing to keep your NFC & QR hub active.`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 sm:pt-0.5">
                            <a
                              href={`mailto:${encodeURIComponent(
                                supportEmail
                              )}?subject=${encodeURIComponent(
                                `Payment Follow-up: ${activeRestaurant.name}`
                              )}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#faf4e8] border border-[#a96346]/30 text-xs font-medium text-[#5a2815] hover:bg-[#eadfc7] whitespace-nowrap"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Contact Billing</span>
                            </a>
                            {latest && (
                              <button
                                type="button"
                                disabled={ackingId === latest.id}
                                onClick={async () => {
                                  setAckingId(latest.id);
                                  try {
                                    await acknowledgePaymentReminder(latest.id);
                                    setReminders((prev) =>
                                      prev.map((x) =>
                                        x.id === latest.id
                                          ? { ...x, status: 'acknowledged' }
                                          : x
                                      )
                                    );
                                    toast.success('Reminder acknowledged. Admin has been notified.');
                                  } catch {
                                    toast.error('Could not acknowledge reminder.');
                                  } finally {
                                    setAckingId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#a96346] text-[#faf4e8] text-xs font-medium hover:bg-[#945a3e] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {ackingId === latest.id ? 'Saving...' : 'Acknowledge'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                    {tab === 'overview' && (
                      <DashboardOverview
                        restaurant={activeRestaurant}
                        links={links}
                        nfcCards={nfcCards}
                        pageViews={pageViews}
                        linkClicks={linkClicks}
                        onNavigateTab={(t) => setTab(t as TabKey)}
                      />
                    )}
                    {tab === 'orders' && (
                      <OrdersServiceTab
                        restaurant={activeRestaurant}
                        waiterCalls={waiterCalls}
                        tableOrders={tableOrders}
                        directPayments={directPayments}
                      />
                    )}
                    {tab === 'profile' && (
                      <RestaurantProfileTab
                        restaurant={activeRestaurant}
                        onRestaurantChange={handleRestaurantUpdateLocal}
                      />
                    )}
                    {tab === 'links' && (
                      <ManageLinksTab
                        restaurant={activeRestaurant}
                        links={links}
                        paymentMethod={paymentMethod}
                        onLinksChange={setLinks}
                        onPaymentChange={setPaymentMethod}
                        onOpenPaymentTab={() => setTab('payment')}
                      />
                    )}
                    {tab === 'menu' && (
                      <DigitalMenuTab
                        restaurant={activeRestaurant}
                        categories={categories}
                        menuItems={menuItems}
                        onRestaurantChange={handleRestaurantUpdateLocal}
                        onCategoriesChange={setCategories}
                        onMenuItemsChange={setMenuItems}
                      />
                    )}
                    {tab === 'payment' && (
                      <PaymentQrTab
                        restaurant={activeRestaurant}
                        paymentMethod={paymentMethod}
                        onPaymentChange={setPaymentMethod}
                      />
                    )}
                    {tab === 'appearance' && (
                      <AppearanceTab
                        restaurant={activeRestaurant}
                        onDraftChange={handleRestaurantUpdateLocal}
                        onSaved={handleRestaurantUpdateLocal}
                      />
                    )}
                    {tab === 'tables' && (
                      <TableManagementTab
                        restaurant={activeRestaurant}
                        tables={tables}
                        nfcCards={nfcCards}
                        pageViews={pageViews}
                        linkClicks={linkClicks}
                        onTablesChange={setTables}
                        onRefreshLive={refreshLiveService}
                      />
                    )}
                    {tab === 'nfc' && (
                      <NfcQrTab
                        restaurant={activeRestaurant}
                        nfcCards={nfcCards}
                        pageViews={pageViews}
                        subscription={subscription}
                        onCardsChange={setNfcCards}
                      />
                    )}
                    {tab === 'analytics' && (
                      <AnalyticsTab
                        pageViews={pageViews}
                        linkClicks={linkClicks}
                        nfcCards={nfcCards}
                        onRefresh={refreshAnalytics}
                      />
                    )}
                    {tab === 'settings' && (
                      <SettingsTab
                        restaurant={activeRestaurant}
                        subscription={subscription}
                        members={members}
                        staffAssignments={staffAssignments}
                        onStaffAssignmentsChange={setStaffAssignments}
                        onRestaurantChange={handleRestaurantUpdateLocal}
                        onRestaurantDeleted={handleRestaurantDeleted}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Sticky Live Mobile Preview (Desktop xl+) */}
              {showSidePreview && (
                <aside className="hidden xl:flex flex-col items-center w-[340px] shrink-0 sticky top-24">
                  <p className="text-xs font-medium text-[#6c5e4a] mb-3">
                    Live mobile preview · /r/{activeRestaurant.slug}
                  </p>
                  <div className="w-[330px] h-[660px] rounded-[40px] border-[8px] border-[#1d1a15] bg-[#faf4e8] shadow-xl overflow-hidden flex flex-col">
                    <div className="h-5 bg-[#1d1a15] flex items-center justify-center shrink-0">
                      <div className="w-16 h-1.5 rounded-full bg-[#3a382b]" />
                    </div>
                    <div className="flex-1 overflow-y-auto no-scrollbar">
                      <RestaurantHubView
                        restaurant={activeRestaurant}
                        links={links}
                        categories={categories}
                        menuItems={menuItems}
                        paymentMethod={paymentMethod}
                        compactPreview
                      />
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Preview Drawer Modal */}
      {previewOpen && activeRestaurant && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#1d1a15]/70 backdrop-blur-[2px] xl:hidden"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative w-full max-w-[360px] h-[82vh] rounded-[34px] border-[6px] border-[#1d1a15] bg-[#faf4e8] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 bg-[#1d1a15] text-[#eee2ca] flex items-center justify-between text-xs shrink-0">
              <span className="font-mono truncate">/r/{activeRestaurant.slug}</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1 text-[#c5b79e] hover:text-white"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <RestaurantHubView
                restaurant={activeRestaurant}
                links={links}
                categories={categories}
                menuItems={menuItems}
                paymentMethod={paymentMethod}
                compactPreview
              />
            </div>
          </div>
        </div>
      )}

      {/* Create Restaurant Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#1d1a15]/65 backdrop-blur-[2px]">
          <div className="bg-[#faf4e8] text-[#29251d] border border-[#3d3123]/20 rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-editorial italic text-2xl font-semibold text-[#29251d]">
                Create restaurant hub
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-[#6c5e4a] hover:text-[#29251d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRestaurant} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#29251d] mb-1.5">
                  Restaurant name
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={createForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setCreateForm((p) => ({
                      ...p,
                      name,
                      slug: p.slug === slugify(p.name) ? slugify(name) : p.slug,
                    }));
                  }}
                  placeholder="The Grand Cafe"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white focus:outline-none focus:border-[#5f684f]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#29251d] mb-1.5">
                  Unique public URL
                </label>
                <div className="flex items-center rounded-xl border border-[#3d3123]/20 bg-white focus-within:border-[#5f684f] overflow-hidden">
                  <span className="px-2.5 py-2 bg-[#eadfc7]/55 border-r border-[#3d3123]/15 text-xs font-mono text-[#5c4f3d]">
                    /r/
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={createForm.slug}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))
                    }
                    placeholder="the-grand-cafe"
                    className="flex-1 px-2.5 py-2 text-sm font-mono bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#29251d] mb-1.5">
                    Cuisine type
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={createForm.cuisineType}
                    onChange={(e) => setCreateForm((p) => ({ ...p, cuisineType: e.target.value }))}
                    placeholder="Bistro & Cafe"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white focus:outline-none focus:border-[#5f684f]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#29251d] mb-1.5">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98200 12345"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white focus:outline-none focus:border-[#5f684f]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#29251d] mb-1.5">
                  Address (optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={createForm.address}
                  onChange={(e) => setCreateForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="214 Bandra West, Mumbai"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white focus:outline-none focus:border-[#5f684f]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#5c4f3d] pt-1">
                <input
                  type="checkbox"
                  checked={createForm.seedDemoMenu}
                  onChange={(e) => setCreateForm((p) => ({ ...p, seedDemoMenu: e.target.checked }))}
                  className="rounded border-[#3d3123]/30 mt-0.5 accent-[#5f684f]"
                />
                <span>
                  Pre-populate with sample menu categories, dish photos, default hospitality links,
                  and 2 starter NFC/QR cards (recommended for quick setup).
                </span>
              </label>

              {createError && <p className="text-xs text-[#a96346] font-medium">{createError}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#3d3123]/12">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#3d3123]/20 bg-[#eadfc7]/50 text-sm font-medium text-[#29251d]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-[#29251d] text-[#eadfc7] text-sm font-semibold hover:bg-[#3a382b] disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create restaurant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
