import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import {
  DEMO_CATEGORIES_SEED,
  DEMO_LINKS_SEED,
  DEMO_MENU_ITEMS_SEED,
  DEMO_PAYMENT_SEED,
  DEMO_RESTAURANT_TEMPLATE,
  getPublicDemoFallback,
  PLAN_CATALOG,
} from './demoData';
import type {
  AdminAlertSettings,
  AdminClickEvent,
  AdminRevenueEvent,
  AdminScanEvent,
  AdminVenueStats,
  DiningTable,
  DirectPayment,
  DirectPaymentMethod,
  DirectPaymentStatus,
  LinkClickEvent,
  MenuCategory,
  MenuItem,
  NfcCard,
  OrderItem,
  PageViewEvent,
  PaymentMethod,
  PaymentReminder,
  PlatformActivity,
  ReminderAudience,
  ReminderChannel,
  ReminderStatus,
  Restaurant,
  RestaurantBundle,
  RestaurantLink,
  RestaurantMember,
  StaffAssignment,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
  TableOrder,
  TableOrderPaymentMethod,
  TableOrderPaymentStatus,
  TableOrderStatus,
  TableServiceStatus,
  TrafficSource,
  UserProfile,
  WaiterCall,
  WaiterCallStatus,
} from '../types';
import {
  detectDeviceType,
  getAnonymousVisitorId,
  getTodayDateKey,
  normalizeCurrencySymbol,
  slugify,
} from './validation';

