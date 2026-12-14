import fs from 'fs';
import path from 'path';
import { INSTAGRAM_HANDLE, PRODUCTS } from '../src/data/products.ts';
import type {
  CustomerProfile,
  OrderRecord,
  PendingRazorpayIntent,
  Product,
  ProductOverride,
  ReviewRecord,
  SiteOverrides,
  WordPressAdminConfig,
  WordPressPostItem,
  WordPressPublicSummary,
} from '../src/types.ts';

export interface StoredAdminCredential {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface StoredCustomer extends CustomerProfile {
  salt: string;
  hash: string;
}

interface StoredWordPressState {
  siteUrl: string;
  username: string;
  appPassword: string;
  siteTitle?: string;
  lastSyncedAt?: string;
  syncStatus?: string;
  posts: WordPressPostItem[];
}

interface StoreData {
  orders: OrderRecord[];
  reviews: ReviewRecord[];
  orderSeq: number;
  pendingRazorpayOrders?: PendingRazorpayIntent[];
  processedPaymentIds?: string[];
  adminCredential?: StoredAdminCredential;
  customers?: StoredCustomer[];
  siteOverrides?: SiteOverrides;
  wordpress?: StoredWordPressState;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

export const DEFAULT_SITE_OVERRIDES: SiteOverrides = {
  heroKicker: "Trust on Ayurveda · Vasundhara's Herbal Formulations",
  heroTitle: 'Botanical Hair Care Inside Our 3D Glass Showcase',
  announcementText: '',
  footerDescription:
    "Born from Vasundhara's traditional Ayurvedic apothecary heritage, Vassu's Herbal crafts honest, 100% natural hair and scalp care formulations. Every small-batch cleanser, root-applicator oil, and botanical masque unites twelve cold-infused whole-plant extracts—including Amla, Bhringraj, Rosemary, Shikakai, Neem, Hibiscus, Curry Leaves, and Kalonji—designed to cleanse gently without harsh stripping and nurture enduring softness, manageability, and natural sheen.",
  instagramHandle: INSTAGRAM_HANDLE,
  productOverrides: {},
};

const DEFAULT_WORDPRESS_STATE: StoredWordPressState = {
  siteUrl: process.env.WORDPRESS_SITE_URL?.trim() || '',
  username: process.env.WORDPRESS_USERNAME?.trim() || '',
  appPassword: process.env.WORDPRESS_APP_PASSWORD?.trim() || '',
  posts: [],
};

const SEED_DATA: StoreData = {
  orderSeq: 1045,
  orders: [
    {
      orderId: 'VH-1041',
      createdAt: '2026-11-12T10:15:00.000Z',
      customer: {
        fullName: 'Ananya Deshmukh',
        email: 'ananya.d@example.com',
        phone: '9820112233',
        address: '14 Lotus Courtyard, Koregaon Park',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
      },
      paymentMethod: 'upi',
      paymentReference: 'UPI-8839201',
      items: [
        {
          productId: 'vassu-herbal-shampoo',
          name: "Vassu's Herbal Shampoo",
          quantity: 2,
          unitPrice: 399,
        },
      ],
      subtotal: 798,
      shipping: 0,
      total: 798,
      status: 'Delivered',
    },
    {
      orderId: 'VH-1042',
      createdAt: '2026-11-18T14:40:00.000Z',
      customer: {
        fullName: 'Meera Krishnan',
        email: 'meera.k@example.com',
        phone: '9845098450',
        address: '27 Banyan Lane, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
      },
      paymentMethod: 'card',
      paymentReference: 'CARD-4421',
      items: [
        {
          productId: 'vassu-herbal-hair-oil',
          name: "Vassu's Herbal Hair Oil",
          quantity: 1,
          unitPrice: 349,
        },
        {
          productId: 'vassu-herbal-conditioner',
          name: "Vassu's Herbal Conditioner",
          quantity: 1,
          unitPrice: 499,
        },
      ],
      subtotal: 848,
      shipping: 0,
      total: 848,
      status: 'Delivered',
    },
    {
      orderId: 'VH-1043',
      createdAt: '2026-11-24T09:05:00.000Z',
      customer: {
        fullName: 'Roshni Sharma',
        email: 'roshni.s@example.com',
        phone: '9910099100',
        address: '84 Gulmohar Enclave',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110049',
      },
      paymentMethod: 'cod',
      paymentReference: 'COD-1043',
      items: [
        {
          productId: 'vassu-complete-ritual-set',
          name: "Vassu's Complete Ritual Trio",
          quantity: 1,
          unitPrice: 1149,
        },
      ],
      subtotal: 1149,
      shipping: 0,
      total: 1149,
      status: 'Delivered',
    },
  ],
  reviews: [
    {
      id: 'rev-1',
      orderId: 'VH-1041',
      customerName: 'Ananya Deshmukh',
      productId: 'vassu-herbal-shampoo',
      productName: "Vassu's Herbal Shampoo",
      rating: 5,
      title: 'Clean scalp without dryness',
      comment:
        'After two weeks of massaging Vasundhara’s Herbal Shampoo for 3 minutes as instructed, my scalp feels balanced and my hair stays soft and glossy for three days.',
      createdAt: '2026-11-16T08:30:00.000Z',
      verifiedBuyer: true,
    },
    {
      id: 'rev-2',
      orderId: 'VH-1042',
      customerName: 'Meera Krishnan',
      productId: 'vassu-herbal-hair-oil',
      productName: "Vassu's Herbal Hair Oil",
      rating: 5,
      title: 'Comb applicator makes oiling effortless',
      comment:
        'The comb cap reaches the scalp directly without wasting oil on the lengths. Overnight oiling followed by the herbal conditioner cut down my roughness noticeably.',
      createdAt: '2026-11-22T18:15:00.000Z',
      verifiedBuyer: true,
    },
    {
      id: 'rev-3',
      orderId: 'VH-1043',
      customerName: 'Roshni Sharma',
      productId: 'vassu-complete-ritual-set',
      productName: "Vassu's Complete Ritual Trio",
      rating: 5,
      title: 'Authentic herbal aroma and natural shine',
      comment:
        'You can genuinely feel the Shikakai, Amla, and Bhringraj richness. Zero harshness, gentle lather, and visibly smoother strands.',
      createdAt: '2026-11-28T11:50:00.000Z',
      verifiedBuyer: true,
    },
  ],
  customers: [],
  siteOverrides: structuredClone(DEFAULT_SITE_OVERRIDES),
  wordpress: structuredClone(DEFAULT_WORDPRESS_STATE),
};

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(SEED_DATA, null, 2), 'utf8');
    return structuredClone(SEED_DATA);
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      orderSeq: typeof parsed.orderSeq === 'number' ? parsed.orderSeq : 1045,
      pendingRazorpayOrders: Array.isArray(parsed.pendingRazorpayOrders)
        ? parsed.pendingRazorpayOrders
        : [],
      processedPaymentIds: Array.isArray(parsed.processedPaymentIds)
        ? parsed.processedPaymentIds
        : [],
      adminCredential: parsed.adminCredential,
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      siteOverrides: {
        ...DEFAULT_SITE_OVERRIDES,
        ...(parsed.siteOverrides || {}),
        productOverrides: parsed.siteOverrides?.productOverrides || {},
      },
      wordpress: {
        ...DEFAULT_WORDPRESS_STATE,
        ...(parsed.wordpress || {}),
        posts: Array.isArray(parsed.wordpress?.posts)
          ? parsed.wordpress!.posts
          : [],
      },
    };
  } catch {
    return structuredClone(SEED_DATA);
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function createOrderRecord(
  input: Omit<OrderRecord, 'orderId' | 'createdAt' | 'status'>
): OrderRecord {
  const store = ensureStore();
  store.orderSeq += 1;
  const order: OrderRecord = {
    ...input,
    orderId: `VH-${store.orderSeq}`,
    createdAt: new Date().toISOString(),
    status: 'Confirmed — Preparing Shipment',
  };
  store.orders.unshift(order);
  saveStore(store);
  return order;
}

export function savePendingRazorpayIntent(intent: PendingRazorpayIntent): void {
  const store = ensureStore();
  const existing = store.pendingRazorpayOrders ?? [];
  store.pendingRazorpayOrders = [intent, ...existing].slice(0, 100);
  saveStore(store);
}

export function getPendingRazorpayIntent(
  razorpayOrderId: string
): PendingRazorpayIntent | null {
  const store = ensureStore();
  const list = store.pendingRazorpayOrders ?? [];
  return list.find((item) => item.razorpayOrderId === razorpayOrderId) ?? null;
}

export function isRazorpayPaymentProcessed(paymentId: string): boolean {
  const store = ensureStore();
  const ids = store.processedPaymentIds ?? [];
  return ids.includes(paymentId);
}

export function completePendingRazorpayOrder(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentReference: string;
  paymentMode: 'live' | 'test';
}): OrderRecord | null {
  const store = ensureStore();
  const pending = store.pendingRazorpayOrders ?? [];
  const intentIndex = pending.findIndex(
    (item) => item.razorpayOrderId === params.razorpayOrderId
  );
  if (intentIndex === -1) return null;

  const intent = pending[intentIndex];
  pending.splice(intentIndex, 1);
  store.pendingRazorpayOrders = pending;

  const processed = store.processedPaymentIds ?? [];
  if (!processed.includes(params.razorpayPaymentId)) {
    processed.unshift(params.razorpayPaymentId);
  }
  store.processedPaymentIds = processed.slice(0, 500);

  store.orderSeq += 1;
  const order: OrderRecord = {
    orderId: `VH-${store.orderSeq}`,
    createdAt: new Date().toISOString(),
    customer: intent.customer,
    paymentMethod: 'razorpay',
    paymentReference: params.paymentReference,
    razorpayOrderId: params.razorpayOrderId,
    razorpayPaymentId: params.razorpayPaymentId,
    paymentMode: params.paymentMode,
    items: intent.items,
    subtotal: intent.subtotal,
    shipping: intent.shipping,
    total: intent.total,
    status: 'Paid & Confirmed — Preparing Shipment',
  };
  store.orders.unshift(order);
  saveStore(store);
  return order;
}

