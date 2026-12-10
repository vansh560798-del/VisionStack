import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { PLAN_CATALOG } from '../../lib/demoData';
import { getDateKeyDaysAgo } from '../../lib/validation';
import type {
  AdminClickEvent,
  AdminRevenueEvent,
  AdminScanEvent,
  AdminVenueStats,
  Restaurant,
  Subscription,
  SubscriptionPlan,
} from '../../types';

interface SuperAdminAnalyticsProps {
  restaurants: Restaurant[];
  subscriptions: Subscription[];
  statsByRestaurant: Record<string, AdminVenueStats>;
  scanEvents: AdminScanEvent[];
  clickEvents: AdminClickEvent[];
  revenueEvents: AdminRevenueEvent[];
  days: 7 | 14 | 30;
  onDaysChange: (days: 7 | 14 | 30) => void;
  mode: 'summary' | 'full';
  onOpenFull?: () => void;
}

const SOURCE_COLORS = ['#0F6E52', '#111315', '#94A3B8'];
const SUB_COLORS = {
  active: '#0F6E52',
  trial: '#64748B',
  pastDue: '#DC2626',
};

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function formatCompactInr(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
  return `₹${value}`;
}

export function SuperAdminAnalytics({
  restaurants,
  subscriptions,
  statsByRestaurant,
  scanEvents,
  clickEvents,
  revenueEvents,
  days,
  onDaysChange,
  mode,
  onOpenFull,
}: SuperAdminAnalyticsProps) {
  const computed = useMemo(() => {
    const cutoff = getDateKeyDaysAgo(days - 1);
    const windowScans = scanEvents.filter((s) => s.dateKey >= cutoff);
    const windowClicks = clickEvents.filter((c) => c.dateKey >= cutoff);
    const windowRevenue = revenueEvents.filter((r) => r.dateKey >= cutoff);

    // Daily time series
    const dailyMap = new Map<
      string,
      {
        date: string;
        nfc: number;
        qr: number;
        direct: number;
        scans: number;
        clicks: number;
        orderRevenue: number;
        directPayRevenue: number;
        totalRevenue: number;
      }
    >();

    for (let i = 0; i < days; i++) {
      const key = getDateKeyDaysAgo(days - 1 - i);
      dailyMap.set(key, {
        date: key.slice(5),
        nfc: 0,
        qr: 0,
        direct: 0,
        scans: 0,
        clicks: 0,
        orderRevenue: 0,
        directPayRevenue: 0,
        totalRevenue: 0,
      });
    }

    windowScans.forEach((ev) => {
      const bucket = dailyMap.get(ev.dateKey);
      if (!bucket) return;
      bucket.scans += 1;
      if (ev.source === 'nfc') bucket.nfc += 1;
      else if (ev.source === 'qr') bucket.qr += 1;
      else bucket.direct += 1;
    });

    windowClicks.forEach((ev) => {
      const bucket = dailyMap.get(ev.dateKey);
      if (!bucket) return;
      bucket.clicks += 1;
    });

    windowRevenue.forEach((ev) => {
      const bucket = dailyMap.get(ev.dateKey);
      if (!bucket) return;
      if (ev.kind === 'order') bucket.orderRevenue += ev.amount;
      else bucket.directPayRevenue += ev.amount;
      bucket.totalRevenue = bucket.orderRevenue + bucket.directPayRevenue;
    });

    const dailySeries = Array.from(dailyMap.values());

    const totalWindowScans = windowScans.length;
    const totalWindowClicks = windowClicks.length;
    const totalWindowNfc = windowScans.filter((s) => s.source === 'nfc').length;
    const totalWindowQr = windowScans.filter((s) => s.source === 'qr').length;
    const totalWindowDirect = windowScans.filter((s) => s.source === 'direct').length;
    const totalWindowRevenue = windowRevenue.reduce((sum, r) => sum + r.amount, 0);

    const sourceBreakdown = [
      { name: 'NFC Taps', value: totalWindowNfc },
      { name: 'QR Scans', value: totalWindowQr },
      { name: 'Direct URLs', value: totalWindowDirect },
    ];

    // Subscription MRR & Billing Health by Plan
    const planKeys: SubscriptionPlan[] = ['starter', 'growth', 'enterprise'];
    const planSeries = planKeys.map((plan) => {
      const matching = subscriptions.filter((s) => s.plan === plan);
      const activeMrr = matching
        .filter((s) => s.status === 'active')
        .reduce((sum, s) => sum + s.monthlyPrice, 0);
      const trialPipeline = matching
        .filter((s) => s.status === 'trial')
        .reduce((sum, s) => sum + s.monthlyPrice, 0);
      const pastDueRisk = matching
        .filter((s) => s.status === 'past_due')
        .reduce((sum, s) => sum + s.monthlyPrice, 0);
      return {
        plan: PLAN_CATALOG[plan].name,
        venues: matching.length,
        activeMrr,
        trialPipeline,
        pastDueRisk,
      };
    });

    const activeMrrTotal = subscriptions
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + s.monthlyPrice, 0);
    const trialMrrTotal = subscriptions
      .filter((s) => s.status === 'trial')
      .reduce((sum, s) => sum + s.monthlyPrice, 0);
    const pastDueMrrTotal = subscriptions
      .filter((s) => s.status === 'past_due')
      .reduce((sum, s) => sum + s.monthlyPrice, 0);

    // Top venues by scans & revenue
    const topVenuesByScans = restaurants
      .map((r) => {
        const s = statsByRestaurant[r.id];
        return {
          name: r.name.length > 18 ? `${r.name.slice(0, 17)}…` : r.name,
          fullName: r.name,
          scans: s?.views ?? 0,
          clicks: s?.clicks ?? 0,
          diningRevenue: s?.diningRevenue ?? 0,
        };
      })
      .sort((a, b) => b.scans + b.clicks - (a.scans + a.clicks))
      .slice(0, 6);

    const topVenuesByRevenue = restaurants
      .map((r) => {
        const s = statsByRestaurant[r.id];
        const sub = subscriptions.find((x) => x.restaurantId === r.id);
        const subRevenue = sub && sub.status !== 'canceled' ? sub.monthlyPrice : 0;
        const diningRevenue = s?.diningRevenue ?? 0;
        return {
          name: r.name.length > 18 ? `${r.name.slice(0, 17)}…` : r.name,
          fullName: r.name,
          subscription: subRevenue,
          dining: diningRevenue,
          total: subRevenue + diningRevenue,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    return {
      dailySeries,
      totalWindowScans,
      totalWindowClicks,
      totalWindowNfc,
      totalWindowQr,
      totalWindowDirect,
      totalWindowRevenue,
      sourceBreakdown,
      planSeries,
      activeMrrTotal,
      trialMrrTotal,
      pastDueMrrTotal,
      topVenuesByScans,
      topVenuesByRevenue,
    };
  }, [restaurants, subscriptions, statsByRestaurant, scanEvents, clickEvents, revenueEvents, days]);

  const hasSourceData = computed.sourceBreakdown.some((s) => s.value > 0);
  const hasVenueScanData = computed.topVenuesByScans.some((v) => v.scans > 0 || v.clicks > 0);

  return (
    <section className="space-y-4">
      {/* Analytics Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#111315]">
            {mode === 'full' ? 'Revenue & Scan Analytics' : 'Platform Revenue & Scan Pulse'}
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Live subscription billing, in-app dining volume, and NFC/QR traffic across all venues ({days}D window)
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <div className="inline-flex items-center p-1 bg-white border border-neutral-200 rounded-lg">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDaysChange(d)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  days === d
                    ? 'bg-[#111315] text-white'
                    : 'text-neutral-600 hover:text-[#111315]'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          {mode === 'summary' && onOpenFull && (
            <button
              type="button"
              onClick={onOpenFull}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#0F6E52]" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Row: Revenue Analytics + Scan Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Daily Revenue Trend (In-App Orders & Direct Pay) */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                In-App Revenue Trend
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                Table orders &amp; direct payments across venues
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111315]">
                {formatInr(computed.totalWindowRevenue)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#0F6E52]">
                MRR {formatInr(computed.activeMrrTotal)}/mo
              </p>
            </div>
          </div>

          <div className="h-52 sm:h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={computed.dailySeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="adminOrderRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F6E52" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0F6E52" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="adminDirectRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#111315" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#111315" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tickFormatter={formatCompactInr}
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInr(Number(value ?? 0)),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E5E7EB',
                    fontSize: 12,
                    backgroundColor: '#FFFFFF',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="orderRevenue"
                  name="Table Orders"
                  stackId="rev"
                  stroke="#0F6E52"
                  strokeWidth={2}
                  fill="url(#adminOrderRevGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="directPayRevenue"
                  name="Direct Payments"
                  stackId="rev"
                  stroke="#111315"
                  strokeWidth={1.75}
                  fill="url(#adminDirectRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F6E52]" />
                <span>Table Orders</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#111315]" />
                <span>Direct App Pay</span>
              </span>
            </div>
            {computed.totalWindowRevenue === 0 && (
              <span className="text-[11px] text-neutral-400">
                Updates live as guests pay in-app
              </span>
            )}
          </div>
        </div>

        {/* Daily Scan Analytics (NFC vs QR vs Direct) */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                NFC &amp; QR Scan Analytics
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                Daily guest scans by entry channel ({days}D)
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111315]">
                {computed.totalWindowScans.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-neutral-500">
                {computed.totalWindowClicks.toLocaleString('en-IN')} link clicks
              </p>
            </div>
          </div>

          <div className="h-52 sm:h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={computed.dailySeries}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E5E7EB',
                    fontSize: 12,
                    backgroundColor: '#FFFFFF',
                  }}
                />
                <Bar dataKey="nfc" name="NFC Taps" stackId="scans" fill="#0F6E52" radius={[0, 0, 0, 0]} />
                <Bar dataKey="qr" name="QR Scans" stackId="scans" fill="#111315" radius={[0, 0, 0, 0]} />
                <Bar dataKey="direct" name="Direct URL" stackId="scans" fill="#94A3B8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F6E52]" />
                <span>
                  NFC <strong className="font-mono tabular-nums text-[#111315]">{computed.totalWindowNfc}</strong>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#111315]" />
                <span>
                  QR <strong className="font-mono tabular-nums text-[#111315]">{computed.totalWindowQr}</strong>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8]" />
                <span>
                  Direct <strong className="font-mono tabular-nums text-[#111315]">{computed.totalWindowDirect}</strong>
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Full Mode Deep-Dive Charts */}
      {mode === 'full' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* SaaS Subscription Revenue by Plan & Billing Status */}
            <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-5 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                    Subscription MRR by Plan
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Monthly recurring revenue split by Starter, Growth &amp; Enterprise tiers
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                  <span className="text-[#0F6E52] font-semibold">
                    Active {formatInr(computed.activeMrrTotal)}
                  </span>
                  <span className="text-neutral-500">
                    Trial {formatInr(computed.trialMrrTotal)}
                  </span>
                  {computed.pastDueMrrTotal > 0 && (
                    <span className="text-red-600 font-semibold">
                      Past due {formatInr(computed.pastDueMrrTotal)}
                    </span>
                  )}
                </div>
              </div>

              {subscriptions.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
                  No active venue subscriptions found yet.
                </div>
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={computed.planSeries}
                      margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis
                        dataKey="plan"
                        tick={{ fontSize: 12, fill: '#111315' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={formatCompactInr}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          formatInr(Number(value ?? 0)),
                          String(name ?? ''),
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #E5E7EB',
                          fontSize: 12,
                          backgroundColor: '#FFFFFF',
                        }}
                      />
                      <Bar
                        dataKey="activeMrr"
                        name="Active MRR"
                        stackId="sub"
                        fill={SUB_COLORS.active}
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="trialPipeline"
                        name="Trial Pipeline"
                        stackId="sub"
                        fill={SUB_COLORS.trial}
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="pastDueRisk"
                        name="Past Due"
                        stackId="sub"
                        fill={SUB_COLORS.pastDue}
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-4 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0F6E52]" />
                  <span>Active Collected</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#64748B]" />
                  <span>Trial Pipeline</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
                  <span>Past Due Risk</span>
                </span>
              </div>
            </div>

            {/* Scan Channel Mix Donut */}
            <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                Scan Channel Share
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 mb-3">
                NFC taps vs. QR scans vs. direct link arrivals ({days}D)
              </p>

              {!hasSourceData ? (
                <div className="h-60 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
                  No scans recorded in the last {days} days yet.
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="h-48 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <PieChart>
                        <Pie
                          data={computed.sourceBreakdown}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {computed.sourceBreakdown.map((entry, idx) => (
                            <Cell key={entry.name} fill={SOURCE_COLORS[idx]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #E5E7EB',
                            fontSize: 12,
                            backgroundColor: '#FFFFFF',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full pt-3 border-t border-neutral-100 grid grid-cols-3 gap-2 text-xs">
                    {computed.sourceBreakdown.map((s, idx) => {
                      const pct =
                        computed.totalWindowScans > 0
                          ? Math.round((s.value / computed.totalWindowScans) * 100)
                          : 0;
                      return (
                        <div key={s.name} className="text-center">
                          <div className="inline-flex items-center gap-1.5 text-neutral-600">
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: SOURCE_COLORS[idx] }}
                            />
                            <span className="truncate">{s.name}</span>
                          </div>
                          <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#111315]">
                            {s.value} <span className="text-neutral-400 font-normal">({pct}%)</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Venue Leaderboard Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top Venues by Revenue */}
            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                Top Venues by Revenue
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 mb-4">
                Monthly plan value + in-app guest order &amp; payment revenue
              </p>
              {computed.topVenuesByRevenue.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
                  No venue revenue data yet.
                </div>
              ) : (
                <div className="h-56 sm:h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={computed.topVenuesByRevenue}
                      layout="vertical"
                      margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                      <XAxis
                        type="number"
                        tickFormatter={formatCompactInr}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={96}
                        tick={{ fontSize: 11, fill: '#111315' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          formatInr(Number(value ?? 0)),
                          String(name ?? ''),
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #E5E7EB',
                          fontSize: 12,
                          backgroundColor: '#FFFFFF',
                        }}
                      />
                      <Bar
                        dataKey="subscription"
                        name="Subscription Plan"
                        stackId="vrev"
                        fill="#111315"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="dining"
                        name="Dining Volume"
                        stackId="vrev"
                        fill="#0F6E52"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Top Venues by Scans & Clicks */}
            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-[#111315]">
                Top Venues by Scans &amp; Clicks
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5 mb-4">
                Total page views vs. action card clicks per restaurant
              </p>
              {!hasVenueScanData ? (
                <div className="h-56 sm:h-60 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
                  Scan data will appear here once guests tap NFC cards or scan QR codes.
                </div>
              ) : (
                <div className="h-56 sm:h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={computed.topVenuesByScans}
                      layout="vertical"
                      margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={96}
                        tick={{ fontSize: 11, fill: '#111315' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #E5E7EB',
                          fontSize: 12,
                          backgroundColor: '#FFFFFF',
                        }}
                      />
                      <Bar dataKey="scans" name="Page Scans" fill="#0F6E52" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="clicks" name="Link Clicks" fill="#94A3B8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
