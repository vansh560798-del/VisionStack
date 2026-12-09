import type {
  LinkType,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Restaurant,
  RestaurantBundle,
  RestaurantLink,
  RestaurantTheme,
  SubscriptionPlan,
  TemplateId,
} from '../types';

export const ASSETS = {
  heroNfcCard: '/src/assets/images/hero_nfc_table_card_1796743112456.jpg',
  grandCafeBanner: '/src/assets/images/grand_cafe_banner_1796743112936.jpg',
  dishTrufflePasta: '/src/assets/images/dish_truffle_pasta_1796743113939.jpg',
  dishAvocadoTartine: '/src/assets/images/dish_avocado_tartine_1796743114619.jpg',
  dishMatchaTiramisu: '/src/assets/images/dish_matcha_tiramisu_1796743116355.jpg',
  dishHerbSalmon: '/src/assets/images/dish_herb_salmon_1796743116295.jpg',
} as const;

export const CURATED_GALLERY = [
  { label: 'Sunlit Bistro Interior', url: ASSETS.grandCafeBanner, category: 'banner' },
  { label: 'NFC Marble Table', url: ASSETS.heroNfcCard, category: 'banner' },
  { label: 'Black Truffle Tagliatelle', url: ASSETS.dishTrufflePasta, category: 'dish' },
  { label: 'Sourdough Avocado Tartine', url: ASSETS.dishAvocadoTartine, category: 'dish' },
  { label: 'Kyoto Matcha Tiramisu', url: ASSETS.dishMatchaTiramisu, category: 'dish' },
  { label: 'Pan-Seared Wild Salmon', url: ASSETS.dishHerbSalmon, category: 'dish' },
];

export interface ThemeTemplatePreset {
  id: TemplateId;
  name: string;
  description: string;
  theme: RestaurantTheme;
}

export const THEME_TEMPLATES: ThemeTemplatePreset[] = [
  {
    id: 'atelier',
    name: 'Atelier Light',
    description: 'Crisp porcelain canvas with emerald accent and refined editorial headings.',
    theme: {
      template: 'atelier',
      primaryColor: '#0F6E52',
      backgroundColor: '#FAFAFA',
      mode: 'light',
      fontFamily: 'jakarta',
      cardStyle: 'bordered',
      buttonShape: 'rounded',
      cardSpacing: 'comfortable',
    },
  },
  {
    id: 'noir',
    name: 'Evening Noir',
    description: 'Deep charcoal fine-dining aesthetic with muted champagne highlights.',
    theme: {
      template: 'noir',
      primaryColor: '#D4B27A',
      backgroundColor: '#111315',
      mode: 'dark',
      fontFamily: 'cormorant',
      cardStyle: 'bordered',
      buttonShape: 'rounded',
      cardSpacing: 'spacious',
    },
  },
  {
    id: 'bistro',
    name: 'Classic Bistro',
    description: 'Alabaster background with espresso ink and classic serif display type.',
    theme: {
      template: 'bistro',
      primaryColor: '#2C2520',
      backgroundColor: '#F6F5F2',
      mode: 'light',
      fontFamily: 'playfair',
      cardStyle: 'elevated',
      buttonShape: 'sharp',
      cardSpacing: 'comfortable',
    },
  },
  {
    id: 'botanical',
    name: 'Botanical Cafe',
    description: 'Soft sage-tinted daylight canvas with soft pill action cards.',
    theme: {
      template: 'botanical',
      primaryColor: '#1F5C4A',
      backgroundColor: '#F3F6F4',
      mode: 'light',
      fontFamily: 'fraunces',
      cardStyle: 'filled',
      buttonShape: 'pill',
      cardSpacing: 'comfortable',
    },
  },
  {
    id: 'minimal',
    name: 'Monochrome Minimal',
    description: 'Pure white gallery style with high-contrast charcoal strokes.',
    theme: {
      template: 'minimal',
      primaryColor: '#111315',
      backgroundColor: '#FFFFFF',
      mode: 'light',
      fontFamily: 'dm',
      cardStyle: 'bordered',
      buttonShape: 'rounded',
      cardSpacing: 'compact',
    },
  },
];

export const LINK_TYPE_META: Record<
  LinkType,
  { label: string; defaultTitle: string; defaultSubtitle: string; icon: string; placeholderUrl: string; internalAction?: boolean }
