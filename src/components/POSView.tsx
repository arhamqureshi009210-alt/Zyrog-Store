import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingBag, 
  User, 
  UserPlus, 
  Droplet, 
  Package, 
  Check, 
  Sparkles,
  ChevronRight,
  X,
  CreditCard,
  ScanBarcode,
  Barcode,
  ChevronDown,
  RotateCcw,
  Tag
} from 'lucide-react';
import { 
  Fragrance, 
  Bottle, 
  MlSize, 
  Customer, 
  CartLineItem, 
  BusinessSettings,
  LiquidStockState,
  MlMixFormula
} from '../types/pos';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS, resolveMixRatios } from '../data/initialData';
import { formatMoney, roundMoney, buildCartLineItem, computeCartFinancials } from '../utils/money';
import { playBeepScan, playClickTone } from '../utils/audioFeedback';
import { toastService } from '../utils/toast';

interface POSViewProps {
  fragrances: Fragrance[];
  bottles: Bottle[];
  mlSizes: MlSize[];
  liquidStock?: LiquidStockState;
  mixFormulas?: MlMixFormula[];
  customers: Customer[];
  selectedCustomer: Customer | null;
  onSelectCustomer: (customer: Customer | null) => void;
  onOpenNewCustomerModal: () => void;
  cart: CartLineItem[];
  onAddToCart: (item: CartLineItem) => void;
  onUpdateCartItemQty: (itemId: string, delta: number) => void;
  onRemoveCartItem: (itemId: string) => void;
  onClearCart: () => void;
  onOpenPaymentModal: () => void;
  settings: BusinessSettings;
  discountAmount: number;
  onChangeDiscountAmount: (val: number) => void;
}

