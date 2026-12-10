import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BellRing,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Instagram,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Minus,
  Phone,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Share2,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  DietaryType,
  DirectPayment,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Restaurant,
  RestaurantLink,
  TableOrder,
  WaiterCall,
} from '../types';
import { DishAssistantDrawer } from './DishAssistantDrawer';
import {
  CallWaiterModal,
  CartEntry,
  DirectPayModal,
  GuestActivityModal,
  OrderCheckoutSheet,
  TablePromptModal,
} from './GuestServiceSheets';
import { LinkIcon } from './LinkIcon';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  formatCurrency,
  isValidImageSrc,
  normalizeCurrencySymbol,
  sanitizeExternalUrl,
} from '../lib/validation';

interface RestaurantHubViewProps {
  restaurant: Restaurant;
  links: RestaurantLink[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  paymentMethod: PaymentMethod | null;
  compactPreview?: boolean;
  cardCode?: string;
  explicitTable?: string;
  initialView?: 'hub' | 'menu';
  onLinkClick?: (link: RestaurantLink) => void;
  onShare?: () => void;
}

const FONT_CLASS_MAP: Record<Restaurant['theme']['fontFamily'], string> = {
  jakarta: 'font-[Plus_Jakarta_Sans,sans-serif]',
  cormorant: 'font-[Cormorant_Garamond,Georgia,serif]',
  playfair: 'font-[Playfair_Display,Georgia,serif]',
  fraunces: 'font-[Fraunces,Georgia,serif]',
  dm: 'font-[DM_Sans,sans-serif]',
};

const RADIUS_CLASS_MAP: Record<Restaurant['theme']['buttonShape'], string> = {
  sharp: 'rounded-md',
  rounded: 'rounded-2xl',
  pill: 'rounded-full',
};

const SPACING_CLASS_MAP: Record<Restaurant['theme']['cardSpacing'], string> = {
  compact: 'gap-2.5',
  comfortable: 'gap-3.5',
  spacious: 'gap-5',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'R';
}

function extractTableHint(cardCode?: string, explicitTable?: string): string {
  if (explicitTable?.trim()) return explicitTable.trim().slice(0, 20);
  if (!cardCode) return '';
  const match = cardCode.match(/(?:table|tbl|t)[-_]?(\d{1,3})/i);
  if (match?.[1]) return String(Number(match[1]));
  const digits = cardCode.match(/^(\d{1,3})$/);
  if (digits?.[1]) return String(Number(digits[1]));
  return '';
}

export function RestaurantHubView({
  restaurant,
  links,
  categories,
  menuItems,
  paymentMethod,
  compactPreview = false,
  cardCode,
  explicitTable,
  initialView = 'hub',
  onLinkClick,
  onShare,
}: RestaurantHubViewProps) {
  const tableStorageKey = `vs_table_${restaurant.id}`;
  const activityStorageKey = `vs_activity_${restaurant.id}`;

  const [activeView, setActiveView] = useState<'hub' | 'menu'>(initialView);
  const [tableNumber, setTableNumber] = useState<string>(() => {
    if (compactPreview || typeof window === 'undefined') return '';
    const hinted = extractTableHint(cardCode, explicitTable);
    if (hinted) return hinted;
    try {
      const saved = sessionStorage.getItem(tableStorageKey);
      if (saved) return saved;
    } catch {
      // Ignore storage access errors
    }
    return '';
  });
  const [tableConfirmed, setTableConfirmed] = useState<boolean>(() => {
    if (compactPreview || typeof window === 'undefined') return false;
    return Boolean(explicitTable?.trim());
  });

  const [tablePromptOpen, setTablePromptOpen] = useState<boolean>(
    () => !compactPreview && initialView === 'menu' && !explicitTable?.trim()
  );
  const [tablePromptForMenu, setTablePromptForMenu] = useState<boolean>(
    () => !compactPreview && initialView === 'menu' && !explicitTable?.trim()
  );
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payPrefill, setPayPrefill] = useState<{ amount?: number; orderId?: string } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [sessionCalls, setSessionCalls] = useState<WaiterCall[]>(() => {
    if (compactPreview || typeof window === 'undefined') return [];
    try {
      const raw = sessionStorage.getItem(activityStorageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.calls) ? parsed.calls : [];
    } catch {
      return [];
    }
  });
  const [sessionOrders, setSessionOrders] = useState<TableOrder[]>(() => {
    if (compactPreview || typeof window === 'undefined') return [];
    try {
      const raw = sessionStorage.getItem(activityStorageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.orders) ? parsed.orders : [];
    } catch {
      return [];
    }
  });
  const [sessionPayments, setSessionPayments] = useState<DirectPayment[]>(() => {
    if (compactPreview || typeof window === 'undefined') return [];
    try {
      const raw = sessionStorage.getItem(activityStorageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.payments) ? parsed.payments : [];
    } catch {
      return [];
    }
  });

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | DietaryType>('all');
  const [menuSearch, setMenuSearch] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const theme = restaurant.theme;
  const isDark = theme.mode === 'dark';
  const headingFont = FONT_CLASS_MAP[theme.fontFamily] ?? FONT_CLASS_MAP.jakarta;
  const cardRadius = RADIUS_CLASS_MAP[theme.buttonShape] ?? RADIUS_CLASS_MAP.rounded;
  const spacingClass = SPACING_CLASS_MAP[theme.cardSpacing] ?? SPACING_CLASS_MAP.comfortable;
  const currency = normalizeCurrencySymbol(restaurant.currencySymbol);

