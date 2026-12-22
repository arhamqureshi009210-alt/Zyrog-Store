/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
} from './types/pos';
import {
  StorefrontProduct,
  WebsiteConfig,
  OnlineOrder,
  OnlineOrderStatus,
  StoreCartItem,
} from './types/storefront';
import { DEFAULT_WEBSITE_CONFIG } from './data/officialCatalog';
import { computeCartFinancials } from './utils/money';
import { playRegisterChime } from './utils/audioFeedback';

import { authApi, AuthUser, AuthStatusResponse } from './api/auth';
import { getAuthToken, setAuthToken, DatabaseDisconnectedError } from './api/client';
import { clearGoogleAuthSession } from './firebase/auth';
import { fragrancesApi } from './api/fragrances';
import { customersApi } from './api/customers';
import { inventoryApi } from './api/inventory';
import { salesApi } from './api/sales';
import { expensesApi } from './api/expenses';
import { settingsApi } from './api/settings';
import { storefrontApi } from './api/storefront';
import { onlineOrdersApi } from './api/onlineOrders';

import { Header, ActiveTab } from './components/Header';
import { POSView } from './components/POSView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { FragranceCatalogView } from './components/FragranceCatalogView';
import { OnlineOrdersView } from './components/OnlineOrdersView';
import { WebsiteEditorView } from './components/WebsiteEditorView';
import { SettingsView } from './components/SettingsView';
import { PaymentModal } from './components/PaymentModal';
import { InvoiceModal } from './components/InvoiceModal';
import { NewCustomerModal } from './components/NewCustomerModal';
import { NewBottleModal } from './components/NewBottleModal';
import { ExpenseModal } from './components/ExpenseModal';
import { LoginView } from './components/LoginView';
import { NeonToastContainer } from './components/NeonToastContainer';
import { toastService } from './utils/toast';
import { offlineManager } from './utils/offlineManager';
import { emailService } from './services/emailService';
import { Loader2 } from 'lucide-react';

import { StorefrontShell, ThemePreference } from './components/store/StorefrontShell';
import { StoreCartDrawer } from './components/store/StoreCartDrawer';
import { StoreHomeView } from './components/store/StoreHomeView';
import { StoreCatalogView } from './components/store/StoreCatalogView';
import { StoreProductDetailView } from './components/store/StoreProductDetailView';
import { StoreCartPage, StoreCheckoutView } from './components/store/StoreCheckoutView';
import { StoreTrackOrderView } from './components/store/StoreTrackOrderView';
import { StoreAboutView, StoreContactView } from './components/store/StoreInfoViews';
import {
  StorePrivacyView,
  StoreSupportView,
  StoreReturnsView,
  StoreTermsView,
} from './components/store/StoreLegalViews';
import { SaleVerificationView } from './components/store/SaleVerificationView';

const INITIAL_FALLBACK_SETTINGS: BusinessSettings = {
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

const STORE_CART_KEY = 'zyrog_store_cart_v1';
const THEME_PREF_KEY = 'zyrog_theme_pref_v1';

function parseLocation(): { pathname: string; search: URLSearchParams } {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: new URLSearchParams() };
  }
  return {
    pathname: window.location.pathname || '/',
    search: new URLSearchParams(window.location.search || ''),
  };
}

function isPortalRoute(pathname: string): boolean {
  return pathname === '/pos' || pathname === '/admin' || pathname.startsWith('/admin/');
}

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
    discountAmount: 0,
    taxAmount: 0,
    taxRatePercent: settings.taxRatePercent || 0,
    grandTotal: order.grandTotal,
    grossProfit: 0,
    tenderAmount: order.grandTotal,
    changeDue: 0,
    paymentMethod: order.paymentMethod === 'COD' ? 'cash' : 'bank_transfer',
    source: 'online_store',
    status: order.status === 'Cancelled' ? 'cancelled' : 'completed',
    notes: order.notes || `Payment: ${order.paymentMethod}`,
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

