import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { RestaurantHubView } from '../components/RestaurantHubView';
import { useAuth } from '../context/AuthContext';
import {
  getPublicRestaurantBySlug,
  recordLinkClick,
  recordPageView,
} from '../lib/firestoreService';
import type { RestaurantBundle, RestaurantLink, TrafficSource } from '../types';

export function PublicRestaurantPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { firebaseUser, isAdmin } = useAuth();
  const [bundle, setBundle] = useState<RestaurantBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const trackedRef = useRef<string | null>(null);

  const rawSource = (searchParams.get('src') || '').toLowerCase();
  const source: TrafficSource =
    rawSource === 'nfc' ? 'nfc' : rawSource === 'qr' ? 'qr' : 'direct';
  const cardCode = (searchParams.get('card') || '').trim().slice(0, 40);
  const explicitTable = (searchParams.get('table') || '').trim().slice(0, 20);
  const initialView = (searchParams.get('view') || '').toLowerCase() === 'menu' ? 'menu' : 'hub';

  useEffect(() => {
    let active = true;
    setLoading(true);

    getPublicRestaurantBySlug(slug)
      .then((result) => {
        if (!active) return;
        setBundle(result);
        setLoading(false);

        if (
          result &&
          result.restaurant.isActive &&
          !result.isDemoFallback &&
          trackedRef.current !== `${result.restaurant.id}:${source}:${cardCode}`
        ) {
          trackedRef.current = `${result.restaurant.id}:${source}:${cardCode}`;
          void recordPageView(result.restaurant.id, source, cardCode || undefined);
        }
      })
      .catch(() => {
        if (!active) return;
        setBundle(null);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, source, cardCode]);

  const handleLinkClick = (link: RestaurantLink) => {
    if (!bundle || bundle.isDemoFallback) return;
    void recordLinkClick(bundle.restaurant.id, {
      linkId: link.id,
      linkType: link.type,
      linkTitle: link.title,
      source,
      cardCode: cardCode || undefined,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-52 rounded-2xl bg-neutral-200" />
          <div className="h-7 w-48 rounded-lg bg-neutral-200" />
          <div className="h-4 w-72 rounded bg-neutral-200" />
          <div className="space-y-3 pt-4">
            <div className="h-16 rounded-2xl bg-neutral-200" />
            <div className="h-16 rounded-2xl bg-neutral-200" />
            <div className="h-16 rounded-2xl bg-neutral-200" />
          </div>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-600 flex items-center justify-center mx-auto mb-4">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-[#111315]">Restaurant page not found</h1>
          <p className="text-sm text-neutral-600 mt-2 mb-6 leading-relaxed">
            No active digital hub matches <span className="font-mono text-xs">/r/{slug}</span>.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/r/the-grand-cafe"
              className="px-4 py-2 rounded-xl bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] transition-colors"
            >
              View demo page
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
            >
              Back home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!bundle.restaurant.isActive) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-2xl p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-[#111315]">{bundle.restaurant.name}</h1>
          <p className="text-sm text-neutral-600 mt-2 mb-6 leading-relaxed">
            This restaurant hub is currently paused by its owner or administrator. Please check back soon.
          </p>
          <Link
            to="/"
            className="inline-flex px-4 py-2 rounded-xl border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Return to VisionStack
          </Link>
        </div>
      </div>
    );
  }

  const canReturnToDashboard = Boolean(
    firebaseUser &&
      (bundle.restaurant.ownerId === firebaseUser.uid || isAdmin)
  );

  return (
    <>
      {canReturnToDashboard && (
        <div className="no-print sticky top-0 z-40 bg-[#111315] text-white px-4 py-2 flex items-center justify-between gap-3 text-xs border-b border-neutral-800">
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Owner Console</span>
            </Link>
            <Link
              to="/waiter"
              className="font-medium text-neutral-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Waiter Console
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="font-medium text-emerald-300 hover:text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              >
                Super Admin
              </Link>
            )}
          </div>
          <span className="font-mono text-neutral-400 truncate max-w-[140px] sm:max-w-xs shrink-0">
            /r/{bundle.restaurant.slug}
          </span>
        </div>
      )}
      <RestaurantHubView
        restaurant={bundle.restaurant}
        links={bundle.links}
        categories={bundle.categories}
        menuItems={bundle.menuItems}
        paymentMethod={bundle.paymentMethod}
        cardCode={cardCode}
        explicitTable={explicitTable}
        initialView={initialView}
        onLinkClick={handleLinkClick}
      />
    </>
  );
}
