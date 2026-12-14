export type ThemeId = 'ivory-emerald' | 'emerald-gold';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatchBg: string;
  swatchAccent: string;
  swatchGold: string;
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: 'Shampoo' | 'Hair Oil' | 'Conditioner' | 'Treatment' | 'Ritual Set';
  volume: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  secondaryImage: string;
  badge: string;
  shortDescription: string;
  ingredients: string[];
  benefits: string[];
  howToUse: string[];
  threeDProfile: {
    shape: 'pump-bottle' | 'comb-oil' | 'conditioner-pump' | 'jar-elixir' | 'ritual-trio';
    primaryColor: string;
    accentColor: string;
    labelBg: string;
    labelText: string;
    capColor: string;
    pedestalGlow: string;
  };
}

export interface IngredientItem {
  name: string;
  sanskritName: string;
  benefit: string;
  origin: string;
  image: string;
}

export interface VideoReelItem {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string;
  posterUrl: string;
  productId?: string;
  instagramUrl: string;
  durationLabel: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type PaymentMethod = 'razorpay' | 'upi' | 'card' | 'netbanking' | 'cod';

export interface CustomerOrderInfo {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  hairGoal?: string;
}

export interface OrderRecord {
  orderId: string;
  createdAt: string;
  customer: CustomerOrderInfo;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentMode?: 'live' | 'test' | 'cod';
  items: {
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  shipping: number;
  total: number;
  status: string;
}

export interface PendingRazorpayIntent {
  razorpayOrderId: string;
  mode: 'live' | 'test';
  createdAt: string;
  customer: CustomerOrderInfo;
  items: {
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  shipping: number;
  total: number;
  amountPaise: number;
}

export interface ReviewRecord {
  id: string;
  orderId: string;
  customerName: string;
  productId: string;
  productName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  verifiedBuyer: boolean;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  hairGoal?: string;
  createdAt: string;
}

export interface ProductOverride {
  price?: number;
  compareAtPrice?: number;
  subtitle?: string;
  badge?: string;
  shortDescription?: string;
  inStock?: boolean;
}

export interface SiteOverrides {
  heroKicker: string;
  heroTitle: string;
  announcementText: string;
  footerDescription: string;
  instagramHandle: string;
  productOverrides: Record<string, ProductOverride>;
}

export interface WordPressPostItem {
  id: number;
  title: string;
  excerpt: string;
  link: string;
  date: string;
  type: 'post' | 'page';
}

export interface WordPressPublicSummary {
  connected: boolean;
  siteTitle?: string;
  siteUrl?: string;
  lastSyncedAt?: string;
  posts: WordPressPostItem[];
}

export interface WordPressAdminConfig {
  siteUrl: string;
  username: string;
  hasAppPassword: boolean;
  siteTitle?: string;
  lastSyncedAt?: string;
  syncStatus?: string;
}

