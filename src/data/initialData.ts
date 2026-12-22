import { 
  BusinessSettings, 
  MlSize, 
  Fragrance, 
  Bottle, 
  Customer, 
  Expense 
} from '../types/pos';

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  businessName: 'ZYROG FRAGRANCE',
  tagline: 'Artisanal Concentrated Perfume Oils & Flacons',
  currencySymbol: 'Rs.',
  currencyCode: 'PKR',
  phone: '+92 300 1234567',
  email: 'info@zyrogfragrance.com',
  address: 'Shop # 14, Commercial Center, Main Boulevard, Lahore',
  taxEnabled: false,
  taxName: 'GST',
  taxRatePercent: 0,
  invoicePrefix: 'INV-',
  invoiceFooterMessage: 'Thank you for choosing ZYROG FRAGRANCE. Crafted with purity.',
  returnPolicyMessage: 'Unopened bottles can be exchanged within 7 days with original invoice.',
};

export const DEFAULT_ML_SIZES: MlSize[] = [
  { id: 'size-15', ml: 15, label: '15 ML', isActive: true, sortOrder: 1 },
  { id: 'size-30', ml: 30, label: '30 ML', isActive: true, sortOrder: 2 },
  { id: 'size-50', ml: 50, label: '50 ML', isActive: true, sortOrder: 3 },
  { id: 'size-100', ml: 100, label: '100 ML', isActive: true, sortOrder: 4 },
];

export const INITIAL_FRAGRANCES: Fragrance[] = [];

export const INITIAL_BOTTLES: Bottle[] = [
  {
    id: 'bot-15-std',
    name: 'Standard Glass Flacon 15ml',
    sizeMl: 15,
    cost: 45.00,
    price: 80.00,
    stockPieces: 0,
    minStockAlertPieces: 20,
    isActive: true,
    description: 'Clear crystal-clear glass spray bottle with silver atomiser collar.',
    sku: 'BOT-15-STD',
  },
  {
    id: 'bot-30-std',
    name: 'Standard Glass Flacon 30ml',
    sizeMl: 30,
    cost: 65.00,
    price: 120.00,
    stockPieces: 0,
    minStockAlertPieces: 15,
    isActive: true,
    description: 'Clear rectangular glass bottle with fine-mist gold atomiser.',
    sku: 'BOT-30-STD',
  },
  {
    id: 'bot-50-std',
    name: 'Standard Glass Flacon 50ml',
    sizeMl: 50,
    cost: 90.00,
    price: 160.00,
    stockPieces: 0,
    minStockAlertPieces: 15,
    isActive: true,
    description: 'Heavy bottom clear glass flacon with luxury magnetic cap.',
    sku: 'BOT-50-STD',
  },
  {
    id: 'bot-50-lux',
    name: 'Luxury Matte Black Flacon 50ml',
    sizeMl: 50,
    cost: 140.00,
    price: 250.00,
    stockPieces: 0,
    minStockAlertPieces: 10,
    isActive: true,
    description: 'Premium opaque matte black cylinder bottle with polished brass collar.',
    sku: 'BOT-50-LUX',
  },
  {
    id: 'bot-100-std',
    name: 'Standard Glass Flacon 100ml',
    sizeMl: 100,
    cost: 130.00,
    price: 220.00,
    stockPieces: 0,
    minStockAlertPieces: 10,
    isActive: true,
    description: 'Generous 100ml heavy glass flacon with premium atomiser pump.',
    sku: 'BOT-100-STD',
  },
];

export const INITIAL_CUSTOMERS: Customer[] = [];

export const INITIAL_EXPENSES: Expense[] = [];

