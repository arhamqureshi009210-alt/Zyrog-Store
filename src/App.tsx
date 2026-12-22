/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { authApi, AuthUser, AuthStatusResponse } from './api/auth';
import { getAuthToken, setAuthToken, DatabaseDisconnectedError } from './api/client';
import { clearGoogleAuthSession } from './firebase/auth';
import { StorefrontProduct } from './types/storefront';
import { useStorePreferences } from './hooks/useStorePreferences';
import { useStorefrontData } from './hooks/useStorefrontData';
import { useCustomerEngagement } from './hooks/useCustomerEngagement';
import { useRouteSeo } from './utils/seo';
import { toastService } from './utils/toast';
import { NeonToastContainer } from './components/NeonToastContainer';
import { StoreMotionProvider } from './components/store/StoreMotion';
import { StorefrontShell } from './components/store/StorefrontShell';
import { StoreCartDrawer } from './components/store/StoreCartDrawer';
import { StoreHomeView } from './components/store/StoreHomeView';
import { StoreCatalogView } from './components/store/StoreCatalogView';
import { StoreProductDetailView } from './components/store/StoreProductDetailView';
import { StoreCartPage, StoreCheckoutView } from './components/store/StoreCheckoutView';
import { StoreTrackOrderView } from './components/store/StoreTrackOrderView';

const LoginView = React.lazy(() =>
  import('./components/LoginView').then((m) => ({ default: m.LoginView }))
);
const PortalWorkspace = React.lazy(() =>
  import('./components/PortalWorkspace').then((m) => ({ default: m.PortalWorkspace }))
);
const SaleVerificationView = React.lazy(() =>
  import('./components/store/SaleVerificationView').then((m) => ({
    default: m.SaleVerificationView,
  }))
);
const StoreAboutView = React.lazy(() =>
  import('./components/store/StoreInfoViews').then((m) => ({ default: m.StoreAboutView }))
);
const StoreContactView = React.lazy(() =>
  import('./components/store/StoreInfoViews').then((m) => ({ default: m.StoreContactView }))
);
const StoreShippingView = React.lazy(() =>
  import('./components/store/StoreInfoViews').then((m) => ({ default: m.StoreShippingView }))
);
const StorePrivacyView = React.lazy(() =>
  import('./components/store/StoreLegalViews').then((m) => ({ default: m.StorePrivacyView }))
);
const StoreSupportView = React.lazy(() =>
  import('./components/store/StoreLegalViews').then((m) => ({ default: m.StoreSupportView }))
);
const StoreReturnsView = React.lazy(() =>
  import('./components/store/StoreLegalViews').then((m) => ({ default: m.StoreReturnsView }))
);
const StoreTermsView = React.lazy(() =>
  import('./components/store/StoreLegalViews').then((m) => ({ default: m.StoreTermsView }))
);
const ScentFinderView = React.lazy(() =>
  import('./components/store/ScentFinderView').then((m) => ({ default: m.ScentFinderView }))
);
const StoreAccountView = React.lazy(() =>
  import('./components/store/StoreAccountView').then((m) => ({ default: m.StoreAccountView }))
);
const ComparePerfumesModal = React.lazy(() =>
  import('./components/store/ComparePerfumesModal').then((m) => ({
    default: m.ComparePerfumesModal,
  }))
);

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

const StoreRouteFallback: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center px-4">
    <Loader2 className="w-7 h-7 text-[#6C5CE7] animate-spin" />
  </div>
);

const PortalRouteFallback: React.FC = () => (
  <div className="min-h-screen bg-[#13060a] flex items-center justify-center p-4">
    <div className="text-center space-y-3">
      <Loader2 className="w-8 h-8 text-[#F2A63B] animate-spin mx-auto" />
      <p className="text-sm font-mono text-[#E8F1EF]">Loading ZYROG Workspace...</p>
    </div>
  </div>
);

