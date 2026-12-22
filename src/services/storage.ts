import { 
  BusinessSettings, 
  MlSize, 
  Fragrance, 
  Bottle, 
  Customer, 
  Invoice, 
  InvoiceItem, 
  InventoryMovement, 
  Expense, 
  DashboardMetrics,
  CartLineItem,
  PaymentMethod,
  SplitPaymentDetail
} from '../types/pos';
import { 
  DEFAULT_BUSINESS_SETTINGS, 
  DEFAULT_ML_SIZES, 
  INITIAL_FRAGRANCES, 
  INITIAL_BOTTLES, 
  INITIAL_CUSTOMERS, 
  INITIAL_EXPENSES 
} from '../data/initialData';
import { roundMoney } from '../utils/money';

const STORAGE_KEYS = {
  SETTINGS: 'fragrance_pos_settings_v2',
  ML_SIZES: 'fragrance_pos_ml_sizes_v2',
  FRAGRANCES: 'fragrance_pos_fragrances_v2',
  BOTTLES: 'fragrance_pos_bottles_v2',
  CUSTOMERS: 'fragrance_pos_customers_v2',
  INVOICES: 'fragrance_pos_invoices_v2',
  MOVEMENTS: 'fragrance_pos_movements_v2',
  EXPENSES: 'fragrance_pos_expenses_v2',
  NEXT_INVOICE_SEQ: 'fragrance_pos_next_invoice_seq_v2',
};

// Safe localStorage helper
function getStored<T>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

