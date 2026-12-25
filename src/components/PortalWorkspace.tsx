import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BusinessSettings,
  MlSize,
  Fragrance,
  Bottle,
  Customer,
  CartLineItem,
  Invoice,
  InventoryMovement,
  Expense,
  PaymentMethod,
  SplitPaymentDetail,
  InventoryMovementType,
  DashboardMetrics,
  LiquidStockState,
  MlMixFormula,
} from '../types/pos';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS, resolveMixRatios } from '../data/initialData';
import {
  StorefrontProduct,
  WebsiteConfig,
  OnlineOrder,
  OnlineOrderStatus,
} from '../types/storefront';
import { computeCartFinancials, roundMoney } from '../utils/money';
import { playRegisterChime } from '../utils/audioFeedback';
import { authApi, AuthUser } from '../api/auth';
import { googleAuth, signInWithGooglePopup } from '../firebase/auth';
import { DatabaseDisconnectedError, NetworkOfflineError } from '../api/client';
import { fragrancesApi } from '../api/fragrances';
import { customersApi } from '../api/customers';
import { inventoryApi } from '../api/inventory';
import { salesApi } from '../api/sales';
import { expensesApi } from '../api/expenses';
import { settingsApi } from '../api/settings';
import { onlineOrdersApi } from '../api/onlineOrders';
import { Header, ActiveTab } from './Header';
import { POSView } from './POSView';
import { DashboardView } from './DashboardView';
import { SalesReportsView } from './SalesReportsView';
import { InventoryView } from './InventoryView';
import { FragranceCatalogView } from './FragranceCatalogView';
import { OnlineOrdersView } from './OnlineOrdersView';
import { WebsiteEditorView } from './WebsiteEditorView';
import { SettingsView } from './SettingsView';
import { PaymentModal } from './PaymentModal';
import { InvoiceModal } from './InvoiceModal';
import { NewCustomerModal } from './NewCustomerModal';
import { NewBottleModal } from './NewBottleModal';
import { ExpenseModal } from './ExpenseModal';
import { toastService } from '../utils/toast';
import { offlineManager } from '../utils/offlineManager';
import { emailService } from '../services/emailService';
import { backupApi } from '../api/backup';
import { googleSheetsService, GoogleSheetsConfig } from '../services/googleSheetsService';

