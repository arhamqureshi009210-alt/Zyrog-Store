/**
 * Money and Financial Calculation Utilities
 * Avoids floating-point precision issues with currency.
 */

import { CartLineItem, Fragrance, Bottle } from '../types/pos';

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

/**
 * Calculates a complete cart line item snapshot.
 * Ensures historical immutability: costs and selling prices per ML and bottle are recorded.
 */
export function buildCartLineItem(
  fragrance: Fragrance,
  mlSize: number,
  withBottle: boolean,
  bottle: Bottle | null,
  quantity: number = 1,
  discountPercent: number = 0
): CartLineItem {
  const costPerMlAtSale = roundMoney(fragrance.costPerMl || 0);
  const pricePerMlAtSale = roundMoney(fragrance.pricePerMl);
  
  const fragrancePrice = roundMoney(mlSize * pricePerMlAtSale);
  const fragranceCost = roundMoney(mlSize * costPerMlAtSale);
  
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
