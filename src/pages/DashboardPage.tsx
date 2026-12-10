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
import { PLAN_CATALOG } from '../lib/demoData';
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
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center">
        <p className="text-sm text-neutral-500">Loading workspace...</p>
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
    <div className="min-h-screen bg-[#F7F8F7] text-[#111315] flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Clean White SaaS Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-neutral-200 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Row */}
          <div className="h-16 px-5 border-b border-neutral-200 flex items-center justify-between shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-[#111315]"
            >
              <span className="w-7 h-7 rounded-lg bg-[#0F6E52] text-white text-xs font-bold flex items-center justify-center">
                V
              </span>
              <span>VisionStack</span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-neutral-400 hover:text-[#111315]"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Restaurant Switcher */}
          <div className="p-4 border-b border-neutral-200 shrink-0">
            <label className="block text-[11px] font-medium text-neutral-500 mb-1.5">
              Active restaurant
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={activeId}
                onChange={(e) => setActiveId(e.target.value)}
                disabled={restaurants.length === 0}
                className="flex-1 min-w-0 px-2.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50 text-[#111315] focus:outline-none focus:border-[#0F6E52] truncate"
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
                className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:text-[#0F6E52] hover:border-[#0F6E52]/40 shrink-0 cursor-pointer"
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
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors text-left whitespace-nowrap disabled:opacity-40 cursor-pointer ${
                    active
                      ? 'bg-emerald-50 text-[#0F6E52] font-semibold'
                      : 'text-neutral-600 hover:bg-neutral-50 hover:text-[#111315]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {attentionCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                        active
                          ? 'bg-[#0F6E52] text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {attentionCount}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3 mt-3 border-t border-neutral-200 space-y-0.5">
              <Link
                to="/waiter"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-neutral-600 hover:bg-neutral-50 hover:text-[#111315] transition-colors whitespace-nowrap"
              >
                <BellRing className="w-4 h-4 text-[#0F6E52] shrink-0" />
                <span>Waiter Console</span>
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-neutral-600 hover:bg-neutral-50 hover:text-[#111315] transition-colors whitespace-nowrap"
                >
                  <Shield className="w-4 h-4 text-[#0F6E52] shrink-0" />
                  <span>Super Admin</span>
                </Link>
              )}
            </div>
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-neutral-200 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111315] truncate">
                {profile?.displayName || firebaseUser.displayName || 'Owner'}
              </p>
              <p className="text-[11px] text-neutral-500 truncate">{firebaseUser.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-lg text-neutral-400 hover:text-[#111315] hover:bg-neutral-100 shrink-0 cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-neutral-200 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center -ml-2 rounded-lg text-[#111315] hover:bg-neutral-100 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-neutral-500 min-w-0">
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[#0F6E52] text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap shrink-0">
                Owner
              </span>
              <span className="hidden sm:inline truncate max-w-[140px] lg:max-w-[200px]">
                {activeRestaurant?.name || 'Workspace'}
              </span>
              {activeRestaurant && <span className="hidden sm:inline shrink-0">/</span>}
              <span className="font-semibold text-[#111315] truncate">
                {NAV_ITEMS.find((n) => n.key === tab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0"
                title="Open Super Admin Console"
                aria-label="Open Super Admin Console"
              >
                <Shield className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
                <span className="hidden sm:inline">Super Admin</span>
              </Link>
            )}
            {activeRestaurant && (
              <>
                <Link
                  to="/waiter"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0"
                  title="Switch to the simplified floor view built for waiters"
                  aria-label="Waiter View"
                >
                  <BellRing className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
                  <span className="hidden sm:inline">Waiter View</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="xl:hidden inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label="Preview mobile hub"
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Preview</span>
                </button>
                <Link
                  to={`/r/${encodeURIComponent(activeRestaurant.slug)}`}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-[#111315] text-white text-xs font-semibold hover:bg-neutral-800 whitespace-nowrap shrink-0"
                >
                  <span className="hidden md:inline max-w-[140px] truncate">/r/{activeRestaurant.slug}</span>
                  <span className="md:hidden">Live</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </Link>
              </>
            )}
          </div>
        </header>

        {/* Body + Optional Live Mobile Preview */}
        <main className="flex-1 px-3.5 pt-4 pb-24 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {loadingList ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-56 rounded-xl bg-neutral-200" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-28 rounded-xl bg-neutral-200" />
                <div className="h-28 rounded-xl bg-neutral-200" />
                <div className="h-28 rounded-xl bg-neutral-200" />
                <div className="h-28 rounded-xl bg-neutral-200" />
              </div>
            </div>
          ) : !activeRestaurant ? (
            <div className="max-w-lg mx-auto mt-12 bg-white border border-neutral-200 rounded-2xl p-8 text-center">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#0F6E52] flex items-center justify-center mx-auto mb-4">
                <Store className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold text-[#111315]">
                Create your first restaurant hub
              </h1>
              <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
                Launch a mobile-first page connected to your NFC cards and QR stands. We can pre-fill
                realistic menu dishes and default hospitality links so you can customize right away.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E52] text-white text-sm font-semibold hover:bg-[#0B5640] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create restaurant page</span>
              </button>
            </div>
          ) : (
            <div className={showSidePreview ? 'flex gap-8 items-start' : ''}>
              <div className="flex-1 min-w-0">
                {loadingDetail ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-8 w-48 rounded-xl bg-neutral-200" />
                    <div className="h-64 rounded-xl bg-neutral-200" />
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
                        <div className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                              <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-amber-950">
                                Payment Reminder ·{' '}
                                <span className="font-mono tabular-nums">
                                  ₹{(latest?.amountDue ?? subscription?.monthlyPrice ?? PLAN_CATALOG.starter.price).toLocaleString('en-IN')}
                                </span>
                                {(latest?.dueDate || subscription?.dueDate) && (
                                  <span className="font-normal text-amber-800">
                                    {' '}
                                    (due {latest?.dueDate || subscription?.dueDate})
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-amber-800 mt-1 leading-relaxed">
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
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-medium text-amber-900 hover:bg-amber-100/50 whitespace-nowrap"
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
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-medium hover:bg-amber-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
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
                  <p className="text-xs font-medium text-neutral-500 mb-3">
                    Live mobile preview · /r/{activeRestaurant.slug}
                  </p>
                  <div className="w-[330px] h-[660px] rounded-[40px] border-[8px] border-[#111315] bg-white shadow-xl overflow-hidden flex flex-col">
                    <div className="h-5 bg-[#111315] flex items-center justify-center shrink-0">
                      <div className="w-16 h-1.5 rounded-full bg-neutral-700" />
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

      {/* Mobile Bottom Owner Quick Nav */}
      {activeRestaurant && (
        <nav
          aria-label="Owner quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-neutral-200 px-1.5 pt-1.5 pb-safe grid grid-cols-5 gap-1"
        >
          {(
            [
              { key: 'overview', label: 'Home', icon: LayoutDashboard, badge: 0 },
              {
                key: 'orders',
                label: 'Orders',
                icon: BellRing,
                badge:
                  waiterCalls.filter((c) => c.status !== 'resolved').length +
                  tableOrders.filter((o) => o.status === 'pending' || o.status === 'preparing')
                    .length +
                  directPayments.filter((p) => p.status === 'submitted').length,
              },
              { key: 'menu', label: 'Menu', icon: UtensilsCrossed, badge: 0 },
              { key: 'tables', label: 'Tables', icon: LayoutGrid, badge: 0 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#0F6E52] bg-emerald-50/80 font-semibold' : 'text-neutral-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none tabular-nums">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors cursor-pointer ${
              !['overview', 'orders', 'menu', 'tables'].includes(tab)
                ? 'text-[#0F6E52] bg-emerald-50/80 font-semibold'
                : 'text-neutral-500'
            }`}
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span className="text-[10px] leading-none whitespace-nowrap">More</span>
          </button>
        </nav>
      )}

      {/* Mobile Preview Drawer Modal */}
      {previewOpen && activeRestaurant && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-[2px] xl:hidden"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative w-full max-w-[360px] h-[84dvh] max-h-[680px] rounded-[34px] border-[6px] border-[#111315] bg-white overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 bg-[#111315] text-white flex items-center justify-between text-xs shrink-0">
              <span className="font-mono truncate">/r/{activeRestaurant.slug}</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-white"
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
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white text-[#111315] border border-neutral-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[92dvh] overflow-y-auto shadow-2xl">
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#111315]">Create restaurant hub</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-400 hover:text-[#111315]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRestaurant} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">
                  Unique public URL
                </label>
                <div className="flex items-center rounded-lg border border-neutral-200 bg-white focus-within:border-[#0F6E52] overflow-hidden">
                  <span className="px-2.5 py-2 bg-neutral-50 border-r border-neutral-200 text-xs font-mono text-neutral-500">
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
                  <label className="block text-sm font-medium text-neutral-700 mb-1.5">
                    Cuisine type
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={createForm.cuisineType}
                    onChange={(e) => setCreateForm((p) => ({ ...p, cuisineType: e.target.value }))}
                    placeholder="Bistro & Cafe"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1.5">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98200 12345"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">
                  Address (optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={createForm.address}
                  onChange={(e) => setCreateForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="214 Bandra West, Mumbai"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-neutral-600 pt-1">
                <input
                  type="checkbox"
                  checked={createForm.seedDemoMenu}
                  onChange={(e) => setCreateForm((p) => ({ ...p, seedDemoMenu: e.target.checked }))}
                  className="rounded border-neutral-300 mt-0.5 accent-[#0F6E52]"
                />
                <span>
                  Pre-populate with sample menu categories, dish photos, default hospitality links,
                  and 2 starter NFC/QR cards (recommended for quick setup).
                </span>
              </label>

              {createError && <p className="text-xs text-red-600 font-medium">{createError}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-semibold hover:bg-[#0B5640] disabled:opacity-60 cursor-pointer"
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