export function verifyBuyerOrder(
  email: string,
  orderId?: string
): {
  verified: boolean;
  matchingOrder: OrderRecord | null;
  purchasedProductIds: string[];
} {
  const store = ensureStore();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedOrderId = orderId?.trim().toUpperCase();

  const matchingOrders = store.orders.filter((o) => {
    const emailMatches = o.customer.email.trim().toLowerCase() === normalizedEmail;
    if (!emailMatches) return false;
    if (normalizedOrderId) {
      return o.orderId.toUpperCase() === normalizedOrderId;
    }
    return true;
  });

  if (matchingOrders.length === 0) {
    return { verified: false, matchingOrder: null, purchasedProductIds: [] };
  }

  const productIds = Array.from(
    new Set(matchingOrders.flatMap((o) => o.items.map((item) => item.productId)))
  );

  return {
    verified: true,
    matchingOrder: matchingOrders[0],
    purchasedProductIds: productIds,
  };
}

export function listReviews(): ReviewRecord[] {
  const store = ensureStore();
  return store.reviews;
}

export function addVerifiedReview(input: {
  email: string;
  orderId: string;
  productId: string;
  productName: string;
  rating: number;
  title: string;
  comment: string;
}): { ok: true; review: ReviewRecord } | { ok: false; error: string } {
  const verification = verifyBuyerOrder(input.email, input.orderId);
  if (!verification.verified || !verification.matchingOrder) {
    return {
      ok: false,
      error:
        'Only customers with a verified Vassu’s Herbal order can submit a review. Please complete a purchase or enter a matching Order ID and email.',
    };
  }

  const store = ensureStore();
  const review: ReviewRecord = {
    id: `rev-${Date.now()}`,
    orderId: verification.matchingOrder.orderId,
    customerName: verification.matchingOrder.customer.fullName,
    productId: input.productId,
    productName: input.productName,
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    title: input.title.trim().slice(0, 120),
    comment: input.comment.trim().slice(0, 1000),
    createdAt: new Date().toISOString(),
    verifiedBuyer: true,
  };

  store.reviews.unshift(review);
  saveStore(store);
  return { ok: true, review };
}