const INITIAL_FALLBACK_SETTINGS: BusinessSettings = {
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

function orderToPrintableInvoice(order: OnlineOrder, settings: BusinessSettings): Invoice {
  return {
    id: order.id,
    invoiceNumber: order.orderNumber,
    sequenceNumber: 0,
    customerId: order.customerUserId || null,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerAddress: `${order.shippingAddress}, ${order.city}${order.postalCode ? ' ' + order.postalCode : ''}`,
    staffName: 'Online Store',
    subtotal: order.subtotal,
    totalCost: 0,
    discountAmount: Number(order.discountAmount) || 0,
    taxAmount: 0,
    taxRatePercent: settings.taxRatePercent || 0,
    grandTotal: order.grandTotal,
    grossProfit: 0,
    tenderAmount: order.grandTotal,
    changeDue: 0,
    paymentMethod: order.paymentMethod === 'COD' ? 'cash' : 'bank_transfer',
    source: 'online_store',
    status: order.status === 'Cancelled' ? 'cancelled' : 'completed',
    notes: [
      order.transactionId ? `TID Proof: ${order.transactionId}` : '',
      order.notes || `Payment: ${order.paymentMethod}`,
    ]
      .filter(Boolean)
      .join(' | '),
    createdAt: order.createdAt,
    items: order.items.map((it) => ({
      id: it.id,
      saleId: order.id,
      fragranceId: it.fragranceId,
      fragranceName: it.fragranceName,
      category: 'Online Order',
      mlSize: it.mlSize,
      costPerMlAtSale: 0,
      pricePerMlAtSale: it.mlSize > 0 ? it.unitPrice / it.mlSize : 0,
      fragranceCost: 0,
      fragrancePrice: it.unitPrice,
      withBottle: true,
      bottleId: null,
      bottleName: `${it.mlSize}ML Flacon`,
      bottleCostAtSale: 0,
      bottlePriceAtSale: 0,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      unitCost: 0,
      subtotal: it.subtotal,
      totalCost: 0,
      profit: 0,
    })),
  };
}

interface PortalWorkspaceProps {
  currentUser: AuthUser;
  pathname: string;
  onNavigate: (to: string, replace?: boolean) => void;
  onLogout: () => void;
  onReloadStorefront: () => Promise<void>;
  onConfigUpdated: (cfg: WebsiteConfig) => void;
  onCatalogUpdated: (prods: StorefrontProduct[]) => void;
}

export const PortalWorkspace: React.FC<PortalWorkspaceProps> = ({
  currentUser,
  pathname,
  onNavigate,
  onLogout,
  onReloadStorefront,
  onConfigUpdated,
  onCatalogUpdated,
}) => {
  const isStaffOrAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'STAFF';
  const isAdmin = currentUser.role === 'ADMIN';

  const [isDbDisconnected, setIsDbDisconnected] = useState(false);
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_FALLBACK_SETTINGS);
  const [mlSizes, setMlSizes] = useState<MlSize[]>([]);
  const [fragrances, setFragrances] = useState<Fragrance[]>([]);
  const [bottles, setBottles] = useState<Bottle[]>([]);
  const [liquidStock, setLiquidStock] = useState<LiquidStockState>(DEFAULT_LIQUID_STOCK);
  const [mixFormulas, setMixFormulas] = useState<MlMixFormula[]>(DEFAULT_ML_MIX_FORMULAS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [isStaffStreamLive, setIsStaffStreamLive] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (pathname === '/admin/website-editor') return 'website-editor';
    if (pathname === '/admin' && isAdmin) return 'dashboard';
    return 'pos';
  });
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('today');

  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [activeInvoiceEmail, setActiveInvoiceEmail] = useState<string>('');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isNewBottleModalOpen, setIsNewBottleModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [pendingReorderTarget, setPendingReorderTarget] = useState<{
    itemType: 'fragrance' | 'bottle' | 'liquid';
    itemId: string;
  } | null>(null);
  const [needsGoogleCloudLink, setNeedsGoogleCloudLink] = useState(false);
  const [linkingGoogleCloud, setLinkingGoogleCloud] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch('/api/health')
      .then((r) => r.json())
      .then(async (health) => {
        if (!mounted || health?.adminSdk) return;
        if (typeof googleAuth.authStateReady === 'function') {
          await googleAuth.authStateReady().catch(() => {});
        }
        if (mounted && !googleAuth.currentUser) {
          setNeedsGoogleCloudLink(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [currentUser]);

  const handleConnectGoogleCloudSync = async () => {
    setLinkingGoogleCloud(true);
    try {
      const res = await signInWithGooglePopup();
      await authApi.googleLogin(res.idToken);
      setNeedsGoogleCloudLink(false);
      toastService.success('Cloud Sync Connected', 'All edits now save directly to Cloud Firestore.');
      void loadInitialData();
      void onReloadStorefront();
    } catch (err: any) {
      toastService.error('Sync Connection Failed', err?.message || 'Unable to verify Google Cloud Sync.');
    } finally {
      setLinkingGoogleCloud(false);
    }
  };

  useEffect(() => {
    if (pathname === '/admin/website-editor') {
      setActiveTab('website-editor');
    } else if (pathname === '/admin') {
      setActiveTab((prev) => (prev === 'pos' ? 'dashboard' : prev));
    } else if (pathname === '/pos') {
      setActiveTab((prev) => (['pos', 'online-orders', 'inventory'].includes(prev) ? prev : 'pos'));
    }
  }, [pathname]);

  const handleReorderItem = useCallback(
    (itemType: 'fragrance' | 'bottle' | 'liquid', itemId: string) => {
      setPendingReorderTarget({ itemType, itemId });
      setActiveTab('inventory');
      if (!isAdmin) {
        toastService.info(
          'Admin Access Required',
          'Opened Inventory view for review. Only Admin accounts can add reorder stock.'
        );
      }
    },
    [isAdmin]
  );

  const loadOnlineOrders = useCallback(async () => {
    if (!isStaffOrAdmin) return;
    try {
      const orders = await onlineOrdersApi.listOrders();
      if (Array.isArray(orders)) setOnlineOrders(orders);
    } catch {}
  }, [isStaffOrAdmin]);

  const loadInitialData = useCallback(async () => {
    if (!isStaffOrAdmin) return;
    try {
      const [
        settingsRes,
        inventoryRes,
        transactionsRes,
        customersRes,
        salesRes,
        ordersRes,
        expensesRes,
      ] = await Promise.all([
        settingsApi.getSettings().catch(() => {
          const cached = offlineManager.getCachedSettings();
          return { businessSettings: cached.settings, mlSizes: cached.mlSizes };
        }),
        inventoryApi.getInventory().catch(() => ({
          fragrances: offlineManager.getCachedFragrances(),
          bottles: offlineManager.getCachedBottles(),
          liquidStock: DEFAULT_LIQUID_STOCK,
          mixFormulas: DEFAULT_ML_MIX_FORMULAS,
        })),
        inventoryApi.getTransactions().catch(() => offlineManager.getCachedMovements()),
        customersApi.getAll().catch(() => offlineManager.getCachedCustomers()),
        salesApi.getAll(100).catch(() => offlineManager.getCachedInvoices()),
        onlineOrdersApi.listOrders().catch(() => []),
        isAdmin ? expensesApi.getAll().catch(() => offlineManager.getCachedExpenses()) : Promise.resolve([]),
      ]);

      if (settingsRes?.businessSettings) setSettings(settingsRes.businessSettings);
      if (settingsRes?.mlSizes) setMlSizes(settingsRes.mlSizes);
      if (Array.isArray(inventoryRes?.fragrances)) {
        setFragrances(inventoryRes.fragrances);
        offlineManager.saveFragrances(inventoryRes.fragrances);
      }
      if (Array.isArray(inventoryRes?.bottles)) {
        setBottles(inventoryRes.bottles);
        offlineManager.saveBottles(inventoryRes.bottles);
      }
      if ((inventoryRes as any)?.liquidStock) {
        setLiquidStock((inventoryRes as any).liquidStock);
      }
      if (Array.isArray((inventoryRes as any)?.mixFormulas)) {
        setMixFormulas((inventoryRes as any).mixFormulas);
      }
      if (Array.isArray(transactionsRes)) {
        setMovements(transactionsRes);
        offlineManager.saveMovements(transactionsRes);
      }
      if (Array.isArray(customersRes)) {
        setCustomers(customersRes);
        offlineManager.saveCustomers(customersRes);
      }
      if (Array.isArray(salesRes)) {
        setInvoices(salesRes);
        offlineManager.saveInvoices(salesRes);
      }
      if (Array.isArray(ordersRes)) setOnlineOrders(ordersRes);
      if (Array.isArray(expensesRes)) {
        setExpenses(expensesRes);
        offlineManager.saveExpenses(expensesRes);
      }
      if (settingsRes?.businessSettings && settingsRes?.mlSizes) {
        offlineManager.saveSettings(settingsRes.businessSettings, settingsRes.mlSizes);
      }
      setIsDbDisconnected(false);
    } catch {
      const cachedS = offlineManager.getCachedSettings();
      setFragrances(offlineManager.getCachedFragrances());
      setBottles(offlineManager.getCachedBottles());
      setSettings(cachedS.settings);
      setMlSizes(cachedS.mlSizes);
      setCustomers(offlineManager.getCachedCustomers());
      setInvoices(offlineManager.getCachedInvoices());
      setMovements(offlineManager.getCachedMovements());
      setExpenses(offlineManager.getCachedExpenses());
    }
  }, [isStaffOrAdmin, isAdmin]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const knownOrderIdsRef = React.useRef<Set<string>>(new Set());
  const ordersInitializedRef = React.useRef(false);
  const sheetsConfigRef = React.useRef<GoogleSheetsConfig | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    backupApi
      .getSheetsConfig()
      .then((cfg) => {
        sheetsConfigRef.current = cfg && cfg.spreadsheetId ? (cfg as GoogleSheetsConfig) : null;
      })
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    if (onlineOrders.length > 0 && !ordersInitializedRef.current) {
      ordersInitializedRef.current = true;
      for (const o of onlineOrders) {
        if (o?.id) knownOrderIdsRef.current.add(o.id);
      }
    }
  }, [onlineOrders]);

  useEffect(() => {
    if (!isStaffOrAdmin) return;
    const unsubscribe = onlineOrdersApi.subscribeStaffEvents({
      onConnectionChange: (connected) => setIsStaffStreamLive(connected),
      onOrderCreated: (newOrder) => {
        if (newOrder?.id) {
          const alreadySeen = knownOrderIdsRef.current.has(newOrder.id);
          knownOrderIdsRef.current.add(newOrder.id);
          if (alreadySeen) {
            setOnlineOrders((prev) => (prev.some((o) => o.id === newOrder.id) ? prev : [newOrder, ...prev]));
            return;
          }
        }
        setOnlineOrders((prev) => (prev.some((o) => o.id === newOrder.id) ? prev : [newOrder, ...prev]));
        playRegisterChime();
        toastService.info(
          'New Online Order',
          `${newOrder.orderNumber} from ${newOrder.customerName} (${settings.currencySymbol} ${Number(newOrder.grandTotal).toLocaleString()})`
        );
        void googleSheetsService.tryAutoAppendOrder(sheetsConfigRef.current, newOrder);
        void inventoryApi
          .getInventory()
          .then((inv) => {
            if (Array.isArray(inv.fragrances)) setFragrances(inv.fragrances);
            if (Array.isArray(inv.bottles)) setBottles(inv.bottles);
          })
          .catch(() => {});
      },
      onOrderUpdated: (updated) => {
        setOnlineOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      },
    });
    return unsubscribe;
  }, [isStaffOrAdmin, settings.currencySymbol]);

  useEffect(() => {
    if (!isStaffOrAdmin || isStaffStreamLive) return;
    let active = true;
    const poll = async () => {
      if (!active || document.hidden) return;
      try {
        const fetched = await onlineOrdersApi.listOrders();
        if (!active || !Array.isArray(fetched)) return;

        if (!ordersInitializedRef.current) {
          ordersInitializedRef.current = true;
          for (const o of fetched) {
            if (o?.id) knownOrderIdsRef.current.add(o.id);
          }
          setOnlineOrders(fetched);
          return;
        }

        const fresh = fetched.filter((o) => o?.id && !knownOrderIdsRef.current.has(o.id));
        if (fresh.length > 0) {
          for (const o of fresh) knownOrderIdsRef.current.add(o.id);
          setOnlineOrders(fetched);
          playRegisterChime();
          const latest = fresh[0];
          toastService.info(
            fresh.length === 1 ? 'New Online Order' : `${fresh.length} New Online Orders`,
            `${latest.orderNumber} from ${latest.customerName} (${settings.currencySymbol} ${Number(latest.grandTotal).toLocaleString()})`
          );
          for (const ord of fresh) {
            void googleSheetsService.tryAutoAppendOrder(sheetsConfigRef.current, ord);
          }
          void inventoryApi
            .getInventory()
            .then((inv) => {
              if (Array.isArray(inv.fragrances)) setFragrances(inv.fragrances);
              if (Array.isArray(inv.bottles)) setBottles(inv.bottles);
            })
            .catch(() => {});
        } else {
          setOnlineOrders(fetched);
        }
      } catch {}
    };
    const interval = setInterval(() => {
      void poll();
    }, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isStaffOrAdmin, isStaffStreamLive, settings.currencySymbol]);

  const refreshInventoryAndSales = async () => {
    try {
      const [inventoryRes, transactionsRes, salesRes, customersRes] = await Promise.all([
        inventoryApi.getInventory(),
        inventoryApi.getTransactions(),
        salesApi.getAll(100),
        customersApi.getAll(),
      ]);
      setFragrances(inventoryRes.fragrances);
      setBottles(inventoryRes.bottles);
      if (inventoryRes.liquidStock) setLiquidStock(inventoryRes.liquidStock);
      if (Array.isArray(inventoryRes.mixFormulas)) setMixFormulas(inventoryRes.mixFormulas);
      setMovements(transactionsRes);
      setInvoices(salesRes);
      setCustomers(customersRes);
      void onReloadStorefront();
    } catch (err: any) {
      if (err instanceof DatabaseDisconnectedError) setIsDbDisconnected(true);
    }
  };

  const handleUpdateOnlineOrderStatus = async (orderId: string, status: OnlineOrderStatus) => {
    try {
      const updated = await onlineOrdersApi.updateStatus(orderId, status);
      setOnlineOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      toastService.success('Order Updated', `${updated.orderNumber} marked as ${status}.`);
      if (status === 'Cancelled') {
        void inventoryApi
          .getInventory()
          .then((inv) => {
            setFragrances(inv.fragrances);
            setBottles(inv.bottles);
            if (inv.liquidStock) setLiquidStock(inv.liquidStock);
          })
          .catch(() => {});
        void onReloadStorefront();
      }
    } catch (err: any) {
      toastService.error('Status Update Failed', err?.message || 'Unable to update order status.');
    }
  };

  const handleAddToCart = (item: CartLineItem) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) =>
          i.fragrance.id === item.fragrance.id &&
          i.mlSize === item.mlSize &&
          i.withBottle === item.withBottle &&
          i.bottle?.id === item.bottle?.id
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        const exist = updated[existingIdx];
        const nextQty = exist.quantity + item.quantity;
        updated[existingIdx] = {
          ...exist,
          quantity: nextQty,
          lineTotal:
            exist.unitPriceTotal * nextQty -
            (exist.unitPriceTotal * nextQty * (exist.discountPercent || 0)) / 100,
          lineCostTotal: exist.unitCostTotal * nextQty,
          lineProfit:
            exist.unitPriceTotal * nextQty -
            (exist.unitPriceTotal * nextQty * (exist.discountPercent || 0)) / 100 -
            exist.unitCostTotal * nextQty,
        };
        return updated;
      }
      return [...prev, item];
    });
  };

  const handleUpdateCartItemQty = (itemId: string, delta: number) => {
    if (delta > 0) {
      const target = cart.find((i) => i.id === itemId);
      if (target && !target.fragrance.id.startsWith('bottle-')) {
        const unitOil =
          target.oilMlUsed !== undefined
            ? target.oilMlUsed
            : resolveMixRatios(target.mlSize, mixFormulas).oilMl;
        const unitLiquid =
          target.liquidMlUsed !== undefined
            ? target.liquidMlUsed
            : resolveMixRatios(target.mlSize, mixFormulas).liquidMl;

        const totalOilAfter =
          cart.reduce((sum, i) => {
            if (i.fragrance.id !== target.fragrance.id) return sum;
            const uo =
              i.oilMlUsed !== undefined
                ? i.oilMlUsed
                : resolveMixRatios(i.mlSize, mixFormulas).oilMl;
            return sum + uo * i.quantity;
          }, 0) +
          unitOil * delta;

        if (totalOilAfter > target.fragrance.stockMl) {
          toastService.warning(
            'Insufficient Oil Stock',
            `Only ${target.fragrance.stockMl} ML oil in stock for ${target.fragrance.name}.`
          );
          return;
        }

        const totalLiquidAfter =
          cart.reduce((sum, i) => {
            if (i.fragrance.id.startsWith('bottle-')) return sum;
            const ul =
              i.liquidMlUsed !== undefined
                ? i.liquidMlUsed
                : resolveMixRatios(i.mlSize, mixFormulas).liquidMl;
            return sum + ul * i.quantity;
          }, 0) +
          unitLiquid * delta;

        if (unitLiquid > 0 && totalLiquidAfter > liquidStock.stockMl) {
          toastService.warning(
            'Insufficient Base Liquid',
            `Only ${liquidStock.stockMl} ML base liquid available in tank.`
          );
          return;
        }

        if (target.withBottle && target.bottle && target.quantity + delta > target.bottle.stockPieces) {
          toastService.warning(
            'Insufficient Bottle Stock',
            `Only ${target.bottle.stockPieces} pieces remaining of ${target.bottle.name}.`
          );
          return;
        }
      }
    }

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== itemId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: nextQty,
            lineTotal:
              item.unitPriceTotal * nextQty -
              (item.unitPriceTotal * nextQty * (item.discountPercent || 0)) / 100,
            lineCostTotal: item.unitCostTotal * nextQty,
            lineProfit:
              item.unitPriceTotal * nextQty -
              (item.unitPriceTotal * nextQty * (item.discountPercent || 0)) / 100 -
              item.unitCostTotal * nextQty,
          };
        })
        .filter(Boolean) as CartLineItem[]
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  };

  const handleClearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setDiscountAmount(0);
  };

  const cartFinancials = useMemo(
    () => computeCartFinancials(cart, discountAmount, settings.taxRatePercent, settings.taxEnabled),
    [cart, discountAmount, settings]
  );

  const queueOfflineSale = (salePayload: any, paymentData: any): Invoice => {
    const queued = offlineManager.queueSale(salePayload);
    toastService.info(
      'Offline Sale Recorded',
      `Invoice #${queued.tempInvoiceNumber} queued. 80mm thermal receipt generated and ready to print.`
    );
    setFragrances((prev) =>
      prev.map((f) => {
        const usedOilMl = salePayload.items
          .filter((it: any) => it.fragranceId === f.id)
          .reduce((s: number, it: any) => {
            const qty = Number(it.quantity) || 1;
            const ml = Number(it.mlSize) || 0;
            const unitOil = resolveMixRatios(ml, mixFormulas).oilMl;
            return s + unitOil * qty;
          }, 0);
        return usedOilMl > 0 ? { ...f, stockMl: Math.max(0, roundMoney(f.stockMl - usedOilMl)) } : f;
      })
    );
    const totalUsedLiquidMl = salePayload.items.reduce((s: number, it: any) => {
      if (String(it.fragranceId || '').startsWith('bottle-')) return s;
      const qty = Number(it.quantity) || 1;
      const ml = Number(it.mlSize) || 0;
      return s + resolveMixRatios(ml, mixFormulas).liquidMl * qty;
    }, 0);
    if (totalUsedLiquidMl > 0) {
      setLiquidStock((prev) => ({
        ...prev,
        stockMl: Math.max(0, roundMoney(prev.stockMl - totalUsedLiquidMl)),
        updatedAt: new Date().toISOString(),
      }));
    }
    setBottles((prev) =>
      prev.map((b) => {
        const used = salePayload.items
          .filter((it: any) => it.withBottle && it.bottleId === b.id)
          .reduce((s: number, it: any) => s + (Number(it.quantity) || 1), 0);
        return used > 0 ? { ...b, stockPieces: Math.max(0, b.stockPieces - used) } : b;
      })
    );
    const now = new Date().toISOString();
    return {
      id: queued.id,
      invoiceNumber: queued.tempInvoiceNumber,
      sequenceNumber: Date.now() % 100000,
      customerId: selectedCustomer?.id || null,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      customerPhone: selectedCustomer?.phone || '',
      customerAddress: selectedCustomer?.address || '',
      staffName: `${currentUser.fullName || currentUser.name} (${currentUser.role})`,
      subtotal: cartFinancials.subtotal,
      totalCost: cartFinancials.totalCost,
      discountAmount: cartFinancials.discountAmount,
      taxAmount: cartFinancials.taxAmount,
      taxRatePercent: settings.taxRatePercent,
      grandTotal: cartFinancials.grandTotal,
      grossProfit: cartFinancials.grossProfit,
      tenderAmount: paymentData.tenderAmount,
      changeDue: paymentData.changeDue,
      paymentMethod: paymentData.paymentMethod,
      source: 'pos',
      status: 'completed',
      createdAt: now,
      items: cart.map((c, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        saleId: queued.id,
        fragranceId: c.fragrance.id,
        fragranceName: c.fragrance.name,
        category: c.fragrance.category || 'General',
        mlSize: c.mlSize,
        costPerMlAtSale: c.costPerMlAtSale,
        pricePerMlAtSale: c.pricePerMlAtSale,
        fragranceCost: c.fragranceCost,
        fragrancePrice: c.fragrancePrice,
        withBottle: c.withBottle,
        bottleId: c.bottle?.id || null,
        bottleName: c.bottle?.name || null,
        bottleCostAtSale: c.bottleCostAtSale,
        bottlePriceAtSale: c.bottlePriceAtSale,
        quantity: c.quantity,
        unitPrice: c.unitPriceTotal,
        unitCost: c.unitCostTotal,
        subtotal: c.lineTotal,
        totalCost: c.lineCostTotal,
        profit: c.lineProfit,
      })),
    };
  };

  const handlePaymentSuccess = async (paymentData: {
    paymentMethod: PaymentMethod;
    tenderAmount: number;
    changeDue: number;
    splitDetails?: SplitPaymentDetail;
    notes?: string;
    customerEmail?: string;
    sendReceiptEmail?: boolean;
    creditCustomerId?: string;
    creditCustomerName?: string;
    creditCustomerPhone?: string;
  }) => {
    const resolvedCustomerId = paymentData.creditCustomerId ?? selectedCustomer?.id;
    const resolvedCustomerName = paymentData.creditCustomerName ?? selectedCustomer?.name;
    const resolvedCustomerPhone = paymentData.creditCustomerPhone ?? selectedCustomer?.phone;

    const salePayload = {
      customerId: resolvedCustomerId,
      customerName: resolvedCustomerName,
      customerPhone: resolvedCustomerPhone,
      customerAddress: selectedCustomer?.address,
      items: cart.map((c) => ({
        fragranceId: c.fragrance.id,
        mlSize: c.mlSize,
        withBottle: c.withBottle,
        bottleId: c.bottle?.id || null,
        quantity: c.quantity,
      })),
      discountAmount,
      paymentMethod: paymentData.paymentMethod,
      tenderAmount: paymentData.tenderAmount,
      staffName: `${currentUser.fullName || currentUser.name} (${currentUser.role})`,
      splitDetails: paymentData.splitDetails,
      notes: paymentData.notes,
    };

    try {
      let finalInvoice: Invoice;
      if (navigator.onLine && !isDbDisconnected) {
        try {
          finalInvoice = await salesApi.createSale(salePayload);
        } catch (saleErr: any) {
          if (saleErr instanceof NetworkOfflineError || !navigator.onLine) {
            finalInvoice = queueOfflineSale(salePayload, paymentData);
          } else {
            throw saleErr;
          }
        }
      } else {
        finalInvoice = queueOfflineSale(salePayload, paymentData);
      }

      playRegisterChime();
      const targetEmail = (paymentData.customerEmail || selectedCustomer?.email || '').trim();
      setInvoices((prev) => [finalInvoice, ...prev]);
      setActiveInvoice(finalInvoice);
      setActiveInvoiceEmail(targetEmail);
      setIsPaymentModalOpen(false);
      setIsInvoiceModalOpen(true);
      handleClearCart();

      if (paymentData.sendReceiptEmail && targetEmail.includes('@') && settings.emailjsAutoSend !== false) {
        emailService
          .sendInvoiceReceipt({
            invoice: finalInvoice,
            settings,
            recipientEmail: targetEmail,
            recipientName: finalInvoice.customerName,
            interactiveGmailConnect: false,
          })
          .catch(() => {});
      }

      if (navigator.onLine && !isDbDisconnected) {
        void googleSheetsService.tryAutoAppendSale(sheetsConfigRef.current, finalInvoice);
        await refreshInventoryAndSales();
      }
    } catch (err: any) {
      toastService.error('Transaction Failed', err.message || 'Failed to complete transaction');
    }
  };

  const handleAddCustomer = async (
    cust: Omit<Customer, 'id' | 'createdAt' | 'totalOrdersCount' | 'totalSpent'>
  ) => {
    try {
      const created = await customersApi.create(cust);
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomer(created);
      setIsNewCustomerModalOpen(false);
      toastService.success('Customer Created', `${created.name} added to customer directory.`);
    } catch (err: any) {
      toastService.error('Failed to Add Customer', err.message);
    }
  };

  const handleAddBottle = async (bottleData: Omit<Bottle, 'id' | 'createdAt'>) => {
    try {
      const created = await inventoryApi.createBottle(bottleData);
      setBottles((prev) => [...prev, created]);
      setIsNewBottleModalOpen(false);
      toastService.success('Bottle SKU Created', `${created.name} (${created.sizeMl}ml) added to stock.`);
    } catch (err: any) {
      toastService.error('Failed to Create Bottle', err.message);
    }
  };

  const handleAddExpense = async (expData: Omit<Expense, 'id' | 'createdAt'>) => {
    try {
      const created = await expensesApi.create({ ...expData, recordedBy: currentUser.name || 'Admin' });
      setExpenses((prev) => [created, ...prev]);
      setIsExpenseModalOpen(false);
      toastService.success('Expense Recorded', `${expData.category}: ${expData.amount}`);
    } catch (err: any) {
      toastService.error('Failed to Record Expense', err.message);
    }
  };

  const handleAdjustInventory = async (params: {
    itemType: 'fragrance' | 'bottle' | 'liquid';
    itemId: string;
    movementType: InventoryMovementType;
    quantityChange: number;
    performedBy: string;
    notes?: string;
  }) => {
    try {
      const res = await inventoryApi.adjustStock({
        itemType: params.itemType,
        itemId: params.itemId,
        quantityChange: params.quantityChange,
        movementType: params.movementType,
        notes: params.notes,
        performedBy: `${currentUser.name} (${currentUser.role})`,
      });
      if (params.itemType === 'fragrance') {
        setFragrances((prev) => prev.map((f) => (f.id === params.itemId ? { ...f, stockMl: res.newStock } : f)));
      } else if (params.itemType === 'liquid') {
        setLiquidStock((prev) => ({ ...prev, stockMl: res.newStock, updatedAt: new Date().toISOString() }));
      } else {
        setBottles((prev) => prev.map((b) => (b.id === params.itemId ? { ...b, stockPieces: res.newStock } : b)));
      }
      setMovements((prev) => [res.transaction, ...prev]);
      toastService.success('Stock Adjusted', 'Inventory updated successfully.');
      void onReloadStorefront();
    } catch (err: any) {
      toastService.error('Stock Adjustment Failed', err.message);
    }
  };

  const handleUpdateLiquidSettings = async (
    patch: Partial<Pick<LiquidStockState, 'name' | 'minStockAlertMl' | 'costPerMl' | 'pricePerMl'>>
  ) => {
    try {
      const updated = await inventoryApi.updateLiquidSettings(patch);
      setLiquidStock(updated);
      toastService.success('Tank Settings Saved', 'Base liquid configuration updated.');
    } catch (err: any) {
      toastService.error('Update Failed', err.message || 'Could not update base liquid settings.');
    }
  };

  const handleUpdateMixFormulas = async (formulas: MlMixFormula[]) => {
    try {
      const updated = await inventoryApi.updateMixFormulas(formulas);
      setMixFormulas(updated);
      toastService.success('Formulas Saved', 'Oil vs. base liquid ratios updated.');
    } catch (err: any) {
      toastService.error('Update Failed', err.message || 'Could not save mixing formulas.');
    }
  };

  const handleUpdateBottle = async (
    id: string,
    updates: Partial<{
      name: string;
      sizeMl: number;
      cost: number;
      price: number;
      minStockAlertPieces: number;
      description: string;
      isActive: boolean;
    }>
  ) => {
    try {
      const updated = await inventoryApi.updateBottle(id, updates);
      setBottles((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, ...updated } : b));
        offlineManager.saveBottles(next);
        return next;
      });
      toastService.success('Bottle Updated', `${updated.name} saved.`);
    } catch (err: any) {
      toastService.error('Bottle Update Failed', err.message || 'Could not update bottle SKU.');
    }
  };

  const handleSettleCustomerCredit = async (customerId: string, amount: number, notes?: string) => {
    try {
      const updated = await customersApi.payCredit(customerId, amount, notes);
      setCustomers((prev) => {
        const next = prev.map((c) => (c.id === customerId ? updated : c));
        offlineManager.saveCustomers(next);
        return next;
      });
      toastService.success(
        'Credit Payment Received',
        `${updated.name} paid ${settings.currencySymbol} ${amount.toLocaleString()}. Remaining: ${settings.currencySymbol} ${(updated.creditBalance || 0).toLocaleString()}.`
      );
    } catch (err: any) {
      toastService.error('Payment Failed', err.message || 'Unable to record credit payment.');
    }
  };

  const handleSaveFragrance = async (fragData: Omit<Fragrance, 'id' | 'createdAt'>) => {
    try {
      const created = await fragrancesApi.create(fragData);
      setFragrances((prev) => {
        const next = [...prev, created];
        offlineManager.saveFragrances(next);
        return next;
      });
      toastService.success('Fragrance Added', `${created.name} added to catalog.`);
    } catch (err: any) {
      toastService.error('Failed to Add Fragrance', err.message);
    }
  };

  const handleUpdateFragrance = async (id: string, updates: Partial<Fragrance>) => {
    try {
      const updated = await fragrancesApi.update(id, updates);
      setFragrances((prev) => {
        const next = prev.map((f) => (f.id === id ? updated : f));
        offlineManager.saveFragrances(next);
        return next;
      });
      toastService.success('Fragrance Updated', `${updated.name} updated.`);
    } catch (err: any) {
      toastService.error('Update Failed', err.message);
    }
  };

  const handleDeleteFragrance = async (id: string) => {
    try {
      await fragrancesApi.delete(id);
      setFragrances((prev) => {
        const next = prev.filter((f) => f.id !== id);
        offlineManager.saveFragrances(next);
        return next;
      });
      toastService.success('Fragrance Deleted', 'Fragrance permanently removed from catalog.');
      void onReloadStorefront();
    } catch (err: any) {
      toastService.error('Delete Failed', err.message || 'Unable to delete fragrance.');
    }
  };

  const handleSaveSettings = async (newSettings: BusinessSettings) => {
    try {
      const updated = await settingsApi.updateSettings(newSettings);
      setSettings(updated);
      offlineManager.saveSettings(updated, mlSizes);
      toastService.success('Settings Saved', 'Business & Storefront contact configuration updated.');
      void onReloadStorefront();
    } catch (err: any) {
      toastService.error('Failed to Save Settings', err.message);
    }
  };

  const handleSaveMlSizes = async (sizes: MlSize[]) => {
    try {
      const previousById = new Map<string, MlSize>();
      for (const item of mlSizes) previousById.set(item.id, item);

      const ops: Promise<any>[] = [];
      for (const s of sizes) {
        if (s.id.startsWith('size-')) {
          ops.push(settingsApi.createMlSize({ ml: s.ml, label: s.label, isActive: s.isActive }));
        } else {
          const prev = previousById.get(s.id);
          if (prev && (prev.isActive !== s.isActive || prev.label !== s.label || prev.ml !== s.ml)) {
            ops.push(settingsApi.updateMlSize(s.id, { ml: s.ml, label: s.label, isActive: s.isActive }));
          }
        }
      }
      if (ops.length > 0) {
        await Promise.all(ops);
        const refreshed = await settingsApi.getSettings();
        setMlSizes(refreshed?.mlSizes || sizes);
      } else {
        setMlSizes(sizes);
      }
      toastService.success('Sizes Saved', 'Decanting ML sizes updated.');
    } catch (err: any) {
      toastService.error('Failed to Save Sizes', err?.message || 'Unable to update ML sizes');
    }
  };

  const { periodInvoices, periodExpenses } = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthPrefix = todayStr.slice(0, 7);
    const yearPrefix = todayStr.slice(0, 4);
    const weekCutoffMs = now.getTime() - 7 * 86_400_000;

    const matchDate = (isoOrDate: string): boolean => {
      if (!isoOrDate) return false;
      const dayStr = isoOrDate.slice(0, 10);
      if (dateFilter === 'all') return true;
      if (dateFilter === 'today') return dayStr === todayStr;
      if (dateFilter === 'month') return dayStr.startsWith(monthPrefix);
      if (dateFilter === 'year') return dayStr.startsWith(yearPrefix);
      if (dateFilter === 'week') {
        const ts = new Date(isoOrDate).getTime();
        return Number.isFinite(ts) && ts >= weekCutoffMs;
      }
      return true;
    };

    return {
      periodInvoices: invoices.filter((inv) => inv.status !== 'cancelled' && matchDate(inv.createdAt)),
      periodExpenses: expenses.filter((exp) => matchDate(exp.date)),
    };
  }, [invoices, expenses, dateFilter]);

  const metrics: DashboardMetrics = useMemo(() => {
    const todaySales = periodInvoices.reduce((sum, i) => sum + i.grandTotal, 0);
    const todayProductCost = periodInvoices.reduce((sum, i) => sum + i.totalCost, 0);
    const todayGrossProfit = todaySales - todayProductCost;
    const todayExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
    const todayNetProfit = todayGrossProfit - todayExpenses;

    return {
      todaySales,
      todayOrdersCount: periodInvoices.length,
      todayProductCost,
      todayGrossProfit,
      todayExpenses,
      todayNetProfit,
      lowStockFragrancesCount: fragrances.filter((f) => f.stockMl <= f.minStockAlertMl).length,
      lowStockBottlesCount: bottles.filter((b) => b.stockPieces <= b.minStockAlertPieces).length,
      totalFragranceStockMl: fragrances.reduce((sum, f) => sum + f.stockMl, 0),
      totalBottleStockPieces: bottles.reduce((sum, b) => sum + b.stockPieces, 0),
    };
  }, [periodInvoices, periodExpenses, fragrances, bottles]);

  const pendingOnlineOrdersCount = useMemo(
    () => onlineOrders.filter((o) => o.status === 'Pending').length,
    [onlineOrders]
  );

  const handleSelectTab = (tab: ActiveTab) => {
    if (['dashboard', 'reports', 'catalog', 'website-editor', 'settings'].includes(tab) && !isAdmin) {
      toastService.error('Access Restricted', 'Admin privileges are required.');
      return;
    }
    setActiveTab(tab);
    if (tab === 'website-editor') {
      onNavigate('/admin/website-editor');
    } else if (['dashboard', 'reports', 'catalog', 'settings'].includes(tab)) {
      onNavigate('/admin');
    } else {
      onNavigate('/pos');
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#13060a] text-[#fff0f3] overflow-hidden select-none font-sans">
      <Header
        settings={settings}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        currentUser={currentUser}
        onLogout={onLogout}
        onResetData={loadInitialData}
        cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        pendingOnlineOrdersCount={pendingOnlineOrdersCount}
        onOpenStorefront={() => onNavigate('/')}
      />

      {needsGoogleCloudLink && (
        <div className="bg-amber-950/80 border-b border-amber-500/40 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100 shrink-0">
          <span>
            Signed in with password — link your authorized Google account once to save Admin edits directly to Cloud Firestore.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={linkingGoogleCloud}
              onClick={handleConnectGoogleCloudSync}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#13060a] font-bold cursor-pointer disabled:opacity-50"
            >
              {linkingGoogleCloud ? 'Connecting...' : 'Connect Google Cloud Sync'}
            </button>
            <button
              type="button"
              onClick={() => setNeedsGoogleCloudLink(false)}
              className="px-2 py-1 text-amber-200/80 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex overflow-hidden relative">
        {activeTab === 'pos' && (
          <POSView
            fragrances={fragrances}
            bottles={bottles}
            mlSizes={mlSizes}
            liquidStock={liquidStock}
            mixFormulas={mixFormulas}
            customers={customers}
            selectedCustomer={selectedCustomer}
            onSelectCustomer={setSelectedCustomer}
            onOpenNewCustomerModal={() => setIsNewCustomerModalOpen(true)}
            cart={cart}
            onAddToCart={handleAddToCart}
            onUpdateCartItemQty={handleUpdateCartItemQty}
            onRemoveCartItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onOpenPaymentModal={() => setIsPaymentModalOpen(true)}
            settings={settings}
            discountAmount={discountAmount}
            onChangeDiscountAmount={setDiscountAmount}
          />
        )}

        {activeTab === 'online-orders' && (
          <OnlineOrdersView
            orders={onlineOrders}
            settings={settings}
            isLiveConnected={isStaffStreamLive}
            onRefresh={() => void loadOnlineOrders()}
            onUpdateStatus={handleUpdateOnlineOrderStatus}
            onPrintOrder={(ord) => {
              setActiveInvoice(orderToPrintableInvoice(ord, settings));
              setActiveInvoiceEmail(ord.customerEmail || '');
              setIsInvoiceModalOpen(true);
            }}
          />
        )}

        {activeTab === 'dashboard' && isAdmin && (
          <DashboardView
            invoices={periodInvoices}
            expenses={periodExpenses}
            fragrances={fragrances}
            bottles={bottles}
            liquidStock={liquidStock}
            customers={customers}
            onlineOrders={onlineOrders}
            isLiveStreamConnected={isStaffStreamLive}
            settings={settings}
            metrics={metrics}
            dateFilter={dateFilter}
            onChangeDateFilter={setDateFilter}
            onViewInvoice={(inv) => {
              setActiveInvoice(inv);
              setActiveInvoiceEmail('');
              setIsInvoiceModalOpen(true);
            }}
            onOpenExpenseModal={() => setIsExpenseModalOpen(true)}
            onOpenOnlineOrders={() => handleSelectTab('online-orders')}
            onReorderItem={handleReorderItem}
            onSettleCustomerCredit={handleSettleCustomerCredit}
            canViewProfit={isAdmin}
          />
        )}

        {activeTab === 'reports' && isAdmin && <SalesReportsView settings={settings} />}

        {activeTab === 'inventory' && (
          <InventoryView
            fragrances={fragrances}
            bottles={bottles}
            liquidStock={liquidStock}
            mixFormulas={mixFormulas}
            movements={movements}
            settings={settings}
            staffName={currentUser.fullName || currentUser.name || 'User'}
            onRecordMovement={handleAdjustInventory}
            onUpdateLiquidSettings={handleUpdateLiquidSettings}
            onUpdateMixFormulas={handleUpdateMixFormulas}
            onUpdateBottle={handleUpdateBottle}
            onOpenNewBottleModal={() => setIsNewBottleModalOpen(true)}
            isAdmin={isAdmin}
            pendingReorderTarget={pendingReorderTarget}
            onClearReorderTarget={() => setPendingReorderTarget(null)}
          />
        )}

        {activeTab === 'catalog' && isAdmin && (
          <FragranceCatalogView
            fragrances={fragrances}
            settings={settings}
            onSaveFragrance={handleSaveFragrance}
            onUpdateFragrance={handleUpdateFragrance}
            onDeleteFragrance={handleDeleteFragrance}
            canEditCost={isAdmin}
          />
        )}

        {activeTab === 'website-editor' && isAdmin && (
          <WebsiteEditorView
            onOpenStorefront={() => onNavigate('/')}
            onConfigUpdated={onConfigUpdated}
            onCatalogUpdated={onCatalogUpdated}
          />
        )}

        {activeTab === 'settings' && isAdmin && (
          <SettingsView
            settings={settings}
            mlSizes={mlSizes}
            onSaveSettings={handleSaveSettings}
            onSaveMlSizes={handleSaveMlSizes}
            onSheetsConfigChange={(cfg) => {
              sheetsConfigRef.current = cfg;
            }}
            onResetAllData={async () => {
              setCart([]);
              setSelectedCustomer(null);
              setDiscountAmount(0);
              knownOrderIdsRef.current.clear();
              ordersInitializedRef.current = false;
              await loadInitialData();
              void onReloadStorefront();
            }}
          />
        )}
      </main>

      {isPaymentModalOpen && (
        <PaymentModal
          cart={cart}
          customer={selectedCustomer}
          customers={customers}
          onSelectCustomer={setSelectedCustomer}
          staffName={`${currentUser.fullName || currentUser.name || 'Staff'} (${currentUser.role})`}
          subtotal={cartFinancials.subtotal}
          totalCost={cartFinancials.totalCost}
          discountAmount={cartFinancials.discountAmount}
          taxAmount={cartFinancials.taxAmount}
          taxRatePercent={cartFinancials.taxRatePercent}
          grandTotal={cartFinancials.grandTotal}
          grossProfit={cartFinancials.grossProfit}
          settings={settings}
          onClose={() => setIsPaymentModalOpen(false)}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {isInvoiceModalOpen && activeInvoice && (
        <InvoiceModal
          invoice={activeInvoice}
          settings={settings}
          defaultRecipientEmail={activeInvoiceEmail}
          onClose={() => {
            setIsInvoiceModalOpen(false);
            setActiveInvoiceEmail('');
          }}
        />
      )}

      {isNewCustomerModalOpen && (
        <NewCustomerModal
          onClose={() => setIsNewCustomerModalOpen(false)}
          onAddCustomer={handleAddCustomer}
        />
      )}

      {isNewBottleModalOpen && (
        <NewBottleModal
          settings={settings}
          onClose={() => setIsNewBottleModalOpen(false)}
          onAddBottle={handleAddBottle}
        />
      )}

      {isExpenseModalOpen && (
        <ExpenseModal
          settings={settings}
          staffName={`${currentUser.name} (${currentUser.role})`}
          onClose={() => setIsExpenseModalOpen(false)}
          onAddExpense={handleAddExpense}
        />
      )}
    </div>
  );
};

export default PortalWorkspace;
