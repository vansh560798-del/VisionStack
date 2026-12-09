import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSETS } from '../lib/demoData';

type LoginPortalRole = 'owner' | 'waiter';

export function LoginPage() {
  const { firebaseUser, authReady, signingIn, authError, signInWithGoogle, clearAuthError } =
    useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [imgFailed, setImgFailed] = useState(false);

  const initialRole: LoginPortalRole =
    searchParams.get('role') === 'waiter' ? 'waiter' : 'owner';
  const [portalRole, setPortalRole] = useState<LoginPortalRole>(initialRole);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'waiter') setPortalRole('waiter');
    else if (paramRole === 'owner') setPortalRole('owner');
  }, [searchParams]);

  const targetDestination = portalRole === 'waiter' ? '/waiter' : '/dashboard';

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate(targetDestination, { replace: true });
    }
  }, [authReady, firebaseUser, navigate, targetDestination]);

  const handleSelectRole = (nextRole: LoginPortalRole) => {
    setPortalRole(nextRole);
    setSearchParams(nextRole === 'waiter' ? { role: 'waiter' } : {}, { replace: true });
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

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-white"
          >
            VisionStack
          </Link>
          <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-medium text-emerald-300">
            Hospitality Hub
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-2xl font-semibold leading-snug text-white text-balance">
            {portalRole === 'waiter'
              ? '“Waiters respond to table bells, move dishes from kitchen to table, and verify UPI bills on one fast floor console.”'
              : '“Guests confirm their table, order dishes, summon a server, and settle the UPI bill directly from the table card.”'}
          </p>
          <p className="text-xs font-medium text-emerald-300">
            Elena Rostova · General Manager, Lumin Bistro &amp; Café
          </p>
        </div>
      </div>

      {/* Right Clean Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-[#F7F8F7] text-[#111315]">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="lg:hidden text-xl font-bold tracking-tight text-[#111315]"
          >
            VisionStack
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-[#111315] transition-colors ml-auto lg:ml-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

        <div className="max-w-md w-full mx-auto bg-white border border-neutral-200 rounded-2xl p-7 sm:p-9 shadow-sm">
          {/* Role Switcher: Owner vs Waiter */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 border border-neutral-200/70 mb-6">
            <button
              type="button"
              onClick={() => handleSelectRole('owner')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portalRole === 'owner'
                  ? 'bg-[#111315] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Restaurant Owner</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRole('waiter')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portalRole === 'waiter'
                  ? 'bg-[#0F6E52] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Waiter / Staff</span>
            </button>
          </div>

          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52] mb-1.5">
            {portalRole === 'waiter' ? 'Floor Service Console' : 'Owner & Admin Console'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111315]">
            {portalRole === 'waiter' ? 'Waiter Floor Sign-In' : 'Owner Dashboard Sign-In'}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            {portalRole === 'waiter'
              ? 'View assigned dining tables, respond to guest waiter bells, track kitchen orders, and verify table payments.'
              : 'Manage your digital menu, UPI QR setup, NFC stands, table management, analytics, and waiter team access.'}
          </p>

          {authError && (
            <div className="mt-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogle}
            disabled={signingIn || !authReady}
            className="mt-7 w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F6E52] text-white text-sm font-semibold flex items-center justify-center gap-3 hover:bg-[#0B5640] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.43C16.77 4.1 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.27z"
              />
            </svg>
            <span>
              {signingIn
                ? 'Connecting to Google...'
                : portalRole === 'waiter'
                ? 'Continue as Waiter with Google'
                : 'Continue as Owner with Google'}
            </span>
          </button>

          <div className="mt-6 pt-5 border-t border-neutral-200 flex items-start gap-2.5 text-xs text-neutral-600 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#0F6E52] shrink-0 mt-0.5" />
            <p>
              {portalRole === 'waiter'
                ? 'Sign in with the Google email added by your restaurant owner under Settings → Waiters & Floor Staff.'
                : 'New venue hubs initialize automatically on first sign-in with sample dishes, UPI QR setup, and table NFC codes.'}
            </p>
          </div>
        </div>

        <p className="text-xs text-neutral-500 text-center lg:text-left">
          Want to preview a guest table experience first?{' '}
          <Link to="/r/the-grand-cafe" className="text-[#0F6E52] font-semibold hover:underline">
            Explore The Grand Cafe
          </Link>
        </p>
      </div>
    </div>
  );
}
