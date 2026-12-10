import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  Copy,
  LayoutGrid,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getOwnerRestaurants,
  getWaiterAssignedRestaurants,
  subscribeDiningTables,
  subscribeDirectPayments,
  subscribeTableOrders,
  subscribeWaiterCalls,
  updateDiningTable,
  updateDirectPaymentStatus,
  updateTableOrder,
  updateWaiterCallStatus,
} from '../lib/firestoreService';
import { formatCurrency, normalizeCurrencySymbol } from '../lib/validation';
import type {
  DiningTable,
  DirectPayment,
  Restaurant,
  StaffAssignment,
  TableOrder,
  TableOrderStatus,
  TableServiceStatus,
  WaiterCall,
} from '../types';

type WaiterSection = 'board' | 'calls' | 'orders' | 'tables' | 'payments';

const TABLE_STATUS_META: Record<
  TableServiceStatus,
  { label: string; badge: string; cardBorder: string }
> = {
  available: {
    label: 'Available',
    badge: 'bg-emerald-50 text-[#0F6E52] border-emerald-200',
    cardBorder: 'border-neutral-200',
  },
  occupied: {
    label: 'Seated',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    cardBorder: 'border-blue-200',
  },
  needs_service: {
    label: 'Needs Service',
    badge: 'bg-red-600 text-white border-red-600',
    cardBorder: 'border-red-300',
  },
  reserved: {
    label: 'Reserved',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    cardBorder: 'border-amber-200',
  },
  cleaning: {
    label: 'Clearing',
    badge: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    cardBorder: 'border-neutral-200',
  },
};

const ORDER_STATUS_META: Record<
  TableOrderStatus,
  { label: string; badge: string; nextAction?: { status: TableOrderStatus; label: string } }
> = {
  pending: {
    label: 'New Order',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    nextAction: { status: 'preparing', label: 'Send to Kitchen' },
  },
  preparing: {
    label: 'Preparing',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    nextAction: { status: 'served', label: 'Mark Served' },
  },
  served: {
    label: 'Served',
    badge: 'bg-emerald-50 text-[#0F6E52] border-emerald-200',
    nextAction: { status: 'completed', label: 'Complete Table Ticket' },
  },
  completed: {
    label: 'Completed',
    badge: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  },
  canceled: {
    label: 'Canceled',
    badge: 'bg-red-50 text-red-700 border-red-200',
  },
};

function formatTimeAgo(date?: Date): string {
  if (!date) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString();
}

function playSoftServiceChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export function WaiterDashboardPage() {
  const { firebaseUser, profile, isAdmin, authReady, logout } = useAuth();
  const toast = useToast();

  const [section, setSection] = useState<WaiterSection>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [loadingVenues, setLoadingVenues] = useState(true);
  const [assignedVenues, setAssignedVenues] = useState<Restaurant[]>([]);
  const [ownedVenues, setOwnedVenues] = useState<Restaurant[]>([]);
  const [assignments, setAssignments] = useState<StaffAssignment[]>([]);
  const [activeId, setActiveId] = useState('');

  const [tables, setTables] = useState<DiningTable[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [tableOrders, setTableOrders] = useState<TableOrder[]>([]);
  const [directPayments, setDirectPayments] = useState<DirectPayment[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [editingNoteTable, setEditingNoteTable] = useState<DiningTable | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const prevPendingCallsRef = useRef<number | null>(null);
  const prevPendingOrdersRef = useRef<number | null>(null);

  const venues = useMemo(() => {
    const map = new Map<string, Restaurant>();
    assignedVenues.forEach((r) => map.set(r.id, r));
    ownedVenues.forEach((r) => {
      if (!map.has(r.id)) map.set(r.id, r);
    });
    return [...map.values()];
  }, [assignedVenues, ownedVenues]);

  const activeRestaurant = venues.find((r) => r.id === activeId) ?? null;
  const currency = normalizeCurrencySymbol(activeRestaurant?.currencySymbol);
  const isOwnerOfActive = Boolean(
    activeRestaurant && firebaseUser && activeRestaurant.ownerId === firebaseUser.uid
  );

  const loadVenues = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.email) return;
    setLoadingVenues(true);
    try {
      const [staffRes, ownerRes] = await Promise.all([
        getWaiterAssignedRestaurants({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: profile?.displayName || firebaseUser.displayName || firebaseUser.email,
        }).catch(() => ({ restaurants: [] as Restaurant[], assignments: [] as StaffAssignment[] })),
        getOwnerRestaurants(firebaseUser.uid).catch(() => [] as Restaurant[]),
      ]);

      setAssignedVenues(staffRes.restaurants);
      setAssignments(staffRes.assignments);
      setOwnedVenues(ownerRes);

      const mergedIds = [
        ...staffRes.restaurants.map((r) => r.id),
        ...ownerRes.map((r) => r.id),
      ];
      setActiveId((prev) => (prev && mergedIds.includes(prev) ? prev : mergedIds[0] || ''));
    } finally {
      setLoadingVenues(false);
    }
  }, [firebaseUser, profile?.displayName]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadVenues();
    }
  }, [authReady, firebaseUser, loadVenues]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !activeId) {
      setTables([]);
      setWaiterCalls([]);
      setTableOrders([]);
      setDirectPayments([]);
      prevPendingCallsRef.current = null;
      prevPendingOrdersRef.current = null;
      return;
    }

    const unsubTables = subscribeDiningTables(activeId, setTables);
    const unsubCalls = subscribeWaiterCalls(activeId, (calls) => {
      const pendingCount = calls.filter((c) => c.status === 'pending').length;
      if (
        soundEnabled &&
        prevPendingCallsRef.current !== null &&
        pendingCount > prevPendingCallsRef.current
      ) {
        playSoftServiceChime();
      }
      prevPendingCallsRef.current = pendingCount;
      setWaiterCalls(calls);
    });
    const unsubOrders = subscribeTableOrders(activeId, (orders) => {
      const pendingCount = orders.filter((o) => o.status === 'pending').length;
      if (
        soundEnabled &&
        prevPendingOrdersRef.current !== null &&
        pendingCount > prevPendingOrdersRef.current
      ) {
        playSoftServiceChime();
      }
      prevPendingOrdersRef.current = pendingCount;
      setTableOrders(orders);
    });
    const unsubPayments = subscribeDirectPayments(activeId, setDirectPayments);

    return () => {
      unsubTables();
      unsubCalls();
      unsubOrders();
      unsubPayments();
    };
  }, [authReady, firebaseUser, activeId, soundEnabled]);

  const q = searchQuery.trim().toLowerCase();

  const activeCalls = useMemo(
    () => waiterCalls.filter((c) => c.status !== 'resolved'),
    [waiterCalls]
  );
  const openOrders = useMemo(
    () => tableOrders.filter((o) => o.status !== 'completed' && o.status !== 'canceled'),
    [tableOrders]
  );
  const pendingPayments = useMemo(
    () => directPayments.filter((p) => p.status === 'submitted'),
    [directPayments]
  );
  const activeTables = useMemo(() => tables.filter((t) => t.isActive), [tables]);

  const filteredCalls = useMemo(() => {
    if (!q) return waiterCalls;
    return waiterCalls.filter((c) =>
      `${c.tableNumber} ${c.reason} ${c.note || ''}`.toLowerCase().includes(q)
    );
  }, [waiterCalls, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return tableOrders;
    return tableOrders.filter((o) =>
      `${o.tableNumber} ${o.guestName || ''} ${o.notes || ''} ${o.items
        .map((i) => i.name)
        .join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [tableOrders, q]);

  const filteredTables = useMemo(() => {
    if (!q) return activeTables;
    return activeTables.filter((t) =>
      `${t.tableNumber} ${t.label} ${t.zone || ''} ${t.notes || ''}`.toLowerCase().includes(q)
    );
  }, [activeTables, q]);

  const filteredPayments = useMemo(() => {
    if (!q) return directPayments;
    return directPayments.filter((p) =>
      `${p.tableNumber} ${p.referenceId || ''} ${p.note || ''} ${p.amount}`
        .toLowerCase()
        .includes(q)
    );
  }, [directPayments, q]);

  const pendingCallsCount = waiterCalls.filter((c) => c.status === 'pending').length;
  const needsServiceTablesCount = activeTables.filter((t) => t.status === 'needs_service').length;

  const handleCallStatus = async (callId: string, status: WaiterCall['status']) => {
    if (!activeRestaurant) return;
    setBusyId(callId);
    try {
      await updateWaiterCallStatus(activeRestaurant.id, callId, status);
      toast.success(status === 'acknowledged' ? 'Heading to table.' : 'Call resolved.');
    } catch {
      toast.error('Could not update waiter call.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    patch: Parameters<typeof updateTableOrder>[2]
  ) => {
    if (!activeRestaurant) return;
    setBusyId(orderId);
    try {
      await updateTableOrder(activeRestaurant.id, orderId, patch);
      toast.success('Order updated.');
    } catch {
      toast.error('Could not update order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTableStatusChange = async (table: DiningTable, nextStatus: TableServiceStatus) => {
    if (!activeRestaurant) return;
    setBusyId(table.id);
    try {
      await updateDiningTable(activeRestaurant.id, table.id, { status: nextStatus });
      toast.success(`${table.label} → ${TABLE_STATUS_META[nextStatus].label}`);
    } catch {
      toast.error('Could not update table status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveTableNote = async () => {
    if (!activeRestaurant || !editingNoteTable) return;
    setBusyId(editingNoteTable.id);
    try {
      await updateDiningTable(activeRestaurant.id, editingNoteTable.id, {
        notes: noteDraft.trim().slice(0, 200),
      });
      toast.success(`Updated note for ${editingNoteTable.label}.`);
      setEditingNoteTable(null);
    } catch {
      toast.error('Could not save table note.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePaymentAction = async (
    payment: DirectPayment,
    nextStatus: 'verified' | 'rejected'
  ) => {
    if (!activeRestaurant) return;
    setBusyId(payment.id);
    try {
      await updateDirectPaymentStatus(activeRestaurant.id, payment.id, nextStatus);
      if (nextStatus === 'verified' && payment.orderId) {
        await updateTableOrder(activeRestaurant.id, payment.orderId, {
          paymentStatus: 'paid',
          paymentRef: payment.referenceId || undefined,
        });
      }
      toast.success(
        nextStatus === 'verified'
          ? `Verified ${formatCurrency(payment.amount, currency)} for Table #${payment.tableNumber}.`
          : 'Payment marked rejected.'
      );
    } catch {
      toast.error('Could not verify payment.');
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center">
        <p className="text-sm text-neutral-500">Loading waiter console...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login?role=waiter" replace />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#111315] flex flex-col">
      {/* Compact Floor Service Top Bar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-[#111315] text-white border-b border-neutral-800 px-3 sm:px-6 flex items-center">
        <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 sm:gap-2 text-sm sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              <span className="w-6 h-6 rounded-md bg-[#0F6E52] text-white text-xs font-bold flex items-center justify-center shrink-0">
                V
              </span>
              <span className="hidden xs:inline sm:inline">VisionStack</span>
            </Link>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/35 text-[11px] font-semibold uppercase tracking-wider text-emerald-300 whitespace-nowrap shrink-0">
              Waiter Console
            </span>

            {venues.length > 0 && (
              <select
                value={activeId}
                onChange={(e) => setActiveId(e.target.value)}
                aria-label="Select assigned restaurant"
                className="min-h-[36px] px-2 sm:px-2.5 py-1 rounded-lg border border-neutral-700 bg-neutral-900 text-xs font-medium text-white focus:outline-none focus:border-[#0F6E52] max-w-[132px] sm:max-w-[200px] truncate"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                soundEnabled
                  ? 'border-neutral-700 bg-neutral-900 text-white'
                  : 'border-neutral-800 bg-transparent text-neutral-400'
              }`}
              title={soundEnabled ? 'Mute floor alerts' : 'Enable alert chime'}
              aria-label={soundEnabled ? 'Mute floor alerts' : 'Enable alert chime'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">{soundEnabled ? 'Chime On' : 'Muted'}</span>
            </button>

            {(ownedVenues.length > 0 || isAdmin) && (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1 min-h-[36px] px-2 sm:px-3 rounded-lg border border-neutral-700 bg-neutral-900 text-xs font-semibold text-emerald-300 hover:bg-neutral-800 whitespace-nowrap shrink-0"
              >
                <span>Owner</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            )}

            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center justify-center gap-1 min-h-[36px] min-w-[36px] px-2 sm:px-3 rounded-lg border border-neutral-700 bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800 whitespace-nowrap shrink-0"
                title="Super Admin Console"
                aria-label="Super Admin Console"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Super Admin</span>
              </Link>
            )}

            <div className="hidden lg:flex items-center gap-2 pl-2 ml-1 border-l border-neutral-800 text-right">
              <div className="leading-tight">
                <p className="text-xs font-semibold text-white truncate max-w-[140px]">
                  {assignments.find((a) => a.restaurantId === activeId)?.staffName ||
                    profile?.displayName ||
                    firebaseUser.displayName ||
                    'Waiter'}
                </p>
                <p className="text-[11px] text-neutral-400 truncate max-w-[160px]">
                  {isOwnerOfActive ? 'Owner in Waiter Mode' : 'Floor Staff'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 shrink-0 cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 sm:py-6 md:pb-8 space-y-5 sm:space-y-6">
        {loadingVenues ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
            <div className="h-24 rounded-xl bg-neutral-200" />
            <div className="h-24 rounded-xl bg-neutral-200" />
            <div className="h-24 rounded-xl bg-neutral-200" />
            <div className="h-24 rounded-xl bg-neutral-200" />
          </div>
        ) : !activeRestaurant ? (
          <div className="max-w-lg mx-auto mt-10 bg-white border border-neutral-200 rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#0F6E52] flex items-center justify-center mx-auto mb-4">
              <BellRing className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#111315]">
              Waiting for floor shift access
            </h1>
            <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
              You are signed in as{' '}
              <span className="font-mono font-semibold text-[#111315]">
                {firebaseUser.email}
              </span>
              . Ask your restaurant owner to add this exact Google email under{' '}
              <strong>Settings → Waiters &amp; Floor Staff</strong>.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  if (!firebaseUser.email) return;
                  await navigator.clipboard.writeText(firebaseUser.email).catch(() => undefined);
                  setCopiedEmail(true);
                  window.setTimeout(() => setCopiedEmail(false), 1800);
                  toast.success('Copied your email.');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 cursor-pointer"
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5 text-[#0F6E52]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedEmail ? 'Email Copied' : 'Copy My Email'}</span>
              </button>

              <button
                type="button"
                onClick={() => void loadVenues()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Assignments</span>
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-neutral-200 text-xs text-neutral-500">
              Are you the restaurant owner setting up a new venue?{' '}
              <Link to="/dashboard" className="text-[#0F6E52] font-semibold hover:underline">
                Open Owner Setup
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Live Floor Strip */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0F6E52]">
                  Live Service Shift · {activeRestaurant.name}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-[#111315]">
                  Table Service &amp; Floor Dispatch
                </h1>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter table #, dish, UTR..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-neutral-200 bg-white text-[#111315] placeholder:text-neutral-400 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>
            </div>

            {/* 4 Touch-Friendly Floor KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setSection('calls')}
                className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                  pendingCallsCount > 0
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white text-[#111315] border-neutral-200 hover:border-neutral-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium opacity-85">
                  <span>Waiter Calls</span>
                  <BellRing className="w-4 h-4" />
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1.5">
                  {activeCalls.length}
                </p>
                <p className="text-[11px] opacity-80 mt-0.5">{pendingCallsCount} waiting now</p>
              </button>

              <button
                type="button"
                onClick={() => setSection('orders')}
                className="text-left rounded-xl p-4 border border-neutral-200 bg-white hover:border-neutral-300 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>Active Table Orders</span>
                  <ChefHat className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#111315] mt-1.5">
                  {openOrders.length}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {tableOrders.filter((o) => o.status === 'pending').length} new ·{' '}
                  {tableOrders.filter((o) => o.status === 'preparing').length} in kitchen
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSection('tables')}
                className="text-left rounded-xl p-4 border border-neutral-200 bg-white hover:border-neutral-300 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                  <span>Active Floor Tables</span>
                  <Users className="w-4 h-4 text-[#0F6E52]" />
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#111315] mt-1.5">
                  {
                    activeTables.filter(
                      (t) => t.status === 'occupied' || t.status === 'needs_service'
                    ).length
                  }
                  <span className="text-sm font-normal text-neutral-400">
                    /{activeTables.length}
                  </span>
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  {needsServiceTablesCount > 0
                    ? `${needsServiceTablesCount} flagged needs service`
                    : `${activeTables.filter((t) => t.status === 'available').length} ready to seat`}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSection('payments')}
                className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                  pendingPayments.length > 0
                    ? 'bg-[#111315] text-white border-[#111315]'
                    : 'bg-white text-[#111315] border-neutral-200 hover:border-neutral-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium opacity-85">
                  <span>Verify Table Payments</span>
                  <Wallet className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1.5">
                  {pendingPayments.length}
                </p>
                <p className="text-[11px] opacity-75 mt-0.5">Submitted via app / UPI</p>
              </button>
            </div>

            {/* Desktop & Tablet Mode Tabs */}
            <div className="hidden md:inline-flex items-center p-1 rounded-xl border border-neutral-200 bg-white overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'board', label: 'Live Floor Board', icon: Sparkles },
                  { id: 'calls', label: `Waiter Calls (${activeCalls.length})`, icon: BellRing },
                  { id: 'orders', label: `Table Orders (${openOrders.length})`, icon: ClipboardList },
                  { id: 'tables', label: `Tables (${activeTables.length})`, icon: LayoutGrid },
                  { id: 'payments', label: `Payments (${pendingPayments.length})`, icon: Wallet },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSection(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      section === tab.id
                        ? 'bg-[#111315] text-white'
                        : 'text-neutral-600 hover:text-[#111315]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Dispatch Content */}
            {section === 'board' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Calls + Payments */}
                <div className="lg:col-span-5 space-y-5">
                  {/* Urgent Waiter Calls */}
                  <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BellRing className="w-4 h-4 text-amber-600" />
                        <h2 className="text-base font-semibold text-[#111315]">
                          Waiter Calls ({activeCalls.length})
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('calls')}
                        className="text-xs font-medium text-[#0F6E52] hover:underline cursor-pointer"
                      >
                        History
                      </button>
                    </div>

                    {activeCalls.length === 0 ? (
                      <div className="p-6 text-center text-xs text-neutral-500">
                        All tables attended. New calls ring here live.
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {activeCalls.map((call) => (
                          <div
                            key={call.id}
                            className={`p-4 space-y-2.5 ${
                              call.status === 'pending' ? 'bg-amber-50/70' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                                    Table #{call.tableNumber}
                                  </span>
                                  <span className="text-xs font-semibold text-[#111315]">
                                    {call.reason}
                                  </span>
                                </div>
                                {call.note && (
                                  <p className="text-xs text-neutral-600 mt-1">{call.note}</p>
                                )}
                              </div>
                              <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1 shrink-0">
                                <Clock className="w-3 h-3" />
                                {formatTimeAgo(call.createdAt)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {call.status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={busyId === call.id}
                                  onClick={() => void handleCallStatus(call.id, 'acknowledged')}
                                  className="flex-1 min-h-[44px] sm:min-h-0 py-2 px-3 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 cursor-pointer"
                                >
                                  On My Way
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyId === call.id}
                                onClick={() => void handleCallStatus(call.id, 'resolved')}
                                className="flex-1 min-h-[44px] sm:min-h-0 py-2 px-3 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Mark Resolved</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Pending Guest Payments */}
                  <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-[#0F6E52]" />
                        <h2 className="text-base font-semibold text-[#111315]">
                          Payments to Confirm ({pendingPayments.length})
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('payments')}
                        className="text-xs font-medium text-[#0F6E52] hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>

                    {pendingPayments.length === 0 ? (
                      <div className="p-6 text-center text-xs text-neutral-500">
                        No unverified app payments right now.
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {pendingPayments.map((payment) => (
                          <div key={payment.id} className="p-4 space-y-2.5 bg-amber-50/40">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold font-mono tabular-nums text-[#111315]">
                                  {formatCurrency(payment.amount, currency)} · Table #
                                  {payment.tableNumber}
                                </p>
                                <p className="text-[11px] text-neutral-600">
                                  {payment.method.replace('_', ' ').toUpperCase()}
                                  {payment.referenceId ? ` · UTR ${payment.referenceId}` : ''} ·{' '}
                                  {formatTimeAgo(payment.createdAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === payment.id}
                                onClick={() => void handlePaymentAction(payment, 'verified')}
                                className="flex-1 min-h-[44px] sm:min-h-0 py-2 px-3 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Verify Received</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === payment.id}
                                onClick={() => void handlePaymentAction(payment, 'rejected')}
                                className="min-h-[44px] sm:min-h-0 py-2 px-3.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Right Column: Active Kitchen/Serving Queue + Floor Tables */}
                <div className="lg:col-span-7 space-y-5">
                  <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ClipboardList className="w-4 h-4 text-[#0F6E52]" />
                        <h2 className="text-base font-semibold text-[#111315]">
                          Serving Queue ({openOrders.length})
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('orders')}
                        className="text-xs font-medium text-[#0F6E52] hover:underline cursor-pointer"
                      >
                        All orders
                      </button>
                    </div>

                    {openOrders.length === 0 ? (
                      <div className="p-6 text-center text-xs text-neutral-500">
                        No open table orders right now.
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {openOrders.map((order) => {
                          const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                          return (
                            <div key={order.id} className="p-4 space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center flex-wrap gap-2">
                                    <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                                      Table #{order.tableNumber}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badge}`}
                                    >
                                      {meta.label}
                                    </span>
                                    {order.guestName && (
                                      <span className="text-xs text-neutral-500">
                                        · {order.guestName}
                                      </span>
                                    )}
                                  </div>
                                  <ul className="mt-2 space-y-1 text-xs text-[#111315]">
                                    {order.items.map((item, idx) => (
                                      <li key={`${item.itemId}-${idx}`} className="font-medium">
                                        <span className="font-mono text-[#0F6E52]">
                                          {item.quantity}×
                                        </span>{' '}
                                        {item.name}
                                      </li>
                                    ))}
                                  </ul>
                                  {order.notes && (
                                    <p className="mt-1.5 text-xs text-amber-700 font-medium">
                                      Note: {order.notes}
                                    </p>
                                  )}
                                </div>

                                <div className="text-right shrink-0">
                                  <p className="text-sm font-bold font-mono tabular-nums text-[#111315]">
                                    {formatCurrency(order.totalAmount, currency)}
                                  </p>
                                  <p className="text-[11px] text-neutral-500">
                                    {order.paymentStatus === 'paid'
                                      ? 'Paid'
                                      : order.paymentStatus === 'payment_sent'
                                      ? 'Payment sent'
                                      : 'Unpaid'}
                                  </p>
                                  <p className="text-[11px] text-neutral-400 mt-0.5">
                                    {formatTimeAgo(order.createdAt)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {meta.nextAction && (
                                  <button
                                    type="button"
                                    disabled={busyId === order.id}
                                    onClick={() =>
                                      void handleOrderUpdate(order.id, {
                                        status: meta.nextAction!.status,
                                      })
                                    }
                                    className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg bg-[#111315] text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                                  >
                                    {meta.nextAction.label}
                                  </button>
                                )}
                                {order.paymentStatus !== 'paid' && (
                                  <button
                                    type="button"
                                    disabled={busyId === order.id}
                                    onClick={() =>
                                      void handleOrderUpdate(order.id, { paymentStatus: 'paid' })
                                    }
                                    className="min-h-[44px] sm:min-h-0 px-3 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Mark Paid</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Quick Floor Status Tiles */}
                  <section className="bg-white border border-neutral-200 rounded-xl p-5">
                    <div className="flex items-center justify-between mb-3.5">
                      <div className="flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4 text-[#0F6E52]" />
                        <h2 className="text-base font-semibold text-[#111315]">
                          Floor Tables ({activeTables.length})
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('tables')}
                        className="text-xs font-medium text-[#0F6E52] hover:underline cursor-pointer"
                      >
                        Manage floor status
                      </button>
                    </div>

                    {activeTables.length === 0 ? (
                      <p className="text-xs text-neutral-500">
                        No active dining tables configured by the owner yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {activeTables.map((tbl) => {
                          const meta = TABLE_STATUS_META[tbl.status];
                          const hasAlert = activeCalls.some(
                            (c) => c.tableNumber === tbl.tableNumber
                          );
                          return (
                            <div
                              key={tbl.id}
                              className={`rounded-xl border p-3 bg-neutral-50 ${meta.cardBorder}`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-semibold text-xs text-[#111315] truncate">
                                  #{tbl.tableNumber} · {tbl.label}
                                </span>
                                {hasAlert && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-red-600 shrink-0"
                                    title="Active waiter call"
                                  />
                                )}
                              </div>
                              <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                {tbl.zone || 'Main Floor'} · {tbl.seats} seats
                              </p>
                              <select
                                value={tbl.status}
                                disabled={busyId === tbl.id}
                                onChange={(e) =>
                                  void handleTableStatusChange(
                                    tbl,
                                    e.target.value as TableServiceStatus
                                  )
                                }
                                aria-label={`Status for ${tbl.label}`}
                                className="mt-2.5 w-full px-2 py-1.5 rounded-lg border border-neutral-200 bg-white text-[11px] font-medium text-[#111315] focus:outline-none focus:border-[#0F6E52] cursor-pointer"
                              >
                                <option value="available">Available</option>
                                <option value="occupied">Seated</option>
                                <option value="needs_service">Needs Service</option>
                                <option value="reserved">Reserved</option>
                                <option value="cleaning">Clearing</option>
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* Dedicated Waiter Calls Feed */}
            {section === 'calls' && (
              <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-600" />
                  <h2 className="text-base font-semibold text-[#111315]">
                    All Waiter Calls ({filteredCalls.length})
                  </h2>
                </div>
                {filteredCalls.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500">
                    No waiter calls recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {filteredCalls.map((call) => (
                      <div
                        key={call.id}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          call.status === 'pending' ? 'bg-amber-50/70' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                              Table #{call.tableNumber}
                            </span>
                            <span className="text-sm font-semibold text-[#111315]">
                              {call.reason}
                            </span>
                            <span className="text-[11px] text-neutral-500">
                              · {formatTimeAgo(call.createdAt)}
                            </span>
                          </div>
                          {call.note && (
                            <p className="text-xs text-neutral-600 mt-1">Note: {call.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {call.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busyId === call.id}
                              onClick={() => void handleCallStatus(call.id, 'acknowledged')}
                              className="px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 cursor-pointer"
                            >
                              On My Way
                            </button>
                          )}
                          {call.status !== 'resolved' ? (
                            <button
                              type="button"
                              disabled={busyId === call.id}
                              onClick={() => void handleCallStatus(call.id, 'resolved')}
                              className="px-3.5 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Mark Resolved</span>
                            </button>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-[#0F6E52]">
                              Resolved
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Dedicated Table Orders Queue */}
            {section === 'orders' && (
              <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#0F6E52]" />
                  <h2 className="text-base font-semibold text-[#111315]">
                    Table Orders ({filteredOrders.length})
                  </h2>
                </div>
                {filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500">
                    No orders match your filter.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {filteredOrders.map((order) => {
                      const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                      return (
                        <div key={order.id} className="p-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                                  Table #{order.tableNumber}
                                </span>
                                {order.guestName && (
                                  <span className="text-xs font-medium text-neutral-600">
                                    · {order.guestName}
                                  </span>
                                )}
                                <span className="text-[11px] text-neutral-400">
                                  · {formatTimeAgo(order.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs text-[#111315] font-medium mt-1.5">
                                {order.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
                              </p>
                              {order.notes && (
                                <p className="text-xs text-amber-700 mt-1 font-medium">
                                  Kitchen note: {order.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right">
                                <p className="text-sm font-bold font-mono tabular-nums text-[#111315]">
                                  {formatCurrency(order.totalAmount, currency)}
                                </p>
                                <p className="text-[11px] text-neutral-500">
                                  {order.paymentStatus === 'paid'
                                    ? 'Paid'
                                    : order.paymentStatus === 'payment_sent'
                                    ? 'Payment sent'
                                    : 'Unpaid'}
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(
                                ['pending', 'preparing', 'served', 'completed', 'canceled'] as const
                              ).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={
                                    busyId === order.id ||
                                    order.status === st ||
                                    order.status === 'canceled'
                                  }
                                  onClick={() => void handleOrderUpdate(order.id, { status: st })}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                                    order.status === st
                                      ? 'bg-[#111315] text-white border-[#111315]'
                                      : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                                  }`}
                                >
                                  {ORDER_STATUS_META[st].label}
                                </button>
                              ))}
                            </div>

                            {order.paymentStatus !== 'paid' && order.status !== 'canceled' && (
                              <button
                                type="button"
                                disabled={busyId === order.id}
                                onClick={() =>
                                  void handleOrderUpdate(order.id, { paymentStatus: 'paid' })
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#0F6E52] text-white text-[11px] font-semibold hover:bg-[#0B5640] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Paid</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Dedicated Floor Tables View */}
            {section === 'tables' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTables.length === 0 ? (
                  <div className="col-span-full bg-white border border-neutral-200 rounded-xl p-8 text-center text-xs text-neutral-500">
                    No active tables match your search.
                  </div>
                ) : (
                  filteredTables.map((tbl) => {
                    const meta = TABLE_STATUS_META[tbl.status];
                    const tableCalls = activeCalls.filter(
                      (c) => c.tableNumber === tbl.tableNumber
                    ).length;
                    const tableOpenOrders = openOrders.filter(
                      (o) => o.tableNumber === tbl.tableNumber
                    ).length;

                    return (
                      <div
                        key={tbl.id}
                        className={`bg-white border rounded-xl p-4 space-y-3 ${meta.cardBorder}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                                #{tbl.tableNumber}
                              </span>
                              <h3 className="font-semibold text-[#111315]">{tbl.label}</h3>
                            </div>
                            <p className="text-xs text-neutral-500 mt-1">
                              {tbl.zone || 'Main Floor'} · {tbl.seats} seats
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {(tableCalls > 0 || tableOpenOrders > 0) && (
                          <div className="flex items-center gap-2 text-[11px] font-semibold">
                            {tableCalls > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200">
                                {tableCalls} active call{tableCalls > 1 ? 's' : ''}
                              </span>
                            )}
                            {tableOpenOrders > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0F6E52] border border-emerald-200">
                                {tableOpenOrders} open order{tableOpenOrders > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                        )}

                        {tbl.notes && (
                          <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2">
                            {tbl.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {(
                            [
                              'available',
                              'occupied',
                              'needs_service',
                              'cleaning',
                              'reserved',
                            ] as const
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={busyId === tbl.id || tbl.status === st}
                              onClick={() => void handleTableStatusChange(tbl, st)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                                tbl.status === st
                                  ? 'bg-[#111315] text-white border-[#111315]'
                                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                              }`}
                            >
                              {TABLE_STATUS_META[st].label}
                            </button>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-neutral-100 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteTable(tbl);
                              setNoteDraft(tbl.notes || '');
                            }}
                            className="text-xs font-medium text-neutral-500 hover:text-[#111315] underline cursor-pointer"
                          >
                            {tbl.notes ? 'Edit floor note' : 'Add floor note'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Dedicated Payments Verification View */}
            {section === 'payments' && (
              <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-neutral-200 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#0F6E52]" />
                  <h2 className="text-base font-semibold text-[#111315]">
                    Guest App &amp; UPI Payments ({filteredPayments.length})
                  </h2>
                </div>
                {filteredPayments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500">
                    No guest payment submissions yet.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {filteredPayments.map((payment) => (
                      <div
                        key={payment.id}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          payment.status === 'submitted' ? 'bg-amber-50/40' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="text-sm font-bold font-mono tabular-nums text-[#111315]">
                              {formatCurrency(payment.amount, currency)}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#111315] text-white text-xs font-mono font-semibold">
                              Table #{payment.tableNumber}
                            </span>
                            <span className="text-xs text-neutral-500 uppercase">
                              · {payment.method.replace('_', ' ')}
                            </span>
                            <span className="text-[11px] text-neutral-400">
                              · {formatTimeAgo(payment.createdAt)}
                            </span>
                          </div>
                          {(payment.referenceId || payment.note) && (
                            <p className="text-xs text-neutral-600 mt-1">
                              {payment.referenceId ? `UTR/Ref: ${payment.referenceId}` : ''}
                              {payment.referenceId && payment.note ? ' · ' : ''}
                              {payment.note || ''}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {payment.status === 'submitted' ? (
                            <>
                              <button
                                type="button"
                                disabled={busyId === payment.id}
                                onClick={() => void handlePaymentAction(payment, 'verified')}
                                className="px-3.5 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Verify Received</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === payment.id}
                                onClick={() => void handlePaymentAction(payment, 'rejected')}
                                className="px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                payment.status === 'verified'
                                  ? 'bg-emerald-50 text-[#0F6E52] border-emerald-200'
                                  : 'bg-red-50 text-red-700 border-red-200'
                              }`}
                            >
                              {payment.status === 'verified' ? 'Verified' : 'Rejected'}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Floor Navigation Bar */}
      {activeRestaurant && (
        <nav
          aria-label="Floor navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200 px-1.5 pt-1.5 pb-safe grid grid-cols-5 gap-1"
        >
          {(
            [
              { id: 'board', label: 'Board', icon: Sparkles, count: 0 },
              { id: 'calls', label: 'Calls', icon: BellRing, count: activeCalls.length },
              { id: 'orders', label: 'Orders', icon: ClipboardList, count: openOrders.length },
              { id: 'tables', label: 'Tables', icon: LayoutGrid, count: 0 },
              { id: 'payments', label: 'Pay', icon: Wallet, count: pendingPayments.length },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#0F6E52] bg-emerald-50/80 font-semibold' : 'text-neutral-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none tabular-nums">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Edit Table Floor Note Modal */}
      {editingNoteTable && (
        <div
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setEditingNoteTable(null)}
        >
          <div
            className="bg-white border border-neutral-200 rounded-t-3xl sm:rounded-2xl max-w-sm w-full p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111315]">
                Note for {editingNoteTable.label}
              </h3>
              <button
                type="button"
                onClick={() => setEditingNoteTable(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-400 hover:text-[#111315]"
                aria-label="Close note dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              maxLength={200}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. Birthday party, high chair needed, allergy alert..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white text-[#111315] focus:outline-none focus:border-[#0F6E52]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNoteTable(null)}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === editingNoteTable.id}
                onClick={() => void handleSaveTableNote()}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