function toDate(val: unknown): Date | undefined {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return undefined;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function syncUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    const isBootstrapAdmin = params.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    if (!snap.exists()) {
      const role = isBootstrapAdmin ? 'admin' : 'owner';
      const payload = stripUndefined({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName || params.email.split('@')[0],
        photoURL: params.photoURL || '',
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(ref, payload);
      return {
        uid: params.uid,
        email: params.email,
        displayName: params.displayName || params.email.split('@')[0],
        photoURL: params.photoURL || '',
        role,
      };
    }

    const data = snap.data();
    const currentRole = isBootstrapAdmin ? 'admin' : (data.role as 'owner' | 'admin') || 'owner';
    const nextDisplayName = params.displayName || data.displayName || params.email.split('@')[0];
    const nextPhoto = params.photoURL || data.photoURL || '';

    if (
      data.email !== params.email ||
      data.displayName !== nextDisplayName ||
      data.photoURL !== nextPhoto
    ) {
      await updateDoc(ref, {
        email: params.email,
        displayName: nextDisplayName,
        photoURL: nextPhoto,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: params.uid,
      email: params.email,
      displayName: nextDisplayName,
      photoURL: nextPhoto,
      role: currentRole,
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function logPlatformActivity(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetName: string;
  restaurantId?: string;
}): Promise<void> {
  try {
    await addDoc(
      collection(db, 'platformActivity'),
      stripUndefined({
        actorUid: params.actorUid,
        actorEmail: params.actorEmail,
        action: params.action.slice(0, 80),
        targetName: params.targetName.slice(0, 140),
        restaurantId: params.restaurantId,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Non-blocking activity log error:', err);
  }
}

export async function isSlugAvailable(slug: string, excludeRestaurantId?: string): Promise<boolean> {
  const clean = slugify(slug);
  if (clean.length < 2) return false;
  try {
    const snap = await getDoc(doc(db, 'slugs', clean));
    if (!snap.exists()) return true;
    const data = snap.data();
    return Boolean(excludeRestaurantId && data.restaurantId === excludeRestaurantId);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `slugs/${clean}`);
  }
}

export async function getOwnerRestaurants(ownerId: string): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(25));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRestaurantDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapRestaurantDoc(id: string, data: Record<string, unknown>): Restaurant {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    ownerEmail: data.ownerEmail ? String(data.ownerEmail) : undefined,
    slug: String(data.slug ?? ''),
    name: String(data.name ?? ''),
    tagline: data.tagline ? String(data.tagline) : '',
    description: data.description ? String(data.description) : '',
    cuisineType: data.cuisineType ? String(data.cuisineType) : '',
    address: data.address ? String(data.address) : '',
    openingHours: data.openingHours ? String(data.openingHours) : '',
    phone: data.phone ? String(data.phone) : '',
    contactEmail: data.contactEmail ? String(data.contactEmail) : '',
    logoUrl: data.logoUrl ? String(data.logoUrl) : '',
    bannerUrl: data.bannerUrl ? String(data.bannerUrl) : '',
    pdfMenuUrl: data.pdfMenuUrl ? String(data.pdfMenuUrl) : '',
    pdfMenuName: data.pdfMenuName ? String(data.pdfMenuName) : '',
    instagramUrl: data.instagramUrl ? String(data.instagramUrl) : '',
    whatsappNumber: data.whatsappNumber ? String(data.whatsappNumber) : '',
    websiteUrl: data.websiteUrl ? String(data.websiteUrl) : '',
    googleMapsUrl: data.googleMapsUrl ? String(data.googleMapsUrl) : '',
    currencySymbol: normalizeCurrencySymbol(data.currencySymbol ? String(data.currencySymbol) : undefined),
    isActive: Boolean(data.isActive),
    theme: (data.theme as Restaurant['theme']) ?? DEMO_RESTAURANT_TEMPLATE.theme,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function createRestaurantWithStarterData(params: {
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  slug: string;
  cuisineType?: string;
  address?: string;
  phone?: string;
  seedDemoMenu?: boolean;
}): Promise<Restaurant> {
  const cleanSlug = slugify(params.slug || params.name);
  if (cleanSlug.length < 2) {
    throw new Error('URL slug must be at least 2 characters (letters, numbers, hyphens).');
  }

  const available = await isSlugAvailable(cleanSlug);
  if (!available) {
    throw new Error(`The URL "/r/${cleanSlug}" is already taken. Try a different slug.`);
  }

  const restaurantRef = doc(collection(db, 'restaurants'));
  const restaurantId = restaurantRef.id;

  const baseData = {
    ownerId: params.ownerId,
    ownerEmail: params.ownerEmail,
    slug: cleanSlug,
    name: params.name.trim().slice(0, 120),
    tagline: params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.tagline : 'Freshly prepared every day',
    description: params.seedDemoMenu
      ? DEMO_RESTAURANT_TEMPLATE.description
      : `Welcome to ${params.name.trim()}. Browse our digital menu, leave a review, or connect with our team.`,
    cuisineType: (params.cuisineType || (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.cuisineType : 'Restaurant & Café')).slice(0, 80),
    address: (params.address || (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.address : '')).slice(0, 300),
    openingHours: DEMO_RESTAURANT_TEMPLATE.openingHours,
    phone: (params.phone || (params.seedDemoMenu ? DEMO_RESTAURANT_TEMPLATE.phone : '')).slice(0, 40),
    contactEmail: params.ownerEmail,
    logoUrl: '',
    bannerUrl: DEMO_RESTAURANT_TEMPLATE.bannerUrl,
    pdfMenuUrl: '',
    pdfMenuName: '',
    instagramUrl: '',
    whatsappNumber: (params.phone || '').slice(0, 40),
    websiteUrl: '',
    googleMapsUrl: '',
    currencySymbol: '₹',
    isActive: true,
    theme: DEMO_RESTAURANT_TEMPLATE.theme,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Batch 1: Core restaurant, slug lock, owner member, subscription, payment method
    const batch = writeBatch(db);
    batch.set(restaurantRef, baseData);
    batch.set(doc(db, 'slugs', cleanSlug), {
      slug: cleanSlug,
      restaurantId,
      ownerId: params.ownerId,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'subscriptions', restaurantId), {
      restaurantId,
      ownerId: params.ownerId,
      plan: 'starter',
      status: 'trial',
      nfcCardLimit: PLAN_CATALOG.starter.nfcCardLimit,
      monthlyPrice: PLAN_CATALOG.starter.price,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    // Batch 2: Subcollections (now parent exists for isRestaurantOwner rule checks)
    const subBatch = writeBatch(db);
    subBatch.set(doc(db, `restaurants/${restaurantId}/members`, params.ownerId), {
      uid: params.ownerId,
      email: params.ownerEmail,
      name: params.ownerName || params.ownerEmail.split('@')[0],
      role: 'owner',
      createdAt: serverTimestamp(),
    });

    subBatch.set(doc(db, `restaurants/${restaurantId}/paymentMethods`, 'upi-primary'), {
      ...DEMO_PAYMENT_SEED,
      merchantName: params.name.trim().slice(0, 120),
      upiId: params.seedDemoMenu ? `${cleanSlug.replace(/-/g, '')}@okaxis` : '',
      updatedAt: serverTimestamp(),
    });

    // Seed default links
    DEMO_LINKS_SEED.forEach((link) => {
      const linkRef = doc(collection(db, `restaurants/${restaurantId}/links`));
      subBatch.set(
        linkRef,
        stripUndefined({
          ...link,
          url:
            link.type === 'call' || link.type === 'whatsapp'
              ? params.phone || link.url
              : link.url,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    // Seed 2 starter NFC / QR cards
    const card1Ref = doc(collection(db, `restaurants/${restaurantId}/nfcCards`));
    subBatch.set(card1Ref, {
      code: 'table-01',
      label: 'Table 01 Stand',
      locationTag: 'Main Dining Room',
      sourceType: 'nfc',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const card2Ref = doc(collection(db, `restaurants/${restaurantId}/nfcCards`));
    subBatch.set(card2Ref, {
      code: 'counter-qr',
      label: 'Front Counter QR',
      locationTag: 'Host Desk',
      sourceType: 'qr',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Seed 4 starter dining tables
    [
      { tableNumber: '01', label: 'Table 01', code: 'table-01', zone: 'Main Dining Room', seats: 4, status: 'available' },
      { tableNumber: '02', label: 'Table 02', code: 'table-02', zone: 'Main Dining Room', seats: 4, status: 'occupied' },
      { tableNumber: '03', label: 'Table 03', code: 'table-03', zone: 'Window Booth', seats: 2, status: 'available' },
      { tableNumber: '04', label: 'Table 04', code: 'table-04', zone: 'Outdoor Patio', seats: 6, status: 'reserved' },
    ].forEach((tbl) => {
      const tableRef = doc(collection(db, `restaurants/${restaurantId}/tables`));
      subBatch.set(tableRef, {
        ...tbl,
        isActive: true,
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    if (params.seedDemoMenu) {
      const catIdMap: Record<string, string> = {};
      DEMO_CATEGORIES_SEED.forEach((cat) => {
        const catRef = doc(collection(db, `restaurants/${restaurantId}/menuCategories`));
        catIdMap[cat.key] = catRef.id;
        subBatch.set(catRef, {
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      DEMO_MENU_ITEMS_SEED.forEach((item) => {
        const itemRef = doc(collection(db, `restaurants/${restaurantId}/menuItems`));
        subBatch.set(
          itemRef,
          stripUndefined({
            categoryId: catIdMap[item.categoryKey],
            name: item.name,
            description: item.description,
            price: item.price,
            imageUrl: item.imageUrl || '',
            dietary: item.dietary,
            available: item.available,
            featured: Boolean(item.featured),
            sortOrder: item.sortOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      });
    }

    await subBatch.commit();

    void logPlatformActivity({
      actorUid: params.ownerId,
      actorEmail: params.ownerEmail,
      action: 'Created restaurant page',
      targetName: `${params.name.trim()} (/r/${cleanSlug})`,
      restaurantId,
    });

    const createdSnap = await getDoc(restaurantRef);
    return mapRestaurantDoc(restaurantId, createdSnap.data() ?? {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `restaurants/${restaurantId}`);
  }
}

export async function updateRestaurant(
  restaurantId: string,
  patch: Partial<Omit<Restaurant, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  previousSlug?: string,
  ownerId?: string
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    const cleanPatch = stripUndefined({ ...patch, updatedAt: serverTimestamp() });

    if (patch.slug && previousSlug && patch.slug !== previousSlug) {
      const nextSlug = slugify(patch.slug);
      const avail = await isSlugAvailable(nextSlug, restaurantId);
      if (!avail) {
        throw new Error(`Slug "/r/${nextSlug}" is already in use.`);
      }
      cleanPatch.slug = nextSlug;
      const batch = writeBatch(db);
      batch.update(doc(db, 'restaurants', restaurantId), cleanPatch);
      batch.set(doc(db, 'slugs', nextSlug), {
        slug: nextSlug,
        restaurantId,
        ownerId: ownerId ?? '',
        isActive: patch.isActive ?? true,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'slugs', previousSlug));
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'restaurants', restaurantId), cleanPatch);

    if (typeof patch.isActive === 'boolean' && previousSlug) {
      await updateDoc(doc(db, 'slugs', previousSlug), {
        isActive: patch.isActive,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already in use')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRestaurant(restaurantId: string, slug: string): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId));
    await deleteDoc(doc(db, 'slugs', slug)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Public fetch by slug (resolves real Firestore restaurant or demo fallback)
export async function getPublicRestaurantBySlug(slug: string): Promise<RestaurantBundle | null> {
  const clean = slugify(slug);
  if (!clean) return null;

  try {
    const slugSnap = await getDoc(doc(db, 'slugs', clean));
    if (!slugSnap.exists()) {
      return getPublicDemoFallback(clean);
    }
    const slugData = slugSnap.data();
    const restaurantId = String(slugData.restaurantId);
    const restSnap = await getDoc(doc(db, 'restaurants', restaurantId));
    if (!restSnap.exists()) {
      return getPublicDemoFallback(clean);
    }
    const restaurant = mapRestaurantDoc(restSnap.id, restSnap.data());
    if (!restaurant.isActive) {
      return {
        restaurant,
        links: [],
        categories: [],
        menuItems: [],
        paymentMethod: null,
      };
    }

    const [links, categories, menuItems, paymentMethod] = await Promise.all([
      getRestaurantLinks(restaurantId),
      getMenuCategories(restaurantId),
      getMenuItems(restaurantId),
      getPaymentMethod(restaurantId),
    ]);

    return {
      restaurant,
      links: links.filter((l) => l.enabled),
      categories: categories.filter((c) => c.isActive),
      menuItems,
      paymentMethod,
      isDemoFallback: false,
    };
  } catch (error) {
    // If permission denied on inactive doc or offline fallback for demo slug
    const fallback = getPublicDemoFallback(clean);
    if (fallback) return fallback;
    console.error('Error loading public restaurant:', error);
    return null;
  }
}

// Links CRUD
export async function getRestaurantLinks(restaurantId: string): Promise<RestaurantLink[]> {
  const path = `restaurants/${restaurantId}/links`;
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        type: data.type,
        title: String(data.title ?? ''),
        subtitle: data.subtitle ? String(data.subtitle) : '',
        url: String(data.url ?? ''),
        icon: String(data.icon ?? 'ExternalLink'),
        customIconUrl: data.customIconUrl ? String(data.customIconUrl) : '',
        cardStyle: data.cardStyle ?? 'default',
        prefillMessage: data.prefillMessage ? String(data.prefillMessage) : '',
        enabled: Boolean(data.enabled),
        sortOrder: Number(data.sortOrder ?? 0),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createRestaurantLink(
  restaurantId: string,
  input: Omit<RestaurantLink, 'id' | 'createdAt' | 'updatedAt'>
): Promise<RestaurantLink> {
  const path = `restaurants/${restaurantId}/links`;
  try {
    const ref = await addDoc(
      collection(db, path),
      stripUndefined({
        ...input,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return { ...input, id: ref.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRestaurantLink(
  restaurantId: string,
  linkId: string,
  patch: Partial<Omit<RestaurantLink, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `restaurants/${restaurantId}/links/${linkId}`;
  try {
    await updateDoc(doc(db, path), stripUndefined({ ...patch, updatedAt: serverTimestamp() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRestaurantLink(restaurantId: string, linkId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/links/${linkId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderRestaurantLinks(
  restaurantId: string,
  orderedIds: string[]
): Promise<void> {
  const path = `restaurants/${restaurantId}/links`;
  try {
    const batch = writeBatch(db);
    orderedIds.forEach((id, index) => {
      batch.update(doc(db, path, id), {
        sortOrder: index,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Menu Categories CRUD
export async function getMenuCategories(restaurantId: string): Promise<MenuCategory[]> {
  const path = `restaurants/${restaurantId}/menuCategories`;
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        description: data.description ? String(data.description) : '',
        sortOrder: Number(data.sortOrder ?? 0),
        isActive: Boolean(data.isActive),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMenuCategory(
  restaurantId: string,
  input: Omit<MenuCategory, 'id' | 'createdAt' | 'updatedAt'>
): Promise<MenuCategory> {
  const path = `restaurants/${restaurantId}/menuCategories`;
  try {
    const ref = await addDoc(
      collection(db, path),
      stripUndefined({
        ...input,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return { ...input, id: ref.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMenuCategory(
  restaurantId: string,
  categoryId: string,
  patch: Partial<Omit<MenuCategory, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `restaurants/${restaurantId}/menuCategories/${categoryId}`;
  try {
    await updateDoc(doc(db, path), stripUndefined({ ...patch, updatedAt: serverTimestamp() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMenuCategory(restaurantId: string, categoryId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/menuCategories/${categoryId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Menu Items CRUD
export async function getMenuItems(restaurantId: string): Promise<MenuItem[]> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        categoryId: String(data.categoryId ?? ''),
        name: String(data.name ?? ''),
        description: data.description ? String(data.description) : '',
        price: Number(data.price ?? 0),
        imageUrl: data.imageUrl ? String(data.imageUrl) : '',
        dietary: data.dietary ?? 'veg',
        available: Boolean(data.available),
        featured: Boolean(data.featured),
        sortOrder: Number(data.sortOrder ?? 0),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMenuItem(
  restaurantId: string,
  input: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<MenuItem> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const ref = await addDoc(
      collection(db, path),
      stripUndefined({
        ...input,
        price: Number(input.price),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return { ...input, id: ref.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMenuItem(
  restaurantId: string,
  itemId: string,
  patch: Partial<Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  try {
    const next = { ...patch };
    if (next.price !== undefined) next.price = Number(next.price);
    await updateDoc(doc(db, path), stripUndefined({ ...next, updatedAt: serverTimestamp() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMenuItem(restaurantId: string, itemId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderMenuItems(restaurantId: string, orderedIds: string[]): Promise<void> {
  const path = `restaurants/${restaurantId}/menuItems`;
  try {
    const batch = writeBatch(db);
    orderedIds.forEach((id, idx) => {
      batch.update(doc(db, path, id), { sortOrder: idx, updatedAt: serverTimestamp() });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Payment QR
export async function getPaymentMethod(restaurantId: string): Promise<PaymentMethod | null> {
  const path = `restaurants/${restaurantId}/paymentMethods/upi-primary`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      type: 'upi',
      upiId: data.upiId ? String(data.upiId) : '',
      merchantName: data.merchantName ? String(data.merchantName) : '',
      qrImageUrl: data.qrImageUrl ? String(data.qrImageUrl) : '',
      instructions: data.instructions ? String(data.instructions) : '',
      isActive: Boolean(data.isActive),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePaymentMethod(
  restaurantId: string,
  input: Omit<PaymentMethod, 'id' | 'updatedAt'>
): Promise<void> {
  const path = `restaurants/${restaurantId}/paymentMethods/upi-primary`;
  try {
    await setDoc(
      doc(db, path),
      stripUndefined({
        type: 'upi',
        upiId: input.upiId || '',
        merchantName: input.merchantName || '',
        qrImageUrl: input.qrImageUrl || '',
        instructions: input.instructions || '',
        isActive: Boolean(input.isActive),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// NFC Cards CRUD
export async function getNfcCards(restaurantId: string): Promise<NfcCard[]> {
  const path = `restaurants/${restaurantId}/nfcCards`;
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code ?? ''),
          label: String(data.label ?? ''),
          locationTag: data.locationTag ? String(data.locationTag) : '',
          sourceType: (data.sourceType as 'nfc' | 'qr') ?? 'nfc',
          isActive: Boolean(data.isActive),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNfcCard(
  restaurantId: string,
  input: Omit<NfcCard, 'id' | 'createdAt' | 'updatedAt'>
): Promise<NfcCard> {
  const path = `restaurants/${restaurantId}/nfcCards`;
  try {
    const ref = await addDoc(
      collection(db, path),
      stripUndefined({
        ...input,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return { ...input, id: ref.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNfcCard(
  restaurantId: string,
  cardId: string,
  patch: Partial<Omit<NfcCard, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `restaurants/${restaurantId}/nfcCards/${cardId}`;
  try {
    await updateDoc(doc(db, path), stripUndefined({ ...patch, updatedAt: serverTimestamp() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNfcCard(restaurantId: string, cardId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/nfcCards/${cardId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Dining Tables CRUD
export async function getDiningTables(restaurantId: string): Promise<DiningTable[]> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tableNumber: String(data.tableNumber ?? ''),
          label: String(data.label ?? ''),
          code: String(data.code ?? ''),
          zone: data.zone ? String(data.zone) : '',
          seats: Number(data.seats ?? 4),
          status: (data.status as TableServiceStatus) ?? 'available',
          isActive: Boolean(data.isActive),
          notes: data.notes ? String(data.notes) : '',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDiningTable(
  restaurantId: string,
  input: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>
): Promise<DiningTable> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const ref = await addDoc(
      collection(db, path),
      stripUndefined({
        tableNumber: input.tableNumber.slice(0, 20),
        label: input.label.slice(0, 80),
        code: input.code.slice(0, 40),
        zone: (input.zone || '').slice(0, 80),
        seats: Math.max(1, Math.min(50, Number(input.seats) || 4)),
        status: input.status,
        isActive: Boolean(input.isActive),
        notes: (input.notes || '').slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return { ...input, id: ref.id, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createBulkDiningTables(
  restaurantId: string,
  items: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>[]
): Promise<DiningTable[]> {
  const path = `restaurants/${restaurantId}/tables`;
  try {
    const batch = writeBatch(db);
    const created: DiningTable[] = [];
    const now = new Date();
    items.forEach((input) => {
      const ref = doc(collection(db, path));
      const payload = stripUndefined({
        tableNumber: input.tableNumber.slice(0, 20),
        label: input.label.slice(0, 80),
        code: input.code.slice(0, 40),
        zone: (input.zone || '').slice(0, 80),
        seats: Math.max(1, Math.min(50, Number(input.seats) || 4)),
        status: input.status,
        isActive: Boolean(input.isActive),
        notes: (input.notes || '').slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(ref, payload);
      created.push({ ...input, id: ref.id, createdAt: now, updatedAt: now });
    });
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDiningTable(
  restaurantId: string,
  tableId: string,
  patch: Partial<Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  try {
    await updateDoc(
      doc(db, path),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDiningTable(restaurantId: string, tableId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/tables/${tableId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Analytics (privacy-first, anonymous session ID)
export async function recordPageView(
  restaurantId: string,
  source: TrafficSource,
  cardCode?: string
): Promise<void> {
  if (restaurantId.startsWith('demo-')) return;
  try {
    await addDoc(
      collection(db, `restaurants/${restaurantId}/pageViews`),
      stripUndefined({
        source,
        cardCode: cardCode ? cardCode.slice(0, 40) : '',
        dateKey: getTodayDateKey(),
        visitorId: getAnonymousVisitorId(),
        deviceType: detectDeviceType(),
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Page view tracking skipped:', err);
  }
}

export async function recordLinkClick(
  restaurantId: string,
  params: {
    linkId: string;
    linkType: string;
    linkTitle: string;
    source: TrafficSource;
    cardCode?: string;
  }
): Promise<void> {
  if (restaurantId.startsWith('demo-')) return;
  try {
    await addDoc(
      collection(db, `restaurants/${restaurantId}/linkClicks`),
      stripUndefined({
        linkId: params.linkId.slice(0, 128),
        linkType: params.linkType.slice(0, 40),
        linkTitle: params.linkTitle.slice(0, 80),
        source: params.source,
        cardCode: params.cardCode ? params.cardCode.slice(0, 40) : '',
        dateKey: getTodayDateKey(),
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Link click tracking skipped:', err);
  }
}

export async function getRestaurantAnalytics(restaurantId: string): Promise<{
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
}> {
  try {
    const [viewsSnap, clicksSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, `restaurants/${restaurantId}/pageViews`),
          orderBy('createdAt', 'desc'),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(db, `restaurants/${restaurantId}/linkClicks`),
          orderBy('createdAt', 'desc'),
          limit(500)
        )
      ),
    ]);

    const pageViews: PageViewEvent[] = viewsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        source: (data.source as TrafficSource) ?? 'direct',
        cardCode: data.cardCode ? String(data.cardCode) : '',
        dateKey: String(data.dateKey ?? getTodayDateKey()),
        visitorId: String(data.visitorId ?? d.id),
        deviceType: (data.deviceType as 'mobile' | 'tablet' | 'desktop') ?? 'mobile',
        createdAt: toDate(data.createdAt),
      };
    });

    const linkClicks: LinkClickEvent[] = clicksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        linkId: String(data.linkId ?? ''),
        linkType: String(data.linkType ?? 'custom'),
        linkTitle: String(data.linkTitle ?? 'Link'),
        source: (data.source as TrafficSource) ?? 'direct',
        cardCode: data.cardCode ? String(data.cardCode) : '',
        dateKey: String(data.dateKey ?? getTodayDateKey()),
        createdAt: toDate(data.createdAt),
      };
    });

    return { pageViews, linkClicks };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `restaurants/${restaurantId}/pageViews`);
  }
}

export async function getRestaurantMembers(restaurantId: string): Promise<RestaurantMember[]> {
  const path = `restaurants/${restaurantId}/members`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        name: String(data.name ?? ''),
        role: (data.role as 'owner' | 'manager' | 'staff') ?? 'staff',
        assignmentId: data.assignmentId ? String(data.assignmentId) : undefined,
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapStaffAssignmentDoc(id: string, data: Record<string, unknown>): StaffAssignment {
  return {
    id,
    restaurantId: String(data.restaurantId ?? ''),
    restaurantName: String(data.restaurantName ?? ''),
    restaurantSlug: String(data.restaurantSlug ?? ''),
    ownerId: String(data.ownerId ?? ''),
    staffEmail: String(data.staffEmail ?? ''),
    staffName: String(data.staffName ?? ''),
    staffUid: data.staffUid ? String(data.staffUid) : undefined,
    role: 'staff',
    isActive: data.isActive === undefined ? true : Boolean(data.isActive),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function getRestaurantStaffAssignments(
  restaurantId: string,
  ownerId: string
): Promise<StaffAssignment[]> {
  const path = 'staffAssignments';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapStaffAssignmentDoc(d.id, d.data()))
      .filter((a) => a.restaurantId === restaurantId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addWaiterAssignment(params: {
  restaurant: Restaurant;
  ownerId: string;
  staffName: string;
  staffEmail: string;
}): Promise<StaffAssignment> {
  const path = 'staffAssignments';
  const normalizedEmail = params.staffEmail.trim().toLowerCase().slice(0, 254);
  const cleanName = params.staffName.trim().slice(0, 120);

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid Google email address for the waiter.');
  }
  if (!cleanName) {
    throw new Error('Waiter display name is required.');
  }

  try {
    const existing = await getRestaurantStaffAssignments(params.restaurant.id, params.ownerId);
    if (existing.some((a) => a.staffEmail.toLowerCase() === normalizedEmail)) {
      throw new Error(`${normalizedEmail} is already assigned as floor staff for this venue.`);
    }

    const payload = stripUndefined({
      restaurantId: params.restaurant.id,
      restaurantName: params.restaurant.name.slice(0, 120),
      restaurantSlug: params.restaurant.slug,
      ownerId: params.ownerId,
      staffEmail: normalizedEmail,
      staffName: cleanName,
      role: 'staff' as const,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const ref = await addDoc(collection(db, path), payload);
    const now = new Date();
    return {
      id: ref.id,
      restaurantId: params.restaurant.id,
      restaurantName: params.restaurant.name,
      restaurantSlug: params.restaurant.slug,
      ownerId: params.ownerId,
      staffEmail: normalizedEmail,
      staffName: cleanName,
      role: 'staff',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already assigned') || error.message.includes('valid Google'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeWaiterAssignment(
  assignment: StaffAssignment,
  matchedMemberId?: string
): Promise<void> {
  const path = `staffAssignments/${assignment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'staffAssignments', assignment.id));
    const uidToRemove = matchedMemberId || assignment.staffUid;
    if (uidToRemove && uidToRemove !== assignment.ownerId) {
      batch.delete(doc(db, `restaurants/${assignment.restaurantId}/members`, uidToRemove));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getWaiterAssignedRestaurants(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ restaurants: Restaurant[]; assignments: StaffAssignment[] }> {
  const path = 'staffAssignments';
  const cleanEmail = params.email.trim().toLowerCase();
  try {
    const q = query(collection(db, path), where('staffEmail', '==', cleanEmail), limit(25));
    const snap = await getDocs(q);
    const activeAssignments = snap.docs
      .map((d) => mapStaffAssignmentDoc(d.id, d.data()))
      .filter((a) => a.isActive);

    const restaurants: Restaurant[] = [];
    for (const assignment of activeAssignments) {
      try {
        const memberRef = doc(db, `restaurants/${assignment.restaurantId}/members`, params.uid);
        const memberSnap = await getDoc(memberRef);
        if (!memberSnap.exists()) {
          await setDoc(memberRef, {
            uid: params.uid,
            email: cleanEmail,
            name: (params.displayName || assignment.staffName).slice(0, 120),
            role: 'staff',
            assignmentId: assignment.id,
            createdAt: serverTimestamp(),
          });
        }
        if (assignment.staffUid !== params.uid) {
          await updateDoc(doc(db, 'staffAssignments', assignment.id), {
            staffUid: params.uid,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
        const restSnap = await getDoc(doc(db, 'restaurants', assignment.restaurantId));
        if (restSnap.exists()) {
          restaurants.push(mapRestaurantDoc(restSnap.id, restSnap.data()));
        }
      } catch (innerErr) {
        console.warn('Could not claim waiter assignment for restaurant:', assignment.restaurantId, innerErr);
      }
    }

    return { restaurants, assignments: activeAssignments };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeDiningTables(
  restaurantId: string,
  onData: (tables: DiningTable[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `restaurants/${restaurantId}/tables`;
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: DiningTable[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            tableNumber: String(data.tableNumber ?? ''),
            label: String(data.label ?? ''),
            code: String(data.code ?? ''),
            zone: data.zone ? String(data.zone) : '',
            seats: Number(data.seats ?? 4),
            status: (data.status as TableServiceStatus) ?? 'available',
            isActive: Boolean(data.isActive),
            notes: data.notes ? String(data.notes) : '',
            createdAt: toDate(data.createdAt),
            updatedAt: toDate(data.updatedAt),
          };
        })
        .sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Tables listener error:', error);
    }
  );
}

export async function getSubscription(restaurantId: string): Promise<Subscription | null> {
  const path = `subscriptions/${restaurantId}`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const data = snap.data();
    const plan: SubscriptionPlan =
      data.plan === 'growth' || data.plan === 'enterprise' ? data.plan : 'starter';
    const rawMonthly = Number(data.monthlyPrice ?? 0);
    const monthlyPrice =
      !Number.isFinite(rawMonthly) ||
      rawMonthly <= 0 ||
      rawMonthly === 19 ||
      rawMonthly === 49 ||
      rawMonthly === 149 ||
      rawMonthly === 1499 ||
      rawMonthly === 3999 ||
      rawMonthly === 9999
        ? PLAN_CATALOG[plan].price
        : rawMonthly;
    return {
      restaurantId: snap.id,
      ownerId: String(data.ownerId ?? ''),
      plan,
      status: (data.status as SubscriptionStatus) ?? 'trial',
      nfcCardLimit: Number(data.nfcCardLimit ?? 10),
      monthlyPrice,
      dueDate: data.dueDate ? String(data.dueDate) : '',
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function toDateKey(date?: Date): string {
  const d = date ?? new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Super Admin Queries
export async function getAdminPlatformSnapshot(): Promise<{
  restaurants: Restaurant[];
  users: UserProfile[];
  subscriptions: Subscription[];
  activities: PlatformActivity[];
  statsByRestaurant: Record<string, AdminVenueStats>;
  scanEvents: AdminScanEvent[];
  clickEvents: AdminClickEvent[];
  revenueEvents: AdminRevenueEvent[];
}> {
  try {
    const [restSnap, usersSnap, subsSnap, actSnap] = await Promise.all([
      getDocs(query(collection(db, 'restaurants'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'subscriptions'), limit(100))),
      getDocs(query(collection(db, 'platformActivity'), orderBy('createdAt', 'desc'), limit(40))),
    ]);

    const restaurants = restSnap.docs
      .map((d) => mapRestaurantDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

    const users: UserProfile[] = usersSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? ''),
        photoURL: data.photoURL ? String(data.photoURL) : '',
        role: (data.role as 'owner' | 'admin') ?? 'owner',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });

    const subscriptions: Subscription[] = subsSnap.docs.map((d) => {
      const data = d.data();
      const plan: SubscriptionPlan =
        data.plan === 'growth' || data.plan === 'enterprise' ? data.plan : 'starter';
      const rawMonthly = Number(data.monthlyPrice ?? 0);
      const monthlyPrice =
        !Number.isFinite(rawMonthly) ||
        rawMonthly <= 0 ||
        rawMonthly === 19 ||
        rawMonthly === 49 ||
        rawMonthly === 149 ||
        rawMonthly === 1499 ||
        rawMonthly === 3999 ||
        rawMonthly === 9999
          ? PLAN_CATALOG[plan].price
          : rawMonthly;
      return {
        restaurantId: d.id,
        ownerId: String(data.ownerId ?? ''),
        plan,
        status: (data.status as SubscriptionStatus) ?? 'trial',
        nfcCardLimit: Number(data.nfcCardLimit ?? 10),
        monthlyPrice,
        dueDate: data.dueDate ? String(data.dueDate) : '',
        updatedAt: toDate(data.updatedAt),
      };
    });

    const activities: PlatformActivity[] = actSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        action: String(data.action ?? ''),
        targetName: String(data.targetName ?? ''),
        restaurantId: data.restaurantId ? String(data.restaurantId) : undefined,
        createdAt: toDate(data.createdAt),
      };
    });

    const statsByRestaurant: Record<string, AdminVenueStats> = {};
    const scanEvents: AdminScanEvent[] = [];
    const clickEvents: AdminClickEvent[] = [];
    const revenueEvents: AdminRevenueEvent[] = [];

    await Promise.all(
      restaurants.slice(0, 25).map(async (r) => {
        const [v, c, n, ordersSnap, paymentsSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, `restaurants/${r.id}/pageViews`),
              orderBy('createdAt', 'desc'),
              limit(300)
            )
          ).catch(() => null),
          getDocs(
            query(
              collection(db, `restaurants/${r.id}/linkClicks`),
              orderBy('createdAt', 'desc'),
              limit(300)
            )
          ).catch(() => null),
          getDocs(query(collection(db, `restaurants/${r.id}/nfcCards`), limit(100))).catch(
            () => null
          ),
          getDocs(
            query(
              collection(db, `restaurants/${r.id}/tableOrders`),
              orderBy('createdAt', 'desc'),
              limit(200)
            )
          ).catch(() => null),
          getDocs(
            query(
              collection(db, `restaurants/${r.id}/directPayments`),
              orderBy('createdAt', 'desc'),
              limit(200)
            )
          ).catch(() => null),
        ]);

        let nfcScans = 0;
        let qrScans = 0;
        let directViews = 0;

        v?.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const source = (data.source as TrafficSource) ?? 'direct';
          if (source === 'nfc') nfcScans += 1;
          else if (source === 'qr') qrScans += 1;
          else directViews += 1;
          scanEvents.push({
            dateKey: String(data.dateKey ?? toDateKey(toDate(data.createdAt))),
            source,
            restaurantId: r.id,
          });
        });

        c?.docs.forEach((docSnap) => {
          const data = docSnap.data();
          clickEvents.push({
            dateKey: String(data.dateKey ?? toDateKey(toDate(data.createdAt))),
            source: (data.source as TrafficSource) ?? 'direct',
            restaurantId: r.id,
          });
        });

        let orderRevenue = 0;
        let orderCount = 0;
        ordersSnap?.docs.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status === 'canceled') return;
          const amount = Number(data.totalAmount ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) return;
          orderRevenue += amount;
          orderCount += 1;
          revenueEvents.push({
            dateKey: toDateKey(toDate(data.createdAt)),
            amount,
            kind: 'order',
            restaurantId: r.id,
          });
        });

        let directPayRevenue = 0;
        paymentsSnap?.docs.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status === 'rejected') return;
          // Avoid double-counting direct payments already linked to a table order
          if (data.orderId) return;
          const amount = Number(data.amount ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) return;
          directPayRevenue += amount;
          revenueEvents.push({
            dateKey: toDateKey(toDate(data.createdAt)),
            amount,
            kind: 'direct_payment',
            restaurantId: r.id,
          });
        });

        statsByRestaurant[r.id] = {
          views: v?.size ?? 0,
          clicks: c?.size ?? 0,
          cards: n?.size ?? 0,
          nfcScans,
          qrScans,
          directViews,
          orderRevenue,
          directPayRevenue,
          diningRevenue: orderRevenue + directPayRevenue,
          orderCount,
        };
      })
    );

    return {
      restaurants,
      users,
      subscriptions,
      activities,
      statsByRestaurant,
      scanEvents,
      clickEvents,
      revenueEvents,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'restaurants');
  }
}

export async function adminUpdateSubscription(
  restaurantId: string,
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  dueDate?: string
): Promise<void> {
  const path = `subscriptions/${restaurantId}`;
  try {
    const spec = PLAN_CATALOG[plan];
    await updateDoc(
      doc(db, path),
      stripUndefined({
        plan,
        status,
        nfcCardLimit: spec.nfcCardLimit,
        monthlyPrice: spec.price,
        dueDate: dueDate !== undefined ? dueDate.slice(0, 10) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapReminderDoc(id: string, data: Record<string, unknown>): PaymentReminder {
  return {
    id,
    restaurantId: String(data.restaurantId ?? ''),
    restaurantName: String(data.restaurantName ?? ''),
    ownerId: String(data.ownerId ?? ''),
    ownerEmail: String(data.ownerEmail ?? ''),
    ownerPhone: data.ownerPhone ? String(data.ownerPhone) : '',
    adminEmail: String(data.adminEmail ?? ADMIN_EMAIL),
    amountDue: Number(data.amountDue ?? 0),
    dueDate: data.dueDate ? String(data.dueDate) : '',
    channel: (data.channel as ReminderChannel) ?? 'in_app',
    audience: (data.audience as ReminderAudience) ?? 'both',
    message: String(data.message ?? ''),
    status: (data.status as ReminderStatus) ?? 'unread',
    sentByUid: String(data.sentByUid ?? ''),
    sentByEmail: String(data.sentByEmail ?? ''),
    createdAt: toDate(data.createdAt),
    acknowledgedAt: toDate(data.acknowledgedAt),
  };
}

export async function getAdminPaymentReminders(): Promise<PaymentReminder[]> {
  const path = 'paymentReminders';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => mapReminderDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getOwnerPaymentReminders(ownerId: string): Promise<PaymentReminder[]> {
  const path = 'paymentReminders';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('ownerId', '==', ownerId), limit(50))
    );
    return snap.docs
      .map((d) => mapReminderDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPaymentReminder(
  input: Omit<PaymentReminder, 'id' | 'createdAt' | 'acknowledgedAt'>
): Promise<PaymentReminder> {
  const path = 'paymentReminders';
  try {
    const payload = stripUndefined({
      restaurantId: input.restaurantId,
      restaurantName: input.restaurantName.slice(0, 120),
      ownerId: input.ownerId,
      ownerEmail: input.ownerEmail.slice(0, 254),
      ownerPhone: (input.ownerPhone || '').slice(0, 40),
      adminEmail: input.adminEmail.slice(0, 254),
      amountDue: Number(input.amountDue),
      dueDate: (input.dueDate || '').slice(0, 10),
      channel: input.channel,
      audience: input.audience,
      message: input.message.slice(0, 600),
      status: input.status,
      sentByUid: input.sentByUid,
      sentByEmail: input.sentByEmail.slice(0, 254),
      createdAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, path), payload);
    return { ...input, id: ref.id, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acknowledgePaymentReminder(reminderId: string): Promise<void> {
  const path = `paymentReminders/${reminderId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'acknowledged',
      acknowledgedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolvePaymentReminder(reminderId: string): Promise<void> {
  const path = `paymentReminders/${reminderId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'resolved',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAdminAlertSettings(): Promise<AdminAlertSettings> {
  const path = 'platformSettings/paymentAlerts';
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) {
      return {
        adminEmail: ADMIN_EMAIL,
        adminWhatsApp: '',
        autoRemindOnPastDue: true,
      };
    }
    const data = snap.data();
    return {
      adminEmail: data.adminEmail ? String(data.adminEmail) : ADMIN_EMAIL,
      adminWhatsApp: data.adminWhatsApp ? String(data.adminWhatsApp) : '',
      autoRemindOnPastDue:
        data.autoRemindOnPastDue === undefined ? true : Boolean(data.autoRemindOnPastDue),
    };
  } catch {
    return {
      adminEmail: ADMIN_EMAIL,
      adminWhatsApp: '',
      autoRemindOnPastDue: true,
    };
  }
}

export async function saveAdminAlertSettings(input: AdminAlertSettings): Promise<void> {
  const path = 'platformSettings/paymentAlerts';
  try {
    await setDoc(doc(db, path), {
      adminEmail: input.adminEmail.trim().slice(0, 254),
      adminWhatsApp: input.adminWhatsApp.trim().slice(0, 40),
      autoRemindOnPastDue: Boolean(input.autoRemindOnPastDue),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Guest Service: Waiter Calls, Table Orders & Direct In-App Payments
export async function createWaiterCall(
  restaurantId: string,
  input: { tableNumber: string; reason: string; note?: string }
): Promise<WaiterCall> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const reason = input.reason.trim().slice(0, 80) || 'Need Assistance';
  const note = (input.note || '').trim().slice(0, 200);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-call-${Date.now()}`,
      tableNumber,
      reason,
      note: note || undefined,
      status: 'pending',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  const path = `restaurants/${restaurantId}/waiterCalls`;
  try {
    const payload = stripUndefined({
      tableNumber,
      reason,
      note: note || undefined,
      status: 'pending' as WaiterCallStatus,
      visitorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, path), payload);
    return {
      id: ref.id,
      tableNumber,
      reason,
      note: note || undefined,
      status: 'pending',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeWaiterCalls(
  restaurantId: string,
  onData: (calls: WaiterCall[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `restaurants/${restaurantId}/waiterCalls`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: WaiterCall[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tableNumber: String(data.tableNumber ?? ''),
          reason: String(data.reason ?? 'Need Assistance'),
          note: data.note ? String(data.note) : '',
          status: (data.status as WaiterCallStatus) ?? 'pending',
          visitorId: String(data.visitorId ?? ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Waiter calls listener error:', error);
    }
  );
}

export async function updateWaiterCallStatus(
  restaurantId: string,
  callId: string,
  status: WaiterCallStatus
): Promise<void> {
  const path = `restaurants/${restaurantId}/waiterCalls/${callId}`;
  try {
    await updateDoc(doc(db, path), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWaiterCall(restaurantId: string, callId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/waiterCalls/${callId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTableOrder(
  restaurantId: string,
  input: {
    tableNumber: string;
    guestName?: string;
    items: OrderItem[];
    totalAmount: number;
    notes?: string;
    paymentStatus: 'unpaid' | 'payment_sent';
    paymentMethod: TableOrderPaymentMethod;
    paymentRef?: string;
  }
): Promise<TableOrder> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const guestName = (input.guestName || '').trim().slice(0, 80);
  const notes = (input.notes || '').trim().slice(0, 300);
  const paymentRef = (input.paymentRef || '').trim().slice(0, 100);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const cleanItems: OrderItem[] = input.items.slice(0, 50).map((item) => ({
    itemId: String(item.itemId).slice(0, 128),
    name: String(item.name).slice(0, 120),
    price: Math.max(0, Math.min(1000000, Number(item.price) || 0)),
    quantity: Math.max(1, Math.min(99, Math.round(Number(item.quantity) || 1))),
  }));
  const totalAmount = Math.max(
    0,
    Math.min(1000000, Math.round((Number(input.totalAmount) || 0) * 100) / 100)
  );
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-order-${Date.now()}`,
      tableNumber,
      guestName: guestName || undefined,
      items: cleanItems,
      totalAmount,
      notes: notes || undefined,
      status: 'pending',
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
      paymentRef: paymentRef || undefined,
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  const path = `restaurants/${restaurantId}/tableOrders`;
  try {
    const payload = stripUndefined({
      tableNumber,
      guestName: guestName || undefined,
      items: cleanItems,
      totalAmount,
      notes: notes || undefined,
      status: 'pending' as TableOrderStatus,
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
      paymentRef: paymentRef || undefined,
      visitorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, path), payload);
    return {
      id: ref.id,
      tableNumber,
      guestName: guestName || undefined,
      items: cleanItems,
      totalAmount,
      notes: notes || undefined,
      status: 'pending',
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
      paymentRef: paymentRef || undefined,
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeTableOrders(
  restaurantId: string,
  onData: (orders: TableOrder[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `restaurants/${restaurantId}/tableOrders`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const orders: TableOrder[] = snap.docs.map((d) => {
        const data = d.data();
        const rawItems = Array.isArray(data.items) ? data.items : [];
        const items: OrderItem[] = rawItems.map((it: Record<string, unknown>) => ({
          itemId: String(it.itemId ?? ''),
          name: String(it.name ?? ''),
          price: Number(it.price ?? 0),
          quantity: Number(it.quantity ?? 1),
        }));
        return {
          id: d.id,
          tableNumber: String(data.tableNumber ?? ''),
          guestName: data.guestName ? String(data.guestName) : '',
          items,
          totalAmount: Number(data.totalAmount ?? 0),
          notes: data.notes ? String(data.notes) : '',
          status: (data.status as TableOrderStatus) ?? 'pending',
          paymentStatus: (data.paymentStatus as TableOrderPaymentStatus) ?? 'unpaid',
          paymentMethod: (data.paymentMethod as TableOrderPaymentMethod) ?? 'none',
          paymentRef: data.paymentRef ? String(data.paymentRef) : '',
          visitorId: String(data.visitorId ?? ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(orders);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Table orders listener error:', error);
    }
  );
}

export async function updateTableOrder(
  restaurantId: string,
  orderId: string,
  patch: {
    status?: TableOrderStatus;
    paymentStatus?: TableOrderPaymentStatus;
    paymentMethod?: TableOrderPaymentMethod;
    paymentRef?: string;
  }
): Promise<void> {
  const path = `restaurants/${restaurantId}/tableOrders/${orderId}`;
  try {
    await updateDoc(
      doc(db, path),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTableOrder(restaurantId: string, orderId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/tableOrders/${orderId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDirectPayment(
  restaurantId: string,
  input: {
    tableNumber: string;
    orderId?: string;
    amount: number;
    method: DirectPaymentMethod;
    referenceId?: string;
    note?: string;
  }
): Promise<DirectPayment> {
  const tableNumber = input.tableNumber.trim().slice(0, 20) || '1';
  const orderId = (input.orderId || '').trim().slice(0, 128);
  const amount = Math.max(
    1,
    Math.min(1000000, Math.round((Number(input.amount) || 0) * 100) / 100)
  );
  const referenceId = (input.referenceId || '').trim().slice(0, 100);
  const note = (input.note || '').trim().slice(0, 200);
  const visitorId = getAnonymousVisitorId().slice(0, 64);
  const now = new Date();

  if (restaurantId.startsWith('demo-')) {
    return {
      id: `demo-pay-${Date.now()}`,
      tableNumber,
      orderId: orderId || undefined,
      amount,
      method: input.method,
      referenceId: referenceId || undefined,
      note: note || undefined,
      status: 'submitted',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  }

  const path = `restaurants/${restaurantId}/directPayments`;
  try {
    const payload = stripUndefined({
      tableNumber,
      orderId: orderId || undefined,
      amount,
      method: input.method,
      referenceId: referenceId || undefined,
      note: note || undefined,
      status: 'submitted' as DirectPaymentStatus,
      visitorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, path), payload);
    return {
      id: ref.id,
      tableNumber,
      orderId: orderId || undefined,
      amount,
      method: input.method,
      referenceId: referenceId || undefined,
      note: note || undefined,
      status: 'submitted',
      visitorId,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeDirectPayments(
  restaurantId: string,
  onData: (payments: DirectPayment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `restaurants/${restaurantId}/directPayments`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const payments: DirectPayment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tableNumber: String(data.tableNumber ?? ''),
          orderId: data.orderId ? String(data.orderId) : '',
          amount: Number(data.amount ?? 0),
          method: (data.method as DirectPaymentMethod) ?? 'upi_app',
          referenceId: data.referenceId ? String(data.referenceId) : '',
          note: data.note ? String(data.note) : '',
          status: (data.status as DirectPaymentStatus) ?? 'submitted',
          visitorId: String(data.visitorId ?? ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(payments);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Direct payments listener error:', error);
    }
  );
}

export async function updateDirectPaymentStatus(
  restaurantId: string,
  paymentId: string,
  status: DirectPaymentStatus
): Promise<void> {
  const path = `restaurants/${restaurantId}/directPayments/${paymentId}`;
  try {
    await updateDoc(doc(db, path), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDirectPayment(
  restaurantId: string,
  paymentId: string
): Promise<void> {
  const path = `restaurants/${restaurantId}/directPayments/${paymentId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
