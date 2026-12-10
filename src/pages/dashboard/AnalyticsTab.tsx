import { useMemo, useState } from 'react';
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
import { RefreshCw, ShieldCheck } from 'lucide-react';
import type { LinkClickEvent, NfcCard, PageViewEvent } from '../../types';
import { getDateKeyDaysAgo } from '../../lib/validation';

interface AnalyticsTabProps {
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
  nfcCards: NfcCard[];
  onRefresh: () => Promise<void>;
}

const SOURCE_COLORS = ['#0F6E52', '#111315', '#9CA3AF'];

export function AnalyticsTab({ pageViews, linkClicks, nfcCards, onRefresh }: AnalyticsTabProps) {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const data = useMemo(() => {
    const cutoff = getDateKeyDaysAgo(days - 1);
    const views = pageViews.filter((v) => v.dateKey >= cutoff);
    const clicks = linkClicks.filter((c) => c.dateKey >= cutoff);

    const uniqueVisitors = new Set(views.map((v) => v.visitorId)).size;
    const menuViews = clicks.filter((c) => c.linkType === 'menu').length;
    const reviewClicks = clicks.filter((c) => c.linkType === 'google_reviews').length;
    const paymentViews = clicks.filter((c) => c.linkType === 'pay_online').length;

    const series = Array.from({ length: days }, (_, i) => {
      const key = getDateKeyDaysAgo(days - 1 - i);
      return {
        date: key.slice(5),
        views: views.filter((v) => v.dateKey === key).length,
        clicks: clicks.filter((c) => c.dateKey === key).length,
      };
    });

    const linkMap = new Map<string, { title: string; clicks: number }>();
    clicks.forEach((c) => {
      const prev = linkMap.get(c.linkTitle) || { title: c.linkTitle, clicks: 0 };
      prev.clicks += 1;
      linkMap.set(c.linkTitle, prev);
    });
    const topLinks = [...linkMap.values()].sort((a, b) => b.clicks - a.clicks).slice(0, 7);

    const sourceBreakdown = [
      { name: 'NFC Tap', value: views.filter((v) => v.source === 'nfc').length },
      { name: 'QR Scan', value: views.filter((v) => v.source === 'qr').length },
      { name: 'Direct URL', value: views.filter((v) => v.source === 'direct').length },
    ];

    const cardRows = nfcCards
      .map((card) => {
        const cardViews = views.filter((v) => v.cardCode === card.code).length;
        const cardClicks = clicks.filter((c) => c.cardCode === card.code).length;
        return {
          id: card.id,
          label: card.label,
          code: card.code,
          sourceType: card.sourceType,
          locationTag: card.locationTag || '—',
          views: cardViews,
          clicks: cardClicks,
        };
      })
      .sort((a, b) => b.views - a.views);

    return {
      totalViews: views.length,
      totalClicks: clicks.length,
      uniqueVisitors,
      menuViews,
      reviewClicks,
      paymentViews,
      series,
      topLinks,
      sourceBreakdown,
      cardRows,
    };
  }, [pageViews, linkClicks, nfcCards, days]);

  const hasSourceData = data.sourceBreakdown.some((s) => s.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Analytics</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Privacy-first traffic and link performance for the last {days} days.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-neutral-100 rounded-lg">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  days === d ? 'bg-white text-[#111315] shadow-xs' : 'text-neutral-600 hover:text-[#111315]'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-[#111315] hover:bg-neutral-50"
            aria-label="Refresh analytics"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Unique Visitors', value: data.uniqueVisitors },
          { label: 'Page Views', value: data.totalViews },
          { label: 'Link Clicks', value: data.totalClicks },
          { label: 'Menu Views', value: data.menuViews },
          { label: 'Review Clicks', value: data.reviewClicks },
          { label: 'Payment QR', value: data.paymentViews },
        ].map((metric) => (
          <div key={metric.label} className="bg-white border border-neutral-200 rounded-xl p-4">
            <p className="text-[11px] font-medium text-neutral-500 truncate">{metric.label}</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#111315]">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Daily Trend */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#111315] mb-1">Daily views & clicks</h2>
        <p className="text-xs text-neutral-500 mb-5">Comparing guest arrivals against link interactions</p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.series} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="analyticsViews" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F6E52" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#0F6E52" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 12 }} />
              <Area type="monotone" dataKey="views" name="Page Views" stroke="#0F6E52" strokeWidth={2} fill="url(#analyticsViews)" />
              <Area type="monotone" dataKey="clicks" name="Link Clicks" stroke="#111315" strokeWidth={1.75} fill="transparent" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Popular Links Bar Chart + Source Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#111315] mb-1">Most popular links</h2>
          <p className="text-xs text-neutral-500 mb-4">Clicks by action card</p>
          {data.topLinks.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
              No link clicks logged in this date range yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topLinks} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 11, fill: '#111315' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 12 }} />
                  <Bar dataKey="clicks" name="Clicks" fill="#0F6E52" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#111315] mb-1">Traffic by source</h2>
          <p className="text-xs text-neutral-500 mb-4">NFC card taps vs. QR scans vs. direct links</p>
          {!hasSourceData ? (
            <div className="h-56 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-200 rounded-xl">
              No page views logged in this date range yet.
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.sourceBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {data.sourceBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={SOURCE_COLORS[idx]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center gap-5 text-xs text-neutral-600 mt-1">
                {data.sourceBreakdown.map((s, idx) => (
                  <div key={s.name} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: SOURCE_COLORS[idx] }}
                    />
                    <span>
                      {s.name}: <strong className="font-mono tabular-nums text-[#111315]">{s.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Per-Card Attribution Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200">
          <h2 className="text-base font-semibold text-[#111315]">Traffic by NFC card / QR stand</h2>
        </div>
        {data.cardRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            Add cards in NFC & QR Management to compare individual table performance.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-neutral-100">
              {data.cardRows.map((row) => (
                <div key={row.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111315] truncate">{row.label}</p>
                    <p className="text-xs text-neutral-500 mt-0.5 truncate">
                      <span className="font-mono uppercase">{row.sourceType}</span> · {row.locationTag} ·{' '}
                      <span className="font-mono">{row.code}</span>
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-xs font-semibold text-[#111315]">{row.views} views</p>
                    <p className="text-[11px] text-neutral-500">{row.clicks} clicks</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Card</th>
                    <th className="text-left font-medium px-5 py-2.5">Zone</th>
                    <th className="text-left font-medium px-5 py-2.5">Type</th>
                    <th className="text-right font-medium px-5 py-2.5">Views</th>
                    <th className="text-right font-medium px-5 py-2.5">Clicks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {data.cardRows.map((row) => (
                    <tr key={row.id} className="hover:bg-neutral-50/70">
                      <td className="px-5 py-2.5 font-medium text-[#111315]">
                        {row.label} <span className="text-xs font-mono text-neutral-400">({row.code})</span>
                      </td>
                      <td className="px-5 py-2.5 text-neutral-600">{row.locationTag}</td>
                      <td className="px-5 py-2.5 text-xs font-mono uppercase text-neutral-600">{row.sourceType}</td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums">{row.views}</td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums">{row.clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="flex items-start gap-2.5 text-xs text-neutral-500 px-1">
        <ShieldCheck className="w-4 h-4 text-[#0F6E52] shrink-0 mt-0.5" />
        <p>
          Privacy-first tracking: VisionStack stores only anonymous daily session identifiers, device
          category, and card codes—no customer names, emails, cookies, or personal IP addresses.
        </p>
      </div>
    </div>
  );
}