> = {
  menu: {
    label: 'View Menu',
    defaultTitle: 'View Digital Menu',
    defaultSubtitle: 'Seasonal plates, coffee & desserts',
    icon: 'UtensilsCrossed',
    placeholderUrl: '#menu',
    internalAction: true,
  },
  google_reviews: {
    label: 'Google Reviews',
    defaultTitle: 'Leave a Google Review',
    defaultSubtitle: 'Share your dining experience',
    icon: 'Star',
    placeholderUrl: 'https://g.page/r/your-restaurant-id/review',
  },
  pay_online: {
    label: 'Pay Online (UPI QR)',
    defaultTitle: 'Pay Online via UPI',
    defaultSubtitle: 'Scan QR code or copy UPI ID',
    icon: 'QrCode',
    placeholderUrl: '#pay',
    internalAction: true,
  },
  whatsapp: {
    label: 'WhatsApp',
    defaultTitle: 'Message on WhatsApp',
    defaultSubtitle: 'Quick questions, takeaway & orders',
    icon: 'MessageCircle',
    placeholderUrl: '+1 555 234 5678',
  },
  instagram: {
    label: 'Instagram',
    defaultTitle: 'Follow on Instagram',
    defaultSubtitle: '@yourrestaurant',
    icon: 'Instagram',
    placeholderUrl: 'https://instagram.com/yourrestaurant',
  },
  call: {
    label: 'Call Restaurant',
    defaultTitle: 'Call the Host Desk',
    defaultSubtitle: 'Direct phone line',
    icon: 'Phone',
    placeholderUrl: '+1 555 234 5678',
  },
  directions: {
    label: 'Get Directions',
    defaultTitle: 'Get Directions',
    defaultSubtitle: 'Open in Google Maps',
    icon: 'MapPin',
    placeholderUrl: 'https://maps.google.com/?q=412+Mercer+Street+New+York',
  },
  reservation: {
    label: 'Book a Table',
    defaultTitle: 'Reserve a Table',
    defaultSubtitle: 'Book lunch or dinner seating',
    icon: 'CalendarCheck',
    placeholderUrl: 'https://resy.com/cities/ny/your-restaurant',
  },
  website: {
    label: 'Website',
    defaultTitle: 'Visit Official Website',
    defaultSubtitle: 'Story, private events & catering',
    icon: 'Globe',
    placeholderUrl: 'https://yourrestaurant.com',
  },
  custom: {
    label: 'Custom Link',
    defaultTitle: 'Order Gift Cards',
    defaultSubtitle: 'Custom destination URL',
    icon: 'ExternalLink',
    placeholderUrl: 'https://example.com',
  },
};

export const VISIBLE_LINK_TYPES: LinkType[] = [
  'menu',
  'google_reviews',
  'pay_online',
  'whatsapp',
  'instagram',
  'call',
  'directions',
  'custom',
];

export const PLAN_CATALOG: Record<
  SubscriptionPlan,
  { name: string; audience: string; price: number; nfcCardLimit: number; features: string[] }
> = {
  starter: {
    name: 'Starter',
    audience: 'For single-location cafes',
    price: 1499,
    nfcCardLimit: 10,
    features: ['1 restaurant hub page', 'Up to 10 tracked NFC/QR cards', 'Full digital menu & UPI QR', '30-day click & view analytics'],
  },
  growth: {
    name: 'Growth',
    audience: 'For busy dining rooms',
    price: 3999,
    nfcCardLimit: 50,
    features: ['Up to 3 restaurant locations', 'Up to 50 tracked NFC/QR cards', 'Custom branding templates', 'Card-level tap attribution'],
  },
  enterprise: {
    name: 'Enterprise',
    audience: 'For hotel & hospitality groups',
    price: 9999,
    nfcCardLimit: 500,
    features: ['Unlimited restaurant hubs', 'Up to 500 NFC/QR table cards', 'Priority onboarding & PDF menus', 'Multi-manager team access'],
  },
};

export const DEMO_RESTAURANT_TEMPLATE = {
  slug: 'the-grand-cafe',
  name: 'The Grand Cafe',
  tagline: 'All-Day Bistro & Specialty Espresso Bar',
  description:
    'Seasonal European comfort plates, hand-rolled pasta, and single-origin coffee served in a sunlit dining room.',
  cuisineType: 'Contemporary Bistro & Café',
  address: '214 Keizersgracht, Canal District, NY 10012',
  openingHours: 'Daily · 8:00 AM – 10:30 PM',
  phone: '+1 (212) 555-0194',
  contactEmail: 'hello@thegrandcafe.example',
  bannerUrl: ASSETS.grandCafeBanner,
  logoUrl: '',
  instagramUrl: 'https://instagram.com/thegrandcafe',
  whatsappNumber: '+12125550194',
  websiteUrl: 'https://example.com/the-grand-cafe',
  googleMapsUrl: 'https://maps.google.com/?q=SoHo+New+York',
  currencySymbol: '₹',
  isActive: true,
  theme: THEME_TEMPLATES[0].theme,
};

