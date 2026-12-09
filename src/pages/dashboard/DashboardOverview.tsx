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
      const label = key.slice(5); // MM-DD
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
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial italic text-3xl font-semibold tracking-tight text-[#29251d]">
            Overview
          </h1>
          <p className="text-sm text-[#5c4f3d] mt-0.5">
            {restaurant.name} · {restaurant.isActive ? 'Published' : 'Paused'} ·{' '}
            <span className="font-mono text-xs">/r/{restaurant.slug}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to={publicPath}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#3d3123]/20 bg-[#faf4e8] text-sm font-medium text-[#29251d] hover:bg-[#eadfc7] transition-colors whitespace-nowrap"
          >
            <span>Open live page</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#5c4f3d]" />
          </Link>
          <button
            type="button"
            onClick={() => onNavigateTab('nfc')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#29251d] text-[#eadfc7] text-sm font-semibold hover:bg-[#3a382b] transition-colors whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-[#c3a47b]" />
            <span>Download QR</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Total Page Views</span>
            <Eye className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="mt-3 text-3xl font-bold font-mono tabular-nums text-[#29251d]">
            {stats.totalViews}
          </p>
          <p className="mt-1 text-xs text-[#6c5e4a] tabular-nums">
            {stats.nfcTraffic} NFC · {stats.qrTraffic} QR · {stats.directTraffic} direct
          </p>
        </div>

        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Total Link Clicks</span>
            <MousePointerClick className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="mt-3 text-3xl font-bold font-mono tabular-nums text-[#29251d]">
            {stats.totalClicks}
          </p>
          <p className="mt-1 text-xs text-[#6c5e4a] tabular-nums">
            {stats.totalViews > 0
              ? `${Math.round((stats.totalClicks / stats.totalViews) * 100)}% engagement rate`
              : `${links.filter((l) => l.enabled).length} active links`}
          </p>
        </div>

        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Menu Opens</span>
            <UtensilsCrossed className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="mt-3 text-3xl font-bold font-mono tabular-nums text-[#29251d]">
            {stats.menuClicks}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="mt-1 text-xs text-[#a96346] font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>Edit digital menu</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5">
          <div className="flex items-center justify-between text-[#5c4f3d] text-xs font-medium">
            <span>Google Review Clicks</span>
            <Star className="w-4 h-4 text-[#a96346]" />
          </div>
          <p className="mt-3 text-3xl font-bold font-mono tabular-nums text-[#29251d]">
            {stats.reviewClicks}
          </p>
          <p className="mt-1 text-xs text-[#6c5e4a] tabular-nums">
            {nfcCards.length} tracked cards configured
          </p>
        </div>
      </div>

      {/* Quick Operations Shortcuts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
              className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-4 text-left hover:border-[#a96346] transition-colors flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#29251d] truncate">{item.title}</p>
                <p className="text-[11px] text-[#6c5e4a] truncate mt-0.5">{item.desc}</p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#eadfc7] text-[#945a3e] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Chart + Traffic Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-editorial italic text-xl font-semibold text-[#29251d]">
                14-day traffic
              </h2>
              <p className="text-xs text-[#6c5e4a]">Live page views and link clicks</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-[#a96346] hover:underline cursor-pointer"
            >
              Full analytics
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.last14Days} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a96346" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#a96346" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0d3b8" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6c5e4a' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6c5e4a' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #d5c5a3',
                    backgroundColor: '#faf4e8',
                    color: '#29251d',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Page Views"
                  stroke="#a96346"
                  strokeWidth={2.25}
                  fill="url(#viewsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="clicks"
                  name="Link Clicks"
                  stroke="#5f684f"
                  strokeWidth={1.85}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-editorial italic text-xl font-semibold text-[#29251d]">
              Most clicked links
            </h2>
            <p className="text-xs text-[#6c5e4a] mt-0.5">Top customer destinations</p>
            {stats.topLinks.length === 0 ? (
              <div className="mt-8 text-center py-6 border border-dashed border-[#3d3123]/20 rounded-xl">
                <p className="text-xs text-[#6c5e4a]">
                  No clicks recorded yet. Open your live page and tap a card to test live tracking.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#3d3123]/10">
                {stats.topLinks.map((item) => (
                  <li key={item.title} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-[#29251d] font-medium">{item.title}</span>
                    <span className="font-mono tabular-nums text-xs text-[#5c4f3d] shrink-0">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#3d3123]/10 flex items-center justify-between text-xs text-[#5c4f3d]">
            <span className="inline-flex items-center gap-1.5">
              <Nfc className="w-3.5 h-3.5 text-[#a96346]" />
              NFC: <strong className="text-[#29251d] font-mono tabular-nums">{stats.nfcTraffic}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-[#5f684f]" />
              QR: <strong className="text-[#29251d] font-mono tabular-nums">{stats.qrTraffic}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#3d3123]/12 flex items-center justify-between">
          <h2 className="font-editorial italic text-xl font-semibold text-[#29251d]">
            Recent activity
          </h2>
          <span className="text-xs text-[#6c5e4a]">Latest real guest events</span>
        </div>
        {stats.recentActivity.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6c5e4a]">
            Activity appears here in real time when guests tap your NFC cards or open{' '}
            <Link
              to={publicPath}
              className="text-[#a96346] font-semibold hover:underline"
            >
              /r/{restaurant.slug}
            </Link>
            .
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#eadfc7]/55 border-b border-[#3d3123]/12 text-xs text-[#5c4f3d]">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Event</th>
                  <th className="text-left font-medium px-5 py-2.5">Details</th>
                  <th className="text-right font-medium px-5 py-2.5">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3d3123]/10">
                {stats.recentActivity.map((act) => (
                  <tr key={act.id} className="hover:bg-[#eadfc7]/35">
                    <td className="px-5 py-2.5 font-medium text-[#29251d] whitespace-nowrap">
                      {act.kind}
                    </td>
                    <td className="px-5 py-2.5 text-[#5c4f3d]">{act.detail}</td>
                    <td className="px-5 py-2.5 text-right text-xs font-mono tabular-nums text-[#6c5e4a] whitespace-nowrap">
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
        )}
      </div>
    </div>
  );
}