export default function App() {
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

  const {
    themePref,
    handleChangeTheme,
    storeCart,
    storeCartCount,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearCart,
    syncCatalogPrices,
  } = useStorePreferences(route.pathname);

  const {
    websiteConfig,
    setWebsiteConfig,
    storeProducts,
    setStoreProducts,
    isLoading: isCatalogLoading,
    error: catalogError,
    reload: reloadCatalog,
    lastOrderStatusEvent,
  } = useStorefrontData(syncCatalogPrices);

  const {
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    trackViewedProduct,
    compareIds,
    toggleCompare,
    clearCompare,
  } = useCustomerEngagement();

  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const handleToggleCompare = useCallback(
    (productId: string) => {
      const outcome = toggleCompare(productId);
      if (outcome === 'full') {
        toastService.info(
          'Compare Limit Reached',
          'You can compare up to 3 perfumes side by side. Remove one to add another.'
        );
      }
    },
    [toggleCompare]
  );

  // Active product for dynamic product-level SEO
  const cleanPathname = route.pathname.replace(/\/+$/, '') || '/';
  const activeProduct: StorefrontProduct | null = cleanPathname.startsWith('/product/')
    ? storeProducts.find(
        (p) => p.slug === decodeURIComponent(cleanPathname.replace('/product/', '').split('/')[0])
      ) || null
    : null;

  useRouteSeo({
    pathname: cleanPathname,
    config: websiteConfig,
    activeProduct,
  });

  // Authentication & Portal Access State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const checkAuthAndDatabase = useCallback(async () => {
    setIsCheckingAuth(true);
    try {
      const status = await authApi.getStatus();
      setAuthStatus(status);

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
      if (!(err instanceof DatabaseDisconnectedError)) {
        console.error('Authentication/Database Check Error:', err);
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

  const isStaffOrAdmin =
    currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF';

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

  const handleLoginSuccess = useCallback(
    (user: AuthUser, redirectOnCustomer = true) => {
      deniedToastGuardRef.current = '';
      setCurrentUser(user);
      if (authStatus) {
        setAuthStatus({ ...authStatus, needsInitialSetup: false, adminConfigured: true });
      }
      if (user.role === 'ADMIN') {
        navigate('/admin');
      } else if (user.role === 'STAFF') {
        navigate('/pos');
      } else if (redirectOnCustomer) {
        navigate('/account');
      }
    },
    [authStatus, navigate]
  );

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {}
    await clearGoogleAuthSession();
    setCurrentUser(null);
    if (isPortalRoute(route.pathname) || route.pathname === '/login') {
      navigate('/');
    }
  }, [navigate, route.pathname]);

  // A. Unified Login Screen (/login)
  if (route.pathname === '/login') {
    if (isCheckingAuth) return <PortalRouteFallback />;
    return (
      <Suspense fallback={<PortalRouteFallback />}>
        <LoginView
          needsInitialSetup={Boolean(authStatus?.needsInitialSetup)}
          onLoginSuccess={(u) => handleLoginSuccess(u, false)}
          onBackToStore={() => navigate('/')}
          businessName={websiteConfig.brandName || 'ZYROG FRAGRANCE'}
        />
        <NeonToastContainer />
      </Suspense>
    );
  }

  // B. Lazy-Loaded Protected Staff & Admin Portals (/pos, /admin, /admin/website-editor)
  if (isPortalRoute(route.pathname)) {
    if (isCheckingAuth || !currentUser || !isStaffOrAdmin) {
      return <PortalRouteFallback />;
    }
    return (
      <Suspense fallback={<PortalRouteFallback />}>
        <PortalWorkspace
          currentUser={currentUser}
          pathname={route.pathname}
          onNavigate={navigate}
          onLogout={handleLogout}
          onReloadStorefront={reloadCatalog}
          onConfigUpdated={setWebsiteConfig}
          onCatalogUpdated={setStoreProducts}
        />
        <NeonToastContainer />
      </Suspense>
    );
  }

  // C. Public Storefront
  const comparedProducts = compareIds
    .map((id) => storeProducts.find((p) => p.id === id))
    .filter((p): p is StorefrontProduct => Boolean(p));

  let storefrontBody: React.ReactNode;

  if (cleanPathname.startsWith('/sale/')) {
    const code = decodeURIComponent(cleanPathname.replace('/sale/', '').split('/')[0] || '');
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <SaleVerificationView
          invoiceCode={code}
          products={storeProducts}
          onNavigate={(p) => navigate(p)}
          onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
        />
      </Suspense>
    );
  } else if (cleanPathname.startsWith('/product/')) {
    storefrontBody = activeProduct ? (
      <StoreProductDetailView
        product={activeProduct}
        allProducts={storeProducts}
        config={websiteConfig}
        wishlistIds={wishlistIds}
        isWishlisted={wishlistIds.includes(activeProduct.id)}
        onToggleWishlist={toggleWishlist}
        compareIds={compareIds}
        isCompared={compareIds.includes(activeProduct.id)}
        onToggleCompare={handleToggleCompare}
        onProductViewed={trackViewedProduct}
        onNavigate={(p) => navigate(p)}
        onAddToCart={addToCart}
      />
    ) : (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <p className="font-serif text-3xl text-[#101819]">
          {isCatalogLoading || storeProducts.length === 0
            ? 'Loading Fragrance...'
            : 'Fragrance Not Found'}
        </p>
        {!isCatalogLoading && (
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="min-h-[44px] px-6 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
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
        isLoading={isCatalogLoading}
        initialFilter={route.search.get('filter') || undefined}
        initialQuery={route.search.get('q') || undefined}
        initialNote={route.search.get('note') || undefined}
        initialOccasion={route.search.get('occasion') || undefined}
        wishlistIds={wishlistIds}
        onToggleWishlist={toggleWishlist}
        compareIds={compareIds}
        onToggleCompare={handleToggleCompare}
        onOpenCompare={() => setIsCompareOpen(true)}
        onNavigate={(p) => navigate(p)}
        onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
      />
    );
  } else if (cleanPathname === '/scent-finder') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <ScentFinderView
          products={storeProducts}
          onNavigate={(p) => navigate(p)}
          onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
        />
      </Suspense>
    );
  } else if (cleanPathname === '/account') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreAccountView
          currentUser={currentUser}
          products={storeProducts}
          wishlistIds={wishlistIds}
          onToggleWishlist={toggleWishlist}
          compareIds={compareIds}
          onToggleCompare={handleToggleCompare}
          onLoginSuccess={(u) => handleLoginSuccess(u, false)}
          onLogout={handleLogout}
          onNavigate={(p) => navigate(p)}
          onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
        />
      </Suspense>
    );
  } else if (cleanPathname === '/cart') {
    storefrontBody = (
      <StoreCartPage
        items={storeCart}
        config={websiteConfig}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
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
          clearCart();
          void reloadCatalog();
        }}
      />
    );
  } else if (cleanPathname === '/track') {
    storefrontBody = (
      <StoreTrackOrderView
        initialOrderNumber={route.search.get('order') || ''}
        initialPhone={route.search.get('phone') || ''}
        config={websiteConfig}
        currentUser={currentUser}
        lastStatusEvent={lastOrderStatusEvent}
      />
    );
  } else if (cleanPathname === '/shipping') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreShippingView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else if (cleanPathname === '/about') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreAboutView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else if (cleanPathname === '/contact') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreContactView config={websiteConfig} />
      </Suspense>
    );
  } else if (cleanPathname === '/privacy') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StorePrivacyView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else if (cleanPathname === '/support') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreSupportView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else if (cleanPathname === '/returns') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreReturnsView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else if (cleanPathname === '/terms') {
    storefrontBody = (
      <Suspense fallback={<StoreRouteFallback />}>
        <StoreTermsView config={websiteConfig} onNavigate={(p) => navigate(p)} />
      </Suspense>
    );
  } else {
    storefrontBody = (
      <StoreHomeView
        config={websiteConfig}
        products={storeProducts}
        isLoading={isCatalogLoading}
        error={catalogError}
        onRetry={reloadCatalog}
        recentlyViewedIds={recentlyViewedIds}
        wishlistIds={wishlistIds}
        onToggleWishlist={toggleWishlist}
        compareIds={compareIds}
        onToggleCompare={handleToggleCompare}
        onNavigate={(p) => navigate(p)}
        onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
      />
    );
  }

  return (
    <StoreMotionProvider>
      <StorefrontShell
        config={websiteConfig}
        currentPath={route.pathname}
        onNavigate={(p) => navigate(p)}
        cartCount={storeCartCount}
        onOpenCart={() => setIsCartDrawerOpen(true)}
        wishlistCount={wishlistIds.length}
        compareCount={compareIds.length}
        onOpenCompare={() => setIsCompareOpen(true)}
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
          onUpdateQty={updateCartQty}
          onRemoveItem={removeCartItem}
          onCheckout={() => navigate('/checkout')}
          onViewCart={() => navigate('/cart')}
        />

        {isCompareOpen && (
          <Suspense fallback={null}>
            <ComparePerfumesModal
              isOpen={isCompareOpen}
              onClose={() => setIsCompareOpen(false)}
              products={comparedProducts}
              onToggleCompare={handleToggleCompare}
              onClearCompare={clearCompare}
              onNavigate={(p) => navigate(p)}
              onAddToCart={(prod, ml, qty) => addToCart(prod, ml, qty || 1, true)}
            />
          </Suspense>
        )}

        <NeonToastContainer />
      </StorefrontShell>
    </StoreMotionProvider>
  );
}