export const DEMO_LINKS_SEED: Omit<RestaurantLink, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    type: 'menu',
    title: 'View Digital Menu',
    subtitle: 'Brunch, handmade pasta, mains & pastries',
    url: '#menu',
    icon: 'UtensilsCrossed',
    cardStyle: 'featured',
    enabled: true,
    sortOrder: 0,
  },
  {
    type: 'google_reviews',
    title: 'Leave a Google Review',
    subtitle: 'Rated 4.9 · Takes 20 seconds',
    url: 'https://www.google.com/maps',
    icon: 'Star',
    cardStyle: 'default',
    enabled: true,
    sortOrder: 1,
  },
  {
    type: 'pay_online',
    title: 'Pay Table Bill (UPI QR)',
    subtitle: 'Scan instant QR or copy UPI ID',
    url: '#pay',
    icon: 'QrCode',
    cardStyle: 'default',
    enabled: true,
    sortOrder: 2,
  },
  {
    type: 'whatsapp',
    title: 'Chat on WhatsApp',
    subtitle: 'Takeaway orders, dietary notes & events',
    url: '+12125550194',
    prefillMessage: 'Hi! I am sitting at The Grand Cafe and had a quick question.',
    icon: 'MessageCircle',
    cardStyle: 'default',
    enabled: true,
    sortOrder: 3,
  },
  {
    type: 'instagram',
    title: 'Instagram · @thegrandcafe',
    subtitle: 'Daily specials & pastry drops',
    url: 'https://instagram.com',
    icon: 'Instagram',
    cardStyle: 'outline',
    enabled: true,
    sortOrder: 4,
  },
  {
    type: 'call',
    title: 'Call Restaurant',
    subtitle: '+1 (212) 555-0194',
    url: '+12125550194',
    icon: 'Phone',
    cardStyle: 'outline',
    enabled: true,
    sortOrder: 5,
  },
  {
    type: 'directions',
    title: 'Get Directions',
    subtitle: '214 Keizersgracht, Canal District',
    url: 'https://maps.google.com/?q=SoHo+New+York',
    icon: 'MapPin',
    cardStyle: 'outline',
    enabled: true,
    sortOrder: 6,
  },
];

export const DEMO_CATEGORIES_SEED: { key: string; name: string; description: string; sortOrder: number }[] = [
  { key: 'brunch', name: 'Morning & Brunch', description: 'Served daily until 3:00 PM', sortOrder: 0 },
  { key: 'mains', name: 'Signatures & Mains', description: 'Seasonal plates prepared to order', sortOrder: 1 },
  { key: 'desserts', name: 'Patisserie & Desserts', description: 'House-made each morning', sortOrder: 2 },
  { key: 'coffee', name: 'Coffee & Drinks', description: 'Single-origin espresso & botanical spritzes', sortOrder: 3 },
];