  useEffect(() => {
    if (compactPreview || typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(
        activityStorageKey,
        JSON.stringify({
          calls: sessionCalls.slice(0, 20),
          orders: sessionOrders.slice(0, 20),
          payments: sessionPayments.slice(0, 20),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activityStorageKey, compactPreview, sessionCalls, sessionOrders, sessionPayments]);

  const confirmTableValue = (nextTable: string) => {
    const clean = nextTable.trim().slice(0, 20);
    if (!clean) return;
    setTableNumber(clean);
    setTableConfirmed(true);
    if (!compactPreview && typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(tableStorageKey, clean);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const openMenuWithTablePrompt = () => {
    setActiveView('menu');
    if (!compactPreview && !tableConfirmed) {
      setTablePromptForMenu(true);
      setTablePromptOpen(true);
    }
  };

  useEffect(() => {
    if (initialView === 'menu') {
      setActiveView('menu');
      if (!compactPreview && !explicitTable?.trim()) {
        setTablePromptForMenu(true);
        setTablePromptOpen(true);
      }
    }
  }, [initialView, compactPreview, explicitTable]);

  const visibleLinks = useMemo(
    () =>
      [...links]
        .filter((l) => l.enabled && l.type !== 'reservation' && l.type !== 'website')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [links]
  );

  const visibleCategories = useMemo(
    () => [...categories].filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return [...menuItems]
      .filter((item) => {
        if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) return false;
        if (dietaryFilter !== 'all' && item.dietary !== dietaryFilter) return false;
        if (q) {
          const hay = `${item.name} ${item.description || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [menuItems, selectedCategoryId, dietaryFilter, menuSearch]);

  const cartEntries: CartEntry[] = useMemo(() => {
    const map = new Map(menuItems.map((m) => [m.id, m]));
    const list: CartEntry[] = [];
    for (const [itemId, qty] of Object.entries(cart)) {
      if (qty > 0) {
        const item = map.get(itemId);
        if (item && item.available) {
          list.push({ item, quantity: qty });
        }
      }
    }
    return list;
  }, [cart, menuItems]);

  const cartCount = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries]
  );
  const cartTotal = useMemo(
    () =>
      Math.round(
        cartEntries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0) * 100
      ) / 100,
    [cartEntries]
  );

  const updateCartQty = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(99, (prev[itemId] || 0) + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handleAction = (link: RestaurantLink) => {
    onLinkClick?.(link);

    if (link.type === 'menu') {
      openMenuWithTablePrompt();
      return;
    }

    if (link.type === 'pay_online') {
      setPayPrefill(null);
      setPayOpen(true);
      return;
    }

    if (link.type === 'whatsapp') {
      const wa = buildWhatsAppUrl(link.url || restaurant.whatsappNumber || restaurant.phone || '', link.prefillMessage);
      if (wa) {
        const a = document.createElement('a');
        a.href = wa;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
      return;
    }

    if (link.type === 'call') {
      const tel = buildTelUrl(link.url || restaurant.phone || '');
      if (tel) window.location.href = tel;
      return;
    }

    const safe = sanitizeExternalUrl(link.url);
    if (safe) {
      const a = document.createElement('a');
      a.href = safe;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  const handleShareClick = async () => {
    if (onShare) {
      onShare();
      return;
    }
    try {
      const url = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: restaurant.name, text: restaurant.tagline || restaurant.description, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopiedShare(true);
        window.setTimeout(() => setCopiedShare(false), 2000);
      }
    } catch {
      // User canceled share
    }
  };

  const getLinkCardClasses = (link: RestaurantLink): { className: string; style?: React.CSSProperties } => {
    const isFeatured = link.cardStyle === 'featured';
    const isOutline = link.cardStyle === 'outline';
    const isMinimal = link.cardStyle === 'minimal';

    if (isFeatured) {
      return {
        className: `${cardRadius} text-white transition-transform duration-150 active:scale-[0.985] hover:opacity-95`,
        style: { backgroundColor: theme.primaryColor },
      };
    }

    if (isMinimal) {
      return {
        className: `${cardRadius} transition-colors duration-150 ${
          isDark
            ? 'text-neutral-200 hover:bg-white/5 border border-transparent'
            : 'text-[#111315] hover:bg-black/[0.03] border border-transparent'
        }`,
      };
    }

    if (isOutline) {
      return {
        className: `${cardRadius} border transition-colors duration-150 ${
          isDark
            ? 'border-white/20 text-neutral-100 hover:border-white/40 bg-transparent'
            : 'border-neutral-300 text-[#111315] hover:border-neutral-500 bg-transparent'
        }`,
      };
    }

    // Default follows global theme.cardStyle
    switch (theme.cardStyle) {
      case 'elevated':
        return {
          className: `${cardRadius} shadow-sm transition-all duration-150 hover:shadow-md ${
            isDark ? 'bg-[#1B1E23] text-white' : 'bg-white text-[#111315]'
          }`,
        };
      case 'filled':
        return {
          className: `${cardRadius} transition-colors duration-150 ${
            isDark
              ? 'bg-white/[0.08] text-white hover:bg-white/[0.12]'
              : 'bg-black/[0.045] text-[#111315] hover:bg-black/[0.075]'
          }`,
        };
      case 'glass':
        return {
          className: `${cardRadius} backdrop-blur-md border transition-colors duration-150 ${
            isDark
              ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
              : 'bg-white/75 border-white/90 text-[#111315] shadow-xs hover:bg-white/95'
          }`,
        };
      case 'bordered':
      default:
        return {
          className: `${cardRadius} border transition-colors duration-150 ${
            isDark
              ? 'bg-[#181B20] border-white/12 text-white hover:border-white/25'
              : 'bg-white border-neutral-200/90 text-[#111315] hover:border-neutral-300'
          }`,
        };
    }
  };

  const hasBanner = isValidImageSrc(restaurant.bannerUrl) && !failedImages['banner'];
  const hasLogo = isValidImageSrc(restaurant.logoUrl) && !failedImages['logo'];

  const textMuted = isDark ? 'text-neutral-400' : 'text-neutral-600';
  const surfaceBorder = isDark ? 'border-white/10' : 'border-neutral-200';
  const surfaceBg = isDark ? 'bg-[#181B20]' : 'bg-white';

  const socialItems = [
    restaurant.instagramUrl
      ? { label: 'Instagram', href: sanitizeExternalUrl(restaurant.instagramUrl), icon: Instagram }
      : null,
    restaurant.whatsappNumber
      ? { label: 'WhatsApp', href: buildWhatsAppUrl(restaurant.whatsappNumber), icon: MessageCircle }
      : null,
    restaurant.phone
      ? { label: 'Phone', href: buildTelUrl(restaurant.phone), icon: Phone }
      : null,
    restaurant.googleMapsUrl
      ? { label: 'Maps', href: sanitizeExternalUrl(restaurant.googleMapsUrl), icon: MapPin }
      : null,
  ].filter((x): x is { label: string; href: string; icon: typeof Instagram } => Boolean(x && x.href));

  return (
    <div
      className={`${compactPreview ? 'min-h-full' : 'min-h-screen'} w-full transition-colors duration-200 ${
        isDark ? 'text-neutral-100' : 'text-[#111315]'
      }`}
      style={{ backgroundColor: theme.backgroundColor }}
    >
      {activeView === 'hub' ? (
        <div
          className={
            compactPreview
              ? 'w-full pb-10'
              : 'mx-auto w-full max-w-5xl px-0 sm:px-6 lg:px-8 sm:py-10 pb-24'
          }
        >
          <div
            className={
              compactPreview
                ? 'flex flex-col'
                : 'grid grid-cols-1 lg:grid-cols-12 lg:gap-10 items-start'
            }
          >
            {/* Identity & Hero Column */}
            <section
              className={
                compactPreview
                  ? 'w-full'
                  : `lg:col-span-5 lg:sticky lg:top-8 overflow-hidden sm:rounded-3xl ${surfaceBg} sm:border ${surfaceBorder}`
              }
            >
              {/* Cover Banner */}
              <div className={`relative w-full ${compactPreview ? 'h-40' : 'h-56 sm:h-64'} overflow-hidden bg-neutral-900`}>
                {hasBanner ? (
                  <img
                    src={restaurant.bannerUrl}
                    alt={`${restaurant.name} interior`}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((p) => ({ ...p, banner: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    <UtensilsCrossed className="w-10 h-10 text-white/35" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                {!compactPreview && (
                  <button
                    type="button"
                    onClick={handleShareClick}
                    className="no-print absolute top-4 right-4 min-h-[40px] min-w-[40px] px-3 rounded-full bg-black/45 backdrop-blur-md text-white text-xs font-medium flex items-center gap-1.5 hover:bg-black/65 transition-colors"
                    aria-label="Share restaurant page"
                  >
                    {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedShare ? 'Copied' : 'Share'}</span>
                  </button>
                )}
              </div>

              {/* Profile Copy */}
              <div className={`${compactPreview ? 'px-4 pb-5' : 'px-6 pb-7'} relative`}>
                <div
                  className={`${
                    compactPreview ? 'w-16 h-16 -mt-8 text-lg' : 'w-20 h-20 -mt-10 text-xl'
                  } rounded-2xl border-4 overflow-hidden flex items-center justify-center font-semibold shadow-sm`}
                  style={{
                    borderColor: compactPreview ? theme.backgroundColor : isDark ? '#181B20' : '#FFFFFF',
                    backgroundColor: hasLogo ? '#FFFFFF' : theme.primaryColor,
                    color: '#FFFFFF',
                  }}
                >
                  {hasLogo ? (
                    <img
                      src={restaurant.logoUrl}
                      alt={`${restaurant.name} logo`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((p) => ({ ...p, logo: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className={headingFont}>{getInitials(restaurant.name)}</span>
                  )}
                </div>

                <div className="mt-3.5">
                  <h1
                    className={`${headingFont} ${
                      compactPreview ? 'text-2xl' : 'text-3xl'
                    } font-semibold tracking-tight leading-tight text-balance`}
                  >
                    {restaurant.name}
                  </h1>
                  {restaurant.tagline && (
                    <p className={`mt-1 text-sm font-medium ${textMuted}`}>{restaurant.tagline}</p>
                  )}
                  {restaurant.description && (
                    <p className={`mt-3 text-sm leading-relaxed ${textMuted}`}>{restaurant.description}</p>
                  )}
                </div>

                {/* Essential Info */}
                {(restaurant.openingHours || restaurant.address || restaurant.phone) && (
                  <div className={`mt-5 pt-4 border-t ${surfaceBorder} space-y-2.5 text-xs ${textMuted}`}>
                    {restaurant.openingHours && (
                      <div className="flex items-start gap-2.5">
                        <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-75" />
                        <span>{restaurant.openingHours}</span>
                      </div>
                    )}
                    {restaurant.address && (
                      <div className="flex items-start gap-2.5">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-75" />
                        <span>{restaurant.address}</span>
                      </div>
                    )}
                    {restaurant.phone && (
                      <div className="flex items-start gap-2.5">
                        <Phone className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-75" />
                        <span className="tabular-nums">{restaurant.phone}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Social Row */}
                {socialItems.length > 0 && (
                  <div className="mt-5 flex items-center flex-wrap gap-2">
                    {socialItems.map((s) => {
                      const Icon = s.icon;
                      return (
                        <a
                          key={s.label}
                          href={s.href}
                          target={s.href.startsWith('tel:') ? undefined : '_blank'}
                          rel={s.href.startsWith('tel:') ? undefined : 'noopener noreferrer'}
                          aria-label={s.label}
                          className={`min-w-[40px] min-h-[40px] rounded-xl border ${surfaceBorder} flex items-center justify-center transition-colors ${
                            isDark ? 'hover:bg-white/10 text-neutral-200' : 'hover:bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Interactive Link Cards Column */}
            <section
              className={
                compactPreview
                  ? 'px-4 pt-1'
                  : 'lg:col-span-7 px-5 sm:px-0 pt-2 lg:pt-0'
              }
            >
              {!compactPreview && (
                <div className="mb-5 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={openMenuWithTablePrompt}
                      style={{ backgroundColor: theme.primaryColor }}
                      className={`min-h-[62px] px-2 py-2.5 ${cardRadius} text-white flex flex-col items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold leading-tight text-center transition-transform active:scale-[0.98] hover:opacity-95 cursor-pointer`}
                    >
                      <UtensilsCrossed className="w-4 h-4 shrink-0" />
                      <span className="whitespace-nowrap">Open Menu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaiterOpen(true)}
                      className={`min-h-[62px] px-2 py-2.5 ${cardRadius} border ${surfaceBorder} ${surfaceBg} flex flex-col items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors cursor-pointer ${
                        isDark ? 'hover:bg-white/5 text-white' : 'hover:bg-neutral-50 text-[#121316]'
                      }`}
                    >
                      <BellRing className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                      <span className="whitespace-nowrap">Call Waiter</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPayPrefill(null);
                        setPayOpen(true);
                      }}
                      className={`min-h-[62px] px-2 py-2.5 ${cardRadius} border ${surfaceBorder} ${surfaceBg} flex flex-col items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors cursor-pointer ${
                        isDark ? 'hover:bg-white/5 text-white' : 'hover:bg-neutral-50 text-[#121316]'
                      }`}
                    >
                      <Wallet className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                      <span className="whitespace-nowrap">Pay Bill</span>
                    </button>
                  </div>

                  <div
                    className={`px-3.5 py-2.5 ${cardRadius} border ${surfaceBorder} ${surfaceBg} flex items-center justify-between gap-2 text-xs`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTablePromptForMenu(false);
                        setTablePromptOpen(true);
                      }}
                      className={`font-medium hover:underline cursor-pointer min-w-0 truncate text-left ${textMuted}`}
                    >
                      {tableConfirmed && tableNumber ? `Seated at Table #${tableNumber} · Change` : 'Set your table number'}
                    </button>
                    {(sessionOrders.length > 0 || sessionCalls.length > 0 || sessionPayments.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setActivityOpen(true)}
                        className="inline-flex items-center gap-1.5 font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        style={{ color: theme.primaryColor }}
                      >
                        <ReceiptText className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Activity ({sessionOrders.length + sessionCalls.length + sessionPayments.length})
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!compactPreview && (
                <div className="hidden lg:flex items-center justify-between mb-3">
                  <p className={`text-xs font-medium ${textMuted}`}>
                    {restaurant.cuisineType || 'Guest Services'} · {visibleLinks.length} links
                  </p>
                </div>
              )}

              {visibleLinks.length === 0 ? (
                <div className={`border ${surfaceBorder} rounded-2xl p-8 text-center text-sm ${textMuted}`}>
                  No active links configured yet.
                </div>
              ) : (
                <div className={`flex flex-col ${spacingClass}`}>
                  {visibleLinks.map((link) => {
                    const { className, style } = getLinkCardClasses(link);
                    const isFeatured = link.cardStyle === 'featured';
                    return (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => handleAction(link)}
                        style={style}
                        className={`w-full text-left flex items-center gap-3.5 ${
                          compactPreview ? 'px-3.5 py-3 min-h-[54px]' : 'px-4 py-3.5 min-h-[64px]'
                        } ${className} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2`}
                      >
                        <div
                          className={`w-10 h-10 shrink-0 flex items-center justify-center ${
                            theme.buttonShape === 'pill'
                              ? 'rounded-full'
                              : theme.buttonShape === 'sharp'
                              ? 'rounded'
                              : 'rounded-xl'
                          }`}
                          style={{
                            backgroundColor: isFeatured
                              ? 'rgba(255,255,255,0.18)'
                              : isDark
                              ? 'rgba(255,255,255,0.08)'
                              : `${theme.primaryColor}14`,
                            color: isFeatured ? '#FFFFFF' : theme.primaryColor,
                          }}
                        >
                          <LinkIcon
                            name={link.icon}
                            customIconUrl={link.customIconUrl}
                            className="w-5 h-5"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className={`font-medium truncate ${compactPreview ? 'text-sm' : 'text-[15px]'}`}>
                            {link.title}
                          </div>
                          {link.subtitle && (
                            <div
                              className={`text-xs truncate mt-0.5 ${
                                isFeatured ? 'text-white/80' : textMuted
                              }`}
                            >
                              {link.subtitle}
                            </div>
                          )}
                        </div>

                        <ChevronRight
                          className={`w-4 h-4 shrink-0 ${
                            isFeatured ? 'text-white/75' : isDark ? 'text-neutral-500' : 'text-neutral-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Subtle Footer */}
              <div className={`mt-10 text-center text-xs ${textMuted}`}>
                <span>{restaurant.name}</span>
                <span className="mx-2 opacity-50">·</span>
                <Link to="/" className="hover:underline">
                  Powered by VisionStack
                </Link>
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* Interactive Digital Menu View */
        <div
          className={
            compactPreview
              ? 'w-full pb-10'
              : `mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-4 sm:py-8 ${
                  cartCount > 0 ? 'pb-32' : 'pb-24'
                }`
          }
        >
          {/* Compact Top Bar */}
          <div
            className={`sticky top-0 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 flex items-center justify-between gap-2 backdrop-blur-md border-b ${surfaceBorder}`}
            style={{ backgroundColor: `${theme.backgroundColor}E6` }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setActiveView('hub')}
                className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium pr-1.5 transition-opacity hover:opacity-75 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <div className="min-w-0">
                <h2 className={`${headingFont} text-base sm:text-lg font-semibold truncate leading-tight`}>
                  {restaurant.name} Menu
                </h2>
                {!compactPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setTablePromptForMenu(false);
                      setTablePromptOpen(true);
                    }}
                    className="block text-[11px] font-medium hover:underline cursor-pointer truncate max-w-full"
                    style={{ color: theme.primaryColor }}
                  >
                    {tableNumber ? `Table #${tableNumber} · Change` : 'Select table number'}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 no-print">
              {!compactPreview && (
                <button
                  type="button"
                  onClick={() => setWaiterOpen(true)}
                  className={`min-h-[40px] px-2.5 rounded-lg border ${surfaceBorder} text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-80`}
                  aria-label="Call waiter to table"
                >
                  <BellRing className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryColor }} />
                  <span className="hidden sm:inline">Call Waiter</span>
                </button>
              )}
              {!compactPreview && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className={`min-h-[40px] px-2.5 rounded-lg border ${surfaceBorder} text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-80`}
                  aria-label="Ask AI for dish suggestions"
                >
                  <MessageSquareText className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryColor }} />
                  <span>Ask AI</span>
                </button>
              )}
              {restaurant.pdfMenuUrl && sanitizeExternalUrl(restaurant.pdfMenuUrl) && (
                <a
                  href={sanitizeExternalUrl(restaurant.pdfMenuUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[40px] px-2.5 rounded-lg border ${surfaceBorder} text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">PDF</span>
                </a>
              )}
              {!compactPreview && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`min-h-[40px] px-2.5 rounded-lg border ${surfaceBorder} text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer`}
                  aria-label="Print menu"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Search & Dietary Controls */}
          <div className="mt-4 space-y-3 no-print">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${textMuted}`} />
                <input
                  type="text"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search dishes or ingredients..."
                  className={`w-full min-h-[44px] pl-10 pr-4 text-sm rounded-xl border ${surfaceBorder} ${surfaceBg} focus:outline-none`}
                />
              </div>
              <div
                className={`inline-flex items-center p-1 rounded-xl border ${surfaceBorder} ${surfaceBg} self-start max-w-full overflow-x-auto no-scrollbar`}
              >
                {(['all', 'veg', 'vegan', 'non-veg'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDietaryFilter(d)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      dietaryFilter === d
                        ? 'text-white'
                        : isDark
                        ? 'text-neutral-300 hover:text-white'
                        : 'text-neutral-600 hover:text-[#111315]'
                    }`}
                    style={dietaryFilter === d ? { backgroundColor: theme.primaryColor } : undefined}
                  >
                    {d === 'all' ? 'All' : d === 'veg' ? 'Veg' : d === 'vegan' ? 'Vegan' : 'Non-Veg'}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Tabs */}
            {visibleCategories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                    selectedCategoryId === 'all'
                      ? 'text-white border-transparent'
                      : `${surfaceBorder} ${surfaceBg} ${textMuted}`
                  }`}
                  style={
                    selectedCategoryId === 'all' ? { backgroundColor: theme.primaryColor } : undefined
                  }
                >
                  All Categories
                </button>
                {visibleCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                      selectedCategoryId === cat.id
                        ? 'text-white border-transparent'
                        : `${surfaceBorder} ${surfaceBg} ${textMuted}`
                    }`}
                    style={
                      selectedCategoryId === cat.id ? { backgroundColor: theme.primaryColor } : undefined
                    }
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Menu Listing Grouped by Category */}
          <div className="mt-6 space-y-8">
            {filteredMenuItems.length === 0 ? (
              <div className={`border ${surfaceBorder} ${surfaceBg} rounded-2xl p-10 text-center`}>
                <p className="text-sm font-medium">No dishes match your filter</p>
                <p className={`text-xs mt-1 ${textMuted}`}>
                  Try clearing the search query or selecting another category.
                </p>
              </div>
            ) : (
              visibleCategories
                .filter((c) => selectedCategoryId === 'all' || c.id === selectedCategoryId)
                .map((cat) => {
                  const items = filteredMenuItems.filter((i) => i.categoryId === cat.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat.id}>
                      <div className={`pb-2.5 mb-4 border-b ${surfaceBorder}`}>
                        <h3 className={`${headingFont} text-xl font-semibold`}>{cat.name}</h3>
                        {cat.description && (
                          <p className={`text-xs mt-0.5 ${textMuted}`}>{cat.description}</p>
                        )}
                      </div>
                      <div
                        className={`grid grid-cols-1 ${
                          compactPreview ? '' : 'md:grid-cols-2'
                        } gap-4`}
                      >
                        {items.map((item) => {
                          const hasImg = isValidImageSrc(item.imageUrl) && !failedImages[item.id];
                          return (
                            <article
                              key={item.id}
                              className={`flex gap-3.5 p-3.5 rounded-2xl border ${surfaceBorder} ${surfaceBg} ${
                                !item.available ? 'opacity-60' : ''
                              }`}
                            >
                              <div className="flex-1 min-w-0 flex flex-col justify-between">
                                <div>
                                  <div className="flex items-center gap-2 text-[11px] font-medium mb-1">
                                    <span
                                      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border ${
                                        item.dietary === 'non-veg'
                                          ? 'border-red-600'
                                          : 'border-emerald-700'
                                      }`}
                                      aria-hidden="true"
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          item.dietary === 'non-veg'
                                            ? 'bg-red-600'
                                            : 'bg-emerald-700'
                                        }`}
                                      />
                                    </span>
                                    <span className={textMuted}>
                                      {item.dietary === 'veg'
                                        ? 'Vegetarian'
                                        : item.dietary === 'vegan'
                                        ? 'Vegan'
                                        : 'Non-Vegetarian'}
                                      {!item.available ? ' · Unavailable' : ''}
                                      {item.featured && item.available ? ' · Chef signature' : ''}
                                    </span>
                                  </div>
                                  <h4 className="font-semibold text-[15px] leading-snug">
                                    {item.name}
                                  </h4>
                                  {item.description && (
                                    <p className={`text-xs mt-1 leading-relaxed line-clamp-2 ${textMuted}`}>
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                                  <div className="mt-2.5 flex items-center justify-between gap-2">
                                    <span className="text-sm font-semibold font-mono tabular-nums">
                                      {formatCurrency(item.price, currency)}
                                    </span>

                                    {!compactPreview && item.available && (
                                      (() => {
                                        const qty = cart[item.id] || 0;
                                        if (qty === 0) {
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => updateCartQty(item.id, 1)}
                                              style={{
                                                borderColor: theme.primaryColor,
                                                color: theme.primaryColor,
                                              }}
                                              className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 hover:opacity-85 transition-opacity cursor-pointer"
                                              aria-label={`Add ${item.name} to order`}
                                            >
                                              <Plus className="w-3.5 h-3.5" />
                                              <span>Add</span>
                                            </button>
                                          );
                                        }
                                        return (
                                          <div
                                            style={{ backgroundColor: theme.primaryColor }}
                                            className="inline-flex items-center rounded-xl text-white overflow-hidden min-h-[40px]"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => updateCartQty(item.id, -1)}
                                              className="w-9 h-9 flex items-center justify-center hover:bg-black/15 cursor-pointer"
                                              aria-label={`Decrease quantity of ${item.name}`}
                                            >
                                              <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <span className="w-6 text-center text-xs font-semibold tabular-nums">
                                              {qty}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => updateCartQty(item.id, 1)}
                                              className="w-9 h-9 flex items-center justify-center hover:bg-black/15 cursor-pointer"
                                              aria-label={`Increase quantity of ${item.name}`}
                                            >
                                              <Plus className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        );
                                      })()
                                    )}
                                  </div>
                                </div>

                                {hasImg && (
                                  <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-neutral-200">
                                    <img
                                      src={item.imageUrl}
                                      alt={item.name}
                                      referrerPolicy="no-referrer"
                                      onError={() =>
                                        setFailedImages((p) => ({ ...p, [item.id]: true }))
                                      }
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                              </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* Sticky Bottom Cart Bar (Menu view only) */}
      {!compactPreview && activeView === 'menu' && cartCount > 0 && !checkoutOpen && (
        <div className="no-print fixed bottom-safe-bar left-3 right-3 sm:left-4 sm:right-4 max-w-2xl mx-auto z-30">
          <div className="rounded-2xl bg-[#111315]/95 backdrop-blur-md text-white border border-white/10 px-4 py-2.5 shadow-xl flex items-center justify-between gap-3">
            <div className="min-w-0 pl-1">
              <p className="text-xs text-neutral-300 truncate">
                {cartCount} {cartCount === 1 ? 'dish' : 'dishes'}
                {tableNumber ? ` · Table #${tableNumber}` : ''}
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-white">
                {formatCurrency(cartTotal, currency)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              style={{ backgroundColor: theme.primaryColor }}
              className="min-h-[44px] px-5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Order &amp; Pay</span>
            </button>
          </div>
        </div>
      )}

      {/* Table Number Prompt Modal */}
      {!compactPreview && (
        <TablePromptModal
          open={tablePromptOpen}
          initialTable={tableNumber}
          restaurantName={restaurant.name}
          primaryColor={theme.primaryColor}
          navigatingToMenu={tablePromptForMenu}
          onConfirm={(nextTable) => {
            confirmTableValue(nextTable);
            setTablePromptOpen(false);
            if (tablePromptForMenu) {
              setTablePromptForMenu(false);
              setActiveView('menu');
            }
          }}
          onClose={() => {
            setTablePromptOpen(false);
            if (tablePromptForMenu) {
              setTablePromptForMenu(false);
              setActiveView('menu');
            }
          }}
        />
      )}

      {/* Call Waiter Modal */}
      {!compactPreview && (
        <CallWaiterModal
          open={waiterOpen}
          restaurant={restaurant}
          initialTable={tableNumber}
          onClose={() => setWaiterOpen(false)}
          onSubmitted={(call, confirmedTable) => {
            confirmTableValue(confirmedTable);
            setSessionCalls((prev) => [call, ...prev]);
          }}
        />
      )}

      {/* Direct Payment Modal */}
      {!compactPreview && (
        <DirectPayModal
          open={payOpen}
          restaurant={restaurant}
          paymentMethod={paymentMethod}
          initialTable={tableNumber}
          prefillAmount={payPrefill?.amount}
          linkedOrderId={payPrefill?.orderId}
          onClose={() => {
            setPayOpen(false);
            setPayPrefill(null);
          }}
          onPaymentSent={(payment, confirmedTable) => {
            confirmTableValue(confirmedTable);
            setSessionPayments((prev) => [payment, ...prev]);
            if (payment.orderId) {
              setSessionOrders((prev) =>
                prev.map((o) =>
                  o.id === payment.orderId ? { ...o, paymentStatus: 'payment_sent' } : o
                )
              );
            }
          }}
        />
      )}

      {/* Order Checkout Sheet */}
      {!compactPreview && (
        <OrderCheckoutSheet
          open={checkoutOpen}
          restaurant={restaurant}
          paymentMethod={paymentMethod}
          initialTable={tableNumber}
          entries={cartEntries}
          onUpdateQty={updateCartQty}
          onClearCart={() => setCart({})}
          onOrderCreated={(order, payment, confirmedTable) => {
            confirmTableValue(confirmedTable);
            setSessionOrders((prev) => [order, ...prev]);
            if (payment) {
              setSessionPayments((prev) => [payment, ...prev]);
            }
          }}
          onClose={() => setCheckoutOpen(false)}
        />
      )}

      {/* Guest Session Activity Modal */}
      {!compactPreview && (
        <GuestActivityModal
          open={activityOpen}
          restaurant={restaurant}
          calls={sessionCalls}
          orders={sessionOrders}
          payments={sessionPayments}
          onPayOrder={(order) => {
            setActivityOpen(false);
            setPayPrefill({ amount: order.totalAmount, orderId: order.id });
            setPayOpen(true);
          }}
          onClose={() => setActivityOpen(false)}
        />
      )}

      {/* Floating AI Dish Assistant Trigger */}
      {!compactPreview &&
        !chatOpen &&
        !payOpen &&
        !waiterOpen &&
        !checkoutOpen &&
        !tablePromptOpen &&
        !activityOpen &&
        !(activeView === 'menu' && cartCount > 0) && (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            style={{ backgroundColor: theme.primaryColor }}
            className="no-print fixed bottom-safe-bar right-4 sm:right-5 z-40 min-h-[46px] px-4 rounded-full text-white text-sm font-medium shadow-lg flex items-center gap-2 cursor-pointer transition-transform duration-150 hover:opacity-95 active:scale-[0.97]"
            aria-label="Ask AI about the menu"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>Ask about menu</span>
          </button>
        )}

      {/* AI Dish Assistant Drawer */}
      {!compactPreview && (
        <DishAssistantDrawer
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          restaurant={restaurant}
          categories={visibleCategories}
          menuItems={menuItems}
          onOpenMenu={() => {
            setChatOpen(false);
            openMenuWithTablePrompt();
          }}
        />
      )}
    </div>
  );
}
