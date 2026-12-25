/**
 * ZYROG Luxury E-Commerce Storefront & Ecosystem Types
 * Shared cleanly across backend routes and React portals.
 */

export type UserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export type PerfumeCollectionType = 'signature' | 'men' | 'women' | 'unisex';

export interface PerfumeSizeOption {
  ml: number;
  label: string;        // e.g. "18ML", "30ML", "50ML"
  price: number;        // Authoritative selling price in PKR
  isAvailable: boolean;
}

export interface StorefrontProduct {
  id: string;
  slug: string;
  fragranceId: string;           // Direct link to POS/Inventory fragrance oil record
  name: string;
  category: string;              // e.g. "Signature Perfume", "Women's Perfume", "Men's Perfume", "Unisex Perfume"
  collectionType: PerfumeCollectionType;
  badge?: string | null;         // e.g. "Signature Perfume"
  description: string;
  topNotes: string[];
  baseNotes: string[];
  heartNotes?: string[];
  imageUrl?: string | null;      // asset key ("asset:infinity"), "/assets/...", "https://...", or validated data URI
  bottleAccentHex: string;       // Used by 3D bottle viewer & stylized luxury fallback
  liquidColorHex: string;        // Used by 3D bottle liquid color
  capFinish: 'gold' | 'obsidian' | 'silver' | 'ivory' | 'bronze';
  sizes: PerfumeSizeOption[];
  isAvailable: boolean;
  isFeatured: boolean;
  sortOrder: number;
  stockMl?: number;              // Synced live from fragrances inventory
  createdAt?: string;
  updatedAt?: string;
}

export interface WebsiteConfig {
  brandName: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaText: string;
  heroSecondaryCtaText: string;
  heroBannerUrl: string;         // e.g. "asset:hero" or custom URL / uploaded image
  heroFeaturedProductId: string;
  collectionHeading: string;
  collectionSubheading: string;
  aboutHeading: string;
  aboutStory: string;
  aboutHighlightOneTitle: string;
  aboutHighlightOneText: string;
  aboutHighlightTwoTitle: string;
  aboutHighlightTwoText: string;
  aboutHighlightThreeTitle: string;
  aboutHighlightThreeText: string;
  contactHeading: string;
  contactSubheading: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  contactHours: string;
  instagramHandle: string;
  shippingFeePkr: number;
  freeShippingThresholdPkr: number;
  giftWrapFeePkr?: number;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferDetails: string;
  accentColorHex: string;
  defaultTheme: 'system' | 'dark' | 'light';
  updatedAt?: string;
}

export type OnlineOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export interface OnlineOrderItem {
  id: string;
  productId: string;
  fragranceId: string;
  fragranceName: string;
  mlSize: number;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  imageUrl?: string | null;
}

export interface OnlineOrder {
  id: string;
  orderNumber: string;
  idempotencyKey?: string | null;
  customerUserId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  shippingAddress: string;
  city: string;
  postalCode?: string | null;
  status: OnlineOrderStatus;
  paymentMethod: 'COD' | 'BANK_TRANSFER';
  transactionId?: string | null;
  items: OnlineOrderItem[];
  subtotal: number;
  discountCode?: string | null;
  discountAmount?: number;
  isGift?: boolean;
  giftMessage?: string | null;
  giftWrapFee?: number;
  shippingFee: number;
  grandTotal: number;
  notes?: string | null;
  source: 'online_store';
  inventoryDeducted: boolean;
  inventoryRestored?: boolean;
  statusHistory?: Array<{
    status: OnlineOrderStatus;
    updatedBy: string;
    at: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface StoreCartItem {
  key: string; // `${product.id}:${ml}`
  product: StorefrontProduct;
  ml: number;
  unitPrice: number;
  quantity: number;
}

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderPkr: number;
  maxUses?: number | null;
  usedCount: number;
  expiresAt?: string | null;
  isActive: boolean;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DiscountValidationResult {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  discountAmount: number;
  minOrderPkr: number;
}

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  orderReference: string;
  verifiedChannel: 'online_order' | 'pos_sale';
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  moderatedAt?: string | null;
  moderatedBy?: string | null;
}

export interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  fragranceId: string;
  mlSize: number;
  customerPhone?: string | null;
  customerEmail?: string | null;
  consent: boolean;
  status: 'waiting' | 'notified';
  createdAt: string;
  notifiedAt?: string | null;
}

export interface StockAlertItem {
  itemType: 'fragrance' | 'bottle';
  itemId: string;
  itemName: string;
  currentStock: number;
  threshold: number;
  unit: 'ML' | 'Pieces';
  severity: 'critical' | 'warning';
}

export interface SalesReportData {
  period: string;
  totals: {
    ordersCount: number;
    posOrdersCount: number;
    onlineOrdersCount: number;
    revenue: number;
    cost: number;
    profit: number;
    marginPercent: number;
  };
  byDay: Array<{ date: string; orders: number; revenue: number; cost: number; profit: number }>;
  byMonth: Array<{ month: string; orders: number; revenue: number; cost: number; profit: number }>;
  byProduct: Array<{ name: string; quantity: number; mlTotal: number; revenue: number; cost: number; profit: number }>;
  bySizeMl: Array<{ mlSize: number; label: string; quantity: number; revenue: number; cost: number; profit: number }>;
}
