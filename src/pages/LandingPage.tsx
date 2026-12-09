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
  const { firebaseUser, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-[#111315] flex flex-col">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-[#0F6E52] text-white flex items-center justify-center">
              <Nfc className="w-4 h-4" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[#111315]">VisionStack</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
            <a href="#features" className="hover:text-[#111315] transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-[#111315] transition-colors">
              How it works
            </a>
            <Link to="/r/the-grand-cafe?view=menu" className="hover:text-[#111315] transition-colors">
              Digital Menu
            </Link>
            <Link to="/r/the-grand-cafe" className="hover:text-[#111315] transition-colors">
              Live Demo
            </Link>
            <a href="#pricing" className="hover:text-[#111315] transition-colors">
              Pricing (₹)
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:text-[#111315] hover:bg-neutral-100"
              >
                <Shield className="w-3.5 h-3.5 text-[#0F6E52]" />
                <span>Admin</span>
              </Link>
            )}
            <Link
              to={firebaseUser ? '/waiter' : '/login?role=waiter'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-[#111315] hover:bg-neutral-50 transition-colors"
            >
              <BellRing className="w-3.5 h-3.5 text-[#0F6E52]" />
              <span>Waiter Console</span>
            </Link>
            <Link
              to={firebaseUser ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] transition-colors"
            >
              <span>{firebaseUser ? 'Owner Dashboard' : 'Owner Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm font-medium text-neutral-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111315]"
              >
                Features
              </a>
              <Link
                to="/r/the-grand-cafe?view=menu"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111315]"
              >
                Digital Menu Demo
              </Link>
              <Link
                to="/r/the-grand-cafe"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111315]"
              >
                Live Restaurant Hub
              </Link>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111315]"
              >
                Pricing (₹)
              </a>
            </div>
            <div className="pt-2 border-t border-neutral-100 grid grid-cols-2 gap-2">
              <Link
                to={firebaseUser ? '/waiter' : '/login?role=waiter'}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-3 rounded-xl border border-neutral-200 text-center text-xs font-semibold text-[#111315]"
              >
                Waiter Console
              </Link>
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 px-3 rounded-xl bg-[#0F6E52] text-center text-xs font-semibold text-white"
              >
                {firebaseUser ? 'Owner Dashboard' : 'Owner Sign In'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Split Hero Section */}
      <section className="bg-[#F7F8F7] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#0F6E52] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NFC Table Cards &amp; QR Hospitality Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#111315] leading-[1.1]">
              One tap at the table.
              <span className="text-[#0F6E52]"> Menu, waiter call &amp; UPI pay.</span>
            </h1>

            <p className="text-base sm:text-lg text-neutral-600 leading-relaxed max-w-xl">
              Turn every dining table into a fast digital hub. Guests confirm their table number on
              entry, order dishes in-app, call a waiter with one tap, and send exact ₹ UPI payments
              straight to your console.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F6E52] text-white text-sm font-semibold hover:bg-[#0B5640] transition-colors shadow-xs"
              >
                <span>{firebaseUser ? 'Go to Owner Dashboard' : 'Launch Restaurant Hub'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/r/the-grand-cafe?view=menu"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-neutral-200 text-[#111315] text-sm font-semibold hover:bg-neutral-50 transition-colors"
              >
                <UtensilsCrossed className="w-4 h-4 text-[#0F6E52]" />
                <span>Open Digital Menu</span>
              </Link>
              <Link
                to="/r/the-grand-cafe"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-semibold text-neutral-700 hover:text-[#111315] transition-colors"
              >
                <span>Live Hub Demo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-neutral-200/80 max-w-lg text-xs">
              <div>
                <p className="font-bold text-lg font-mono tabular-nums text-[#111315]">0 apps</p>
                <p className="text-neutral-500">Runs in mobile browser</p>
              </div>
              <div>
                <p className="font-bold text-lg font-mono tabular-nums text-[#111315]">₹ INR</p>
                <p className="text-neutral-500">Direct UPI QR &amp; billing</p>
              </div>
              <div>
                <p className="font-bold text-lg font-mono tabular-nums text-[#111315]">2 consoles</p>
                <p className="text-neutral-500">Owner &amp; Waiter portals</p>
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
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                      Table #04 · Scanned via NFC
                    </span>
                    <p className="text-base font-bold mt-0.5">The Grand Cafe</p>
                    <p className="text-xs text-white/80">Menu, Waiter Bell &amp; Instant UPI Pay</p>
                  </div>
                </div>

                <div className="sm:col-span-5 flex flex-col justify-between gap-3 bg-[#F7F8F7] border border-neutral-200 rounded-2xl p-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                      <span>Live Table Flow</span>
                      <span className="w-2 h-2 rounded-full bg-[#0F6E52]" />
                    </div>
                    <div className="rounded-xl bg-white border border-neutral-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#111315]">1. Table Confirmed</p>
                      <p className="text-neutral-500 mt-0.5">Guest enters Table #4</p>
                    </div>
                    <div className="rounded-xl bg-white border border-neutral-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#111315]">2. Dish Order &amp; Bell</p>
                      <p className="text-neutral-500 mt-0.5">2× Truffle Pasta · ₹1,360</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs">
                      <p className="font-semibold text-[#0F6E52]">3. UPI Paid in App</p>
                      <p className="text-[#0F6E52]/80 mt-0.5">Verified on Waiter Console</p>
                    </div>
                  </div>
                  <Link
                    to="/r/the-grand-cafe?view=menu"
                    className="w-full py-2 px-3 rounded-xl bg-[#111315] text-white text-xs font-semibold text-center hover:bg-neutral-800 transition-colors"
                  >
                    Try Guest Menu Flow
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52]">
              Built for busy dining rooms
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#111315] mt-1.5">
              Everything guests and staff need from one table card
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 mt-2">
              Separate portals for Restaurant Owners and Waiters keep floor operations fast while
              protecting menu edits, billing, and analytics.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: UtensilsCrossed,
                title: 'Table-Prompted Digital Menu',
                desc: 'Opening the menu immediately prompts guests for their table number, then unlocks categories, dietary filters, cart ordering, and an AI Dish Assistant.',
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
                desc: 'Waiters sign in to /waiter for live sound chimes, urgent waiter bells, kitchen order status progression, table notes, and payment verification.',
              },
              {
                icon: Store,
                title: 'Full Owner & Admin Console',
                desc: 'Manage restaurant branding, menu pricing, table QR tent cards, NFC stands, team waiter access, and live analytics from /dashboard.',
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
                  className="bg-[#F7F8F7] border border-neutral-200 rounded-2xl p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0F6E52] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#111315]">{feat.title}</h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Role Split Showcase: Owner vs Waiter */}
      <section id="workflow" className="py-16 bg-[#F7F8F7] border-y border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-100 text-[#111315] text-xs font-semibold">
                <LayoutGrid className="w-3.5 h-3.5 text-[#0F6E52]" />
                <span>For Restaurant Owners</span>
              </span>
              <h3 className="text-2xl font-bold text-[#111315]">Owner Management Console</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Configure your venue profile, upload dish photos &amp; ₹ pricing, customize hub
                appearance, print per-table QR codes, and invite floor waiters by Google email.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={firebaseUser ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111315] text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
              >
                <span>{firebaseUser ? 'Open Owner Console' : 'Owner Sign In'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/r/the-grand-cafe"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold text-[#111315] hover:bg-neutral-50"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#0F6E52]" />
                <span>Preview Guest Hub</span>
              </Link>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[#0F6E52] text-xs font-semibold">
                <BellRing className="w-3.5 h-3.5" />
                <span>For Waiters &amp; Floor Staff</span>
              </span>
              <h3 className="text-2xl font-bold text-[#111315]">Waiter Floor Console</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                A distraction-free live shift view built for tablets and phones: respond to guest
                waiter bells, advance kitchen tickets to Served, update table status, and verify
                incoming UPI receipts.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={firebaseUser ? '/waiter' : '/login?role=waiter'}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F6E52] text-white text-xs font-semibold hover:bg-[#0B5640] transition-colors"
              >
                <span>{firebaseUser ? 'Open Waiter Console' : 'Waiter Floor Sign In'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/r/the-grand-cafe?view=menu"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold text-[#111315] hover:bg-neutral-50"
              >
                <QrCode className="w-3.5 h-3.5 text-[#0F6E52]" />
                <span>Test Menu Ordering</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section (INR ₹) */}
      <section id="pricing" className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6E52]">
              Pricing · INR (₹)
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#111315] mt-1.5">
              Simple monthly hospitality plans
            </h2>
            <p className="text-sm text-neutral-600 mt-2">
              Start free with instant demo data and scale across tables, patio stands, and venues.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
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
                      <span className="text-3xl font-bold font-mono tabular-nums">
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
                          <span className={featured ? 'text-neutral-200' : 'text-neutral-700'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={firebaseUser ? '/dashboard' : '/login'}
                    className={`mt-6 py-2.5 px-4 rounded-xl text-xs font-semibold text-center transition-colors ${
                      featured
                        ? 'bg-[#0F6E52] text-white hover:bg-[#0B5640]'
                        : 'bg-[#111315] text-white hover:bg-neutral-800'
                    }`}
                  >
                    {firebaseUser ? 'Open Dashboard' : `Choose ${plan.name}`}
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
            <Nfc className="w-4 h-4 text-[#0F6E52]" />
            <span>VisionStack · NFC &amp; QR Restaurant Hub</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/r/the-grand-cafe" className="hover:text-[#111315]">
              Live Demo
            </Link>
            <Link to="/r/the-grand-cafe?view=menu" className="hover:text-[#111315]">
              Digital Menu
            </Link>
            <Link to="/login" className="hover:text-[#111315]">
              Owner Sign In
            </Link>
            <Link to="/login?role=waiter" className="hover:text-[#111315]">
              Waiter Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
