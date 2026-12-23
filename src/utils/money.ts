/**
 * Money and Financial Calculation Utilities
 * Avoids floating-point precision issues with currency.
 */

import { CartLineItem, Fragrance, Bottle, MlMixFormula, LiquidStockState } from '../types/pos';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS, resolveMixRatios } from '../data/initialData';

/**
 * Rounds a monetary value to 2 decimal places cleanly
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Formats a monetary number into standard display string (e.g. "Rs. 1,250.00" or "Rs. 300")
 */
export function formatMoney(amount: number, currencySymbol: string = 'Rs.'): string {
  const rounded = roundMoney(amount);
  const formattedNumber = new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);

  return `${currencySymbol} ${formattedNumber}`;
}

/**
 * Formats standard decimal without currency prefix
 */
export function formatDecimal(amount: number): string {
  return new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(amount));
}

export interface BuildCartLineItemOptions {
  mixFormulas?: MlMixFormula[];
  liquidStock?: Pick<LiquidStockState, 'pricePerMl' | 'costPerMl'> | null;
}

/**
 * Calculates a complete cart line item snapshot.
 * Both With Bottle and Without Bottle (customer's own bottle) blend Oil ML * fragrance rate + Base Liquid ML * liquid rate.
 * Bottle price & cost are added only when With Bottle is selected.
 */
export function buildCartLineItem(
  fragrance: Fragrance,
  mlSize: number,
  withBottle: boolean,
  bottle: Bottle | null,
  quantity: number = 1,
  discountPercent: number = 0,
  options?: BuildCartLineItemOptions
): CartLineItem {
  const costPerMlAtSale = roundMoney(fragrance.costPerMl || 0);
  const pricePerMlAtSale = roundMoney(fragrance.pricePerMl || 0);
  const isStandaloneBottle = fragrance.id.startsWith('bottle-');

  const mixFormulas = options?.mixFormulas || DEFAULT_ML_MIX_FORMULAS;
  const liquidPricePerMlAtSale = roundMoney(
    Number(options?.liquidStock?.pricePerMl ?? DEFAULT_LIQUID_STOCK.pricePerMl ?? 5) || 0
  );
  const liquidCostPerMlAtSale = roundMoney(
    Number(options?.liquidStock?.costPerMl ?? DEFAULT_LIQUID_STOCK.costPerMl ?? 0) || 0
  );

  let oilMlUsed = 0;
  let liquidMlUsed = 0;
  if (!isStandaloneBottle) {
    const ratios = resolveMixRatios(mlSize, mixFormulas);
    oilMlUsed = ratios.oilMl;
    liquidMlUsed = ratios.liquidMl;
  }

  const oilPrice = roundMoney(oilMlUsed * pricePerMlAtSale);
  const oilCost = roundMoney(oilMlUsed * costPerMlAtSale);
  const liquidPrice = roundMoney(liquidMlUsed * liquidPricePerMlAtSale);
  const liquidCost = roundMoney(liquidMlUsed * liquidCostPerMlAtSale);

  const fragrancePrice = roundMoney(oilPrice + liquidPrice);
  const fragranceCost = roundMoney(oilCost + liquidCost);

  const bottleCostAtSale = withBottle && bottle ? roundMoney(bottle.cost || 0) : 0;
  const bottlePriceAtSale = withBottle && bottle ? roundMoney(bottle.price) : 0;

  const unitPriceTotal = roundMoney(fragrancePrice + bottlePriceAtSale);
  const unitCostTotal = roundMoney(fragranceCost + bottleCostAtSale);

  const grossLineTotal = roundMoney(unitPriceTotal * quantity);
  const discountAmount = roundMoney((grossLineTotal * discountPercent) / 100);
  const lineTotal = roundMoney(grossLineTotal - discountAmount);

  const lineCostTotal = roundMoney(unitCostTotal * quantity);
  const lineProfit = roundMoney(lineTotal - lineCostTotal);

  return {
    id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    fragrance,
    mlSize,
    costPerMlAtSale,
    pricePerMlAtSale,
    oilMlUsed,
    liquidMlUsed,
    oilPrice,
    oilCost,
    liquidCostPerMlAtSale,
    liquidPricePerMlAtSale,
    liquidPrice,
    liquidCost,
    fragrancePrice,
    fragranceCost,
    withBottle,
    bottle: withBottle ? bottle : null,
    bottleCostAtSale,
    bottlePriceAtSale,
    quantity,
    discountPercent,
    unitPriceTotal,
    unitCostTotal,
    lineTotal,
    lineCostTotal,
    lineProfit,
  };
}

/**
 * Recomputes totals for a list of cart line items
 */
export function computeCartFinancials(
  items: CartLineItem[],
  overallDiscountAmount: number = 0,
  taxRatePercent: number = 0,
  taxEnabled: boolean = false
) {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const totalCost = roundMoney(items.reduce((sum, item) => sum + item.lineCostTotal, 0));
  
  const discountedSubtotal = Math.max(0, roundMoney(subtotal - overallDiscountAmount));
  const taxAmount = taxEnabled && taxRatePercent > 0
    ? roundMoney((discountedSubtotal * taxRatePercent) / 100)
    : 0;
  
  const grandTotal = roundMoney(discountedSubtotal + taxAmount);
  // Gross profit is revenue excluding tax minus cost of products & bottles
  const grossProfit = roundMoney(discountedSubtotal - totalCost);

  return {
    subtotal,
    totalCost,
    discountAmount: overallDiscountAmount,
    taxAmount,
    taxRatePercent: taxEnabled ? taxRatePercent : 0,
    grandTotal,
    grossProfit,
  };
}
