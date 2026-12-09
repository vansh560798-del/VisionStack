import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Check, Globe, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ASSETS, PLAN_CATALOG } from '../lib/demoData';

type BookId = 'menu' | 'service' | 'payments';

interface BookSpec {
  id: BookId;
  kicker: string;
  coverTitle: string[];
  subtitle: string;
  footer: string;
  coverColor: string;
  coverPhoto: string;
  coverAlt: string;
  detailTitle: string;
  year: string;
  description: string;
  steps: { title: string; body: string }[];
  prompt: string;
  review: string;
}

const BOOKS: BookSpec[] = [
  {
    id: 'menu',
    kicker: 'Field Manual · I',
    coverTitle: ['Digital', 'Menu'],
    subtitle: 'Table Confirm & Dish Order',
    footer: 'Tables · Cart · Kitchen',
    coverColor: '#363126',
    coverPhoto: ASSETS.heroNfcCard,
    coverAlt: 'NFC restaurant card on marble café table',
    detailTitle: 'Digital Menu & Table Order',
    year: '2026',
    description:
      'Every NFC tap or QR scan opens your restaurant hub and immediately confirms the guest’s table number before displaying your menu, chef photography, dietary filters, and an instant cart.',
    steps: [
      {
        title: 'Confirm table number on entry',
        body: 'Guests select or confirm their dining table, patio booth, or counter before ordering so kitchen tickets never land at the wrong seat.',
      },
      {
        title: 'Browse photography & dietary tags',
        body: 'Switch seamlessly between Vegetarian, Vegan, Non-Veg, or search dishes with an AI Dish Assistant grounded in your live ₹ pricing.',
      },
      {
        title: 'Build a shared table order',
        body: 'Diners adjust quantities directly inside the browser with no app downloads, add kitchen notes, and review their itemized ₹ total.',
      },
      {
        title: 'Route straight to your kitchen queue',
        body: 'Submitted dishes stream live into your Owner Console with status stages from New Order to Preparing, Served, and Completed.',
      },
    ],
    prompt:
      'Table #4 · 2× Black Truffle Tagliatelle (₹1,180) + 1× Kyoto Matcha Tiramisu (₹420) → Total ₹1,600 · Kitchen Note: "Serve pasta mild"',
    review:
      'Verify every active menu category, dish price in ₹, and chef signature badge directly inside your live mobile preview before printing table stands.',
  },
  {
    id: 'service',
    kicker: 'Field Manual · II',
    coverTitle: ['Table', 'Service'],
    subtitle: 'One-Tap Waiter Call',
    footer: 'Alerts · Staff · Timing',
    coverColor: '#945a3e',
    coverPhoto: ASSETS.grandCafeBanner,
    coverAlt: 'Sunlit European restaurant dining room',
    detailTitle: 'Waiter Call & Table Flow',
    year: '2026',
    description:
      'Eliminate waving across a crowded room. Diners summon a server straight from their table number with a clear request—water, cutlery, ordering help, or the final check.',
    steps: [
      {
        title: 'Trigger from hub or menu header',
        body: 'A dedicated Call Waiter action stays reachable on both the restaurant hub and inside the active digital menu.',
      },
      {
        title: 'Pre-filled table & quick reason',
        body: 'The guest’s active table number fills automatically with one-tap choices like Water & Cutlery, Ready to Order, or Request Bill.',
      },
      {
        title: 'Live dispatch on owner console',
        body: 'Waiter alerts ring immediately in your Live Orders & Waiter tab with elapsed time and custom table notes.',
      },
      {
        title: 'Acknowledge & resolve cleanly',
        body: 'Floor staff mark requests Acknowledged while heading over and Resolve once the table is taken care of.',
      },
    ],
    prompt:
      'Waiter Call · Table #7 · "Water & Cutlery" · Note: "Two extra glasses and child chair" · Status: Staff on the way (1m ago)',
    review:
      'Generate dedicated per-table QR codes and NFC card IDs in Table Management so table numbers auto-detect as soon as guests sit down.',
  },
  {
    id: 'payments',
    kicker: 'Field Manual · III',
    coverTitle: ['Direct', 'Pay'],
    subtitle: 'UPI QR & Owner Console',
    footer: 'Collect · Verify · Track',
    coverColor: '#566044',
    coverPhoto: ASSETS.dishTrufflePasta,
    coverAlt: 'Fresh truffle pasta dish served on stoneware',
    detailTitle: 'Direct Pay & Owner Console',
    year: '2026',
    description:
      'Collect exact ₹ bill amounts directly inside the web app via UPI deep links or dynamically generated QR codes—complete with UTR tracking, payment verification, and subscription reminders.',
    steps: [
      {
        title: 'Enter exact table bill or pay at checkout',
        body: 'Guests can pay their ordered cart total in one tap or use Send Payment to enter any custom ₹ bill amount.',
      },
      {
        title: 'Dynamic UPI QR & one-tap app launch',
        body: 'VisionStack builds a verified UPI payment string pre-filled with your merchant name, exact ₹ amount, and table reference.',
      },
      {
        title: 'Submit confirmation & optional UTR',
        body: 'Guests tap Send Payment to log the receipt on your dashboard, where managers verify and settle orders in real time.',
      },
      {
        title: 'Track tables, NFC scans & revenue',
        body: 'Monitor per-table NFC/QR scan telemetry, verified ₹ receipts, and late billing alerts from one calm editorial workspace.',
      },
    ],
    prompt:
      'upi://pay?pa=grandcafe@upi&pn=The+Grand+Cafe&am=1600&cu=INR&tn=Table+4+Order → UTR: 429812349012 · Verified in Owner Console',
    review:
      'Double-check your verified UPI ID in the Payment QR tab and run a ₹1 test submission on /r/the-grand-cafe before placing table cards.',
  },
];

