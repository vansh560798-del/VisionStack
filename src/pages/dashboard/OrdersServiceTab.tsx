import { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  DirectPayment,
  Restaurant,
  TableOrder,
  TableOrderStatus,
  WaiterCall,
} from '../../types';
import {
  deleteWaiterCall,
  updateDirectPaymentStatus,
  updateTableOrder,
  updateWaiterCallStatus,
} from '../../lib/firestoreService';
import { formatCurrency, normalizeCurrencySymbol } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';

interface OrdersServiceTabProps {
  restaurant: Restaurant;
  waiterCalls: WaiterCall[];
  tableOrders: TableOrder[];
  directPayments: DirectPayment[];
}

type ServiceFilter = 'all' | 'calls' | 'orders' | 'payments';

const ORDER_STATUS_META: Record<
  TableOrderStatus,
  { label: string; styleClass: string }
> = {
  pending: { label: 'New Order', styleClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  preparing: { label: 'Preparing', styleClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  served: { label: 'Served', styleClass: 'bg-emerald-50 text-[#0F6E52] border-emerald-200' },
  completed: { label: 'Completed', styleClass: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  canceled: { label: 'Canceled', styleClass: 'bg-red-50 text-red-700 border-red-200' },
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

export function OrdersServiceTab({
  restaurant,
  waiterCalls,
  tableOrders,
  directPayments,
}: OrdersServiceTabProps) {
  const toast = useToast();
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);

  const [sectionFilter, setSectionFilter] = useState<ServiceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();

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

  const filteredPayments = useMemo(() => {
    if (!q) return directPayments;
    return directPayments.filter((p) =>
      `${p.tableNumber} ${p.referenceId || ''} ${p.note || ''} ${p.amount}`
        .toLowerCase()
        .includes(q)
    );
  }, [directPayments, q]);

  const activeCallsCount = useMemo(
    () => waiterCalls.filter((c) => c.status !== 'resolved').length,
    [waiterCalls]
  );

  const openOrdersCount = useMemo(
    () =>
      tableOrders.filter((o) => o.status !== 'completed' && o.status !== 'canceled').length,
    [tableOrders]
  );

  const pendingPaymentsCount = useMemo(
    () => directPayments.filter((p) => p.status === 'submitted').length,
    [directPayments]
  );

  const verifiedPaymentsTotal = useMemo(
    () =>
      directPayments
        .filter((p) => p.status === 'verified')
        .reduce((sum, p) => sum + p.amount, 0),
    [directPayments]
  );

  const handleCallStatus = async (callId: string, status: WaiterCall['status']) => {
    setBusyId(callId);
    try {
      await updateWaiterCallStatus(restaurant.id, callId, status);
      toast.success(
        status === 'acknowledged'
          ? 'Waiter call acknowledged.'
          : 'Waiter request marked resolved.'
      );
    } catch {
      toast.error('Could not update waiter call.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCall = async (callId: string) => {
    setBusyId(callId);
    try {
      await deleteWaiterCall(restaurant.id, callId);
    } catch {
      toast.error('Could not remove call entry.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    patch: Parameters<typeof updateTableOrder>[2]
  ) => {
    setBusyId(orderId);
    try {
      await updateTableOrder(restaurant.id, orderId, patch);
      toast.success('Order updated.');
    } catch {
      toast.error('Could not update order.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePaymentAction = async (
    payment: DirectPayment,
    nextStatus: 'verified' | 'rejected'
  ) => {
    setBusyId(payment.id);
    try {
      await updateDirectPaymentStatus(restaurant.id, payment.id, nextStatus);
      if (nextStatus === 'verified' && payment.orderId) {
        await updateTableOrder(restaurant.id, payment.orderId, {
          paymentStatus: 'paid',
          paymentRef: payment.referenceId || undefined,
        });
      }
      toast.success(
        nextStatus === 'verified'
          ? `Verified ${formatCurrency(payment.amount, currency)} from Table #${payment.tableNumber}.`
          : 'Payment marked rejected.'
      );
    } catch {
      toast.error('Could not update payment status.');
    } finally {
      setBusyId(null);
    }
  };

  const showCalls = sectionFilter === 'all' || sectionFilter === 'calls';
  const showOrders = sectionFilter === 'all' || sectionFilter === 'orders';
  const showPayments = sectionFilter === 'all' || sectionFilter === 'payments';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial italic text-3xl font-semibold tracking-tight text-[#29251d]">
          Live Orders &amp; Waiter Service
        </h1>
        <p className="text-sm text-[#5c4f3d] mt-1">
          Real-time waiter requests, in-app dish orders, and direct guest payments for{' '}
          {restaurant.name}.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Waiter Calls</span>
            <BellRing className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#29251d] mt-2">
            {activeCallsCount}
          </p>
          <p className="text-[11px] text-[#6c5e4a] mt-1">Pending / Acknowledged</p>
        </div>

        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Open Kitchen Orders</span>
            <ClipboardList className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#29251d] mt-2">
            {openOrdersCount}
          </p>
          <p className="text-[11px] text-[#6c5e4a] mt-1">
            {tableOrders.length} total recorded
          </p>
        </div>

        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Payments to Verify</span>
            <Clock className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#29251d] mt-2">
            {pendingPaymentsCount}
          </p>
          <p className="text-[11px] text-[#6c5e4a] mt-1">Submitted by guests</p>
        </div>

        <div className="bg-[#29251d] text-[#eee2ca] border border-[#3d3123] rounded-2xl p-4">
          <div className="flex items-center justify-between text-[#c5b79e] text-xs font-medium">
            <span>Verified App Payments</span>
            <Wallet className="w-4 h-4 text-[#c3a47b]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#eadfc7] mt-2">
            {formatCurrency(verifiedPaymentsTotal, currency)}
          </p>
          <p className="text-[11px] text-[#c5b79e] mt-1">Confirmed in dashboard</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl border border-[#3d3123]/15 bg-[#faf4e8] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All Live' },
              { id: 'calls', label: `Waiter Calls (${activeCallsCount})` },
              { id: 'orders', label: `Orders (${openOrdersCount})` },
              { id: 'payments', label: `Payments (${pendingPaymentsCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                sectionFilter === tab.id
                  ? 'bg-[#29251d] text-[#eadfc7]'
                  : 'text-[#5c4f3d] hover:text-[#29251d]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#6c5e4a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter table, dish, UTR..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#3d3123]/18 bg-[#faf4e8] text-[#29251d] placeholder:text-[#8c7d65] focus:outline-none focus:border-[#5f684f]"
          />
        </div>
      </div>

      {/* Waiter Calls Section */}
      {showCalls && (
        <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#3d3123]/12 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#a96346]" />
              <h2 className="font-editorial italic text-lg font-semibold text-[#29251d]">
                Waiter Call Requests ({filteredCalls.length})
              </h2>
            </div>
          </div>

          {filteredCalls.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6c5e4a]">
              No waiter calls yet. Guests can tap &ldquo;Call Waiter&rdquo; from your menu or hub.
            </div>
          ) : (
            <div className="divide-y divide-[#3d3123]/10">
              {filteredCalls.map((call) => {
                const isPending = call.status === 'pending';
                const isAcked = call.status === 'acknowledged';
                return (
                  <div
                    key={call.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isPending ? 'bg-[#a96346]/10' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-sm font-semibold text-[#29251d]">
                          Table #{call.tableNumber}
                        </span>
                        <span className="text-xs text-[#5c4f3d]">· {call.reason}</span>
                        <span className="text-[11px] text-[#7c6d56]">
                          · {formatTimeAgo(call.createdAt)}
                        </span>
                      </div>
                      {call.note && (
                        <p className="text-xs text-[#5c4f3d]">Note: {call.note}</p>
                      )}
                      <p className="text-[11px] font-medium text-[#6c5e4a]">
                        Status:{' '}
                        <span
                          className={
                            isPending
                              ? 'text-[#a96346] font-semibold'
                              : isAcked
                              ? 'text-[#735c38] font-semibold'
                              : 'text-[#5f684f] font-semibold'
                          }
                        >
                          {call.status === 'pending'
                            ? 'Needs attention'
                            : call.status === 'acknowledged'
                            ? 'Staff on the way'
                            : 'Resolved'}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {call.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleCallStatus(call.id, 'acknowledged')}
                          className="px-3 py-1.5 rounded-lg border border-[#3d3123]/20 bg-[#eadfc7] text-xs font-medium text-[#29251d] hover:bg-[#dfcfa9] disabled:opacity-50 cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      )}
                      {call.status !== 'resolved' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleCallStatus(call.id, 'resolved')}
                          className="px-3 py-1.5 rounded-lg bg-[#5f684f] text-[#f5eedc] text-xs font-medium hover:bg-[#4c543e] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                      )}
                      {call.status === 'resolved' && (
                        <button
                          type="button"
                          disabled={busyId === call.id}
                          onClick={() => void handleDeleteCall(call.id)}
                          className="p-1.5 rounded-lg text-[#7c6d56] hover:text-[#a96346] hover:bg-[#a96346]/10 cursor-pointer"
                          aria-label="Delete resolved waiter call"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Table Orders Section */}
      {showOrders && (
        <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#3d3123]/12 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#5f684f]" />
              <h2 className="font-editorial italic text-lg font-semibold text-[#29251d]">
                In-App Table Orders ({filteredOrders.length})
              </h2>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6c5e4a]">
              No dish orders placed yet. Orders sent by guests from the menu will appear here live.
            </div>
          ) : (
            <div className="divide-y divide-[#3d3123]/10">
              {filteredOrders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.pending;
                return (
                  <div key={order.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-sm font-semibold text-[#29251d]">
                            Table #{order.tableNumber}
                          </span>
                          {order.guestName && (
                            <span className="text-xs text-[#5c4f3d]">· {order.guestName}</span>
                          )}
                          <span className="text-[11px] text-[#7c6d56]">
                            · {formatTimeAgo(order.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#43392b] mt-1">
                          {order.items
                            .map((item) => `${item.quantity}× ${item.name}`)
                            .join(' · ')}
                        </p>
                        {order.notes && (
                          <p className="text-xs text-[#a96346] mt-1 font-medium">
                            Kitchen note: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 sm:text-right shrink-0">
                        <div>
                          <p className="text-sm font-bold font-mono tabular-nums text-[#29251d]">
                            {formatCurrency(order.totalAmount, currency)}
                          </p>
                          <p className="text-[11px] text-[#6c5e4a]">
                            {order.paymentStatus === 'paid'
                              ? 'Paid'
                              : order.paymentStatus === 'payment_sent'
                              ? 'Payment sent'
                              : 'Pay later'}
                            {order.paymentRef ? ` · ${order.paymentRef}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${statusMeta.styleClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          ['pending', 'preparing', 'served', 'completed', 'canceled'] as const
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyId === order.id || order.status === st}
                            onClick={() => void handleOrderUpdate(order.id, { status: st })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:cursor-default ${
                              order.status === st
                                ? 'bg-[#29251d] text-[#eadfc7] border-[#29251d]'
                                : 'border-[#3d3123]/18 text-[#5c4f3d] hover:bg-[#eadfc7]/50'
                            }`}
                          >
                            {ORDER_STATUS_META[st].label}
                          </button>
                        ))}
                      </div>

                      {order.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() =>
                            void handleOrderUpdate(order.id, { paymentStatus: 'paid' })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#5f684f] text-[#f5eedc] text-[11px] font-medium hover:bg-[#4c543e] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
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

      {/* Direct In-App Payments Section */}
      {showPayments && (
        <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#3d3123]/12 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#5f684f]" />
              <h2 className="font-editorial italic text-lg font-semibold text-[#29251d]">
                Direct In-App Payments ({filteredPayments.length})
              </h2>
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6c5e4a]">
              No direct payments submitted yet. Guests can send any bill amount directly in the app.
            </div>
          ) : (
            <div className="divide-y divide-[#3d3123]/10">
              {filteredPayments.map((payment) => (
                <div
                  key={payment.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    payment.status === 'submitted' ? 'bg-[#b7976c]/14' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm font-bold font-mono tabular-nums text-[#29251d]">
                        {formatCurrency(payment.amount, currency)}
                      </span>
                      <span className="text-xs font-medium text-[#29251d]">
                        · Table #{payment.tableNumber}
                      </span>
                      <span className="text-xs text-[#6c5e4a] uppercase">
                        · {payment.method.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-[#7c6d56]">
                        · {formatTimeAgo(payment.createdAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#5c4f3d]">
                      {payment.referenceId && (
                        <span className="font-mono">UTR/Ref: {payment.referenceId}</span>
                      )}
                      {payment.orderId && (
                        <span className="font-mono text-[#6c5e4a]">
                          Order #{payment.orderId.slice(0, 8)}
                        </span>
                      )}
                      {payment.note && <span>{payment.note}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {payment.status === 'submitted' ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void handlePaymentAction(payment, 'verified')}
                          className="px-3 py-1.5 rounded-lg bg-[#5f684f] text-[#f5eedc] text-xs font-medium hover:bg-[#4c543e] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Verify Payment</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => void handlePaymentAction(payment, 'rejected')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#3d3123]/20 bg-[#eadfc7]/60 text-xs font-medium text-[#29251d] hover:bg-[#eadfc7] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                          payment.status === 'verified'
                            ? 'bg-[#5f684f]/12 text-[#3f4634] border-[#5f684f]/30'
                            : 'bg-[#a96346]/12 text-[#8b4528] border-[#a96346]/30'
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
    </div>
  );
}