function setStored<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Failed to persist ${key}`, e);
  }
}

export class PosDataStore {
  // Read state
  static getSettings(): BusinessSettings {
    return getStored(STORAGE_KEYS.SETTINGS, DEFAULT_BUSINESS_SETTINGS);
  }

  static saveSettings(settings: BusinessSettings): void {
    setStored(STORAGE_KEYS.SETTINGS, settings);
  }

  static getMlSizes(): MlSize[] {
    return getStored(STORAGE_KEYS.ML_SIZES, DEFAULT_ML_SIZES);
  }

  static saveMlSizes(sizes: MlSize[]): void {
    setStored(STORAGE_KEYS.ML_SIZES, sizes);
  }

  static getFragrances(): Fragrance[] {
    return getStored(STORAGE_KEYS.FRAGRANCES, INITIAL_FRAGRANCES);
  }

  static saveFragrances(fragrances: Fragrance[]): void {
    setStored(STORAGE_KEYS.FRAGRANCES, fragrances);
  }

  static getBottles(): Bottle[] {
    return getStored(STORAGE_KEYS.BOTTLES, INITIAL_BOTTLES);
  }

  static saveBottles(bottles: Bottle[]): void {
    setStored(STORAGE_KEYS.BOTTLES, bottles);
  }

  static getCustomers(): Customer[] {
    return getStored(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS);
  }

  static saveCustomers(customers: Customer[]): void {
    setStored(STORAGE_KEYS.CUSTOMERS, customers);
  }

  static getInvoices(): Invoice[] {
    return getStored(STORAGE_KEYS.INVOICES, []);
  }

  static getInventoryMovements(): InventoryMovement[] {
    return getStored(STORAGE_KEYS.MOVEMENTS, []);
  }

  static getExpenses(): Expense[] {
    return getStored(STORAGE_KEYS.EXPENSES, INITIAL_EXPENSES);
  }

  static saveExpenses(expenses: Expense[]): void {
    setStored(STORAGE_KEYS.EXPENSES, expenses);
  }

  /**
   * Generates next sequential invoice number: INV-000001, INV-000002, etc.
   */
  static getNextInvoiceNumber(): { invoiceNumber: string; sequenceNumber: number } {
    const settings = this.getSettings();
    const currentSeq = getStored<number>(STORAGE_KEYS.NEXT_INVOICE_SEQ, 1);
    const prefix = settings.invoicePrefix || 'INV-';
    const invoiceNumber = `${prefix}${String(currentSeq).padStart(6, '0')}`;
    return { invoiceNumber, sequenceNumber: currentSeq };
  }

  /**
   * Records a complete sale invoice, updates stock, logs movements, and saves.
   * STRICTLY IMMUTABLE: Snapshot values for cost and price are permanently captured.
   */
  static completeSale(params: {
    cartItems: CartLineItem[];
    customer: Customer | null;
    staffName: string;
    subtotal: number;
    totalCost: number;
    discountAmount: number;
    discountCode?: string;
    taxAmount: number;
    taxRatePercent: number;
    grandTotal: number;
    grossProfit: number;
    paymentMethod: PaymentMethod;
    tenderAmount: number;
    changeDue: number;
    splitDetails?: SplitPaymentDetail;
    notes?: string;
  }): Invoice {
    const { invoiceNumber, sequenceNumber } = this.getNextInvoiceNumber();
    const timestamp = new Date().toISOString();

    // 1. Convert cart items to permanent InvoiceItems
    const invoiceItems: InvoiceItem[] = params.cartItems.map((cartItem) => ({
      id: `inv-item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      fragranceId: cartItem.fragrance.id,
      fragranceName: cartItem.fragrance.name,
      category: cartItem.fragrance.category,
      mlSize: cartItem.mlSize,
      
      // Cost & price snapshots
      costPerMlAtSale: cartItem.costPerMlAtSale,
      pricePerMlAtSale: cartItem.pricePerMlAtSale,
      fragranceCost: cartItem.fragranceCost,
      fragrancePrice: cartItem.fragrancePrice,
      
      withBottle: cartItem.withBottle,
      bottleId: cartItem.bottle?.id || null,
      bottleName: cartItem.bottle?.name || null,
      bottleCostAtSale: cartItem.bottleCostAtSale,
      bottlePriceAtSale: cartItem.bottlePriceAtSale,
      
      quantity: cartItem.quantity,
      discountPercent: cartItem.discountPercent,
      
      unitPrice: cartItem.unitPriceTotal,
      unitCost: cartItem.unitCostTotal,
      subtotal: cartItem.lineTotal,
      totalCost: cartItem.lineCostTotal,
      profit: cartItem.lineProfit,
    }));

    // 2. Build invoice record
    const invoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      sequenceNumber,
      createdAt: timestamp,
      customerId: params.customer?.id || null,
      customerName: params.customer ? params.customer.name : 'Walk-in Customer',
      customerPhone: params.customer?.phone,
      customerAddress: params.customer?.address,
      staffName: params.staffName,
      items: invoiceItems,
      subtotal: params.subtotal,
      totalCost: params.totalCost,
      discountAmount: params.discountAmount,
      discountCode: params.discountCode,
      taxAmount: params.taxAmount,
      taxRatePercent: params.taxRatePercent,
      grandTotal: params.grandTotal,
      grossProfit: params.grossProfit,
      paymentMethod: params.paymentMethod,
      tenderAmount: params.tenderAmount,
      changeDue: params.changeDue,
      splitDetails: params.splitDetails,
      notes: params.notes,
      source: 'pos',
      status: 'completed',
    };

    // 3. Update Fragrance Stock (ML) & Bottle Stock (pieces)
    const fragrances = this.getFragrances();
    const bottles = this.getBottles();
    const newMovements: InventoryMovement[] = [];

    params.cartItems.forEach((item) => {
      // Fragrance deduction
      const totalMlDeducted = item.mlSize * item.quantity;
      const fIndex = fragrances.findIndex((f) => f.id === item.fragrance.id);
      if (fIndex >= 0) {
        const prevStock = fragrances[fIndex].stockMl;
        const newStock = Math.max(0, prevStock - totalMlDeducted);
        fragrances[fIndex].stockMl = newStock;

        newMovements.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          timestamp,
          itemType: 'fragrance',
          itemId: item.fragrance.id,
          itemName: item.fragrance.name,
          movementType: 'Sale',
          quantityChange: -totalMlDeducted,
          unit: 'ML',
          previousStock: prevStock,
          newStock,
          referenceId: invoiceNumber,
          notes: `POS Sale (${item.quantity}x ${item.mlSize} ML)`,
          performedBy: params.staffName,
        });
      }

      // Bottle deduction if With Bottle
      if (item.withBottle && item.bottle) {
        const bIndex = bottles.findIndex((b) => b.id === item.bottle!.id);
        if (bIndex >= 0) {
          const prevBottleStock = bottles[bIndex].stockPieces;
          const newBottleStock = Math.max(0, prevBottleStock - item.quantity);
          bottles[bIndex].stockPieces = newBottleStock;

          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            timestamp,
            itemType: 'bottle',
            itemId: item.bottle.id,
            itemName: item.bottle.name,
            movementType: 'Sale',
            quantityChange: -item.quantity,
            unit: 'Pieces',
            previousStock: prevBottleStock,
            newStock: newBottleStock,
            referenceId: invoiceNumber,
            notes: `POS Bottle included (${item.quantity} pcs)`,
            performedBy: params.staffName,
          });
        }
      }
    });

    // 4. Update customer stats if selected
    if (params.customer) {
      const customers = this.getCustomers();
      const cIndex = customers.findIndex((c) => c.id === params.customer!.id);
      if (cIndex >= 0) {
        customers[cIndex].totalOrdersCount += 1;
        customers[cIndex].totalSpent = roundMoney(customers[cIndex].totalSpent + params.grandTotal);
        this.saveCustomers(customers);
      }
    }

    // 5. Persist all updates
    this.saveFragrances(fragrances);
    this.saveBottles(bottles);

    const existingInvoices = this.getInvoices();
    setStored(STORAGE_KEYS.INVOICES, [invoice, ...existingInvoices]);

    const existingMovements = this.getInventoryMovements();
    setStored(STORAGE_KEYS.MOVEMENTS, [...newMovements, ...existingMovements]);

    // Increment invoice sequence
    setStored(STORAGE_KEYS.NEXT_INVOICE_SEQ, sequenceNumber + 1);

    return invoice;
  }

  /**
   * Records manual inventory stock-in, adjustment, return, damage, or correction
   */
  static recordInventoryMovement(params: {
    itemType: 'fragrance' | 'bottle';
    itemId: string;
    movementType: InventoryMovement['movementType'];
    quantityChange: number; // positive or negative
    performedBy: string;
    notes?: string;
  }): void {
    const timestamp = new Date().toISOString();
    const movements = this.getInventoryMovements();

    if (params.itemType === 'fragrance') {
      const fragrances = this.getFragrances();
      const f = fragrances.find((x) => x.id === params.itemId);
      if (!f) return;
      const prev = f.stockMl;
      const next = Math.max(0, prev + params.quantityChange);
      f.stockMl = next;
      this.saveFragrances(fragrances);

      movements.unshift({
        id: `mov-${Date.now()}`,
        timestamp,
        itemType: 'fragrance',
        itemId: f.id,
        itemName: f.name,
        movementType: params.movementType,
        quantityChange: params.quantityChange,
        unit: 'ML',
        previousStock: prev,
        newStock: next,
        notes: params.notes,
        performedBy: params.performedBy,
      });
    } else {
      const bottles = this.getBottles();
      const b = bottles.find((x) => x.id === params.itemId);
      if (!b) return;
      const prev = b.stockPieces;
      const next = Math.max(0, prev + params.quantityChange);
      b.stockPieces = next;
      this.saveBottles(bottles);

      movements.unshift({
        id: `mov-${Date.now()}`,
        timestamp,
        itemType: 'bottle',
        itemId: b.id,
        itemName: b.name,
        movementType: params.movementType,
        quantityChange: params.quantityChange,
        unit: 'Pieces',
        previousStock: prev,
        newStock: next,
        notes: params.notes,
        performedBy: params.performedBy,
      });
    }

    setStored(STORAGE_KEYS.MOVEMENTS, movements);
  }

  /**
   * Computes live Dashboard KPIs
   */
  static getDashboardMetrics(dateFilter: 'today' | 'week' | 'month' | 'year' | 'all' = 'today'): DashboardMetrics {
    const invoices = this.getInvoices();
    const expenses = this.getExpenses();
    const fragrances = this.getFragrances();
    const bottles = this.getBottles();

    const now = new Date();
    const isToday = (dateStr: string) => {
      const d = new Date(dateStr);
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    };

    const isThisWeek = (dateStr: string) => {
      const d = new Date(dateStr);
      const diffTime = Math.abs(now.getTime() - d.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays <= 7;
    };

    const isThisMonth = (dateStr: string) => {
      const d = new Date(dateStr);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    };

    const isThisYear = (dateStr: string) => {
      const d = new Date(dateStr);
      return d.getFullYear() === now.getFullYear();
    };

    const filterFn = (dateStr: string) => {
      if (dateFilter === 'today') return isToday(dateStr);
      if (dateFilter === 'week') return isThisWeek(dateStr);
      if (dateFilter === 'month') return isThisMonth(dateStr);
      if (dateFilter === 'year') return isThisYear(dateStr);
      return true;
    };

    const filteredInvoices = invoices.filter((i) => i.status === 'completed' && filterFn(i.createdAt));
    const filteredExpenses = expenses.filter((e) => filterFn(e.date));

    const todaySales = roundMoney(filteredInvoices.reduce((sum, i) => sum + i.grandTotal, 0));
    const todayOrdersCount = filteredInvoices.length;
    const todayProductCost = roundMoney(filteredInvoices.reduce((sum, i) => sum + i.totalCost, 0));
    const todayGrossProfit = roundMoney(filteredInvoices.reduce((sum, i) => sum + i.grossProfit, 0));
    const todayExpenses = roundMoney(filteredExpenses.reduce((sum, e) => sum + e.amount, 0));
    const todayNetProfit = roundMoney(todayGrossProfit - todayExpenses);

    const lowStockFragrancesCount = fragrances.filter((f) => f.stockMl <= f.minStockAlertMl).length;
    const lowStockBottlesCount = bottles.filter((b) => b.stockPieces <= b.minStockAlertPieces).length;
    
    const totalFragranceStockMl = fragrances.reduce((sum, f) => sum + f.stockMl, 0);
    const totalBottleStockPieces = bottles.reduce((sum, b) => sum + b.stockPieces, 0);

    return {
      todaySales,
      todayOrdersCount,
      todayProductCost,
      todayGrossProfit,
      todayExpenses,
      todayNetProfit,
      lowStockFragrancesCount,
      lowStockBottlesCount,
      totalFragranceStockMl,
      totalBottleStockPieces,
    };
  }

  /**
   * Resets all storage back to default generic state
   */
  static resetAllData(): void {
    localStorage.clear();
    this.saveSettings(DEFAULT_BUSINESS_SETTINGS);
    this.saveMlSizes(DEFAULT_ML_SIZES);
    this.saveFragrances(INITIAL_FRAGRANCES);
    this.saveBottles(INITIAL_BOTTLES);
    this.saveCustomers(INITIAL_CUSTOMERS);
    this.saveExpenses(INITIAL_EXPENSES);
    setStored(STORAGE_KEYS.INVOICES, []);
    setStored(STORAGE_KEYS.MOVEMENTS, []);
    setStored(STORAGE_KEYS.NEXT_INVOICE_SEQ, 1);
  }
}
