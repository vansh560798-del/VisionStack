import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Check,
  ChefHat,
  ExternalLink,
  LayoutGrid,
  Menu,
  Nfc,
  QrCode,
  Shield,
  Smartphone,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSETS, PLAN_CATALOG } from '../lib/demoData';

export function LandingPage() {
  const { firebaseUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-[#111315] flex flex-col">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            <span className="w-8 h-8 rounded-lg bg-[#0F6E52] text-white flex items-center justify-center shrink-0">
              <Nfc className="w-4 h-4" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[#111315]">VisionStack</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-neutral-600">
            <a href="#features" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#dashboards" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              All Dashboards
            </a>
            <Link to="/r/the-grand-cafe?view=menu" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Digital Menu
            </Link>
            <Link to="/r/the-grand-cafe" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Live Demo
            </Link>
            <a href="#pricing" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Pricing (₹)
            </a>
          </nav>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <Link
              to={firebaseUser ? '/admin' : '/login?role=admin'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:text-[#111315] hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
              <span>Super Admin</span>
            </Link>
            <Link
              to={firebaseUser ? '/waiter' : '/login?role=waiter'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
              <span>Waiter Console</span>
            </Link>
            <Link
              to={firebaseUser ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{firebaseUser ? 'Owner Dashboard' : 'Owner Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-neutral-700 hover:bg-neutral-100 cursor-pointer shrink-0"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1 text-sm font-medium text-neutral-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center hover:text-[#111315]"
              >
                Features
              </a>
              <a
                href="#dashboards"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center hover:text-[#111315]"
              >
                All Dashboards
              </a>
              <Link
                to="/r/the-grand-cafe?view=menu"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center hover:text-[#111315]"
              >
                Digital Menu Demo
              </Link>
              <Link
                to="/r/the-grand-cafe"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center hover:text-[#111315]"
              >
                Live Restaurant Hub
              </Link>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center hover:text-[#111315]"
              >
                Pricing (₹)
              </a>
            </div>
            <div className="pt-3 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center px-3 rounded-xl bg-[#0F6E52] text-xs font-semibold text-white whitespace-nowrap"
              >
                {firebaseUser ? 'Owner Dashboard' : 'Owner Sign In'}
              </Link>
              <Link
                to={firebaseUser ? '/waiter' : '/login?role=waiter'}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center px-3 rounded-xl border border-neutral-200 text-xs font-semibold text-[#111315] whitespace-nowrap"
              >
                Waiter Console
              </Link>
              <Link
                to={firebaseUser ? '/admin' : '/login?role=admin'}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-semibold text-[#111315] whitespace-nowrap"
              >
                Super Admin
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Split Hero Section */}
      <section className="bg-[#F7F8F7] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#0F6E52] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>NFC Table Cards &amp; QR Hospitality Platform</span>
            </div>

            <h1 className="text-3xl sm:text-4xl xl:text-5xl font-extrabold tracking-tight text-[#111315] leading-[1.12] text-balance">
              One tap at the table.
              <span className="text-[#0F6E52]"> Menu, waiter call &amp; UPI pay.</span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-neutral-600 leading-relaxed max-w-xl">
              Turn every dining table into a fast digital hub. Guests confirm their table number on
              entry, order dishes in-app, call a waiter with one tap, and send exact ₹ UPI payments
              straight to your floor consoles.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#0F6E52] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5640] transition-colors shadow-xs whitespace-nowrap"
              >
                <span>{firebaseUser ? 'Owner Dashboard' : 'Launch Restaurant Hub'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to="/r/the-grand-cafe?view=menu"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white border border-neutral-200 text-[#111315] text-xs sm:text-sm font-semibold hover:bg-neutral-50 transition-colors whitespace-nowrap"
              >
                <UtensilsCrossed className="w-4 h-4 text-[#0F6E52] shrink-0" />
                <span>Open Digital Menu</span>
              </Link>
              <a
                href="#dashboards"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-neutral-700 hover:text-[#111315] transition-colors whitespace-nowrap"
              >
                <span>All 4 Portals</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-3 sm:gap-5 border-t border-neutral-200/80 max-w-lg">
              <div className="min-w-0">
                <p className="font-bold text-base sm:text-lg font-mono tabular-nums text-[#111315] whitespace-nowrap">
                  0 apps
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 leading-snug mt-0.5">
                  Runs in browser
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-bold text-base sm:text-lg font-mono tabular-nums text-[#111315] whitespace-nowrap">
                  ₹ INR
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 leading-snug mt-0.5">
                  Direct UPI billing
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-bold text-base sm:text-lg font-mono tabular-nums text-[#111315] whitespace-nowrap">
                  3 consoles
                </p>
                <p className="text-[11px] sm:text-xs text-neutral-500 leading-snug mt-0.5">
                  Owner, Waiter &amp; Admin
                </p>
              </div>
            </div>
          </div>

          {/* Visual Showcase Card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-neutral-200 rounded-3xl p-4 sm:p-5 shadow-xl">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                <div className="sm:col-span-7 rounded-2xl overflow-hidden bg-neutral-100 relative min-h-[240px]">
                  <img
                    src={ASSETS.heroNfcCard}
                    alt="NFC table stand on restaurant dining table"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                      Table #04 · Scanned via NFC
                    </span>
                    <p className="text-base font-bold mt-0.5 leading-snug">The Grand Cafe</p>
                    <p className="text-xs text-white/85 leading-snug">
                      Menu, Waiter Bell &amp; Instant UPI Pay
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-5 flex flex-col justify-between gap-3 bg-[#F7F8F7] border border-neutral-200 rounded-2xl p-3.5 sm:p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                      <span className="truncate">Live Table Flow</span>
                      <span className="w-2 h-2 rounded-full bg-[#0F6E52] shrink-0" />
                    </div>
                    <div className="rounded-xl bg-white border border-neutral-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#111315] leading-snug">1. Table Confirmed</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5 leading-snug">Guest enters Table #4</p>
                    </div>
                    <div className="rounded-xl bg-white border border-neutral-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#111315] leading-snug">2. Dish Order &amp; Bell</p>
                      <p className="text-[11px] text-neutral-500 mt-0.5 leading-snug tabular-nums">
                        2× Truffle Pasta · ₹640
                      </p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#0F6E52] leading-snug">3. UPI Paid in App</p>
                      <p className="text-[11px] text-[#0F6E52]/85 mt-0.5 leading-snug">
                        Verified on Waiter Console
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/r/the-grand-cafe?view=menu"
                    className="w-full py-2.5 px-3 rounded-xl bg-[#111315] text-white text-xs font-semibold text-center hover:bg-neutral-800 transition-colors whitespace-nowrap"
                  >
                    Try Guest Menu Flow
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All Dashboards & Portals Hub */}
      <section id="dashboards" className="py-14 lg:py-18 bg-white border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52]">
                Role-Based Portals
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111315] mt-1">
                All Dashboards &amp; Live Consoles
              </h2>
              <p className="text-sm text-neutral-600 mt-1.5 leading-relaxed">
                Every user role has a separate, focused workspace—jump straight to Owner, Waiter,
                Super Admin, or the Guest Table Hub below.
              </p>
            </div>
            <Link
              to="/r/the-grand-cafe"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-neutral-200 bg-[#F7F8F7] text-xs font-semibold text-[#111315] hover:bg-neutral-100 whitespace-nowrap self-start md:self-auto"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
              <span>Open Guest Table Hub</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 1. Owner Dashboard */}
            <div className="bg-[#F7F8F7] border border-neutral-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315]">
                    <LayoutGrid className="w-4 h-4 text-[#0F6E52] shrink-0" />
                    <span>Owner Console</span>
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500">/dashboard</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#111315] leading-snug">
                  Restaurant Owner Dashboard
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Configure venue branding, menu items &amp; ₹ pricing, UPI payment QR, NFC/QR
                  table stands, traffic analytics, and floor waiter invites.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200/80">
                <Link
                  to={firebaseUser ? '/dashboard' : '/login'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111315] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap"
                >
                  <span>{firebaseUser ? 'Open Owner Console' : 'Owner Sign In'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
                <Link
                  to="/r/the-grand-cafe"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap"
                >
                  <span>Preview Hub</span>
                </Link>
              </div>
            </div>

            {/* 2. Waiter Floor Console */}
            <div className="bg-[#F7F8F7] border border-neutral-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6E52]">
                    <BellRing className="w-4 h-4 shrink-0" />
                    <span>Floor Staff</span>
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500">/waiter</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#111315] leading-snug">
                  Waiter Floor Console
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Built for dining floor tablets and phones: respond to guest waiter bells, move
                  kitchen tickets to Served, update table status, and verify ₹ UPI payments.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200/80">
                <Link
                  to={firebaseUser ? '/waiter' : '/login?role=waiter'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] transition-colors whitespace-nowrap"
                >
                  <span>{firebaseUser ? 'Open Waiter Console' : 'Waiter Sign In'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
                <Link
                  to="/r/the-grand-cafe?view=menu"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#0F6E52] shrink-0" />
                  <span>Guest Menu</span>
                </Link>
              </div>
            </div>

            {/* 3. Super Admin Console */}
            <div className="bg-[#111315] text-white border border-[#111315] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Shield className="w-4 h-4 shrink-0" />
                    <span>Platform Control</span>
                  </span>
                  <span className="font-mono text-[11px] text-neutral-400">/admin</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                  Super Admin Dashboard
                </h3>
                <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                  Monitor every registered venue, pause or activate restaurant hubs, manage monthly
                  ₹ plans, track platform MRR, and send overdue payment reminders.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <Link
                  to={firebaseUser ? '/admin' : '/login?role=admin'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#111315] text-xs font-semibold hover:bg-neutral-100 transition-colors whitespace-nowrap"
                >
                  <span>{firebaseUser ? 'Open Super Admin' : 'Super Admin Sign In'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-14 lg:py-18 bg-[#F7F8F7] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52]">
              Built for busy dining rooms
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111315] mt-1">
              Everything guests and staff need from one table card
            </h2>
            <p className="text-sm text-neutral-600 mt-1.5 leading-relaxed">
              Dedicated dashboards keep floor staff fast while owners manage menus and super
              admins oversee platform billing.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: UtensilsCrossed,
                title: 'Table-Prompted Digital Menu',
                desc: 'Opening the menu prompts guests for their table number, then unlocks categories, dietary filters, cart ordering, and an AI Dish Assistant.',
              },
              {
                icon: BellRing,
                title: 'One-Tap Waiter Call',
                desc: 'Guests summon a server for water, cutlery, ordering help, or the check without waving across the floor.',
              },
              {
                icon: Wallet,
                title: 'Direct ₹ UPI & App Payments',
                desc: 'Generate dynamic UPI deep links and QR codes pre-filled with exact ₹ bill totals and UTR confirmation tracking.',
              },
              {
                icon: ChefHat,
                title: 'Dedicated Waiter Floor Console',
                desc: 'Waiters sign in to /waiter for live sound chimes, urgent waiter bells, kitchen order status, table notes, and payment verification.',
              },
              {
                icon: Store,
                title: 'Full Owner & Admin Consoles',
                desc: 'Owners manage venue branding, dishes & QR cards at /dashboard; Super Admins monitor all venues & billing at /admin.',
              },
              {
                icon: BarChart3,
                title: 'Per-Table QR & NFC Telemetry',
                desc: 'Track scans and link taps per dining table, patio zone, or host stand with zero cookies or intrusive tracking.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F6E52] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-[#111315] leading-snug">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section (INR ₹) */}
      <section id="pricing" className="py-14 lg:py-18 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52]">
              Pricing · INR (₹)
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111315] mt-1">
              Simple monthly hospitality plans
            </h2>
            <p className="text-sm text-neutral-600 mt-1.5">
              Start free with instant demo data and scale across tables, patio stands, and venues.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-3 gap-6">
            {(['starter', 'growth', 'enterprise'] as const).map((planKey) => {
              const plan = PLAN_CATALOG[planKey];
              const featured = planKey === 'growth';
              return (
                <div
                  key={planKey}
                  className={`rounded-2xl p-6 flex flex-col justify-between border ${
                    featured
                      ? 'bg-[#111315] text-white border-[#111315] shadow-lg'
                      : 'bg-[#F7F8F7] text-[#111315] border-neutral-200'
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        featured ? 'text-emerald-400' : 'text-[#0F6E52]'
                      }`}
                    >
                      {plan.audience}
                    </p>
                    <h3 className="text-xl font-bold mt-1">{plan.name}</h3>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums">
                        ₹{plan.price.toLocaleString('en-IN')}
                      </span>
                      <span className={`text-xs ${featured ? 'text-neutral-400' : 'text-neutral-500'}`}>
                        / month
                      </span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              featured ? 'text-emerald-400' : 'text-[#0F6E52]'
                            }`}
                          />
                          <span className={`leading-snug ${featured ? 'text-neutral-200' : 'text-neutral-700'}`}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={firebaseUser ? '/dashboard' : '/login'}
                    className={`mt-6 py-2.5 px-4 rounded-xl text-xs font-semibold text-center transition-colors whitespace-nowrap ${
                      featured
                        ? 'bg-[#0F6E52] text-white hover:bg-[#0B5640]'
                        : 'bg-[#111315] text-white hover:bg-neutral-800'
                    }`}
                  >
                    {firebaseUser ? 'Open Owner Dashboard' : `Choose ${plan.name}`}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-neutral-200 bg-[#F7F8F7] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-2 font-semibold text-[#111315]">
            <Nfc className="w-4 h-4 text-[#0F6E52] shrink-0" />
            <span>VisionStack · NFC &amp; QR Restaurant Hub</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link to="/r/the-grand-cafe" className="hover:text-[#111315] whitespace-nowrap">
              Guest Hub Demo
            </Link>
            <Link to="/r/the-grand-cafe?view=menu" className="hover:text-[#111315] whitespace-nowrap">
              Digital Menu
            </Link>
            <Link to={firebaseUser ? '/dashboard' : '/login'} className="hover:text-[#111315] whitespace-nowrap">
              Owner Console
            </Link>
            <Link to={firebaseUser ? '/waiter' : '/login?role=waiter'} className="hover:text-[#111315] whitespace-nowrap">
              Waiter Console
            </Link>
            <Link to={firebaseUser ? '/admin' : '/login?role=admin'} className="hover:text-[#111315] whitespace-nowrap">
              Super Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
