export type UserRole = 'owner' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ThemeMode = 'light' | 'dark';
export type CardVisualStyle = 'elevated' | 'bordered' | 'filled' | 'glass';
export type ButtonShape = 'sharp' | 'rounded' | 'pill';
export type CardSpacing = 'compact' | 'comfortable' | 'spacious';
export type RestaurantFont = 'jakarta' | 'cormorant' | 'playfair' | 'fraunces' | 'dm';
export type TemplateId = 'atelier' | 'noir' | 'bistro' | 'botanical' | 'minimal';

export interface RestaurantTheme {
  template: TemplateId;
  primaryColor: string;
  backgroundColor: string;
  mode: ThemeMode;
  fontFamily: RestaurantFont;
  cardStyle: CardVisualStyle;
  buttonShape: ButtonShape;
  cardSpacing: CardSpacing;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  cuisineType?: string;
  address?: string;
  openingHours?: string;
  phone?: string;
  contactEmail?: string;
  logoUrl?: string;
  bannerUrl?: string;
  pdfMenuUrl?: string;
  pdfMenuName?: string;
  instagramUrl?: string;
  whatsappNumber?: string;
  websiteUrl?: string;
  googleMapsUrl?: string;
  currencySymbol?: string;
  isActive: boolean;
  theme: RestaurantTheme;
  createdAt?: Date;
  updatedAt?: Date;
}

export type LinkType =
  | 'menu'
  | 'google_reviews'
  | 'pay_online'
  | 'whatsapp'
  | 'instagram'
  | 'call'
  | 'directions'
  | 'reservation'
  | 'website'
  | 'custom';

export type LinkCardStyle = 'default' | 'featured' | 'outline' | 'minimal';

export interface RestaurantLink {
  id: string;
  type: LinkType;
  title: string;
  subtitle?: string;
  url: string;
  icon: string;
  customIconUrl?: string;
  cardStyle: LinkCardStyle;
  prefillMessage?: string;
  enabled: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface MenuCategory {
  id: string;
  name: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type DietaryType = 'veg' | 'non-veg' | 'vegan';

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  dietary: DietaryType;
  available: boolean;
  featured?: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PaymentMethod {
  id: string;
  type: 'upi';
  upiId?: string;
  merchantName?: string;
  qrImageUrl?: string;
  instructions?: string;
  isActive: boolean;
  updatedAt?: Date;
}

export type TrafficSource = 'nfc' | 'qr' | 'direct';

export interface NfcCard {
  id: string;
  code: string;
  label: string;
  locationTag?: string;
  sourceType: 'nfc' | 'qr';
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type TableServiceStatus =
  | 'available'
  | 'occupied'
  | 'needs_service'
  | 'reserved'
  | 'cleaning';

export interface DiningTable {
  id: string;
  tableNumber: string;
  label: string;
  code: string;
  zone?: string;
  seats: number;
  status: TableServiceStatus;
  isActive: boolean;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PageViewEvent {
  id: string;
  source: TrafficSource;
  cardCode?: string;
  dateKey: string; // YYYY-MM-DD
  visitorId: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  createdAt?: Date;
}

export interface LinkClickEvent {
  id: string;
  linkId: string;
  linkType: string;
  linkTitle: string;
  source: TrafficSource;
  cardCode?: string;
  dateKey: string; // YYYY-MM-DD
  createdAt?: Date;
}

export type SubscriptionPlan = 'starter' | 'growth' | 'enterprise';
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'canceled';

export interface Subscription {
  restaurantId: string;
  ownerId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  nfcCardLimit: number;
  monthlyPrice: number;
  dueDate?: string; // YYYY-MM-DD
  updatedAt?: Date;
}

export type ReminderChannel = 'in_app' | 'email' | 'whatsapp';
export type ReminderAudience = 'both' | 'owner' | 'admin';
export type ReminderStatus = 'unread' | 'acknowledged' | 'resolved';

export interface PaymentReminder {
  id: string;
  restaurantId: string;
  restaurantName: string;
  ownerId: string;
  ownerEmail: string;
  ownerPhone?: string;
  adminEmail: string;
  amountDue: number;
  dueDate: string; // YYYY-MM-DD or ''
  channel: ReminderChannel;
  audience: ReminderAudience;
  message: string;
  status: ReminderStatus;
  sentByUid: string;
  sentByEmail: string;
  createdAt?: Date;
  acknowledgedAt?: Date;
}

export interface AdminAlertSettings {
  adminEmail: string;
  adminWhatsApp: string;
  autoRemindOnPastDue: boolean;
}

export interface RestaurantMember {
  id: string;
  uid: string;
  email: string;
  name: string;
  role: 'owner' | 'manager' | 'staff';
  assignmentId?: string;
  createdAt?: Date;
}

export interface StaffAssignment {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  ownerId: string;
  staffEmail: string;
  staffName: string;
  staffUid?: string;
  role: 'staff';
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PlatformActivity {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetName: string;
  restaurantId?: string;
  createdAt?: Date;
}

export type WaiterCallStatus = 'pending' | 'acknowledged' | 'resolved';

export interface WaiterCall {
  id: string;
  tableNumber: string;
  reason: string;
  note?: string;
  status: WaiterCallStatus;
  visitorId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
}

export type TableOrderStatus = 'pending' | 'preparing' | 'served' | 'completed' | 'canceled';
export type TableOrderPaymentStatus = 'unpaid' | 'payment_sent' | 'paid';
export type TableOrderPaymentMethod = 'none' | 'upi' | 'app_direct' | 'cash';

export interface TableOrder {
  id: string;
  tableNumber: string;
  guestName?: string;
  items: OrderItem[];
  totalAmount: number;
  notes?: string;
  status: TableOrderStatus;
  paymentStatus: TableOrderPaymentStatus;
  paymentMethod: TableOrderPaymentMethod;
  paymentRef?: string;
  visitorId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type DirectPaymentMethod = 'upi_app' | 'upi_qr' | 'card' | 'wallet';
export type DirectPaymentStatus = 'submitted' | 'verified' | 'rejected';

export interface DirectPayment {
  id: string;
  tableNumber: string;
  orderId?: string;
  amount: number;
  method: DirectPaymentMethod;
  referenceId?: string;
  note?: string;
  status: DirectPaymentStatus;
  visitorId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface RestaurantBundle {
  restaurant: Restaurant;
  links: RestaurantLink[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  paymentMethod: PaymentMethod | null;
  isDemoFallback?: boolean;
}

export interface AdminVenueStats {
  views: number;
  clicks: number;
  cards: number;
  nfcScans: number;
  qrScans: number;
  directViews: number;
  orderRevenue: number;
  directPayRevenue: number;
  diningRevenue: number;
  orderCount: number;
}

export interface AdminScanEvent {
  dateKey: string;
  source: TrafficSource;
  restaurantId: string;
}

export interface AdminClickEvent {
  dateKey: string;
  source: TrafficSource;
  restaurantId: string;
}

export interface AdminRevenueEvent {
  dateKey: string;
  amount: number;
  kind: 'order' | 'direct_payment';
  restaurantId: string;
}

