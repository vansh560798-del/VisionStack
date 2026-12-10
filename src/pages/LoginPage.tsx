import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  Shield,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSETS } from '../lib/demoData';
import { ADMIN_EMAIL } from '../lib/firebase';

type LoginPortalRole = 'owner' | 'waiter' | 'admin';

function parseRoleParam(value: string | null): LoginPortalRole {
  if (value === 'waiter') return 'waiter';
  if (value === 'admin') return 'admin';
  return 'owner';
}

export function LoginPage() {
  const { firebaseUser, authReady, signingIn, authError, signInWithGoogle, clearAuthError } =
    useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [imgFailed, setImgFailed] = useState(false);

  const [portalRole, setPortalRole] = useState<LoginPortalRole>(() =>
    parseRoleParam(searchParams.get('role'))
  );

  useEffect(() => {
    setPortalRole(parseRoleParam(searchParams.get('role')));
  }, [searchParams]);

  const targetDestination =
    portalRole === 'waiter' ? '/waiter' : portalRole === 'admin' ? '/admin' : '/dashboard';

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate(targetDestination, { replace: true });
    }
  }, [authReady, firebaseUser, navigate, targetDestination]);

  const handleSelectRole = (nextRole: LoginPortalRole) => {
    setPortalRole(nextRole);
    setSearchParams(nextRole === 'owner' ? {} : { role: nextRole }, { replace: true });
  };

  const handleGoogle = async () => {
    clearAuthError();
    try {
      await signInWithGoogle();
      navigate(targetDestination, { replace: true });
    } catch {
      // Handled via authError state
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#111315] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Charcoal Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#111315] overflow-hidden flex-col justify-between p-12 border-r border-neutral-800">
        {!imgFailed ? (
          <img
            src={ASSETS.grandCafeBanner}
            alt="Minimalist European bistro interior"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#111315]">
            <UtensilsCrossed className="w-14 h-14 text-neutral-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#111315] via-[#111315]/55 to-[#111315]/70" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            VisionStack
          </Link>
          <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
            {portalRole === 'admin'
              ? 'Platform Governance'
              : portalRole === 'waiter'
              ? 'Floor Operations'
              : 'Hospitality Hub'}
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-2xl font-semibold leading-snug text-white text-balance">
            {portalRole === 'admin'
              ? '“Monitor every live restaurant hub, billing cycle, MRR, and overdue payment reminder from one platform console.”'
              : portalRole === 'waiter'
              ? '“Waiters respond to table bells, move dishes from kitchen to table, and verify UPI bills on one fast floor console.”'
              : '“Guests confirm their table, order dishes, summon a server, and settle the UPI bill directly from the table card.”'}
          </p>
          <p className="text-xs font-medium text-emerald-300">
            Elena Rostova · General Manager, Lumin Bistro &amp; Café
          </p>
        </div>
      </div>

      {/* Right Clean Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-5 sm:p-10 lg:p-12 bg-[#F7F8F7] text-[#111315] gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="lg:hidden text-xl font-bold tracking-tight text-[#111315] whitespace-nowrap shrink-0"
          >
            VisionStack
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-[#111315] transition-colors ml-auto lg:ml-0 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

        <div className="max-w-md w-full mx-auto bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          {/* 3-Role Portal Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100 border border-neutral-200/70 mb-6">
            <button
              type="button"
              onClick={() => handleSelectRole('owner')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'owner'
                  ? 'bg-[#111315] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Owner</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRole('waiter')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'waiter'
                  ? 'bg-[#0F6E52] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>Waiter</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRole('admin')}
              className={`py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                portalRole === 'admin'
                  ? 'bg-[#111315] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Super Admin</span>
            </button>
          </div>

          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52] mb-1.5">
            {portalRole === 'admin'
              ? 'Platform Super Admin Console'
              : portalRole === 'waiter'
              ? 'Floor Service Console'
              : 'Restaurant Owner Console'}
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111315] leading-tight">
            {portalRole === 'admin'
              ? 'Super Admin Sign-In'
              : portalRole === 'waiter'
              ? 'Waiter Floor Sign-In'
              : 'Owner Dashboard Sign-In'}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            {portalRole === 'admin'
              ? 'Manage all registered venues, toggle active hubs, configure billing plans, and dispatch payment reminders.'
              : portalRole === 'waiter'
              ? 'View assigned dining tables, respond to guest waiter bells, track kitchen orders, and verify table payments.'
              : 'Manage your digital menu, UPI QR setup, NFC stands, table management, analytics, and waiter team access.'}
          </p>

          {authError && (
            <div className="mt-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={signingIn || !authReady}
            className="mt-6 w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6E52] text-white text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-[#0B5640] transition-colors disabled:opacity-60 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.43C16.77 4.1 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.27z"
              />
            </svg>
            <span className="truncate">
              {signingIn
                ? 'Connecting to Google...'
                : portalRole === 'admin'
                ? 'Continue as Super Admin'
                : portalRole === 'waiter'
                ? 'Continue as Waiter'
                : 'Continue as Owner'}
            </span>
          </button>

          <div className="mt-6 pt-5 border-t border-neutral-200 flex items-start gap-2.5 text-xs text-neutral-600 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#0F6E52] shrink-0 mt-0.5" />
            <p>
              {portalRole === 'admin'
                ? `Sign in with the platform administrator Google account (${ADMIN_EMAIL}) to open /admin.`
                : portalRole === 'waiter'
                ? 'Sign in with the Google email added by your restaurant owner under Settings → Waiters & Floor Staff.'
                : 'New venue hubs initialize automatically on first sign-in with sample dishes, UPI QR setup, and table NFC codes.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs text-neutral-500">
          <span>Preview guest flow:</span>
          <Link to="/r/the-grand-cafe" className="text-[#0F6E52] font-semibold hover:underline whitespace-nowrap">
            The Grand Cafe Hub
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/r/the-grand-cafe?view=menu" className="text-[#0F6E52] font-semibold hover:underline whitespace-nowrap">
            Digital Menu
          </Link>
        </div>
      </div>
    </div>
  );
}