const BLOSSOMS = [
  { x: '4%', size: '28px', r: '18deg', dur: '10s', delay: '-4s' },
  { x: '16%', size: '19px', r: '74deg', dur: '8.5s', delay: '-1s' },
  { x: '31%', size: '24px', r: '-20deg', dur: '11s', delay: '-7s' },
  { x: '44%', size: '17px', r: '48deg', dur: '9.5s', delay: '-5s' },
  { x: '58%', size: '27px', r: '12deg', dur: '12s', delay: '-8s' },
  { x: '69%', size: '20px', r: '92deg', dur: '9s', delay: '-3s' },
  { x: '79%', size: '30px', r: '32deg', dur: '11.5s', delay: '-6s' },
  { x: '89%', size: '22px', r: '-14deg', dur: '10.5s', delay: '-9s' },
  { x: '96%', size: '16px', r: '56deg', dur: '8s', delay: '-2s' },
];

export function LandingPage() {
  const { firebaseUser, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [selectedId, setSelectedId] = useState<BookId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<BookId | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const stageRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Record<BookId, HTMLButtonElement | null>>({
    menu: null,
    service: null,
    payments: null,
  });
  const detailScrollRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const toastTimerRef = useRef<number>(0);
  const frameRef = useRef<number>(0);
  const pointerRef = useRef({ nx: 0, ny: 0, cx: -10000, cy: -10000 });

  const mode = selectedId ? 'detail' : 'gallery';
  const activeBook = BOOKS.find((b) => b.id === selectedId) ?? BOOKS[1];

  const showToast = useCallback((msg: string) => {
    window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    setToastVisible(true);
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2000);
  }, []);

  const closeDetail = useCallback(() => {
    if (!selectedId) return;
    const prevId = selectedId;
    setSelectedId(null);
    const prevCard = cardRefs.current[prevId];
    if (prevCard) {
      prevCard.style.setProperty('--detail-yaw', '-5deg');
      prevCard.style.setProperty('--detail-pitch', '0deg');
      window.setTimeout(() => prevCard.focus({ preventScroll: true }), 350);
    }
    if (window.innerWidth > 900 && stageRef.current) {
      stageRef.current.scrollTop = 0;
    }
  }, [selectedId]);

  const openBook = (bookId: BookId) => {
    if (selectedId) return;
    setSelectedId(bookId);
    const card = cardRefs.current[bookId];
    if (card) {
      card.style.setProperty('--detail-yaw', '-5deg');
      card.style.setProperty('--detail-pitch', '0deg');
    }
    if (detailScrollRef.current) {
      detailScrollRef.current.scrollTop = 0;
    }
    window.setTimeout(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
      if (window.innerWidth > 900 && stageRef.current) {
        stageRef.current.scrollTop = 0;
      }
    }, 450);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pricingOpen) {
          setPricingOpen(false);
        } else if (menuOpen) {
          setMenuOpen(false);
        } else if (selectedId) {
          closeDetail();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, pricingOpen, selectedId, closeDetail]);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const applyParallax = () => {
      frameRef.current = 0;
      const { nx, ny, cx, cy } = pointerRef.current;

      if (selectedId) {
        const card = cardRefs.current[selectedId];
        if (!card) return;
        const bounds = card.getBoundingClientRect();
        const centerX = bounds.left + bounds.width / 2;
        const centerY = bounds.top + bounds.height / 2;
        const inView = cx >= 0 && cx <= window.innerWidth && cy >= 0 && cy <= window.innerHeight;
        const hReach = cx < centerX ? Math.max(centerX, 1) : Math.max(window.innerWidth - centerX, 1);
        const vReach = cy < centerY ? Math.max(centerY, 1) : Math.max(window.innerHeight - centerY, 1);
        const vx = inView ? Math.max(-1, Math.min(1, (cx - centerX) / hReach)) : -5 / 16;
        const vy = inView ? Math.max(-1, Math.min(1, (cy - centerY) / vReach)) : 0;
        card.style.setProperty('--detail-yaw', `${vx * 15}deg`);
        card.style.setProperty('--detail-pitch', `${vy * -9}deg`);
        return;
      }

      if (stageRef.current) {
        stageRef.current.style.setProperty('--mx', `${nx * 11}px`);
        stageRef.current.style.setProperty('--my', `${ny * 8}px`);
      }

      BOOKS.forEach((book, idx) => {
        const card = cardRefs.current[book.id];
        if (!card) return;
        const depth = idx === 1 ? 1 : 0.58;
        card.style.setProperty('--local-x', `${nx * 15 * depth}px`);
        card.style.setProperty('--local-y', `${ny * 9 * depth}px`);
      });
    };

    const handleMove = (e: PointerEvent) => {
      pointerRef.current = {
        nx: e.clientX / window.innerWidth - 0.5,
        ny: e.clientY / window.innerHeight - 0.5,
        cx: e.clientX,
        cy: e.clientY,
      };
      if (!frameRef.current) {
        frameRef.current = window.requestAnimationFrame(applyParallax);
      }
    };

    const handleLeave = () => {
      pointerRef.current = { nx: 0, ny: 0, cx: -10000, cy: -10000 };
      if (!frameRef.current) {
        frameRef.current = window.requestAnimationFrame(applyParallax);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerleave', handleLeave);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerleave', handleLeave);
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    };
  }, [selectedId]);

  const toggleSaveBook = (id: BookId) => {
    setSavedIds((prev) => {
      const next = !prev[id];
      showToast(next ? 'Volume saved to your reading list.' : 'Removed from your reading list.');
      return { ...prev, [id]: next };
    });
  };

  return (
    <main
      ref={stageRef}
      className="fm-stage"
      data-mode={mode}
      data-menu={menuOpen ? 'open' : 'closed'}
      aria-label="VisionStack interactive hospitality field library"
    >
      {/* Floating Editorial Topbar */}
      <header className="fm-topbar">
        <Link to="/" className="fm-brand" aria-label="VisionStack home">
          VisionStack
        </Link>
        <div className="fm-nav-actions">
          <button
            type="button"
            className="fm-icon-button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <span className="fm-menu-glyph" aria-hidden="true" />
          </button>
          <Link
            to={firebaseUser ? '/dashboard' : '/login'}
            className="fm-ticket-button"
          >
            {firebaseUser ? 'Dashboard' : 'Get Started'}
          </Link>
        </div>
      </header>

      {/* Giant Italic Background Word */}
      <h1 className="fm-hero-word" aria-hidden="true">
        Tables
      </h1>

      {/* 3D Interactive Book Gallery */}
      <section className="fm-gallery" aria-label="VisionStack hospitality field manuals">
        {BOOKS.map((book) => {
          const isSelected = selectedId === book.id;
          return (
            <button
              key={book.id}
              ref={(el) => {
                cardRefs.current[book.id] = el;
              }}
              type="button"
              data-book={book.id}
              data-hovered={hoveredId === book.id ? 'true' : 'false'}
              tabIndex={selectedId ? -1 : 0}
              onClick={() => openBook(book.id)}
              onPointerEnter={() => setHoveredId(book.id)}
              onPointerLeave={() => setHoveredId((prev) => (prev === book.id ? null : prev))}
              aria-label={`Open ${book.detailTitle} details`}
              style={{ '--cover-color': book.coverColor } as React.CSSProperties}
              className={`fm-book-card ${isSelected ? 'selected' : ''}`}
            >
              <span className="fm-book" aria-hidden="true">
                <span className="fm-book-shadow" />
                <span className="fm-book-back" />
                <span className="fm-page-block" />
                <span className="fm-page-fan">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="fm-front-cover">
                  <img
                    src={book.coverPhoto}
                    alt={book.coverAlt}
                    referrerPolicy="no-referrer"
                    className="fm-cover-photo"
                  />
                  <span className="fm-cover-wash" />
                  <span className="fm-cover-copy">
                    <span className="fm-cover-kicker">{book.kicker}</span>
                    <span className="fm-cover-title">
                      {book.coverTitle.map((line, i) => (
                        <span key={line}>
                          {line}
                          {i < book.coverTitle.length - 1 && <br />}
                        </span>
                      ))}
                    </span>
                    <span className="fm-cover-subtitle">{book.subtitle}</span>
                    <span />
                    <span className="fm-cover-footer">{book.footer}</span>
                  </span>
                </span>
                <span className="fm-open-badge">Open</span>
              </span>
            </button>
          );
        })}
      </section>

      {/* Open Book Editorial Detail View */}
      <section
        className="fm-detail-panel"
        aria-live="polite"
        aria-hidden={!selectedId}
        {...(!selectedId ? { inert: true } : {})}
      >
        <h2 className="fm-detail-title">{activeBook.detailTitle}</h2>
        <div
          ref={detailScrollRef}
          className="fm-detail-scroll"
          tabIndex={0}
          aria-label="Field guide details"
        >
          <p className="fm-detail-description">{activeBook.description}</p>

          <section className="fm-doc-section" aria-labelledby="fm-steps-label">
            <p className="fm-doc-label" id="fm-steps-label">
              How it works at the table
            </p>
            <ol className="fm-doc-steps">
              {activeBook.steps.map((step) => (
                <li key={step.title}>
                  <span className="fm-doc-step-copy">
                    <strong>{step.title}</strong>
                    <span>{step.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="fm-doc-section" aria-labelledby="fm-ticket-label">
            <p className="fm-doc-label" id="fm-ticket-label">
              Live payload example
            </p>
            <div className="fm-prompt-block">
              <code>{activeBook.prompt}</code>
            </div>
          </section>

          <section className="fm-doc-section" aria-labelledby="fm-review-label">
            <p className="fm-doc-label" id="fm-review-label">
              Before you launch
            </p>
            <p className="fm-doc-review">{activeBook.review}</p>
          </section>
        </div>

        <div className="fm-bottom-dock">
          <div className="fm-meta-row" aria-label="Field edition and publication year">
            <div className="fm-stars" aria-label="Field edition">
              <span>✦</span>
              <span>✦</span>
              <span>✦</span>
              <span>✦</span>
              <span className="dim">◇</span>
            </div>
            <span className="fm-meta-divider" aria-hidden="true" />
            <span className="fm-review-source">Field Notes</span>
            <span className="fm-year">{activeBook.year}</span>
          </div>
          <hr className="fm-detail-rule" />
          <div className="fm-action-rail" aria-label="Hospitality hub actions">
            <Link
              to={activeBook.id === 'menu' ? '/r/the-grand-cafe?view=menu' : '/r/the-grand-cafe'}
              className="fm-pill primary-paper"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>{activeBook.id === 'menu' ? 'Open Digital Menu' : 'Live Guest Demo'}</span>
            </Link>
            <button
              type="button"
              onClick={() => setPricingOpen(true)}
              className="fm-pill"
            >
              Plans (₹)
            </button>
            <button
              type="button"
              onClick={() => navigate(firebaseUser ? '/dashboard' : '/login')}
              className="fm-pill"
            >
              {firebaseUser ? 'Dashboard' : 'Launch Hub'}
            </button>
            <button
              type="button"
              onClick={() => toggleSaveBook(activeBook.id)}
              aria-label="Bookmark volume"
              aria-pressed={Boolean(savedIds[activeBook.id])}
              className="fm-pill icon-only"
            >
              <Bookmark className="w-[18px] h-[18px]" fill={savedIds[activeBook.id] ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </section>

      {/* Top Center Close Button for Detail Mode */}
      <button
        ref={closeBtnRef}
        type="button"
        onClick={closeDetail}
        tabIndex={selectedId ? 0 : -1}
        aria-label="Close detail view"
        className="fm-close-button"
      >
        ×
      </button>

      {/* Subtle Falling Blossoms in Detail Mode */}
      <div className="fm-blossom-field" aria-hidden="true">
        {BLOSSOMS.map((b, i) => (
          <span
            key={i}
            className="fm-blossom"
            style={
              {
                '--blossom-x': b.x,
                '--blossom-size': b.size,
                '--blossom-r': b.r,
                '--blossom-duration': b.dur,
                '--blossom-delay': b.delay,
              } as React.CSSProperties
            }
          >
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        ))}
      </div>

      {/* Fullscreen Blurred Navigation Overlay */}
      <nav
        className="fm-menu-layer"
        aria-label="Site navigation"
        {...(!menuOpen ? { inert: true } : {})}
      >
        <ul className="fm-menu-list">
          <li>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (selectedId) closeDetail();
              }}
              className="fm-menu-link"
            >
              Volumes
            </button>
          </li>
          <li>
            <Link
              to="/r/the-grand-cafe?view=menu"
              onClick={() => setMenuOpen(false)}
              className="fm-menu-link"
            >
              Digital Menu
            </Link>
          </li>
          <li>
            <Link
              to="/r/the-grand-cafe"
              onClick={() => setMenuOpen(false)}
              className="fm-menu-link"
            >
              Live Demo
            </Link>
          </li>
          <li>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setPricingOpen(true);
              }}
              className="fm-menu-link"
            >
              Plans (₹)
            </button>
          </li>
          <li>
            <Link
              to={firebaseUser ? '/dashboard' : '/login'}
              onClick={() => setMenuOpen(false)}
              className="fm-menu-link"
            >
              {firebaseUser ? 'Owner Dashboard' : 'Owner Sign In'}
            </Link>
          </li>
          <li>
            <Link
              to={firebaseUser ? '/waiter' : '/login?role=waiter'}
              onClick={() => setMenuOpen(false)}
              className="fm-menu-link"
            >
              Waiter Console
            </Link>
          </li>
          {isAdmin && (
            <li>
              <Link
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className="fm-menu-link"
              >
                Super Admin
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {/* Quiet Editorial Plans & Pricing Modal (INR ₹) */}
      {pricingOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-[#1d1a15]/85 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Subscription plans in Indian Rupees"
          onClick={() => setPricingOpen(false)}
        >
          <div
            className="bg-[#eadfc7] text-[#29251d] border border-[#3d3123]/25 rounded-3xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#3d3123]/15">
              <div>
                <p className="text-xs italic font-semibold uppercase tracking-[0.14em] text-[#a96346]">
                  Venue Editions · INR (₹)
                </p>
                <h2 className="text-3xl sm:text-4xl italic font-semibold text-[#29251d] mt-1 tracking-tight">
                  Simple monthly hospitality plans
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPricingOpen(false)}
                className="w-10 h-10 rounded-full border border-[#3d3123]/20 bg-[#f7edd9] text-[#29251d] flex items-center justify-center hover:bg-white transition-colors cursor-pointer shrink-0"
                aria-label="Close pricing"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 font-sans">
              {(['starter', 'growth', 'enterprise'] as const).map((planKey) => {
                const plan = PLAN_CATALOG[planKey];
                const featured = planKey === 'growth';
                return (
                  <div
                    key={planKey}
                    className={`rounded-2xl p-5 flex flex-col justify-between border ${
                      featured
                        ? 'bg-[#29251d] text-[#eee2ca] border-[#29251d]'
                        : 'bg-[#faf4e8] text-[#29251d] border-[#3d3123]/15'
                    }`}
                  >
                    <div>
                      <p
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          featured ? 'text-[#c3a47b]' : 'text-[#a96346]'
                        }`}
                      >
                        {plan.audience}
                      </p>
                      <h3 className="font-editorial italic text-2xl font-semibold mt-1">
                        {plan.name}
                      </h3>
                      <div className="mt-4 flex items-baseline gap-1">
                        <span className="text-3xl font-bold font-mono tabular-nums">
                          ₹{plan.price.toLocaleString('en-IN')}
                        </span>
                        <span
                          className={`text-xs ${
                            featured ? 'text-[#c5b79e]' : 'text-[#6c5e4a]'
                          }`}
                        >
                          / month
                        </span>
                      </div>
                      <ul className="mt-5 space-y-2.5 text-xs">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check
                              className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                                featured ? 'text-[#c3a47b]' : 'text-[#5f684f]'
                              }`}
                            />
                            <span className={featured ? 'text-[#eadfc7]' : 'text-[#43392b]'}>
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      to={firebaseUser ? '/dashboard' : '/login'}
                      onClick={() => setPricingOpen(false)}
                      className={`mt-6 py-2.5 px-4 rounded-xl text-xs font-semibold text-center transition-colors ${
                        featured
                          ? 'bg-[#eadfc7] text-[#29251d] hover:bg-[#f7edd9]'
                          : 'bg-[#29251d] text-[#eee2ca] hover:bg-[#3a382b]'
                      }`}
                    >
                      {firebaseUser ? 'Open Dashboard' : `Choose ${plan.name}`}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quiet Editorial Bottom Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed z-[80] bottom-6 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full border border-white/15 bg-[#242019]/90 text-[#eadfc7] text-xs font-sans font-semibold shadow-xl backdrop-blur-md transition-all duration-300 pointer-events-none ${
          toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        {toastMsg}
      </div>
    </main>
  );
}