export const DEMO_MENU_ITEMS_SEED: {
  categoryKey: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  dietary: 'veg' | 'non-veg' | 'vegan';
  available: boolean;
  featured?: boolean;
  sortOrder: number;
}[] = [
  {
    categoryKey: 'brunch',
    name: 'Sourdough Avocado Tartine',
    description: 'Country levain, smashed Hass avocado, organic poached egg, toasted sesame & pea shoots.',
    price: 420,
    imageUrl: ASSETS.dishAvocadoTartine,
    dietary: 'veg',
    available: true,
    featured: true,
    sortOrder: 0,
  },
  {
    categoryKey: 'brunch',
    name: 'Whipped Ricotta & Fig Toast',
    description: 'Warm brioche, lemon zest ricotta, black mission figs, wildflower honey & crushed pistachio.',
    price: 380,
    dietary: 'veg',
    available: true,
    sortOrder: 1,
  },
  {
    categoryKey: 'mains',
    name: 'Black Truffle Tagliatelle',
    description: 'Hand-rolled egg ribbon pasta, cultured Normandy butter emulsion, 24-month Parmigiano & shaved truffle.',
    price: 680,
    imageUrl: ASSETS.dishTrufflePasta,
    dietary: 'veg',
    available: true,
    featured: true,
    sortOrder: 0,
  },
  {
    categoryKey: 'mains',
    name: 'Pan-Seared Wild Salmon',
    description: 'Crispy-skin Atlantic salmon, charred green asparagus, dill & Meyer lemon beurre blanc.',
    price: 790,
    imageUrl: ASSETS.dishHerbSalmon,
    dietary: 'non-veg',
    available: true,
    featured: true,
    sortOrder: 1,
  },
  {
    categoryKey: 'mains',
    name: 'Charred Cauliflower Steak',
    description: 'Tahini yogurt, roasted chickpeas, pomegranate jewels, za’atar oil & grilled flatbread.',
    price: 520,
    dietary: 'vegan',
    available: true,
    sortOrder: 2,
  },
  {
    categoryKey: 'desserts',
    name: 'Kyoto Matcha Tiramisu',
    description: 'Ceremonial Uji matcha sponge layered with airy mascarpone cream and bittersweet cocoa dust.',
    price: 340,
    imageUrl: ASSETS.dishMatchaTiramisu,
    dietary: 'veg',
    available: true,
    featured: true,
    sortOrder: 0,
  },
  {
    categoryKey: 'desserts',
    name: 'Dark Chocolate Olive Oil Cake',
    description: '70% single-origin Valrhona ganache, flaky sea salt & unsweetened crème fraîche.',
    price: 320,
    dietary: 'veg',
    available: false,
    sortOrder: 1,
  },
  {
    categoryKey: 'coffee',
    name: 'Oat Milk Cortado',
    description: 'Double ristretto of washed Ethiopian beans with silky micro-foamed barista oat milk.',
    price: 220,
    dietary: 'vegan',
    available: true,
    sortOrder: 0,
  },
  {
    categoryKey: 'coffee',
    name: 'Rosemary Citrus Spritz',
    description: 'Fresh blood orange, tonic, charred rosemary sprig & house botanical bitter (zero proof).',
    price: 260,
    dietary: 'vegan',
    available: true,
    sortOrder: 1,
  },
];

export const DEMO_PAYMENT_SEED: Omit<PaymentMethod, 'id' | 'updatedAt'> = {
  type: 'upi',
  upiId: 'thegrandcafe@okaxis',
  merchantName: 'The Grand Cafe Hospitality',
  qrImageUrl: '',
  instructions: 'Enter your table number in the payment note and show the confirmation screen to your server.',
  isActive: true,
};

export function getPublicDemoFallback(slug: string): RestaurantBundle | null {
  if (slug !== 'the-grand-cafe' && slug !== 'lumin-bistro') return null;

  const isLumin = slug === 'lumin-bistro';
  const restaurant: Restaurant = {
    id: `demo-${slug}`,
    ownerId: 'demo',
    ...DEMO_RESTAURANT_TEMPLATE,
    slug,
    name: isLumin ? 'Lumin Bistro & Café' : 'The Grand Cafe',
    theme: isLumin ? THEME_TEMPLATES[0].theme : THEME_TEMPLATES[2].theme,
  };

  const links: RestaurantLink[] = DEMO_LINKS_SEED.map((l, idx) => ({
    ...l,
    id: `demo-link-${idx}`,
  }));

  const categories: MenuCategory[] = DEMO_CATEGORIES_SEED.map((c) => ({
    id: `demo-cat-${c.key}`,
    name: c.name,
    description: c.description,
    sortOrder: c.sortOrder,
    isActive: true,
  }));

  const menuItems: MenuItem[] = DEMO_MENU_ITEMS_SEED.map((item, idx) => ({
    id: `demo-item-${idx}`,
    categoryId: `demo-cat-${item.categoryKey}`,
    name: item.name,
    description: item.description,
    price: item.price,
    imageUrl: item.imageUrl,
    dietary: item.dietary,
    available: item.available,
    featured: item.featured,
    sortOrder: item.sortOrder,
  }));

  const paymentMethod: PaymentMethod = {
    id: 'upi-primary',
    ...DEMO_PAYMENT_SEED,
    merchantName: restaurant.name,
    upiId: isLumin ? 'luminbistro@okaxis' : 'thegrandcafe@okaxis',
  };

  return {
    restaurant,
    links,
    categories,
    menuItems,
    paymentMethod,
    isDemoFallback: true,
  };
}
