/**
 * Fragrance POS & Online Store Data Models
 * Aligned with PostgreSQL / Prisma relational schema
 */

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  currencySymbol: string; // e.g. "Rs."
  currencyCode: string;   // e.g. "PKR"
  phone: string;
  email: string;
  address: string;
  taxEnabled: boolean;
  taxName: string;        // e.g. "Sales Tax" or "GST"
  taxRatePercent: number; // e.g. 0 or 5 or 17
  invoicePrefix: string;  // e.g. "INV-"
  invoiceFooterMessage: string;
  returnPolicyMessage: string;
  // EmailJS Digital E-Receipt Integration
  emailjsServiceId?: string;
  emailjsTemplateId?: string;
  emailjsPublicKey?: string;
  emailjsAutoSend?: boolean;
}

export interface MlSize {
  id: string;
  ml: number;
  label: string;          // e.g. "15 ML", "30 ML", "50 ML", "100 ML"
  isActive: boolean;
  sortOrder: number;
}

export interface Fragrance {
  id: string;
  name: string;
  category: string;       // e.g. "Woody", "Oriental", "Fresh", "Floral", "Citrus"
  description: string;
  image?: string;
  costPerMl?: number;      // e.g. Rs 12.00 (Admin only)
  pricePerMl: number;     // e.g. Rs 20.00
  stockMl: number;        // current stock in ML (e.g. 2500 ML)
  minStockAlertMl: number;// e.g. 200 ML
  isActive: boolean;
  topNotes?: string[];
  heartNotes?: string[];
  baseNotes?: string[];
  sku?: string;
}

export interface Bottle {
  id: string;
  name: string;           // e.g. "Standard Glass Flacon 50ml", "Luxury Crystal Bottle 50ml"
  sizeMl: number;         // e.g. 15, 30, 50, 100
  cost?: number;          // Cost of empty bottle in Rs. (Admin only)
  price: number;          // Additional charge for bottle in Rs. (can be 0 if inclusive)
  stockPieces: number;    // Count of empty bottles in stock
  minStockAlertPieces: number;
  isActive: boolean;
  description?: string;
  sku?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  notes?: string;
  totalOrdersCount: number;
  totalSpent: number;
  creditBalance?: number;
  createdAt: string;
}

export interface LiquidStockState {
  id: string;
  name: string;
  stockMl: number;
  minStockAlertMl: number;
  costPerMl?: number;
  pricePerMl?: number;
  updatedAt?: string;
}

export interface MlMixFormula {
  ml: number;
  label: string;
  oilMl: number;
  liquidMl: number;
}

export interface CartLineItem {
  id: string;
  fragrance: Fragrance;
  mlSize: number;                 // e.g. 50
  
  // Historical snapshot values at the time of putting into cart / sale
  costPerMlAtSale: number;        // Fragrance oil cost/ML
  pricePerMlAtSale: number;       // Fragrance oil selling price/ML
  oilMlUsed?: number;             // e.g. 18 ML oil for 50 ML bottle
  liquidMlUsed?: number;          // e.g. 32 ML base liquid for 50 ML bottle
  oilPrice?: number;              // oilMlUsed * pricePerMlAtSale
  oilCost?: number;               // oilMlUsed * costPerMlAtSale
  liquidCostPerMlAtSale?: number; // Base liquid cost/ML
  liquidPricePerMlAtSale?: number;// Base liquid selling price/ML
  liquidPrice?: number;           // liquidMlUsed * liquidPricePerMlAtSale
  liquidCost?: number;            // liquidMlUsed * liquidCostPerMlAtSale
  fragrancePrice: number;         // Combined oilPrice + liquidPrice (or pure oil for refill)
  fragranceCost: number;          // Combined oilCost + liquidCost
  
  // Bottle option
  withBottle: boolean;
  bottle: Bottle | null;
  bottleCostAtSale: number;       // 0 if without bottle
  bottlePriceAtSale: number;      // 0 if without bottle
  
  quantity: number;
  discountPercent?: number;       // line discount %
  
  // Computed line totals
  unitPriceTotal: number;         // fragrancePrice + bottlePriceAtSale
  unitCostTotal: number;          // fragranceCost + bottleCostAtSale
  lineTotal: number;              // (unitPriceTotal * quantity) - discount
  lineCostTotal: number;          // unitCostTotal * quantity
  lineProfit: number;             // lineTotal - lineCostTotal
}

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'split' | 'credit';

export interface SplitPaymentDetail {
  cashAmount: number;
  electronicAmount: number;
  electronicMethod: 'card' | 'bank_transfer';
}

export interface InvoiceItem {
  id: string;
  fragranceId: string;
  fragranceName: string;
  category: string;
  mlSize: number;
  
  // Snapshot of costs and prices (IMMUTABLE for historical profit reporting)
  costPerMlAtSale: number;
  pricePerMlAtSale: number;
  fragranceCost: number;
  fragrancePrice: number;
  
  withBottle: boolean;
  bottleId?: string | null;
  bottleName?: string | null;
  bottleCostAtSale: number;
  bottlePriceAtSale: number;
  
  quantity: number;
  discountPercent?: number;
  
  unitPrice: number;
  unitCost: number;
  subtotal: number;
  totalCost: number;
  profit: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;          // e.g. "INV-000001"
  sequenceNumber: number;         // e.g. 1
  createdAt: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  staffName: string;
  
  items: InvoiceItem[];
  
  subtotal: number;
  totalCost: number;              // Total product + bottle cost
  discountAmount: number;
  discountCode?: string;
  taxAmount: number;
  taxRatePercent: number;
  grandTotal: number;
  grossProfit: number;            // (grandTotal - taxAmount) - totalCost
  
  paymentMethod: PaymentMethod;
  tenderAmount: number;
  changeDue: number;
  paidAmount?: number;
  creditAmount?: number;
  paymentStatus?: 'paid' | 'partial' | 'unpaid';
  splitDetails?: SplitPaymentDetail;
  
  notes?: string;
  source: 'pos' | 'online_store';
  status: 'completed' | 'cancelled' | 'refunded';
}

export type InventoryMovementType = 
  | 'Stock In'
  | 'Sale'
  | 'Return'
  | 'Adjustment In'
  | 'Adjustment Out'
  | 'Damaged'
  | 'Correction';

export interface InventoryMovement {
  id: string;
  timestamp: string;
  itemType: 'fragrance' | 'bottle' | 'liquid';
  itemId: string;
  itemName: string;
  movementType: InventoryMovementType;
  quantityChange: number;         // Negative for Sale/Damaged, positive for Stock In
  unit: 'ML' | 'Pieces';
  previousStock: number;
  newStock: number;
  referenceId?: string;           // Invoice # or Purchase PO #
  notes?: string;
  performedBy: string;
}

export interface Expense {
  id: string;
  date: string;
  title: string;
  category: 'Rent' | 'Utilities' | 'Salaries' | 'Packaging & Supplies' | 'Marketing' | 'Maintenance' | 'Other';
  amount: number;
  notes?: string;
  recordedBy: string;
}

export interface DashboardMetrics {
  todaySales: number;
  todayOrdersCount: number;
  todayProductCost: number;
  todayGrossProfit: number;
  todayExpenses: number;
  todayNetProfit: number;
  lowStockFragrancesCount: number;
  lowStockBottlesCount: number;
  totalFragranceStockMl: number;
  totalBottleStockPieces: number;
}
