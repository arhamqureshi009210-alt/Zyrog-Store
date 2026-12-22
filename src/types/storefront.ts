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
  items: OnlineOrderItem[];
  subtotal: number;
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