export const POSView: React.FC<POSViewProps> = ({
  fragrances,
  bottles,
  mlSizes,
  liquidStock = DEFAULT_LIQUID_STOCK,
  mixFormulas = DEFAULT_ML_MIX_FORMULAS,
  customers,
  selectedCustomer,
  onSelectCustomer,
  onOpenNewCustomerModal,
  cart,
  onAddToCart,
  onUpdateCartItemQty,
  onRemoveCartItem,
  onClearCart,
  onOpenPaymentModal,
  settings,
  discountAmount,
  onChangeDiscountAmount,
}) => {
  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  
  // Active item being configured for Cart
  const [activeFragrance, setActiveFragrance] = useState<Fragrance | null>(null);
  const [chosenMl, setChosenMl] = useState<number>(50);
  const [withBottle, setWithBottle] = useState<boolean>(true);
  const [chosenBottleId, setChosenBottleId] = useState<string>('');
  const [configQty, setConfigQty] = useState<number>(1);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');

  // Available categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    fragrances.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return ['All', ...Array.from(set)];
  }, [fragrances]);

  // Filtered fragrances
  const filteredFragrances = useMemo(() => {
    return fragrances.filter((f) => {
      if (!f.isActive) return false;
      if (selectedCategory !== 'All' && f.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = f.name.toLowerCase().includes(q);
        const matchCat = f.category.toLowerCase().includes(q);
        const matchSku = f.sku ? f.sku.toLowerCase().includes(q) : false;
        if (!matchName && !matchCat && !matchSku) return false;
      }
      return true;
    });
  }, [fragrances, selectedCategory, searchQuery]);

  // When a fragrance card is clicked to configure
  const handleSelectFragranceToConfigure = (fragrance: Fragrance) => {
    playClickTone();
    setActiveFragrance(fragrance);
    
    // Pick first active ML size (default 50ml if available)
    const activeSizes = mlSizes.filter((s) => s.isActive);
    const defaultSize = activeSizes.find((s) => s.ml === 50) || activeSizes[0];
    const initialMl = defaultSize ? defaultSize.ml : 50;
    setChosenMl(initialMl);
    
    // Pick compatible bottle for initialMl
    const compatible = bottles.filter((b) => b.isActive && b.sizeMl === initialMl);
    setChosenBottleId(compatible.length > 0 ? compatible[0].id : '');
    setWithBottle(true);
    setConfigQty(1);
  };

  // Compatible bottles for current ML
  const compatibleBottles = useMemo(() => {
    return bottles.filter((b) => b.isActive && b.sizeMl === chosenMl);
  }, [bottles, chosenMl]);

  // Selected bottle object
  const selectedBottle = useMemo(() => {
    if (!withBottle) return null;
    return compatibleBottles.find((b) => b.id === chosenBottleId) || compatibleBottles[0] || null;
  }, [compatibleBottles, chosenBottleId, withBottle]);

  const liquidPricePerMl = Number(liquidStock?.pricePerMl ?? DEFAULT_LIQUID_STOCK.pricePerMl ?? 5) || 0;

  const cartUsedLiquidMl = useMemo(
    () =>
      cart.reduce((sum, item) => {
        if (item.fragrance.id.startsWith('bottle-')) return sum;
        const perUnitLiq =
          item.liquidMlUsed !== undefined
            ? item.liquidMlUsed
            : resolveMixRatios(item.mlSize, mixFormulas).liquidMl;
        return sum + perUnitLiq * item.quantity;
      }, 0),
    [cart, mixFormulas]
  );

  // Add configured fragrance to cart
  const handleConfirmAddToCart = () => {
    if (!activeFragrance) return;

    const ratios = resolveMixRatios(chosenMl, mixFormulas);
    const neededOilMl = roundMoney(ratios.oilMl * configQty);
    const neededLiquidMl = roundMoney(ratios.liquidMl * configQty);

    const alreadyInCartOil = cart.reduce((sum, item) => {
      if (item.fragrance.id !== activeFragrance.id) return sum;
      const perUnitOil =
        item.oilMlUsed !== undefined
          ? item.oilMlUsed
          : resolveMixRatios(item.mlSize, mixFormulas).oilMl;
      return sum + perUnitOil * item.quantity;
    }, 0);

    if (activeFragrance.stockMl < alreadyInCartOil + neededOilMl) {
      const remainingOil = Math.max(0, roundMoney(activeFragrance.stockMl - alreadyInCartOil));
      toastService.warning(
        'Insufficient Oil Stock',
        `Only ${remainingOil} ML oil available for ${activeFragrance.name} (needs ${neededOilMl} ML oil).`
      );
      return;
    }

    if (liquidStock.stockMl < cartUsedLiquidMl + neededLiquidMl) {
      const remainingLiq = Math.max(0, roundMoney(liquidStock.stockMl - cartUsedLiquidMl));
      toastService.warning(
        'Insufficient Base Liquid',
        `Only ${remainingLiq} ML base liquid available in tank (needs ${neededLiquidMl} ML).`
      );
      return;
    }

    // Check bottle stock if with bottle
    if (withBottle && selectedBottle) {
      if (selectedBottle.stockPieces < configQty) {
        toastService.warning('Insufficient Bottle Stock', `Only ${selectedBottle.stockPieces} pieces remaining of ${selectedBottle.name}.`);
        return;
      }
    }

    const lineItem = buildCartLineItem(
      activeFragrance,
      chosenMl,
      withBottle,
      selectedBottle,
      configQty,
      0,
      { mixFormulas, liquidStock }
    );

    playBeepScan();
    onAddToCart(lineItem);
    setActiveFragrance(null);
  };

  // Barcode scanner states & feedback
  const [manualBarcodeInput, setManualBarcodeInput] = useState('');
  const [scanBannerMessage, setScanBannerMessage] = useState<string | null>(null);

  // Barcode / SKU processing and auto-add to cart
  const handleProcessBarcode = useCallback((rawCode: string) => {
    const cleanCode = rawCode.trim().replace(/^['"]|['"]$/g, '');
    if (!cleanCode) return;

    // Check if barcode embeds ML size: e.g. "INF-01-50", "frag-zyrog-infinity-30"
    let targetSkuOrId = cleanCode;
    let parsedMl: number | null = null;
    const mlMatch = cleanCode.match(/^(.*?)[\-_/: ](15|30|50|100)\s*(?:ml)?$/i);
    if (mlMatch) {
      const potentialPrefix = mlMatch[1].trim();
      const potentialMl = parseInt(mlMatch[2], 10);
      const prefixFragrance = fragrances.find((f) => 
        f.isActive && (
          f.sku?.toLowerCase() === potentialPrefix.toLowerCase() ||
          f.id.toLowerCase() === potentialPrefix.toLowerCase() ||
          f.sku?.replace(/[-_\s]/g, '').toLowerCase() === potentialPrefix.replace(/[-_\s]/g, '').toLowerCase() ||
          f.id.replace(/[-_\s]/g, '').toLowerCase() === potentialPrefix.replace(/[-_\s]/g, '').toLowerCase()
        )
      );
      if (prefixFragrance) {
        targetSkuOrId = potentialPrefix;
        parsedMl = potentialMl;
      }
    }

    // 1. Try to match Fragrance by SKU, ID, or normalized SKU/ID
    const matchedFragrance = fragrances.find((f) => {
      if (!f.isActive) return false;
      const codeLower = targetSkuOrId.toLowerCase();
      const skuLower = f.sku ? f.sku.toLowerCase() : '';
      const idLower = f.id.toLowerCase();
      const cleanCodeNoDash = codeLower.replace(/[-_\s]/g, '');
      const cleanSkuNoDash = skuLower.replace(/[-_\s]/g, '');
      const cleanIdNoDash = idLower.replace(/[-_\s]/g, '');

      return (
        skuLower === codeLower ||
        idLower === codeLower ||
        (cleanSkuNoDash && cleanSkuNoDash === cleanCodeNoDash) ||
        cleanIdNoDash === cleanCodeNoDash
      );
    });

    if (matchedFragrance) {
      if (matchedFragrance.stockMl <= 0) {
        toastService.error('Out of Stock', `${matchedFragrance.name} has no remaining oil stock.`);
        return;
      }

      // Determine ML size: parsed ML > active 50ml > first active size
      const activeSizes = mlSizes.filter((s) => s.isActive);
      let chosenSizeMl = parsedMl;
      if (!chosenSizeMl || !activeSizes.some((s) => s.ml === chosenSizeMl)) {
        const default50 = activeSizes.find((s) => s.ml === 50);
        chosenSizeMl = default50 ? 50 : (activeSizes[0]?.ml || 50);
      }

      // Check if oil stock suffices for this bottled blend; if not, try smaller available size
      const neededScanOil = resolveMixRatios(chosenSizeMl, mixFormulas).oilMl;
      if (matchedFragrance.stockMl < neededScanOil) {
        const smallerFit = activeSizes
          .filter((s) => resolveMixRatios(s.ml, mixFormulas).oilMl <= matchedFragrance.stockMl)
          .sort((a, b) => b.ml - a.ml)[0];
        if (smallerFit) {
          chosenSizeMl = smallerFit.ml;
        } else {
          toastService.warning(
            'Insufficient Oil Stock',
            `Only ${matchedFragrance.stockMl} ML oil remaining of ${matchedFragrance.name}. Need at least ${neededScanOil} ML oil.`
          );
          return;
        }
      }

      // Find compatible bottle with available stock
      const compatibleBottle = bottles.find(
        (b) => b.isActive && b.sizeMl === chosenSizeMl && b.stockPieces > 0
      ) || null;
      const withBottleOpt = !!compatibleBottle;
      const neededScanLiquid = resolveMixRatios(chosenSizeMl, mixFormulas).liquidMl;
      if (liquidStock.stockMl < cartUsedLiquidMl + neededScanLiquid) {
        toastService.warning(
          'Insufficient Base Liquid',
          `Base liquid tank has ${Math.max(0, roundMoney(liquidStock.stockMl - cartUsedLiquidMl))} ML remaining (needs ${neededScanLiquid} ML).`
        );
        return;
      }

      const lineItem = buildCartLineItem(
        matchedFragrance,
        chosenSizeMl,
        withBottleOpt,
        compatibleBottle,
        1,
        0,
        { mixFormulas, liquidStock }
      );

      playBeepScan();
      onAddToCart(lineItem);
      setScanBannerMessage(`Scanned ${matchedFragrance.name} (${chosenSizeMl} ML)`);
      setTimeout(() => setScanBannerMessage(null), 3500);
      toastService.success(
        'Fragrance Scanned',
        `Added ${matchedFragrance.name} (${chosenSizeMl} ML${withBottleOpt && compatibleBottle ? ` + ${compatibleBottle.name}` : ''}) to cart.`
      );
      return;
    }

    // 2. Try to match Bottle by SKU, ID, or normalized SKU/ID
    const matchedBottle = bottles.find((b) => {
      if (!b.isActive) return false;
      const codeLower = cleanCode.toLowerCase();
      const skuLower = b.sku ? b.sku.toLowerCase() : '';
      const idLower = b.id.toLowerCase();
      const cleanCodeNoDash = codeLower.replace(/[-_\s]/g, '');
      const cleanSkuNoDash = skuLower.replace(/[-_\s]/g, '');
      const cleanIdNoDash = idLower.replace(/[-_\s]/g, '');

      return (
        skuLower === codeLower ||
        idLower === codeLower ||
        (cleanSkuNoDash && cleanSkuNoDash === cleanCodeNoDash) ||
        cleanIdNoDash === cleanCodeNoDash
      );
    });

    if (matchedBottle) {
      if (matchedBottle.stockPieces <= 0) {
        toastService.error('Bottle Out of Stock', `${matchedBottle.name} has no available stock.`);
        return;
      }

      // If configurator is currently open with an active fragrance, set this bottle for that fragrance!
      if (activeFragrance) {
        setChosenBottleId(matchedBottle.id);
        setWithBottle(true);
        setChosenMl(matchedBottle.sizeMl);
        playBeepScan();
        setScanBannerMessage(`Configured ${matchedBottle.name} for ${activeFragrance.name}`);
        setTimeout(() => setScanBannerMessage(null), 3500);
        toastService.success('Bottle Selected', `Configured ${matchedBottle.name} for ${activeFragrance.name}.`);
        return;
      }

      // If no fragrance is being configured, add the bottle directly as a standalone bottle cart item
      const bottleFragrance: Fragrance = {
        id: `bottle-${matchedBottle.id}`,
        name: matchedBottle.name,
        category: 'Flacon & Bottle',
        description: matchedBottle.description || `Flacon (${matchedBottle.sizeMl} ML)`,
        costPerMl: 0,
        pricePerMl: 0,
        stockMl: 999999,
        minStockAlertMl: 0,
        isActive: true,
        sku: matchedBottle.sku || matchedBottle.id,
      };

      const lineItem = buildCartLineItem(
        bottleFragrance,
        matchedBottle.sizeMl,
        true,
        matchedBottle,
        1,
        0,
        { mixFormulas, liquidStock }
      );

      playBeepScan();
      onAddToCart(lineItem);
      setScanBannerMessage(`Scanned ${matchedBottle.name}`);
      setTimeout(() => setScanBannerMessage(null), 3500);
      toastService.success('Bottle Scanned', `Added ${matchedBottle.name} to cart.`);
      return;
    }

    // 3. Not found
    toastService.warning(
      'Barcode Not Found',
      `No fragrance or bottle identified with SKU or ID "${cleanCode}".`
    );
  }, [fragrances, bottles, mlSizes, activeFragrance, onAddToCart, mixFormulas, liquidStock, cartUsedLiquidMl]);

  // Global Keyboard-Wedge Barcode Scanner Listener
  const barcodeBufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);
  const keyIntervalsRef = useRef<number[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore system shortcuts like Ctrl+C, Alt+Tab, Meta+K
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();
      const timeSinceLastKey = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      const target = e.target as HTMLElement | null;
      const isTextInput = target && (
        target.tagName === 'INPUT' || 
        target.tagName === 'TEXTAREA' || 
        target.isContentEditable
      );
      const isDedicatedScanInput = target && target.getAttribute('data-barcode-scan-input') === 'true';

      // Barcode scanners append 'Enter' at the end of the scanned code
      if (e.key === 'Enter') {
        const code = barcodeBufferRef.current.trim();
        const intervals = keyIntervalsRef.current;
        const avgInterval = intervals.length > 0 
          ? intervals.reduce((a, b) => a + b, 0) / intervals.length 
          : 999;
        
        barcodeBufferRef.current = '';
        keyIntervalsRef.current = [];

        // Determine if this was a valid scanner transmission or dedicated scanner input
        // Hardware barcode scanners typically emit characters in rapid bursts (< 70ms average per character)
        const isScannerBurst = intervals.length >= 2 && avgInterval < 70;
        
        if (code.length >= 2 && (!isTextInput || isDedicatedScanInput || isScannerBurst)) {
          e.preventDefault();
          e.stopPropagation();

          // If barcode reader dumped its characters into the search input, clear it so search remains clean
          if (isTextInput && !isDedicatedScanInput && isScannerBurst) {
            if (target instanceof HTMLInputElement) {
              target.value = '';
            }
            setSearchQuery('');
          }

          handleProcessBarcode(code);
        }
        return;
      }

      // Ignore non-single-character keys (Shift, CapsLock, Tab, Arrow keys, etc.)
      if (e.key.length !== 1) {
        if (timeSinceLastKey > 120) {
          barcodeBufferRef.current = '';
          keyIntervalsRef.current = [];
        }
        return;
      }

      // Hardware barcode scanners send characters rapidly (< 75-90ms interval)
      // If user typed manually with long pause (> 100ms) in another input, reset buffer
      if (timeSinceLastKey > 100 && barcodeBufferRef.current.length > 0) {
        barcodeBufferRef.current = e.key;
        keyIntervalsRef.current = [];
      } else {
        barcodeBufferRef.current += e.key;
        if (timeSinceLastKey > 0 && timeSinceLastKey < 250) {
          keyIntervalsRef.current.push(timeSinceLastKey);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [handleProcessBarcode]);

  // Cart financial summary
  const financials = computeCartFinancials(
    cart,
    discountAmount,
    settings.taxRatePercent,
    settings.taxEnabled
  );

  const totalCartUnits = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0 bg-[#13060a]">
      {/* Mobile / Tablet Pane Switcher (<lg) */}
      <div className="lg:hidden shrink-0 px-3 py-2 bg-[#19080e] border-b border-[#3a1220] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-1">
          <button
            type="button"
            onClick={() => setMobilePane('catalog')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobilePane === 'catalog'
                ? 'bg-[#a4133c] text-[#fff0f3]'
                : 'bg-[#240c14] text-[#ffb3c1] border border-[#3a1220]'
            }`}
          >
            <Droplet className="w-3.5 h-3.5" />
            <span>Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('cart')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobilePane === 'cart'
                ? 'bg-[#a4133c] text-[#fff0f3]'
                : 'bg-[#240c14] text-[#ffb3c1] border border-[#3a1220]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Cart ({totalCartUnits})</span>
          </button>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={onOpenPaymentModal}
            className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-bold whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{formatMoney(financials.grandTotal, settings.currencySymbol)}</span>
          </button>
        )}
      </div>

      {/* LEFT: Fragrance Catalog & ML/Bottle Configurator */}
      <div
        className={`${
          mobilePane === 'catalog' ? 'flex' : 'hidden'
        } lg:flex flex-1 flex-col min-w-0 min-h-0 lg:border-r border-[#3a1220] overflow-hidden`}
      >
        
        {/* Search & Category Filter Bar */}
        <div className="p-3.5 bg-[#19080e] border-b border-[#3a1220] space-y-2.5 shrink-0">
          
          {/* Top row: Search input + Dedicated Barcode Scanner input + Count */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#ff8fa3]/70 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fragrance by name, category, or SKU..."
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff758f] text-xs text-[#fff0f3] rounded-xl pl-9 pr-8 py-2 outline-none placeholder:text-[#ffb3c1]/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#ffb3c1]/70 hover:text-[#fff0f3] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Barcode Scanner Input */}
            <div className="relative flex-1 sm:max-w-xs">
              <ScanBarcode className="w-4 h-4 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-barcode-scan-input="true"
                value={manualBarcodeInput}
                onChange={(e) => setManualBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && manualBarcodeInput.trim()) {
                    e.preventDefault();
                    handleProcessBarcode(manualBarcodeInput);
                    setManualBarcodeInput('');
                  }
                }}
                placeholder="Scan or enter barcode / SKU..."
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff758f] text-xs text-[#fff0f3] rounded-xl pl-9 pr-16 py-2 outline-none placeholder:text-[#ffb3c1]/40"
              />
              {manualBarcodeInput ? (
                <button
                  type="button"
                  onClick={() => {
                    handleProcessBarcode(manualBarcodeInput);
                    setManualBarcodeInput('');
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold bg-[#c9184a] hover:bg-[#ff4d6d] text-[#fff0f3] px-2 py-0.5 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Barcode className="w-3 h-3" />
                  <span>Scan</span>
                </button>
              ) : (
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-mono text-[#ffb3c1]/50">
                  Enter ↵
                </span>
              )}
            </div>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1d0b11] border border-[#4a1829] rounded-xl text-[10px] font-mono text-[#ffccd5] shrink-0">
              <Barcode className="w-3.5 h-3.5 text-[#ff8fa3]" />
              <span>{filteredFragrances.length} fragrances</span>
            </div>
          </div>

          {/* Scan Feedback Banner */}
          {scanBannerMessage && (
            <div className="bg-emerald-950/60 border border-emerald-500/35 text-emerald-200 px-3 py-1.5 rounded-xl text-xs font-mono flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="font-semibold">{scanBannerMessage}</span>
              </span>
              <span className="text-[10px] text-emerald-300 font-semibold">
                Added to Cart
              </span>
            </div>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#a4133c] text-[#fff0f3] font-semibold'
                    : 'bg-[#220b12] text-[#ffb3c1]/80 hover:text-[#fff0f3] hover:bg-[#2e0e18] border border-[#3a1220]'
                }`}
              >
                <Tag className="w-3 h-3 shrink-0" />
                <span>{cat}</span>
              </button>
            ))}
          </div>

        </div>

        {/* Fragrance Grid */}
        <div className="flex-1 overflow-y-auto p-4 custom-scroll min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredFragrances.map((f) => {
              const isLowStock = f.stockMl <= f.minStockAlertMl;
              const isOut = f.stockMl <= 0;

              return (
                <div
                  key={f.id}
                  onClick={() => handleSelectFragranceToConfigure(f)}
                  className="group bg-[#1d0b11] hover:bg-[#260e16] border border-[#4a1829] hover:border-[#ff758f]/60 rounded-2xl p-4 flex flex-col justify-between cursor-pointer transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5 mb-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8fa3] font-semibold truncate">
                        {f.category}
                      </span>
                      {f.sku && (
                        <span className="text-[9px] font-mono text-[#ffccd5]/80 bg-[#13060a] border border-[#4a1829] px-1.5 py-0.5 rounded">
                          {f.sku}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-base font-bold text-[#fff0f3] group-hover:text-[#ffb3c1] transition-colors line-clamp-1">
                      {f.name}
                    </h3>

                    <p className="text-[11px] text-[#ffb3c1]/65 line-clamp-2 mt-1 mb-2.5">
                      {f.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#3a1220] flex items-center justify-between">
                    <div>
                      <div className="font-mono text-sm font-bold text-[#ffccd5]">
                        {formatMoney(f.pricePerMl, settings.currencySymbol)}
                        <span className="text-[10px] text-[#ffb3c1]/60 font-normal"> / ML</span>
                      </div>
                      <div className="text-[10px] font-mono">
                        {isOut ? (
                          <span className="text-[#ff4d6d] font-bold">Out of Stock</span>
                        ) : isLowStock ? (
                          <span className="text-[#ff8fa3] font-semibold">{f.stockMl} ML (Low)</span>
                        ) : (
                          <span className="text-emerald-400 font-medium">{f.stockMl} ML in stock</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-xl bg-[#a4133c]/30 group-hover:bg-[#a4133c] text-[#ffccd5] group-hover:text-[#fff0f3] text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Decant</span>
                    </button>
                  </div>

                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* RIGHT: Cart & Checkout Ticket */}
      <div
        className={`${
          mobilePane === 'cart' ? 'flex flex-1' : 'hidden'
        } lg:flex lg:w-[420px] xl:w-[460px] bg-[#16070c] flex-col min-h-0 lg:h-full shrink-0 select-none overflow-hidden lg:border-l border-[#3a1220]`}
      >
        
        {/* Customer Selector Bar */}
        <div className="p-3.5 border-b border-[#3a1220] bg-[#1b0910] shrink-0">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-mono text-[11px] text-[#ff8fa3] uppercase tracking-wider flex items-center gap-1 font-semibold">
              <User className="w-3.5 h-3.5 text-[#ff8fa3]" /> Customer
            </span>
            <button
              type="button"
              onClick={onOpenNewCustomerModal}
              className="text-[11px] text-[#ffb3c1] hover:text-[#fff0f3] flex items-center gap-1 font-medium cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Customer</span>
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
              className="w-full bg-[#13060a] border border-[#4a1829] hover:border-[#ff758f]/60 rounded-xl px-3 py-2 text-left text-xs flex items-center justify-between text-[#fff0f3] cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <User className="w-3.5 h-3.5 text-[#ff8fa3] shrink-0" />
                {selectedCustomer ? (
                  <span className="truncate flex items-center gap-2">
                    <span className="font-semibold">{selectedCustomer.name}</span>
                    <span className="text-[10px] font-mono text-[#ffccd5]">
                      {selectedCustomer.phone}
                    </span>
                    {(selectedCustomer.creditBalance || 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-[9px] font-mono text-amber-300 font-bold">
                        Udhar: {formatMoney(selectedCustomer.creditBalance || 0, settings.currencySymbol)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[#ffb3c1]/65">Walk-in Customer (General)</span>
                )}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#ff8fa3]/70 shrink-0" />
            </button>

            {showCustomerDropdown && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-[#1d0b11] border border-[#4a1829] rounded-xl shadow-2xl p-1.5 z-40 text-xs max-h-56 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCustomer(null);
                    setShowCustomerDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-[#ffccd5] hover:bg-[#2b1019] flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[#ff8fa3]/70" />
                  <span>Walk-in Customer (General)</span>
                </button>
                {customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(c);
                      setShowCustomerDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between ${
                      selectedCustomer?.id === c.id ? 'bg-[#ff8fa3]/20 text-[#fff0f3]' : 'text-[#ffccd5] hover:bg-[#3a1220]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <span>{c.name}</span>
                        {(c.creditBalance || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-[9px] font-mono text-amber-300">
                            Udhar {formatMoney(c.creditBalance || 0, settings.currencySymbol)}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#ff8fa3] font-mono">{c.phone}</div>
                    </div>
                    <span className="text-[10px] font-mono text-[#ffb3c1]">
                      {typeof c.totalOrdersCount === 'object' && c.totalOrdersCount !== null
                        ? Number((c.totalOrdersCount as any).increment || 0)
                        : (c.totalOrdersCount ?? 0)}{' '}
                      orders
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart Line Items (Scrollable with min-h-0 to eliminate overflow bugs) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 custom-scroll">
          {cart.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[#7E7A70]">
              <ShoppingBag className="w-10 h-10 mb-3 stroke-[1.2] text-[#4A4740]" />
              <p className="font-serif text-base text-[#ffccd5]">No Items in Cart</p>
              <p className="text-xs text-[#ff8fa3] mt-1 max-w-xs">
                Select a fragrance from the left catalog, choose ML size &amp; bottle option to add to cart.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="bg-[#1d0b11] rounded-xl p-3 text-xs space-y-2 border border-[#a4133c]/40 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <span className="text-[10px] font-mono uppercase text-[#ffccd5] font-bold">
                      {item.fragrance.category}
                    </span>
                    <h4 className="font-serif text-sm font-bold text-[#fff0f3]">
                      {item.fragrance.name}
                    </h4>

                    {/* Breakdown: Oil + Base Liquid + Bottle */}
                    <div className="text-[11px] text-[#ff8fa3] font-mono mt-1 space-y-0.5">
                      {!item.fragrance.id.startsWith('bottle-') && (item.oilMlUsed || 0) > 0 ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span>Oil: {item.oilMlUsed} ML × {formatMoney(item.pricePerMlAtSale, settings.currencySymbol)}</span>
                            <span className="text-[#fff0f3] font-semibold">
                              {formatMoney(item.oilPrice ?? 0, settings.currencySymbol)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span>Liquid: {item.liquidMlUsed || 0} ML × {formatMoney(item.liquidPricePerMlAtSale ?? liquidPricePerMl, settings.currencySymbol)}</span>
                            <span className="text-[#fff0f3] font-semibold">
                              {formatMoney(item.liquidPrice ?? 0, settings.currencySymbol)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div>
                          <span>{item.mlSize} ML @ {formatMoney(item.pricePerMlAtSale, settings.currencySymbol)}/ML</span>
                          <span className="text-[#fff0f3] ml-1 font-semibold">
                            = {formatMoney(item.fragrancePrice, settings.currencySymbol)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-1">
                        {item.withBottle && item.bottle ? (
                          <>
                            <span className="text-[#ffb3c1] truncate">
                              + {item.bottle.name}
                            </span>
                            <span className="text-[#fff0f3] font-semibold shrink-0">
                              {formatMoney(item.bottlePriceAtSale, settings.currencySymbol)}
                            </span>
                          </>
                        ) : item.withBottle ? (
                          <span className="text-[#ffb3c1]/80">
                            ({item.mlSize} ML Bottled Mix)
                          </span>
                        ) : (
                          <span className="text-emerald-400">
                            (Refill / Customer's Own Bottle)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Qty and total */}
                  <div className="text-right">
                    <div className="font-mono font-bold text-sm text-[#fff0f3]">
                      {formatMoney(item.lineTotal, settings.currencySymbol)}
                    </div>
                    <button
                      onClick={() => onRemoveCartItem(item.id)}
                      className="text-[#7C786F] hover:text-rose-400 mt-1 transition-colors p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Quantity Controls Row */}
                <div className="pt-2 border-t border-[#3a1220] flex items-center justify-between">
                  <div className="flex items-center gap-1.5 bg-[#16070c] border border-[#4a1829] rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateCartItemQty(item.id, -1)}
                      className="p-1 rounded text-[#ffb3c1] hover:text-[#fff0f3] hover:bg-[#3a1220]"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold text-[#fff0f3]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateCartItemQty(item.id, 1)}
                      className="p-1 rounded text-[#ffb3c1] hover:text-[#fff0f3] hover:bg-[#3a1220]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <span className="text-[10px] font-mono text-[#ff8fa3]">
                    Unit: {formatMoney(item.unitPriceTotal, settings.currencySymbol)}
                  </span>
                </div>

              </div>
            ))
          )}
        </div>

        {/* Ticket Calculations & Checkout Footer */}
        <div className="p-4 bg-[#19080e] border-t border-[#3a1220] space-y-3 shrink-0">
          
          {/* Quick Discount Input */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#ffb3c1]/80 font-mono shrink-0">Discount ({settings.currencySymbol}):</span>
            <input
              type="number"
              min="0"
              value={discountAmount || ''}
              onChange={(e) => onChangeDiscountAmount(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff758f] text-xs font-mono text-[#fff0f3] rounded-lg px-2.5 py-1.5 outline-none transition-colors"
            />
          </div>

          {/* Breakdown numbers */}
          <div className="space-y-1 text-xs text-[#ffb3c1]/75 font-mono">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-[#fff0f3] font-medium">{formatMoney(financials.subtotal, settings.currencySymbol)}</span>
            </div>

            {financials.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400 font-semibold">
                <span>Discount</span>
                <span>-{formatMoney(financials.discountAmount, settings.currencySymbol)}</span>
              </div>
            )}

            {settings.taxEnabled && (
              <div className="flex justify-between">
                <span>{settings.taxName} ({settings.taxRatePercent}%)</span>
                <span className="text-[#fff0f3]">{formatMoney(financials.taxAmount, settings.currencySymbol)}</span>
              </div>
            )}

            <div className="pt-2 border-t border-[#3a1220] flex justify-between items-baseline">
              <span className="font-serif text-sm font-bold text-[#fff0f3]">Grand Total</span>
              <span className="font-mono text-2xl font-bold text-[#ffb3c1]">
                {formatMoney(financials.grandTotal, settings.currencySymbol)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClearCart}
              disabled={cart.length === 0}
              className="px-3.5 py-3 rounded-xl bg-[#240c14] hover:bg-[#3b111f] border border-[#4a1829] text-xs text-[#ffccd5] transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={onOpenPaymentModal}
              disabled={cart.length === 0}
              className="flex-1 py-3.5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs tracking-wider transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>PAY &amp; ISSUE 80MM RECEIPT</span>
            </button>
          </div>
        </div>

      </div>

      {/* POPUP: ML Size & Bottle Selection Modal for clicked fragrance */}
      {activeFragrance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#1d0b11] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-sm border border-[#c9184a]/45">
            
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#ffccd5] font-bold">
                  Decanting &amp; Bottle Configurator
                </span>
                <h3 className="font-serif text-xl font-bold text-white mt-0.5">
                  {activeFragrance.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveFragrance(null)}
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body with Custom Scroll */}
            <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto custom-scroll flex-1 min-h-0">
              
              {/* Fragrance & Liquid rate snapshot */}
              <div className="bg-[#16070c] border border-[#3a1220] p-3 rounded-xl grid grid-cols-3 gap-2 items-center">
                <div>
                  <span className="text-[#ff8fa3] block text-[10px]">Oil Rate / ML:</span>
                  <span className="font-mono text-sm sm:text-base font-bold text-[#ffccd5]">
                    {formatMoney(activeFragrance.pricePerMl, settings.currencySymbol)}
                  </span>
                </div>
                <div className="text-center border-x border-[#3a1220] px-2">
                  <span className="text-[#ff8fa3] block text-[10px]">Base Liquid / ML:</span>
                  <span className="font-mono text-sm sm:text-base font-bold text-emerald-300">
                    {formatMoney(liquidPricePerMl, settings.currencySymbol)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[#ff8fa3] block text-[10px]">Oil / Tank Stock:</span>
                  <span className="font-mono font-bold text-[#fff0f3] block">{activeFragrance.stockMl} ML</span>
                  <span className="font-mono text-[10px] text-[#ffb3c1]/80">{liquidStock.stockMl} ML tank</span>
                </div>
              </div>

              {/* 1. Select ML Size */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase text-[#ff758f] font-semibold flex items-center gap-1">
                  <Droplet className="w-3.5 h-3.5 text-[#ff8fa3]" /> 1. Select Fragrance Quantity (ML)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {mlSizes.filter((s) => s.isActive).map((size) => {
                    const isSelected = chosenMl === size.ml;
                    const sizeRatios = resolveMixRatios(size.ml, mixFormulas);
                    const oilPortion = roundMoney(sizeRatios.oilMl * activeFragrance.pricePerMl);
                    const liquidPortion = roundMoney(sizeRatios.liquidMl * liquidPricePerMl);
                    const fragrancePortionPrice = roundMoney(oilPortion + liquidPortion);

                    return (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => {
                          setChosenMl(size.ml);
                          // Auto match bottle for this size if available
                          const comp = bottles.filter((b) => b.isActive && b.sizeMl === size.ml);
                          if (comp.length > 0) setChosenBottleId(comp[0].id);
                        }}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#ff8fa3]/20 border-[#ff8fa3] text-[#fff0f3] shadow-sm'
                            : 'bg-[#1d0b11] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
                        }`}
                      >
                        <div className="font-mono text-sm font-bold">{size.label}</div>
                        <div className="text-[10px] text-[#ffb3c1] font-mono mt-0.5 font-semibold">
                          {formatMoney(fragrancePortionPrice, settings.currencySymbol)}
                        </div>
                        <div className="text-[9px] text-[#ff8fa3]/75 font-mono mt-0.5">
                          {sizeRatios.oilMl}+{sizeRatios.liquidMl}ml
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Bottle Option: With Bottle vs Without Bottle */}
              <div className="space-y-2">
                <label className="text-[11px] font-mono uppercase text-[#ff758f] font-semibold flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-[#ff8fa3]" /> 2. Bottle Selection
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWithBottle(true)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      withBottle
                        ? 'bg-[#ff8fa3]/20 border-[#ff8fa3] text-[#fff0f3]'
                        : 'bg-[#1d0b11] border-[#4a1829] text-[#ff8fa3] hover:bg-[#2b1019]'
                    }`}
                  >
                    <div className="font-semibold text-xs flex items-center justify-between">
                      <span>With Bottle</span>
                      {withBottle && <Check className="w-3.5 h-3.5 text-[#ff8fa3]" />}
                    </div>
                    <div className="text-[10px] text-[#ffb3c1] mt-0.5">
                      Provide new bottle from stock
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWithBottle(false)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      !withBottle
                        ? 'bg-[#ff8fa3]/20 border-[#ff8fa3] text-[#fff0f3]'
                        : 'bg-[#1d0b11] border-[#4a1829] text-[#ff8fa3] hover:bg-[#2b1019]'
                    }`}
                  >
                    <div className="font-semibold text-xs flex items-center justify-between">
                      <span>Without Bottle</span>
                      {!withBottle && <Check className="w-3.5 h-3.5 text-[#ff8fa3]" />}
                    </div>
                    <div className="text-[10px] text-[#ffb3c1] mt-0.5">
                      Refill / Customer's own bottle (Rs. 0)
                    </div>
                  </button>
                </div>

                {/* If with bottle, select which bottle */}
                {withBottle && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] text-[#ff8fa3] uppercase font-mono block">
                      Choose {chosenMl} ML Bottle Style:
                    </span>
                    {compatibleBottles.length === 0 ? (
                      <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/40 text-[#ffccd5] text-xs">
                        No bottles configured for {chosenMl} ML. Sale will proceed without bottle charge.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {compatibleBottles.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setChosenBottleId(b.id)}
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                              (selectedBottle?.id === b.id)
                                ? 'bg-[#2b1019] border-[#ff8fa3] text-[#fff0f3]'
                                : 'bg-[#1d0b11] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
                            }`}
                          >
                            <div>
                              <div className="font-medium text-xs text-[#fff0f3]">{b.name}</div>
                              <div className="text-[10px] text-[#ff8fa3] font-mono">
                                In Stock: {b.stockPieces} pieces
                              </div>
                            </div>
                            <div className="font-mono text-xs font-bold text-[#ffccd5]">
                              +{formatMoney(b.price, settings.currencySymbol)}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Quantity & Live Oil + Liquid Price & Stock Deduction Preview */}
              {(() => {
                const r = resolveMixRatios(chosenMl, mixFormulas);
                const oilMlLine = roundMoney(r.oilMl * configQty);
                const liquidMlLine = roundMoney(r.liquidMl * configQty);
                const oilCostLine = roundMoney(oilMlLine * activeFragrance.pricePerMl);
                const liquidCostLine = roundMoney(liquidMlLine * liquidPricePerMl);
                const bottleCostLine = roundMoney((withBottle && selectedBottle ? selectedBottle.price : 0) * configQty);
                const totalConfigured = roundMoney(oilCostLine + liquidCostLine + bottleCostLine);

                return (
                  <div className="p-3 rounded-xl bg-[#16070c] border border-[#4a1829] space-y-1.5 text-[11px] font-mono">
                    <div className="flex items-center justify-between text-[#ff8fa3] pb-1 border-b border-[#3a1220]">
                      <span>Mix &amp; Total ({chosenMl} ML × {configQty})</span>
                      <span className="text-[10px] text-emerald-300">Inventory Minus Preview</span>
                    </div>
                    <div className="flex items-center justify-between text-[#ffccd5]">
                      <span>Fragrance Oil (-{oilMlLine} ML × {formatMoney(activeFragrance.pricePerMl, settings.currencySymbol)})</span>
                      <span className="font-bold text-[#fff0f3]">{formatMoney(oilCostLine, settings.currencySymbol)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#ffb3c1]">
                      <span>Base Liquid (-{liquidMlLine} ML × {formatMoney(liquidPricePerMl, settings.currencySymbol)})</span>
                      <span className="font-bold text-[#fff0f3]">{formatMoney(liquidCostLine, settings.currencySymbol)}</span>
                    </div>
                    {withBottle && selectedBottle ? (
                      <div className="flex items-center justify-between text-[#ff8fa3]">
                        <span>Bottle (-{configQty} pc · {selectedBottle.name})</span>
                        <span className="font-bold text-[#fff0f3]">{formatMoney(bottleCostLine, settings.currencySymbol)}</span>
                      </div>
                    ) : !withBottle ? (
                      <div className="flex items-center justify-between text-emerald-300/90">
                        <span>Bottle (Customer&apos;s Own Bottle)</span>
                        <span className="font-bold">{formatMoney(0, settings.currencySymbol)}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#3a1220] text-xs font-bold text-[#ffb3c1]">
                      <span>Combined Total</span>
                      <span className="text-sm text-[#fff0f3]">{formatMoney(totalConfigured, settings.currencySymbol)}</span>
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between pt-2 border-t border-[#3a1220]">
                <span className="font-mono uppercase text-[#ff8fa3]">Quantity:</span>
                <div className="flex items-center gap-2 bg-[#16070c] border border-[#4a1829] rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setConfigQty(Math.max(1, configQty - 1))}
                    className="p-1 rounded text-[#ffb3c1] hover:text-[#fff0f3] hover:bg-[#3a1220]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono font-bold text-sm text-[#fff0f3]">
                    {configQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfigQty(configQty + 1)}
                    className="p-1 rounded text-[#ffb3c1] hover:text-[#fff0f3] hover:bg-[#3a1220]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

            </div>

            {/* Modal Footer with Calculated Total */}
            <div className="p-4 bg-[#19080e] border-t border-[#3a1220] flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] uppercase font-mono text-[#ff8fa3]/80 block">
                  Combined Price (Oil + Liquid{withBottle && selectedBottle ? ' + Bottle' : ''})
                </span>
                <span className="font-mono text-xl font-bold text-[#ffb3c1]">
                  {formatMoney(
                    (() => {
                      const r = resolveMixRatios(chosenMl, mixFormulas);
                      const oilPart = roundMoney(r.oilMl * activeFragrance.pricePerMl);
                      const liqPart = roundMoney(r.liquidMl * liquidPricePerMl);
                      const btlPart = withBottle && selectedBottle ? selectedBottle.price : 0;
                      return roundMoney(oilPart + liqPart + btlPart) * configQty;
                    })(),
                    settings.currencySymbol
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveFragrance(null)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-xs text-[#ffccd5] flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddToCart}
                  className="px-5 py-2.5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Add to Cart</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
