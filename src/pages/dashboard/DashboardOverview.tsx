import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BellRing,
  ExternalLink,
  Eye,
  LayoutGrid,
  MousePointerClick,
  Nfc,
  QrCode,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import type { LinkClickEvent, NfcCard, PageViewEvent, Restaurant, RestaurantLink } from '../../types';
import { getDateKeyDaysAgo } from '../../lib/validation';

interface DashboardOverviewProps {
  restaurant: Restaurant;
  links: RestaurantLink[];
  nfcCards: NfcCard[];
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
  onNavigateTab: (tab: string) => void;
}

export function DashboardOverview({
  restaurant,
  links,
  nfcCards,
  pageViews,
  linkClicks,
  onNavigateTab,
}: DashboardOverviewProps) {
  const stats = useMemo(() => {
    const totalViews = pageViews.length;
    const totalClicks = linkClicks.length;
    const menuClicks = linkClicks.filter((c) => c.linkType === 'menu').length;
    const reviewClicks = linkClicks.filter((c) => c.linkType === 'google_reviews').length;
    const nfcTraffic = pageViews.filter((v) => v.source === 'nfc').length;
    const qrTraffic = pageViews.filter((v) => v.source === 'qr').length;
    const directTraffic = pageViews.filter((v) => v.source === 'direct').length;

    const clickMap = new Map<string, { title: string; type: string; count: number }>();
    linkClicks.forEach((c) => {
      const prev = clickMap.get(c.linkId) || { title: c.linkTitle, type: c.linkType, count: 0 };
      prev.count += 1;
      clickMap.set(c.linkId, prev);
    });
    const topLinks = [...clickMap.values()].sort((a, b) => b.count - a.count).slice(0, 5);

    const last14Days = Array.from({ length: 14 }, (_, i) => {
      const key = getDateKeyDaysAgo(13 - i);
      const label = key.slice(5);
      return {
        date: label,
        views: pageViews.filter((v) => v.dateKey === key).length,
        clicks: linkClicks.filter((c) => c.dateKey === key).length,
      };
    });

    const recentActivity = [
      ...pageViews.slice(0, 8).map((v) => ({
        id: `v-${v.id}`,
        kind: 'Page view',
        detail: v.cardCode ? `via ${v.source.toUpperCase()} · ${v.cardCode}` : `via ${v.source}`,
        time: v.createdAt,
      })),
      ...linkClicks.slice(0, 8).map((c) => ({
        id: `c-${c.id}`,
        kind: 'Link click',
        detail: c.linkTitle,
        time: c.createdAt,
      })),
    ]
      .sort((a, b) => (b.time?.getTime() ?? 0) - (a.time?.getTime() ?? 0))
      .slice(0, 8);

    return {
      totalViews,
      totalClicks,
      menuClicks,
      reviewClicks,
      nfcTraffic,
      qrTraffic,
      directTraffic,
      topLinks,
      last14Days,
      recentActivity,
    };
  }, [pageViews, linkClicks]);

  const publicPath = `/r/${encodeURIComponent(restaurant.slug)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Overview</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {restaurant.name} · {restaurant.isActive ? 'Published' : 'Paused'} ·{' '}
            <span className="font-mono text-xs">/r/{restaurant.slug}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to={publicPath}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors whitespace-nowrap"
          >
            <span>Open live page</span>
            <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
          </Link>
          <button
            type="button"
            onClick={() => onNavigateTab('nfc')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F6E52] text-white text-sm font-semibold hover:bg-[#0B5640] transition-colors whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Download QR</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-neutral-500 text-xs font-medium">
            <span className="truncate">Total Page Views</span>
            <Eye className="w-4 h-4 text-[#0F6E52] shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111315]">
            {stats.totalViews}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-neutral-500 tabular-nums truncate">
            {stats.nfcTraffic} NFC · {stats.qrTraffic} QR · {stats.directTraffic} direct
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-neutral-500 text-xs font-medium">
            <span className="truncate">Total Link Clicks</span>
            <MousePointerClick className="w-4 h-4 text-[#0F6E52] shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111315]">
            {stats.totalClicks}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-neutral-500 tabular-nums truncate">
            {stats.totalViews > 0
              ? `${Math.round((stats.totalClicks / stats.totalViews) * 100)}% engagement rate`
              : `${links.filter((l) => l.enabled).length} active links`}
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-neutral-500 text-xs font-medium">
            <span className="truncate">Menu Opens</span>
            <UtensilsCrossed className="w-4 h-4 text-[#0F6E52] shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111315]">
            {stats.menuClicks}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="mt-1 text-[11px] sm:text-xs text-[#0F6E52] font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <span>Edit digital menu</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </button>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-neutral-500 text-xs font-medium">
            <span className="truncate">Review Clicks</span>
            <Star className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111315]">
            {stats.reviewClicks}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-neutral-500 tabular-nums truncate">
            {nfcCards.length} tracked cards configured
          </p>
        </div>
      </div>

      {/* Quick Operations Shortcuts */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            tab: 'orders',
            title: 'Live Orders & Waiter',
            desc: 'Dispatch kitchen & calls',
            icon: BellRing,
          },
          {
            tab: 'tables',
            title: 'Table Management',
            desc: 'Table status & QR codes',
            icon: LayoutGrid,
          },
          {
            tab: 'menu',
            title: 'Menu & Pricing',
            desc: 'Dishes, photos & ₹ prices',
            icon: UtensilsCrossed,
          },
          {
            tab: 'payment',
            title: 'UPI Payment QR',
            desc: 'Direct bill collection',
            icon: QrCode,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="bg-white border border-neutral-200 rounded-xl p-3.5 sm:p-4 text-left hover:border-[#0F6E52] transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111315] truncate">{item.title}</p>
                <p className="text-[11px] text-neutral-500 truncate mt-0.5">{item.desc}</p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-emerald-50 text-[#0F6E52] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Chart + Traffic Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111315]">14-day traffic</h2>
              <p className="text-xs text-neutral-500">Live page views and link clicks</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-[#0F6E52] hover:underline cursor-pointer"
            >
              Full analytics
            </button>
          </div>
          <div className="h-56 sm:h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={stats.last14Days} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F6E52" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0F6E52" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E5E7EB',
                    backgroundColor: '#FFFFFF',
                    color: '#111315',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Page Views"
                  stroke="#0F6E52"
                  strokeWidth={2}
                  fill="url(#viewsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="clicks"
                  name="Link Clicks"
                  stroke="#111315"
                  strokeWidth={1.75}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111315]">Most clicked links</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Top customer destinations</p>
            {stats.topLinks.length === 0 ? (
              <div className="mt-8 text-center py-6 border border-dashed border-neutral-200 rounded-xl">
                <p className="text-xs text-neutral-500">
                  No clicks recorded yet. Open your live page and tap a card to test live tracking.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-neutral-100">
                {stats.topLinks.map((item) => (
                  <li key={item.title} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-[#111315] font-medium">{item.title}</span>
                    <span className="font-mono tabular-nums text-xs text-neutral-500 shrink-0">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <Nfc className="w-3.5 h-3.5 text-[#0F6E52]" />
              NFC: <strong className="text-[#111315] font-mono tabular-nums">{stats.nfcTraffic}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-neutral-700" />
              QR: <strong className="text-[#111315] font-mono tabular-nums">{stats.qrTraffic}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111315]">Recent activity</h2>
          <span className="text-xs text-neutral-500">Latest real guest events</span>
        </div>
        {stats.recentActivity.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            Activity appears here in real time when guests tap your NFC cards or open{' '}
            <Link to={publicPath} className="text-[#0F6E52] font-semibold hover:underline">
              /r/{restaurant.slug}
            </Link>
            .
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-neutral-100">
              {stats.recentActivity.map((act) => (
                <div key={act.id} className="px-4 py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#111315]">{act.kind}</p>
                    <p className="text-neutral-600 truncate mt-0.5">{act.detail}</p>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-neutral-500 shrink-0 whitespace-nowrap">
                    {act.time
                      ? act.time.toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </span>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Event</th>
                    <th className="text-left font-medium px-5 py-2.5">Details</th>
                    <th className="text-right font-medium px-5 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {stats.recentActivity.map((act) => (
                    <tr key={act.id} className="hover:bg-neutral-50">
                      <td className="px-5 py-2.5 font-medium text-[#111315] whitespace-nowrap">
                        {act.kind}
                      </td>
                      <td className="px-5 py-2.5 text-neutral-600">{act.detail}</td>
                      <td className="px-5 py-2.5 text-right text-xs font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                        {act.time
                          ? act.time.toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
