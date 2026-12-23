import { 
  BusinessSettings, 
  MlSize, 
  Fragrance, 
  Bottle, 
  Customer, 
  Expense,
  LiquidStockState,
  MlMixFormula,
} from '../types/pos';

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  businessName: 'ZYROG FRAGRANCE',
  tagline: 'Artisanal Concentrated Perfume Oils & Flacons',
  currencySymbol: 'Rs.',
  currencyCode: 'PKR',
  phone: '+92 300 1234567',
  email: 'zyrog.fragrance@gmail.com',
  address: 'Shop # 14, Commercial Center, Main Boulevard, Lahore',
  taxEnabled: false,
  taxName: 'GST',
  taxRatePercent: 0,
  invoicePrefix: 'INV-',
  invoiceFooterMessage: 'Thank you for choosing ZYROG FRAGRANCE. Crafted with purity.',
  returnPolicyMessage: 'Unopened bottles can be exchanged within 7 days with original invoice.',
};

export const DEFAULT_LIQUID_STOCK: LiquidStockState = {
  id: 'liquid-base-1',
  name: "Perfumer's Base Liquid (Solvent)",
  stockMl: 10000,
  minStockAlertMl: 1500,
  costPerMl: 1.5,
  pricePerMl: 5,
};

export const DEFAULT_ML_MIX_FORMULAS: MlMixFormula[] = [
  { ml: 15, label: '15 ML', oilMl: 5, liquidMl: 10 },
  { ml: 18, label: '18 ML', oilMl: 6, liquidMl: 12 },
  { ml: 30, label: '30 ML', oilMl: 10, liquidMl: 20 },
  { ml: 50, label: '50 ML', oilMl: 18, liquidMl: 32 },
  { ml: 100, label: '100 ML', oilMl: 36, liquidMl: 64 },
];

export function resolveMixRatios(
  mlSize: number,
  formulas: MlMixFormula[] = DEFAULT_ML_MIX_FORMULAS
): { oilMl: number; liquidMl: number } {
  const cleanMl = Math.max(0, Number(mlSize) || 0);
  if (cleanMl <= 0) return { oilMl: 0, liquidMl: 0 };

  const matched = formulas.find((f) => Number(f.ml) === cleanMl);
  if (matched) {
    const oilMl = Math.max(0, Number(matched.oilMl) || 0);
    const liquidMl = Math.max(0, Number(matched.liquidMl) || 0);
    return { oilMl, liquidMl };
  }

  // Proportional fallback matching 50ML baseline (18/50 = 36% fragrance oil, 32/50 = 64% base liquid)
  const oilMl = Math.round(cleanMl * 0.36 * 100) / 100;
  const liquidMl = Math.round((cleanMl - oilMl) * 100) / 100;
  return { oilMl, liquidMl };
}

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