// --- Admin Credentials (scrypt salted hash only, never plaintext) ---

export function getAdminCredential(): StoredAdminCredential | null {
  const store = ensureStore();
  return store.adminCredential ?? null;
}

export function claimAdminCredential(params: {
  email: string;
  salt: string;
  hash: string;
}): { ok: true } | { ok: false; error: string } {
  const store = ensureStore();
  if (store.adminCredential) {
    return {
      ok: false,
      error: 'Admin security credential has already been activated.',
    };
  }
  store.adminCredential = {
    email: params.email.trim().toLowerCase(),
    salt: params.salt,
    hash: params.hash,
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return { ok: true };
}

// --- Customer Accounts & Order History ---

export function toCustomerProfile(c: StoredCustomer): CustomerProfile {
  return {
    id: c.id,
    fullName: c.fullName,
    email: c.email,
    phone: c.phone,
    address: c.address,
    city: c.city,
    state: c.state,
    postalCode: c.postalCode,
    hairGoal: c.hairGoal,
    createdAt: c.createdAt,
  };
}

export function findCustomerByEmail(email: string): StoredCustomer | null {
  const store = ensureStore();
  const target = email.trim().toLowerCase();
  return (
    (store.customers ?? []).find((c) => c.email.trim().toLowerCase() === target) ??
    null
  );
}

export function registerCustomer(input: {
  fullName: string;
  email: string;
  phone: string;
  salt: string;
  hash: string;
}): { ok: true; customer: CustomerProfile } | { ok: false; error: string } {
  const store = ensureStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const list = store.customers ?? [];
  if (list.some((c) => c.email.trim().toLowerCase() === normalizedEmail)) {
    return {
      ok: false,
      error: 'A customer account with this email already exists. Please sign in.',
    };
  }

  const record: StoredCustomer = {
    id: `cust_${Date.now()}`,
    fullName: input.fullName.trim().slice(0, 100),
    email: normalizedEmail,
    phone: input.phone.trim().slice(0, 24),
    salt: input.salt,
    hash: input.hash,
    createdAt: new Date().toISOString(),
  };
  store.customers = [record, ...list];
  saveStore(store);
  return { ok: true, customer: toCustomerProfile(record) };
}

export function updateCustomerProfile(
  email: string,
  patch: Partial<
    Pick<
      CustomerProfile,
      'fullName' | 'phone' | 'address' | 'city' | 'state' | 'postalCode' | 'hairGoal'
    >
  >
): CustomerProfile | null {
  const store = ensureStore();
  const target = email.trim().toLowerCase();
  const list = store.customers ?? [];
  const idx = list.findIndex((c) => c.email.trim().toLowerCase() === target);
  if (idx === -1) return null;
  const current = list[idx];
  const updated: StoredCustomer = {
    ...current,
    fullName: patch.fullName?.trim() ? patch.fullName.trim().slice(0, 100) : current.fullName,
    phone: patch.phone?.trim() ? patch.phone.trim().slice(0, 24) : current.phone,
    address: patch.address !== undefined ? patch.address.trim().slice(0, 240) : current.address,
    city: patch.city !== undefined ? patch.city.trim().slice(0, 80) : current.city,
    state: patch.state !== undefined ? patch.state.trim().slice(0, 80) : current.state,
    postalCode:
      patch.postalCode !== undefined ? patch.postalCode.trim().slice(0, 20) : current.postalCode,
    hairGoal: patch.hairGoal !== undefined ? patch.hairGoal.trim().slice(0, 120) : current.hairGoal,
  };
  list[idx] = updated;
  store.customers = list;
  saveStore(store);
  return toCustomerProfile(updated);
}

export function listOrdersByEmail(email: string): OrderRecord[] {
  const store = ensureStore();
  const target = email.trim().toLowerCase();
  return store.orders.filter((o) => o.customer.email.trim().toLowerCase() === target);
}

// --- Storefront CMS Overrides & Admin Order Controls ---

export function getEffectiveProducts(): Product[] {
  const store = ensureStore();
  const overrides = store.siteOverrides?.productOverrides ?? {};
  return PRODUCTS.map((base) => {
    const ov = overrides[base.id];
    if (!ov) return base;
    return {
      ...base,
      price:
        typeof ov.price === 'number' && ov.price > 0 ? Math.round(ov.price) : base.price,
      compareAtPrice:
        typeof ov.compareAtPrice === 'number' && ov.compareAtPrice > 0
          ? Math.round(ov.compareAtPrice)
          : base.compareAtPrice,
      subtitle: ov.subtitle?.trim() || base.subtitle,
      badge: ov.badge?.trim() || base.badge,
      shortDescription: ov.shortDescription?.trim() || base.shortDescription,
    };
  });
}

export function getPublicStorefrontConfig(): {
  products: Product[];
  siteOverrides: SiteOverrides;
  wordpress: WordPressPublicSummary;
} {
  const store = ensureStore();
  const wp = store.wordpress ?? DEFAULT_WORDPRESS_STATE;
  return {
    products: getEffectiveProducts(),
    siteOverrides: store.siteOverrides ?? DEFAULT_SITE_OVERRIDES,
    wordpress: {
      connected: Boolean(wp.siteUrl),
      siteTitle: wp.siteTitle,
      siteUrl: wp.siteUrl || undefined,
      lastSyncedAt: wp.lastSyncedAt,
      posts: wp.posts ?? [],
    },
  };
}

export function updateSiteOverrides(patch: Partial<SiteOverrides>): SiteOverrides {
  const store = ensureStore();
  const current = store.siteOverrides ?? structuredClone(DEFAULT_SITE_OVERRIDES);

  const nextProductOverrides: Record<string, ProductOverride> = {
    ...(current.productOverrides || {}),
  };

  if (patch.productOverrides && typeof patch.productOverrides === 'object') {
    for (const [prodId, ov] of Object.entries(patch.productOverrides)) {
      if (!PRODUCTS.some((p) => p.id === prodId) || !ov) continue;
      const cleanPrice = Number(ov.price);
      const cleanCompare = Number(ov.compareAtPrice);
      nextProductOverrides[prodId] = {
        price:
          Number.isFinite(cleanPrice) && cleanPrice >= 1 && cleanPrice <= 50000
            ? Math.round(cleanPrice)
            : nextProductOverrides[prodId]?.price,
        compareAtPrice:
          Number.isFinite(cleanCompare) && cleanCompare >= 1 && cleanCompare <= 50000
            ? Math.round(cleanCompare)
            : nextProductOverrides[prodId]?.compareAtPrice,
        subtitle:
          typeof ov.subtitle === 'string'
            ? ov.subtitle.trim().slice(0, 120)
            : nextProductOverrides[prodId]?.subtitle,
        badge:
          typeof ov.badge === 'string'
            ? ov.badge.trim().slice(0, 60)
            : nextProductOverrides[prodId]?.badge,
        shortDescription:
          typeof ov.shortDescription === 'string'
            ? ov.shortDescription.trim().slice(0, 400)
            : nextProductOverrides[prodId]?.shortDescription,
      };
    }
  }

  const next: SiteOverrides = {
    heroKicker:
      typeof patch.heroKicker === 'string' && patch.heroKicker.trim()
        ? patch.heroKicker.trim().slice(0, 140)
        : current.heroKicker,
    heroTitle:
      typeof patch.heroTitle === 'string' && patch.heroTitle.trim()
        ? patch.heroTitle.trim().slice(0, 180)
        : current.heroTitle,
    announcementText:
      typeof patch.announcementText === 'string'
        ? patch.announcementText.trim().slice(0, 180)
        : current.announcementText,
    footerDescription:
      typeof patch.footerDescription === 'string' && patch.footerDescription.trim()
        ? patch.footerDescription.trim().slice(0, 700)
        : current.footerDescription,
    instagramHandle:
      typeof patch.instagramHandle === 'string' && patch.instagramHandle.trim()
        ? patch.instagramHandle.trim().slice(0, 60)
        : current.instagramHandle,
    productOverrides: nextProductOverrides,
  };

  store.siteOverrides = next;
  saveStore(store);
  return next;
}

export function listAllOrdersForAdmin(): OrderRecord[] {
  const store = ensureStore();
  return store.orders;
}

export function getAdminStats(): {
  reviewsCount: number;
  customersCount: number;
} {
  const store = ensureStore();
  return {
    reviewsCount: store.reviews.length,
    customersCount: (store.customers ?? []).length,
  };
}

export function updateOrderStatusForAdmin(
  orderId: string,
  status: string
): OrderRecord | null {
  const store = ensureStore();
  const idx = store.orders.findIndex(
    (o) => o.orderId.toUpperCase() === orderId.trim().toUpperCase()
  );
  if (idx === -1) return null;
  store.orders[idx] = {
    ...store.orders[idx],
    status: status.trim().slice(0, 80),
  };
  saveStore(store);
  return store.orders[idx];
}

// --- WordPress Connection Storage ---

export function getWordPressAdminConfig(): WordPressAdminConfig {
  const store = ensureStore();
  const wp = store.wordpress ?? DEFAULT_WORDPRESS_STATE;
  const siteUrl = wp.siteUrl || process.env.WORDPRESS_SITE_URL?.trim() || '';
  const username = wp.username || process.env.WORDPRESS_USERNAME?.trim() || '';
  const hasAppPassword = Boolean(
    wp.appPassword || process.env.WORDPRESS_APP_PASSWORD?.trim()
  );
  return {
    siteUrl,
    username,
    hasAppPassword,
    siteTitle: wp.siteTitle,
    lastSyncedAt: wp.lastSyncedAt,
    syncStatus: wp.syncStatus,
  };
}

export function getWordPressServerCredentials(): {
  siteUrl: string;
  username: string;
  appPassword: string;
} {
  const store = ensureStore();
  const wp = store.wordpress ?? DEFAULT_WORDPRESS_STATE;
  return {
    siteUrl: wp.siteUrl || process.env.WORDPRESS_SITE_URL?.trim() || '',
    username: wp.username || process.env.WORDPRESS_USERNAME?.trim() || '',
    appPassword: wp.appPassword || process.env.WORDPRESS_APP_PASSWORD?.trim() || '',
  };
}

export function saveWordPressConfig(input: {
  siteUrl: string;
  username?: string;
  appPassword?: string;
}): WordPressAdminConfig {
  const store = ensureStore();
  const prev = store.wordpress ?? structuredClone(DEFAULT_WORDPRESS_STATE);
  store.wordpress = {
    ...prev,
    siteUrl: input.siteUrl.trim(),
    username:
      input.username !== undefined ? input.username.trim() : prev.username,
    appPassword:
      input.appPassword && input.appPassword.trim()
        ? input.appPassword.trim()
        : prev.appPassword,
    syncStatus: 'Saved — ready to sync',
  };
  saveStore(store);
  return getWordPressAdminConfig();
}

export function saveWordPressSyncData(params: {
  siteTitle: string;
  posts: WordPressPostItem[];
}): {
  config: WordPressAdminConfig;
  summary: WordPressPublicSummary;
} {
  const store = ensureStore();
  const prev = store.wordpress ?? structuredClone(DEFAULT_WORDPRESS_STATE);
  const syncedAt = new Date().toISOString();
  store.wordpress = {
    ...prev,
    siteTitle: params.siteTitle,
    posts: params.posts,
    lastSyncedAt: syncedAt,
    syncStatus: `Synced ${params.posts.length} WordPress items`,
  };
  saveStore(store);
  return {
    config: getWordPressAdminConfig(),
    summary: {
      connected: Boolean(store.wordpress.siteUrl),
      siteTitle: store.wordpress.siteTitle,
      siteUrl: store.wordpress.siteUrl || undefined,
      lastSyncedAt: syncedAt,
      posts: store.wordpress.posts,
    },
  };
}