export default function App() {
  // History API Unified Router State
  const [route, setRoute] = useState<{ pathname: string; search: URLSearchParams }>(() =>
    parseLocation()
  );

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const url = new URL(to, window.location.origin);
    const full = `${url.pathname}${url.search}`;
    if (replace) {
      window.history.replaceState({}, '', full);
    } else if (`${window.location.pathname}${window.location.search}` !== full) {
      window.history.pushState({}, '', full);
    }
    setRoute({ pathname: url.pathname, search: new URLSearchParams(url.search) });
    if (!isPortalRoute(url.pathname) && url.pathname !== '/login') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Theme State (auto-follows customer device prefers-color-scheme)
  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(THEME_PREF_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'system';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const handleChangeTheme = useCallback((pref: ThemePreference) => {
    setThemePref(pref);
    try {
      localStorage.setItem(THEME_PREF_KEY, pref);
    } catch {}
  }, []);

  const isDarkTheme =
    themePref === 'system' ? systemPrefersDark : themePref === 'dark';

  useEffect(() => {
    const rootEl = document.documentElement;
    // POS & Login always run dark atelier; Customer Storefront respects Auto/Light/Dark
    const shouldDark =
      isPortalRoute(route.pathname) || route.pathname === '/login' ? true : isDarkTheme;
    rootEl.classList.toggle('dark', shouldDark);
  }, [isDarkTheme, route.pathname]);

  // Public Storefront State
  const [websiteConfig, setWebsiteConfig] = useState<WebsiteConfig>(DEFAULT_WEBSITE_CONFIG);
  const [storeProducts, setStoreProducts] = useState<StorefrontProduct[]>([]);
  const [storeCart, setStoreCart] = useState<StoreCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORE_CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [lastOrderStatusEvent, setLastOrderStatusEvent] = useState<{
    orderNumber: string;
    status: string;
    updatedAt: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_CART_KEY, JSON.stringify(storeCart));
    } catch {}
  }, [storeCart]);

  // Fetch public catalog immediately (never requires login)
  const loadStorefrontCatalog = useCallback(async () => {
    try {
      const res = await storefrontApi.getCatalog();
      if (res?.config) {
        setWebsiteConfig(res.config);
      }
      if (Array.isArray(res?.products)) {
        setStoreProducts(res.products);
        // Keep bag item product metadata/prices aligned with latest live catalog
        setStoreCart((prev) =>
          prev
            .map((item) => {
              const latest = res.products.find((p) => p.id === item.product.id);
              if (!latest) return item;
              const size = latest.sizes.find((s) => s.ml === item.ml);
              return {
                ...item,
                product: latest,
                unitPrice: size ? size.price : item.unitPrice,
              };
            })
        );
      }
    } catch (err) {
      console.warn('[Storefront] Failed to load live catalog:', err);
    }
  }, []);

  useEffect(() => {
    void loadStorefrontCatalog();
  }, [loadStorefrontCatalog]);

  // Subscribe to public SSE stream for real-time storefront edits & stock/order updates
  useEffect(() => {
    const unsub = storefrontApi.subscribePublicEvents({
      onCatalogUpdated: (products) => {
        setStoreProducts(products);
      },
      onWebsiteUpdated: (cfg) => {
        setWebsiteConfig(cfg);
      },
      onInventoryUpdated: () => {
        void loadStorefrontCatalog();
      },
      onOrderStatus: (evt) => {
        setLastOrderStatusEvent(evt);
      },
    });
    return unsub;
  }, [loadStorefrontCatalog]);

  // Storefront Cart Operations
  const handleAddToStoreCart = useCallback(
    (product: StorefrontProduct, ml: number, qty = 1, openDrawer = true) => {
      if (!product.isAvailable) return;
      const size = product.sizes.find((s) => s.ml === ml && s.isAvailable !== false);
      if (!size) return;
      const key = `${product.id}:${ml}`;
      setStoreCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            product,
            unitPrice: size.price,
            quantity: next[idx].quantity + qty,
          };
          return next;
        }
        return [...prev, { key, product, ml, unitPrice: size.price, quantity: qty }];
      });
      if (openDrawer) {
        setIsCartDrawerOpen(true);
      }
    },
    []
  );

  const handleUpdateStoreCartQty = useCallback((key: string, delta: number) => {
    setStoreCart((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          const nextQty = it.quantity + delta;
          return nextQty <= 0 ? null : { ...it, quantity: nextQty };
        })
        .filter(Boolean) as StoreCartItem[]
    );
  }, []);

  const handleRemoveStoreCartItem = useCallback((key: string) => {
    setStoreCart((prev) => prev.filter((it) => it.key !== key));
  }, []);

  // Authentication & System Status State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [isDbDisconnected, setIsDbDisconnected] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Business entities state (POS / Admin)
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_FALLBACK_SETTINGS);
  const [mlSizes, setMlSizes] = useState<MlSize[]>([]);
  const [fragrances, setFragrances] = useState<Fragrance[]>([]);
  const [bottles, setBottles] = useState<Bottle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [isStaffStreamLive, setIsStaffStreamLive] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  // POS Navigation & UI State
  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('today');

  // POS Cart State
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [activeInvoiceEmail, setActiveInvoiceEmail] = useState<string>('');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isNewBottleModalOpen, setIsNewBottleModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [pendingReorderTarget, setPendingReorderTarget] = useState<{
    itemType: 'fragrance' | 'bottle';
    itemId: string;
  } | null>(null);

  const isStaffOrAdmin =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF';
  const isAdmin = currentUser?.role === 'ADMIN';

  const handleReorderItem = useCallback(
    (itemType: 'fragrance' | 'bottle', itemId: string) => {
      setPendingReorderTarget({ itemType, itemId });
      setActiveTab('inventory');
      if (currentUser?.role !== 'ADMIN') {
        toastService.info(
          'Admin Access Required',
          'Opened Inventory view for review. Only Admin accounts can add reorder stock.'
        );
      }
    },
    [currentUser?.role]
  );

  // Sync activeTab when URL switches between /pos, /admin, /admin/website-editor
  useEffect(() => {
    if (route.pathname === '/admin/website-editor') {
      setActiveTab('website-editor');
    } else if (route.pathname === '/admin') {
      setActiveTab((prev) => (prev === 'pos' ? 'dashboard' : prev));
    } else if (route.pathname === '/pos') {
      setActiveTab((prev) =>
        ['pos', 'online-orders', 'inventory'].includes(prev) ? prev : 'pos'
      );
    }
  }, [route.pathname]);

  // 1. Check Auth Status on Mount
  const checkAuthAndDatabase = useCallback(async () => {
    setIsCheckingAuth(true);
    try {
      const status = await authApi.getStatus();
      setAuthStatus(status);
      setIsDbDisconnected(false);

      const token = getAuthToken();
      if (token) {
        try {
          const meRes = await authApi.getMe();
          const validUser = meRes?.user || (meRes as any)?.data?.user;
          if (validUser) {
            setCurrentUser(validUser);
          } else {
            setAuthToken(null);
            setCurrentUser(null);
          }
        } catch {
          setAuthToken(null);
          setCurrentUser(null);
        }
      } else {
        setAuthToken(null);
        setCurrentUser(null);
      }
    } catch (err: any) {
      console.error('Authentication/Database Check Error:', err);
      if (
        err instanceof DatabaseDisconnectedError ||
        err.message?.includes('Database') ||
        err.message?.includes('503')
      ) {
        setIsDbDisconnected(true);
      }
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthToken(null);
      setCurrentUser(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    void checkAuthAndDatabase();
  }, [checkAuthAndDatabase]);

  // RBAC Route Guards for /pos, /admin, /admin/website-editor
  const deniedToastGuardRef = useRef<string>('');
  useEffect(() => {
    if (isCheckingAuth) return;

    if (route.pathname === '/admin' || route.pathname.startsWith('/admin/')) {
      if (!currentUser) {
        navigate('/login', true);
      } else if (currentUser.role === 'STAFF') {
        if (deniedToastGuardRef.current !== route.pathname) {
          deniedToastGuardRef.current = route.pathname;
          toastService.error('Access Restricted', 'Admin privileges are required for this section.');
        }
        setActiveTab('pos');
        navigate('/pos', true);
      } else if (currentUser.role !== 'ADMIN') {
        navigate('/', true);
      }
    } else if (route.pathname === '/pos') {
      if (!currentUser) {
        navigate('/login', true);
      } else if (currentUser.role !== 'STAFF' && currentUser.role !== 'ADMIN') {
        navigate('/', true);
      }
    }
  }, [isCheckingAuth, currentUser, route.pathname, navigate]);

  // 2. Load POS / Admin Entities (ONLY for Staff or Admin)
  const loadOnlineOrders = useCallback(async () => {
    if (!currentUser || (currentUser.role !== 'ADMIN' && currentUser.role !== 'STAFF')) return;
    try {
      const orders = await onlineOrdersApi.listOrders();
      if (Array.isArray(orders)) setOnlineOrders(orders);
    } catch {}
  }, [currentUser]);

  const loadInitialData = useCallback(async () => {
    if (!currentUser || (currentUser.role !== 'ADMIN' && currentUser.role !== 'STAFF')) return;

    const isUserAdmin = currentUser.role === 'ADMIN';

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
        })),
        inventoryApi.getTransactions().catch(() => offlineManager.getCachedMovements()),
        customersApi.getAll().catch(() => offlineManager.getCachedCustomers()),
        salesApi.getAll(100).catch(() => offlineManager.getCachedInvoices()),
        onlineOrdersApi.listOrders().catch(() => []),
        isUserAdmin
          ? expensesApi.getAll().catch(() => offlineManager.getCachedExpenses())
          : Promise.resolve([]),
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
      if (Array.isArray(ordersRes)) {
        setOnlineOrders(ordersRes);
      }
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
  }, [currentUser]);

  useEffect(() => {
    if (isStaffOrAdmin) {
      void loadInitialData();
    }
  }, [isStaffOrAdmin, loadInitialData]);

  // 3. Real-Time Staff/Admin SSE Stream for Incoming Online Orders
  useEffect(() => {
    if (!isStaffOrAdmin) {
      setIsStaffStreamLive(false);
      return;
    }

    const unsubscribe = onlineOrdersApi.subscribeStaffEvents({
      onConnectionChange: (connected) => setIsStaffStreamLive(connected),
      onOrderCreated: (newOrder) => {
        setOnlineOrders((prev) => {
          if (prev.some((o) => o.id === newOrder.id)) return prev;
          return [newOrder, ...prev];
        });
        playRegisterChime();
        toastService.info(
          'New Online Order',
          `${newOrder.orderNumber} from ${newOrder.customerName} (${settings.currencySymbol} ${Number(newOrder.grandTotal).toLocaleString()})`
        );
        // Refresh stock levels immediately so POS & Inventory stay synced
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

  // Refresh helper for POS sales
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
      setMovements(transactionsRes);
      setInvoices(salesRes);
      setCustomers(customersRes);
      void loadStorefrontCatalog();
    } catch (err: any) {
      if (err instanceof DatabaseDisconnectedError) {
        setIsDbDisconnected(true);
      }
      console.error('Error refreshing data:', err);
    }
  };

  // Unified Role-Based Login Redirect
  const handleLoginSuccess = (user: AuthUser) => {
    deniedToastGuardRef.current = '';
    setCurrentUser(user);
    if (authStatus) {
      setAuthStatus({ ...authStatus, needsInitialSetup: false, adminConfigured: true });
    }
    if (user.role === 'ADMIN') {
      setActiveTab('dashboard');
      navigate('/admin');
    } else if (user.role === 'STAFF') {
      setActiveTab('pos');
      navigate('/pos');
    } else {
      navigate('/');
    }
  };

  // Logout Handler
  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    await clearGoogleAuthSession();
    setCurrentUser(null);
    setCart([]);
    setOnlineOrders([]);
    setSelectedCustomer(null);
    navigate('/');
  };

  // Online Order Status Update Handler (Staff / Admin)
  const handleUpdateOnlineOrderStatus = async (
    orderId: string,
    status: OnlineOrderStatus
  ) => {
    try {
      const updated = await onlineOrdersApi.updateStatus(orderId, status);
      setOnlineOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      toastService.success('Order Updated', `${updated.orderNumber} marked as ${status}.`);
      if (status === 'Cancelled') {
        void inventoryApi.getInventory().then((inv) => {
          setFragrances(inv.fragrances);
          setBottles(inv.bottles);
        }).catch(() => {});
        void loadStorefrontCatalog();
      }
    } catch (err: any) {
      toastService.error('Status Update Failed', err?.message || 'Unable to update order status.');
    }
  };

  // POS Cart actions (preserved untouched)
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
    setCart((prev) => {
      return prev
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
        .filter(Boolean) as CartLineItem[];
    });
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  };

  const handleClearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setDiscountAmount(0);
  };

  const cartFinancials = useMemo(() => {
    return computeCartFinancials(cart, discountAmount, settings.taxRatePercent, settings.taxEnabled);
  }, [cart, discountAmount, settings]);

  const queueOfflineSale = (salePayload: any, paymentData: any): Invoice => {
    const queued = offlineManager.queueSale(salePayload);
    toastService.info(
      'Offline Sale Recorded',
      `Invoice #${queued.tempInvoiceNumber} queued. 80mm thermal receipt generated and ready to print.`
    );

    setFragrances((prev) => {
      const copy = [...prev];
      for (const it of salePayload.items) {
        const f = copy.find((x) => x.id === it.fragranceId);
        if (f) {
          f.stockMl = Math.max(0, f.stockMl - (Number(it.mlSize) || 0) * (Number(it.quantity) || 1));
        }
      }
      return copy;
    });

    setBottles((prev) => {
      const copy = [...prev];
      for (const it of salePayload.items) {
        if (it.withBottle && it.bottleId) {
          const b = copy.find((x) => x.id === it.bottleId);
          if (b) {
            b.stockPieces = Math.max(0, b.stockPieces - (Number(it.quantity) || 1));
          }
        }
      }
      return copy;
    });

    const now = new Date().toISOString();
    return {
      id: queued.id,
      invoiceNumber: queued.tempInvoiceNumber,
      sequenceNumber: Date.now() % 100000,
      customerId: selectedCustomer?.id || null,
      customerName: selectedCustomer?.name || 'Walk-in Customer',
      customerPhone: selectedCustomer?.phone || '',
      customerAddress: selectedCustomer?.address || '',
      staffName: currentUser ? `${currentUser.fullName || currentUser.name} (${currentUser.role})` : 'Staff',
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
  }) => {
    const salePayload = {
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name,
      customerPhone: selectedCustomer?.phone,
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
      staffName: currentUser ? `${currentUser.fullName || currentUser.name} (${currentUser.role})` : 'Staff',
      splitDetails: paymentData.splitDetails,
      notes: paymentData.notes,
    };

    try {
      let finalInvoice: Invoice;

      if (navigator.onLine && !isDbDisconnected) {
        try {
          finalInvoice = await salesApi.createSale(salePayload);
        } catch (apiErr: any) {
          console.warn('[Sale Online Attempt Failed, Falling back to Offline Queue]:', apiErr.message);
          finalInvoice = queueOfflineSale(salePayload, paymentData);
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

      if (
        paymentData.sendReceiptEmail &&
        targetEmail &&
        targetEmail.includes('@') &&
        settings.emailjsAutoSend !== false
      ) {
        emailService
          .sendInvoiceReceipt({
            invoice: finalInvoice,
            settings,
            recipientEmail: targetEmail,
            recipientName: finalInvoice.customerName,
            interactiveGmailConnect: false,
          })
          .catch((e) => console.warn('[Auto Email Notice]:', e));
      }

      if (navigator.onLine && !isDbDisconnected) {
        await refreshInventoryAndSales();
      }
    } catch (err: any) {
      toastService.error('Transaction Failed', err.message || 'Failed to complete transaction');
    }
  };

  // Customer Management (POS)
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
      const created = await expensesApi.create({
        ...expData,
        recordedBy: currentUser?.name || 'Admin',
      });
      setExpenses((prev) => [created, ...prev]);
      setIsExpenseModalOpen(false);
      toastService.success('Expense Recorded', `${expData.category}: ${expData.amount}`);
    } catch (err: any) {
      toastService.error('Failed to Record Expense', err.message);
    }
  };

  const handleAdjustInventory = async (params: {
    itemType: 'fragrance' | 'bottle';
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
        performedBy: currentUser ? `${currentUser.name} (${currentUser.role})` : params.performedBy,
      });

      if (params.itemType === 'fragrance') {
        setFragrances((prev) =>
          prev.map((f) => (f.id === params.itemId ? { ...f, stockMl: res.newStock } : f))
        );
      } else {
        setBottles((prev) =>
          prev.map((b) => (b.id === params.itemId ? { ...b, stockPieces: res.newStock } : b))
        );
      }

      setMovements((prev) => [res.transaction, ...prev]);
      toastService.success('Stock Adjusted', 'Inventory updated successfully.');
      void loadStorefrontCatalog();
    } catch (err: any) {
      toastService.error('Stock Adjustment Failed', err.message);
    }
  };

  const handleSaveFragrance = async (fragData: Omit<Fragrance, 'id' | 'createdAt'>) => {
    try {
      const created = await fragrancesApi.create(fragData);
      setFragrances((prev) => [...prev, created]);
      toastService.success('Fragrance Added', `${created.name} added to catalog.`);
    } catch (err: any) {
      toastService.error('Failed to Add Fragrance', err.message);
    }
  };

  const handleUpdateFragrance = async (id: string, updates: Partial<Fragrance>) => {
    try {
      const updated = await fragrancesApi.update(id, updates);
      setFragrances((prev) => prev.map((f) => (f.id === id ? updated : f)));
      toastService.success('Fragrance Updated', `${updated.name} updated.`);
    } catch (err: any) {
      toastService.error('Update Failed', err.message);
    }
  };

  const handleSaveSettings = async (newSettings: BusinessSettings) => {
    try {
      const updated = await settingsApi.updateSettings(newSettings);
      setSettings(updated);
      toastService.success('Settings Saved', 'Business configuration updated.');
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
        if (refreshed?.mlSizes) {
          setMlSizes(refreshed.mlSizes);
        } else {
          setMlSizes(sizes);
        }
      } else {
        setMlSizes(sizes);
      }
      toastService.success('Sizes Saved', 'Decanting ML sizes updated.');
    } catch (err: any) {
      toastService.error('Failed to Save Sizes', err?.message || 'Unable to update ML sizes');
    }
  };

  // Period-filtered Invoices & Expenses for Dashboard Analytics
  const { periodInvoices, periodExpenses } = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthPrefix = todayStr.slice(0, 7);
    const yearPrefix = todayStr.slice(0, 4);
    const weekCutoffMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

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

  // Metrics Calculation (respects selected dateFilter)
  const metrics: DashboardMetrics = useMemo(() => {
    const todaySales = periodInvoices.reduce((sum, i) => sum + i.grandTotal, 0);
    const todayProductCost = periodInvoices.reduce((sum, i) => sum + i.totalCost, 0);
    const todayGrossProfit = todaySales - todayProductCost;
    const todayExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
    const todayNetProfit = todayGrossProfit - todayExpenses;

    const lowStockFragrancesCount = fragrances.filter((f) => f.stockMl <= f.minStockAlertMl).length;
    const lowStockBottlesCount = bottles.filter((b) => b.stockPieces <= b.minStockAlertPieces).length;

    const totalFragranceStockMl = fragrances.reduce((sum, f) => sum + f.stockMl, 0);
    const totalBottleStockPieces = bottles.reduce((sum, b) => sum + b.stockPieces, 0);

    return {
      todaySales,
      todayOrdersCount: periodInvoices.length,
      todayProductCost,
      todayGrossProfit,
      todayExpenses,
      todayNetProfit,
      lowStockFragrancesCount,
      lowStockBottlesCount,
      totalFragranceStockMl,
      totalBottleStockPieces,
    };
  }, [periodInvoices, periodExpenses, fragrances, bottles]);

  const pendingOnlineOrdersCount = useMemo(
    () => onlineOrders.filter((o) => o.status === 'Pending').length,
    [onlineOrders]
  );

  const storeCartCount = useMemo(
    () => storeCart.reduce((sum, it) => sum + it.quantity, 0),
    [storeCart]
  );

  // =========================================================================
  // ROUTE RENDERING
  // =========================================================================

  // A. Unified Login Screen (/login)
  if (route.pathname === '/login') {
    if (isCheckingAuth) {
      return (
        <div className="min-h-screen bg-[#13060a] flex items-center justify-center p-4">
          <Loader2 className="w-8 h-8 text-[#ff8fa3] animate-spin" />
        </div>
      );
    }
    return (
      <LoginView
        needsInitialSetup={Boolean(authStatus?.needsInitialSetup)}
        onLoginSuccess={handleLoginSuccess}
        onBackToStore={() => navigate('/')}
        businessName={settings.businessName}
      />
    );
  }

  // B. Protected Staff & Admin Portals (/pos, /admin, /admin/website-editor)
  if (isPortalRoute(route.pathname)) {
    if (isCheckingAuth || !currentUser || !isStaffOrAdmin) {
      return (
        <div className="min-h-screen bg-[#13060a] flex items-center justify-center p-4">
          <div className="text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#ff8fa3] animate-spin mx-auto" />
            <p className="text-sm font-mono text-[#fff0f3]">Verifying Portal Access...</p>
          </div>
        </div>
      );
    }

    const handleSelectTab = (tab: ActiveTab) => {
      if (['dashboard', 'catalog', 'website-editor', 'settings'].includes(tab) && !isAdmin) {
        toastService.error('Access Restricted', 'Admin privileges are required.');
        return;
      }
      setActiveTab(tab);
      if (tab === 'website-editor') {
        navigate('/admin/website-editor');
      } else if (['dashboard', 'catalog', 'settings'].includes(tab)) {
        navigate('/admin');
      } else {
        navigate('/pos');
      }
    };

    return (
      <div className="h-screen w-screen flex flex-col bg-[#13060a] text-[#fff0f3] overflow-hidden select-none font-sans">
        <Header
          settings={settings}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          currentUser={currentUser}
          onLogout={handleLogout}
          onResetData={loadInitialData}
          cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
          pendingOnlineOrdersCount={pendingOnlineOrdersCount}
          onOpenStorefront={() => navigate('/')}
        />

        <main className="flex-1 flex overflow-hidden relative">
          {activeTab === 'pos' && (
            <POSView
              fragrances={fragrances}
              bottles={bottles}
              mlSizes={mlSizes}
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
              onlineOrders={onlineOrders}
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
              canViewProfit={isAdmin}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              fragrances={fragrances}
              bottles={bottles}
              movements={movements}
              settings={settings}
              staffName={currentUser.fullName || currentUser.name || 'User'}
              onRecordMovement={handleAdjustInventory}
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
              canEditCost={isAdmin}
            />
          )}

          {activeTab === 'website-editor' && isAdmin && (
            <WebsiteEditorView
              onOpenStorefront={() => navigate('/')}
              onConfigUpdated={(cfg) => setWebsiteConfig(cfg)}
              onCatalogUpdated={(prods) => setStoreProducts(prods)}
            />
          )}

          {activeTab === 'settings' && isAdmin && (
            <SettingsView
              settings={settings}
              mlSizes={mlSizes}
              onSaveSettings={handleSaveSettings}
              onSaveMlSizes={handleSaveMlSizes}
              onResetAllData={loadInitialData}
            />
          )}
        </main>

        {/* Modals */}
        {isPaymentModalOpen && (
          <PaymentModal
            cart={cart}
            customer={selectedCustomer}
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

        <NeonToastContainer />
      </div>
    );
  }

  // C. Public Luxury Customer Storefront (/, /shop, /product/:slug, /sale/:code, /cart, /checkout, /track, /about, /contact, /privacy, /support, /returns, /terms)
  const cleanPathname = route.pathname.replace(/\/+$/, '') || '/';
  let storefrontBody: React.ReactNode;
  if (cleanPathname.startsWith('/sale/')) {
    const code = decodeURIComponent(cleanPathname.replace('/sale/', '').split('/')[0] || '');
    storefrontBody = (
      <SaleVerificationView
        invoiceCode={code}
        products={storeProducts}
        onNavigate={(p) => navigate(p)}
        onAddToCart={(prod, ml, qty) => handleAddToStoreCart(prod, ml, qty || 1, true)}
      />
    );
  } else if (cleanPathname.startsWith('/product/')) {
    const slug = decodeURIComponent(cleanPathname.replace('/product/', '').split('/')[0]);
    const matched = storeProducts.find((p) => p.slug === slug);
    storefrontBody = matched ? (
      <StoreProductDetailView
        product={matched}
        allProducts={storeProducts}
        config={websiteConfig}
        isDark={isDarkTheme}
        onNavigate={(p) => navigate(p)}
        onAddToCart={handleAddToStoreCart}
      />
    ) : (
      <div className="max-w-3xl mx-auto px-5 py-24 text-center space-y-4">
        <p className="font-serif text-3xl text-[#590d22] dark:text-[#fff0f3]">
          {storeProducts.length === 0 ? 'Loading Fragrance...' : 'Fragrance Not Found'}
        </p>
        {storeProducts.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-2.5 border border-[#a4133c]/30 dark:border-[#ffb3c1]/30 text-xs uppercase tracking-[0.2em] text-[#590d22] dark:text-[#fff0f3] cursor-pointer"
          >
            Browse Collection
          </button>
        )}
      </div>
    );
  } else if (cleanPathname === '/shop') {
    storefrontBody = (
      <StoreCatalogView
        products={storeProducts}
        initialFilter={route.search.get('filter') || undefined}
        onNavigate={(p) => navigate(p)}
        onAddToCart={(prod, ml, qty) => handleAddToStoreCart(prod, ml, qty || 1, true)}
      />
    );
  } else if (cleanPathname === '/cart') {
    storefrontBody = (
      <StoreCartPage
        items={storeCart}
        config={websiteConfig}
        onUpdateQty={handleUpdateStoreCartQty}
        onRemoveItem={handleRemoveStoreCartItem}
        onNavigate={(p) => navigate(p)}
      />
    );
  } else if (cleanPathname === '/checkout') {
    storefrontBody = (
      <StoreCheckoutView
        items={storeCart}
        config={websiteConfig}
        currentUser={currentUser}
        onNavigate={(p) => navigate(p)}
        onOrderComplete={() => {
          setStoreCart([]);
          void loadStorefrontCatalog();
        }}
      />
    );
  } else if (cleanPathname === '/track') {
    storefrontBody = (
      <StoreTrackOrderView
        initialOrderNumber={route.search.get('order') || ''}
        currentUser={currentUser}
        lastStatusEvent={lastOrderStatusEvent}
      />
    );
  } else if (cleanPathname === '/about') {
    storefrontBody = <StoreAboutView config={websiteConfig} onNavigate={(p) => navigate(p)} />;
  } else if (cleanPathname === '/contact') {
    storefrontBody = <StoreContactView config={websiteConfig} />;
  } else if (cleanPathname === '/privacy') {
    storefrontBody = <StorePrivacyView config={websiteConfig} onNavigate={(p) => navigate(p)} />;
  } else if (cleanPathname === '/support') {
    storefrontBody = <StoreSupportView config={websiteConfig} onNavigate={(p) => navigate(p)} />;
  } else if (cleanPathname === '/returns') {
    storefrontBody = <StoreReturnsView config={websiteConfig} onNavigate={(p) => navigate(p)} />;
  } else if (cleanPathname === '/terms') {
    storefrontBody = <StoreTermsView config={websiteConfig} onNavigate={(p) => navigate(p)} />;
  } else {
    storefrontBody = (
      <StoreHomeView
        config={websiteConfig}
        products={storeProducts}
        isDark={isDarkTheme}
        onNavigate={(p) => navigate(p)}
        onAddToCart={(prod, ml, qty) => handleAddToStoreCart(prod, ml, qty || 1, true)}
      />
    );
  }

  return (
    <StorefrontShell
      config={websiteConfig}
      currentPath={route.pathname}
      onNavigate={(p) => navigate(p)}
      cartCount={storeCartCount}
      onOpenCart={() => setIsCartDrawerOpen(true)}
      themePref={themePref}
      onChangeTheme={handleChangeTheme}
      currentUser={currentUser}
      onLogout={handleLogout}
    >
      {storefrontBody}

      <StoreCartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        items={storeCart}
        config={websiteConfig}
        onUpdateQty={handleUpdateStoreCartQty}
        onRemoveItem={handleRemoveStoreCartItem}
        onCheckout={() => navigate('/checkout')}
        onViewCart={() => navigate('/cart')}
      />

      <NeonToastContainer />
    </StorefrontShell>
  );
}
