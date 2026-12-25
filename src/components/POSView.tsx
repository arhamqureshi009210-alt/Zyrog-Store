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
  X,
  CreditCard,
  ScanBarcode,
  Barcode,
  ChevronDown,
  RotateCcw,
  ArrowUpDown,
  FlaskConical,
  Layers,
} from 'lucide-react';
import {
  Fragrance,
  Bottle,
  MlSize,
  Customer,
  CartLineItem,
  BusinessSettings,
  LiquidStockState,
  MlMixFormula,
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

type StockFilter = 'all' | 'in' | 'low' | 'out';
type SortOption = 'featured' | 'name' | 'price-asc' | 'stock-desc';
type CatalogMode = 'fragrances' | 'bottles';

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
  // Catalog Filters & Modes
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('fragrances');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedBottleSize, setSelectedBottleSize] = useState<string>('All');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Active item being configured for Cart
  const [activeFragrance, setActiveFragrance] = useState<Fragrance | null>(null);
  const [chosenMl, setChosenMl] = useState<number>(50);
  const [withBottle, setWithBottle] = useState<boolean>(true);
  const [chosenBottleId, setChosenBottleId] = useState<string>('');
  const [configQty, setConfigQty] = useState<number>(1);

  // Customer dropdown & search
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const customerDropdownRef = useRef<HTMLDivElement | null>(null);

  // Mobile pane toggle
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');

  // Barcode scanner feedback
  const [manualBarcodeInput, setManualBarcodeInput] = useState('');
  const [scanBannerMessage, setScanBannerMessage] = useState<string | null>(null);

  // Close customer dropdown on outside click
  useEffect(() => {
    if (!showCustomerDropdown) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(e.target as Node)
      ) {
        setShowCustomerDropdown(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showCustomerDropdown]);

  // Active fragrances & stock summary counts
  const activeFragrances = useMemo(
    () => fragrances.filter((f) => f.isActive),
    [fragrances]
  );

  const stockCounts = useMemo(() => {
    let inCount = 0;
    let lowCount = 0;
    let outCount = 0;
    for (const f of activeFragrances) {
      if (f.stockMl <= 0) outCount += 1;
      else if (f.stockMl <= f.minStockAlertMl) lowCount += 1;
      else inCount += 1;
    }
    return {
      all: activeFragrances.length,
      in: inCount,
      low: lowCount,
      out: outCount,
    };
  }, [activeFragrances]);

  // Available fragrance categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    activeFragrances.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return ['All', ...Array.from(set)];
  }, [activeFragrances]);

  // Filtered & sorted fragrances
  const filteredFragrances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeFragrances.filter((f) => {
      if (selectedCategory !== 'All' && f.category !== selectedCategory) return false;
      if (stockFilter === 'in' && f.stockMl <= f.minStockAlertMl) return false;
      if (stockFilter === 'low' && (f.stockMl <= 0 || f.stockMl > f.minStockAlertMl)) return false;
      if (stockFilter === 'out' && f.stockMl > 0) return false;
      if (q) {
        const matchName = f.name.toLowerCase().includes(q);
        const matchCat = f.category.toLowerCase().includes(q);
        const matchSku = f.sku ? f.sku.toLowerCase().includes(q) : false;
        const matchDesc = f.description ? f.description.toLowerCase().includes(q) : false;
        if (!matchName && !matchCat && !matchSku && !matchDesc) return false;
      }
      return true;
    });

    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.pricePerMl - b.pricePerMl);
    if (sortBy === 'stock-desc') return [...list].sort((a, b) => b.stockMl - a.stockMl);
    return list;
  }, [activeFragrances, selectedCategory, stockFilter, searchQuery, sortBy]);

  // Group fragrances by category for clean categorized browsing
  const groupedFragrances = useMemo(() => {
    const map = new Map<string, Fragrance[]>();
    for (const f of filteredFragrances) {
      const cat = f.category || 'Uncategorized';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(f);
    }
    return Array.from(map.entries());
  }, [filteredFragrances]);

  // Active bottles & size filters
  const activeBottles = useMemo(() => bottles.filter((b) => b.isActive), [bottles]);
  const bottleSizes = useMemo(() => {
    const sizes = Array.from(new Set(activeBottles.map((b) => b.sizeMl))).sort((a, b) => a - b);
    return ['All', ...sizes.map((s) => `${s}`)];
  }, [activeBottles]);

  const filteredBottles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeBottles.filter((b) => {
      if (selectedBottleSize !== 'All' && String(b.sizeMl) !== selectedBottleSize) return false;
      if (stockFilter === 'in' && b.stockPieces <= b.minStockAlertPieces) return false;
      if (
        stockFilter === 'low' &&
        (b.stockPieces <= 0 || b.stockPieces > b.minStockAlertPieces)
      )
        return false;
      if (stockFilter === 'out' && b.stockPieces > 0) return false;
      if (q) {
        const matchName = b.name.toLowerCase().includes(q);
        const matchSku = b.sku ? b.sku.toLowerCase().includes(q) : false;
        const matchSize = `${b.sizeMl}ml`.includes(q);
        if (!matchName && !matchSku && !matchSize) return false;
      }
      return true;
    });
  }, [activeBottles, selectedBottleSize, stockFilter, searchQuery]);

  // Filtered customers for dropdown search
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  // When a fragrance card is clicked to configure
  const handleSelectFragranceToConfigure = (fragrance: Fragrance) => {
    playClickTone();
    setActiveFragrance(fragrance);

    const activeSizes = mlSizes.filter((s) => s.isActive);
    const defaultSize = activeSizes.find((s) => s.ml === 50) || activeSizes[0];
    const initialMl = defaultSize ? defaultSize.ml : 50;
    setChosenMl(initialMl);

    const compatible = bottles.filter((b) => b.isActive && b.sizeMl === initialMl);
    setChosenBottleId(compatible.length > 0 ? compatible[0].id : '');
    setWithBottle(true);
    setConfigQty(1);
  };

  // Direct standalone bottle add from Bottles tab
  const handleAddStandaloneBottle = (bottle: Bottle) => {
    if (bottle.stockPieces <= 0) {
      toastService.error('Bottle Out of Stock', `${bottle.name} has no available stock.`);
      return;
    }

    const bottleFragrance: Fragrance = {
      id: `bottle-${bottle.id}`,
      name: bottle.name,
      category: 'Flacon & Bottle',
      description: bottle.description || `Flacon (${bottle.sizeMl} ML)`,
      costPerMl: 0,
      pricePerMl: 0,
      stockMl: 999999,
      minStockAlertMl: 0,
      isActive: true,
      sku: bottle.sku || bottle.id,
    };

    const lineItem = buildCartLineItem(
      bottleFragrance,
      bottle.sizeMl,
      true,
      bottle,
      1,
      0,
      { mixFormulas, liquidStock }
    );

    playBeepScan();
    onAddToCart(lineItem);
    toastService.success('Bottle Added', `Added ${bottle.name} to order ticket.`);
  };

  // Compatible bottles for current ML
  const compatibleBottles = useMemo(
    () => bottles.filter((b) => b.isActive && b.sizeMl === chosenMl),
    [bottles, chosenMl]
  );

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

    if (withBottle && selectedBottle) {
      if (selectedBottle.stockPieces < configQty) {
        toastService.warning(
          'Insufficient Bottle Stock',
          `Only ${selectedBottle.stockPieces} pieces remaining of ${selectedBottle.name}.`
        );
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

  // Barcode / SKU processing and auto-add to cart
  const handleProcessBarcode = useCallback(
    (rawCode: string) => {
      const cleanCode = rawCode.trim().replace(/^['"]|['"]$/g, '');
      if (!cleanCode) return;

      let targetSkuOrId = cleanCode;
      let parsedMl: number | null = null;
      const mlMatch = cleanCode.match(/^(.*?)[\-_/: ](15|30|50|100)\s*(?:ml)?$/i);
      if (mlMatch) {
        const potentialPrefix = mlMatch[1].trim();
        const potentialMl = parseInt(mlMatch[2], 10);
        const prefixFragrance = fragrances.find(
          (f) =>
            f.isActive &&
            (f.sku?.toLowerCase() === potentialPrefix.toLowerCase() ||
              f.id.toLowerCase() === potentialPrefix.toLowerCase() ||
              f.sku?.replace(/[-_\s]/g, '').toLowerCase() ===
                potentialPrefix.replace(/[-_\s]/g, '').toLowerCase() ||
              f.id.replace(/[-_\s]/g, '').toLowerCase() ===
                potentialPrefix.replace(/[-_\s]/g, '').toLowerCase())
        );
        if (prefixFragrance) {
          targetSkuOrId = potentialPrefix;
          parsedMl = potentialMl;
        }
      }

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

        const activeSizes = mlSizes.filter((s) => s.isActive);
        let chosenSizeMl = parsedMl;
        if (!chosenSizeMl || !activeSizes.some((s) => s.ml === chosenSizeMl)) {
          const default50 = activeSizes.find((s) => s.ml === 50);
          chosenSizeMl = default50 ? 50 : activeSizes[0]?.ml || 50;
        }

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

        const compatibleBottle =
          bottles.find((b) => b.isActive && b.sizeMl === chosenSizeMl && b.stockPieces > 0) || null;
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
          `Added ${matchedFragrance.name} (${chosenSizeMl} ML${
            withBottleOpt && compatibleBottle ? ` + ${compatibleBottle.name}` : ''
          }) to cart.`
        );
        return;
      }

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

        if (activeFragrance) {
          setChosenBottleId(matchedBottle.id);
          setWithBottle(true);
          setChosenMl(matchedBottle.sizeMl);
          playBeepScan();
          setScanBannerMessage(`Configured ${matchedBottle.name} for ${activeFragrance.name}`);
          setTimeout(() => setScanBannerMessage(null), 3500);
          toastService.success(
            'Bottle Selected',
            `Configured ${matchedBottle.name} for ${activeFragrance.name}.`
          );
          return;
        }

        handleAddStandaloneBottle(matchedBottle);
        setScanBannerMessage(`Scanned ${matchedBottle.name}`);
        setTimeout(() => setScanBannerMessage(null), 3500);
        return;
      }

      toastService.warning(
        'Barcode Not Found',
        `No fragrance or bottle identified with SKU or ID "${cleanCode}".`
      );
    },
    [
      fragrances,
      bottles,
      mlSizes,
      activeFragrance,
      onAddToCart,
      mixFormulas,
      liquidStock,
      cartUsedLiquidMl,
    ]
  );

  // Global Keyboard-Wedge Barcode Scanner Listener
  const barcodeBufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);
  const keyIntervalsRef = useRef<number[]>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();
      const timeSinceLastKey = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      const isDedicatedScanInput =
        target && target.getAttribute('data-barcode-scan-input') === 'true';

      if (e.key === 'Enter') {
        const code = barcodeBufferRef.current.trim();
        const intervals = keyIntervalsRef.current;
        const avgInterval =
          intervals.length > 0
            ? intervals.reduce((a, b) => a + b, 0) / intervals.length
            : 999;

        barcodeBufferRef.current = '';
        keyIntervalsRef.current = [];

        const isScannerBurst = intervals.length >= 2 && avgInterval < 70;

        if (code.length >= 2 && (!isTextInput || isDedicatedScanInput || isScannerBurst)) {
          e.preventDefault();
          e.stopPropagation();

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

      if (e.key.length !== 1) {
        if (timeSinceLastKey > 120) {
          barcodeBufferRef.current = '';
          keyIntervalsRef.current = [];
        }
        return;
      }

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
  const remainingTankAfterCart = Math.max(0, roundMoney(liquidStock.stockMl - cartUsedLiquidMl));

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedBottleSize !== 'All' ||
    stockFilter !== 'all';

  const resetCatalogFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedBottleSize('All');
    setStockFilter('all');
    setSortBy('featured');
  };

  const renderFragranceCard = (f: Fragrance) => {
    const isOut = f.stockMl <= 0;
    const isLowStock = !isOut && f.stockMl <= f.minStockAlertMl;

    return (
      <button
        key={f.id}
        type="button"
        onClick={() => handleSelectFragranceToConfigure(f)}
        className={`group text-left rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
          isOut
            ? 'bg-[#17070c] border-red-900/50 hover:border-red-500/50'
            : 'bg-[#1c0a10] border-[#3a1220] hover:bg-[#240d15] hover:border-[#ff8fa3]/55'
        }`}
      >
        <div className="space-y-1.5">
          {/* Quiet unboxed top metadata row */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
            <span className="text-[#ff8fa3]/90 truncate uppercase tracking-wider">
              {f.sku || f.category}
            </span>
            <span
              className={`font-semibold shrink-0 ${
                isOut
                  ? 'text-[#ff4d6d]'
                  : isLowStock
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {isOut ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
            </span>
          </div>

          <h4 className="font-sans text-sm font-bold text-[#fff0f3] group-hover:text-white leading-snug line-clamp-1">
            {f.name}
          </h4>

          <p className="text-[11px] text-[#ffb3c1]/65 line-clamp-2 min-h-[2rem] leading-relaxed">
            {f.description || `${f.category} concentrated perfume oil`}
          </p>
        </div>

        <div className="pt-2.5 border-t border-[#3a1220] flex items-center justify-between gap-2 w-full">
          <div className="min-w-0">
            <div className="font-mono tabular-nums text-sm font-bold text-[#ffccd5] leading-tight">
              {formatMoney(f.pricePerMl, settings.currencySymbol)}
              <span className="text-[10px] text-[#ffb3c1]/55 font-normal"> / ml</span>
            </div>
            <div className="text-[10px] font-mono tabular-nums text-[#ffb3c1]/65 mt-0.5">
              {f.stockMl} ML left
            </div>
          </div>

          <span
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 ${
              isOut
                ? 'bg-[#2a0e17] text-[#ff8fa3]/80'
                : 'bg-[#a4133c]/35 text-[#fff0f3] group-hover:bg-[#a4133c]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Select</span>
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0 bg-[#120509] text-[#fff0f3]">
      {/* Mobile / Tablet Pane Switcher (<lg) */}
      <div className="lg:hidden shrink-0 px-3 py-2 bg-[#16070c] border-b border-[#3a1220] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#100408] border border-[#3a1220] flex-1">
          <button
            type="button"
            onClick={() => setMobilePane('catalog')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mobilePane === 'catalog'
                ? 'bg-[#a4133c] text-[#fff0f3]'
                : 'text-[#ffb3c1] hover:text-white'
            }`}
          >
            <Droplet className="w-3.5 h-3.5" />
            <span>Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('cart')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mobilePane === 'cart'
                ? 'bg-[#a4133c] text-[#fff0f3]'
                : 'text-[#ffb3c1] hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Ticket ({totalCartUnits})</span>
          </button>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={onOpenPaymentModal}
            className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono tabular-nums font-bold whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{formatMoney(financials.grandTotal, settings.currencySymbol)}</span>
          </button>
        )}
      </div>

      {/* LEFT WORKSPACE: Categorized Register Catalog */}
      <section
        aria-label="POS Product Catalog"
        className={`${
          mobilePane === 'catalog' ? 'flex' : 'hidden'
        } lg:flex flex-1 flex-col min-w-0 min-h-0 lg:border-r border-[#3a1220] overflow-hidden`}
      >
        {/* Categorized Toolbar */}
        <div className="bg-[#16070c] border-b border-[#3a1220] px-4 py-3 space-y-2.5 shrink-0">
          {/* Row 1: Catalog Type Switcher + Search + Barcode Scanner + Tank Readout */}
          <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
            {/* Mode Switcher: Fragrances vs Standalone Bottles */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[#100408] border border-[#3a1220] shrink-0 self-start xl:self-auto">
              <button
                type="button"
                onClick={() => setCatalogMode('fragrances')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  catalogMode === 'fragrances'
                    ? 'bg-[#a4133c] text-[#fff0f3]'
                    : 'text-[#e0a8b4] hover:text-white'
                }`}
              >
                <Droplet className="w-3.5 h-3.5" />
                <span>Fragrances ({activeFragrances.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setCatalogMode('bottles')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  catalogMode === 'bottles'
                    ? 'bg-[#a4133c] text-[#fff0f3]'
                    : 'text-[#e0a8b4] hover:text-white'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Bottles ({activeBottles.length})</span>
              </button>
            </div>

            {/* Search & Scanner Inputs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#ff8fa3]/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    catalogMode === 'fragrances'
                      ? 'Search fragrance name, category, or SKU...'
                      : 'Search bottle name, size, or SKU...'
                  }
                  className="w-full h-9 bg-[#100408] border border-[#3a1220] focus:border-[#ff8fa3] text-xs text-[#fff0f3] rounded-xl pl-9 pr-8 outline-none placeholder:text-[#ffb3c1]/40"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#ffb3c1]/70 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative sm:w-56 shrink-0">
                <ScanBarcode className="w-4 h-4 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  placeholder="Scan barcode / SKU"
                  className="w-full h-9 bg-[#100408] border border-[#3a1220] focus:border-[#ff8fa3] text-xs font-mono text-[#fff0f3] rounded-xl pl-9 pr-14 outline-none placeholder:text-[#ffb3c1]/40"
                />
                {manualBarcodeInput ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleProcessBarcode(manualBarcodeInput);
                      setManualBarcodeInput('');
                    }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 text-[10px] font-mono font-bold bg-[#c9184a] hover:bg-[#ff4d6d] text-white px-2 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Barcode className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                ) : (
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-mono text-[#ffb3c1]/45 pointer-events-none">
                    Enter ↵
                  </span>
                )}
              </div>
            </div>

            {/* Quiet Base Liquid Tank Readout */}
            <div className="hidden 2xl:flex items-center gap-2 px-3 h-9 rounded-xl bg-[#100408] border border-[#3a1220] text-xs font-mono tabular-nums text-[#e0a8b4] shrink-0">
              <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
              <span>Base Tank:</span>
              <span className="text-[#fff0f3] font-semibold">
                {remainingTankAfterCart.toLocaleString()} ML
              </span>
            </div>
          </div>

          {/* Scan Confirmation Banner */}
          {scanBannerMessage && (
            <div className="bg-emerald-950/60 border border-emerald-500/35 text-emerald-200 px-3 py-1.5 rounded-xl text-xs font-mono flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="font-semibold">{scanBannerMessage}</span>
              </span>
              <span className="text-[10px] text-emerald-300 font-semibold">Added to Ticket</span>
            </div>
          )}

          {/* Row 2: Category Tabs + Stock Filter + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2c0d18]">
            {/* Category Strip */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              {catalogMode === 'fragrances'
                ? categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                          active
                            ? 'bg-[#2e0e18] text-[#fff0f3] border border-[#ff8fa3]/45 font-semibold'
                            : 'text-[#e0a8b4]/85 hover:text-white hover:bg-[#220a12] border border-transparent'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })
                : bottleSizes.map((sz) => {
                    const active = selectedBottleSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedBottleSize(sz)}
                        className={`h-8 px-3 rounded-lg text-xs font-mono whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                          active
                            ? 'bg-[#2e0e18] text-[#fff0f3] border border-[#ff8fa3]/45 font-semibold'
                            : 'text-[#e0a8b4]/85 hover:text-white hover:bg-[#220a12] border border-transparent'
                        }`}
                      >
                        {sz === 'All' ? 'All Sizes' : `${sz} ML`}
                      </button>
                    );
                  })}
            </div>

            {/* Stock Segmented Filter + Sort */}
            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#100408] border border-[#3a1220] text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'Ready' },
                    { id: 'low', label: 'Low' },
                    { id: 'out', label: 'Out' },
                  ] as Array<{ id: StockFilter; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStockFilter(opt.id)}
                    className={`h-7 px-2.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      stockFilter === opt.id
                        ? 'bg-[#2e0e18] text-[#fff0f3] font-semibold'
                        : 'text-[#e0a8b4]/75 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {catalogMode === 'fragrances' && (
                <div className="relative flex items-center">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#ff8fa3]/80 absolute left-2.5 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort fragrances"
                    className="h-8 pl-8 pr-3 rounded-lg bg-[#100408] border border-[#3a1220] text-xs text-[#fff0f3] outline-none focus:border-[#ff8fa3] cursor-pointer"
                  >
                    <option value="featured">Default</option>
                    <option value="name">Name (A–Z)</option>
                    <option value="price-asc">Price (Low–High)</option>
                    <option value="stock-desc">Stock (High–Low)</option>
                  </select>
                </div>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetCatalogFilters}
                  className="h-8 px-2.5 rounded-lg text-xs text-[#ff8fa3] hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Catalog Body */}
        <div className="flex-1 overflow-y-auto p-4 custom-scroll min-h-0 space-y-6">
          {/* Quiet Live Summary Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#ffb3c1]/75 font-mono tabular-nums pb-2 border-b border-[#2c0d18]">
            {catalogMode === 'fragrances' ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[#fff0f3] font-semibold">
                  {filteredFragrances.length} shown
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400">{stockCounts.in} in stock</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">{stockCounts.low} low</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#ff4d6d]">{stockCounts.out} out</span>
              </div>
            ) : (
              <span className="text-[#fff0f3] font-semibold">
                {filteredBottles.length} standalone bottles
              </span>
            )}
            <span className="2xl:hidden inline-flex items-center gap-1.5 text-[#e0a8b4]">
              <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tank: {remainingTankAfterCart.toLocaleString()} ML</span>
            </span>
          </div>

          {catalogMode === 'fragrances' ? (
            filteredFragrances.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#4a1829] bg-[#16070c] py-14 px-6 text-center space-y-3">
                <p className="font-sans text-base font-semibold text-[#fff0f3]">
                  No fragrances match these filters.
                </p>
                <p className="text-xs text-[#ffb3c1]/70">
                  Clear the search or switch category/stock filters to see all scents.
                </p>
                <button
                  type="button"
                  onClick={resetCatalogFilters}
                  className="px-4 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Filters</span>
                </button>
              </div>
            ) : selectedCategory === 'All' && !searchQuery.trim() && groupedFragrances.length > 1 ? (
              <div className="space-y-7">
                {groupedFragrances.map(([category, items]) => (
                  <div key={category} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#2c0d18]">
                      <div className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-[#ff8fa3]" />
                        <h3 className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#ffccd5]">
                          {category}
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#ffb3c1]/60">
                        {items.length} {items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                      {items.map(renderFragranceCard)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredFragrances.map(renderFragranceCard)}
              </div>
            )
          ) : filteredBottles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#4a1829] bg-[#16070c] py-14 px-6 text-center space-y-3">
              <p className="font-sans text-base font-semibold text-[#fff0f3]">
                No standalone bottles match these filters.
              </p>
              <button
                type="button"
                onClick={resetCatalogFilters}
                className="px-4 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredBottles.map((b) => {
                const isOut = b.stockPieces <= 0;
                const isLow = !isOut && b.stockPieces <= b.minStockAlertPieces;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleAddStandaloneBottle(b)}
                    className={`group text-left rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                      isOut
                        ? 'bg-[#17070c] border-red-900/50 hover:border-red-500/50'
                        : 'bg-[#1c0a10] border-[#3a1220] hover:bg-[#240d15] hover:border-[#ff8fa3]/55'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="text-[#ff8fa3]/90">{b.sizeMl} ML Flacon</span>
                        <span
                          className={`font-semibold ${
                            isOut
                              ? 'text-[#ff4d6d]'
                              : isLow
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </div>
                      <h4 className="font-sans text-sm font-bold text-[#fff0f3] line-clamp-1">
                        {b.name}
                      </h4>
                      <p className="text-[11px] text-[#ffb3c1]/65 line-clamp-2 min-h-[2rem]">
                        {b.description || `Empty ${b.sizeMl} ML glass bottle`}
                      </p>
                    </div>
                    <div className="pt-2.5 border-t border-[#3a1220] flex items-center justify-between gap-2 w-full">
                      <div>
                        <div className="font-mono tabular-nums text-sm font-bold text-[#ffccd5]">
                          {formatMoney(b.price, settings.currencySymbol)}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-[#ffb3c1]/65 mt-0.5">
                          {b.stockPieces} pcs left
                        </div>
                      </div>
                      <span className="px-2.5 py-1.5 rounded-lg bg-[#a4133c]/35 group-hover:bg-[#a4133c] text-[#fff0f3] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors">
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT WORKSPACE: 3-Zone Order Ticket */}
      <aside
        aria-label="Order Ticket"
        className={`${
          mobilePane === 'cart' ? 'flex flex-1' : 'hidden'
        } lg:flex lg:w-[400px] xl:w-[440px] bg-[#16070c] flex-col min-h-0 lg:h-full shrink-0 overflow-hidden lg:border-l border-[#3a1220]`}
      >
        {/* Zone 1: Ticket Header & Customer Selector */}
        <div className="p-3.5 border-b border-[#3a1220] bg-[#19080e] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#ff8fa3]" />
              <h2 className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#fff0f3]">
                Order Ticket
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#ffb3c1]/70">
                · {totalCartUnits} {totalCartUnits === 1 ? 'unit' : 'units'}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenNewCustomerModal}
              className="text-xs text-[#ffb3c1] hover:text-white inline-flex items-center gap-1 font-medium cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Customer</span>
            </button>
          </div>

          <div className="relative" ref={customerDropdownRef}>
            <button
              type="button"
              onClick={() => setShowCustomerDropdown((v) => !v)}
              className="w-full h-10 bg-[#100408] border border-[#3a1220] hover:border-[#ff8fa3]/60 rounded-xl px-3 text-left text-xs flex items-center justify-between gap-2 text-[#fff0f3] cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <User className="w-3.5 h-3.5 text-[#ff8fa3] shrink-0" />
                {selectedCustomer ? (
                  <span className="truncate flex items-center gap-2">
                    <span className="font-semibold">{selectedCustomer.name}</span>
                    <span className="text-[11px] font-mono text-[#ffccd5]/80">
                      {selectedCustomer.phone}
                    </span>
                    {(selectedCustomer.creditBalance || 0) > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-amber-300 font-bold">
                        Udhar: {formatMoney(selectedCustomer.creditBalance || 0, settings.currencySymbol)}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[#ffb3c1]/70">Walk-in Customer (General)</span>
                )}
              </span>
              <ChevronDown className="w-4 h-4 text-[#ff8fa3]/70 shrink-0" />
            </button>

            {showCustomerDropdown && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#1d0b11] border border-[#4a1829] rounded-xl shadow-2xl p-2 z-40 text-xs space-y-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#ff8fa3]/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Filter by name or phone..."
                    className="w-full h-8 bg-[#100408] border border-[#3a1220] focus:border-[#ff8fa3] rounded-lg pl-8 pr-2.5 text-xs text-[#fff0f3] outline-none placeholder:text-[#ffb3c1]/40"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto custom-scroll space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCustomer(null);
                      setCustomerSearch('');
                      setShowCustomerDropdown(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-[#ffccd5] hover:bg-[#2b1019] flex items-center gap-2 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#ff8fa3]/70" />
                    <span>Walk-in Customer (General)</span>
                  </button>
                  {filteredCustomers.length === 0 ? (
                    <p className="px-3 py-3 text-center text-[#ffb3c1]/55 text-[11px]">
                      No customers match &ldquo;{customerSearch}&rdquo;
                    </p>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCustomer(c);
                          setCustomerSearch('');
                          setShowCustomerDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer ${
                          selectedCustomer?.id === c.id
                            ? 'bg-[#a4133c]/30 text-[#fff0f3]'
                            : 'text-[#ffccd5] hover:bg-[#2b1019]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold flex items-center gap-1.5 truncate">
                            <span className="truncate">{c.name}</span>
                            {(c.creditBalance || 0) > 0 && (
                              <span className="text-[10px] font-mono tabular-nums text-amber-300 shrink-0">
                                Udhar {formatMoney(c.creditBalance || 0, settings.currencySymbol)}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#ff8fa3]/85 font-mono">{c.phone}</div>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#ffb3c1]/70 shrink-0">
                          {typeof c.totalOrdersCount === 'object' && c.totalOrdersCount !== null
                            ? Number((c.totalOrdersCount as any).increment || 0)
                            : (c.totalOrdersCount ?? 0)}{' '}
                          orders
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Zone 2: Cart Line Items */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5 custom-scroll">
          {cart.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6">
              <div className="w-12 h-12 rounded-2xl bg-[#1f0b12] border border-[#3a1220] flex items-center justify-center mb-3">
                <ShoppingBag className="w-5 h-5 text-[#ff8fa3]/75" />
              </div>
              <p className="font-sans text-sm font-semibold text-[#fff0f3]">Ticket is empty</p>
              <p className="text-xs text-[#ffb3c1]/65 mt-1 max-w-[230px] leading-relaxed">
                Select any fragrance or bottle from the catalog, or scan a SKU barcode to add items.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const isBottleOnly = item.fragrance.id.startsWith('bottle-');
              return (
                <div
                  key={item.id}
                  className="bg-[#1c0a10] rounded-xl p-3 text-xs space-y-2 border border-[#3a1220]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8fa3]/90 block truncate">
                        {item.fragrance.category} · {item.mlSize} ML
                      </span>
                      <h4 className="font-sans text-sm font-bold text-[#fff0f3] leading-tight">
                        {item.fragrance.name}
                      </h4>

                      <div className="text-[11px] text-[#ffb3c1]/75 font-mono tabular-nums space-y-0.5 pt-0.5">
                        {!isBottleOnly && (item.oilMlUsed || 0) > 0 ? (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span>
                                Oil {item.oilMlUsed} ML ×{' '}
                                {formatMoney(item.pricePerMlAtSale, settings.currencySymbol)}
                              </span>
                              <span className="text-[#fff0f3]">
                                {formatMoney(item.oilPrice ?? 0, settings.currencySymbol)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span>
                                Liquid {item.liquidMlUsed || 0} ML ×{' '}
                                {formatMoney(
                                  item.liquidPricePerMlAtSale ?? liquidPricePerMl,
                                  settings.currencySymbol
                                )}
                              </span>
                              <span className="text-[#fff0f3]">
                                {formatMoney(item.liquidPrice ?? 0, settings.currencySymbol)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              {item.mlSize} ML Flacon
                            </span>
                            <span className="text-[#fff0f3]">
                              {formatMoney(item.fragrancePrice, settings.currencySymbol)}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          {item.withBottle && item.bottle ? (
                            <>
                              <span className="text-[#ffccd5]/85 truncate">
                                + {item.bottle.name}
                              </span>
                              <span className="text-[#fff0f3] shrink-0">
                                {formatMoney(item.bottlePriceAtSale, settings.currencySymbol)}
                              </span>
                            </>
                          ) : item.withBottle ? (
                            <span className="text-[#ffb3c1]/70">Bottled mix</span>
                          ) : (
                            <span className="text-emerald-400">Refill (own bottle)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="font-mono tabular-nums font-bold text-sm text-[#fff0f3]">
                        {formatMoney(item.lineTotal, settings.currencySymbol)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCartItem(item.id)}
                        aria-label={`Remove ${item.fragrance.name}`}
                        className="text-[#ffb3c1]/55 hover:text-rose-400 transition-colors p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#2c0d18] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-[#100408] border border-[#3a1220] rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateCartItemQty(item.id, -1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center rounded text-[#ffb3c1] hover:text-white hover:bg-[#2b1019] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono tabular-nums font-bold text-[#fff0f3]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateCartItemQty(item.id, 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center rounded text-[#ffb3c1] hover:text-white hover:bg-[#2b1019] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-[11px] font-mono tabular-nums text-[#ffb3c1]/70">
                      Unit: {formatMoney(item.unitPriceTotal, settings.currencySymbol)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Zone 3: Checkout Summary Footer */}
        <div className="p-4 bg-[#19080e] border-t border-[#3a1220] space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="pos-discount-input"
              className="text-xs text-[#ffb3c1]/85 font-mono shrink-0"
            >
              Discount ({settings.currencySymbol})
            </label>
            <input
              id="pos-discount-input"
              type="number"
              min="0"
              value={discountAmount || ''}
              onChange={(e) => onChangeDiscountAmount(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="w-36 h-8 bg-[#100408] border border-[#3a1220] focus:border-[#ff8fa3] text-xs font-mono tabular-nums text-right text-[#fff0f3] rounded-lg px-2.5 outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5 text-xs text-[#ffb3c1]/75 font-mono tabular-nums">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="text-[#fff0f3]">
                {formatMoney(financials.subtotal, settings.currencySymbol)}
              </span>
            </div>

            {financials.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400 font-semibold">
                <span>Discount</span>
                <span>-{formatMoney(financials.discountAmount, settings.currencySymbol)}</span>
              </div>
            )}

            {settings.taxEnabled && (
              <div className="flex justify-between">
                <span>
                  {settings.taxName} ({settings.taxRatePercent}%)
                </span>
                <span className="text-[#fff0f3]">
                  {formatMoney(financials.taxAmount, settings.currencySymbol)}
                </span>
              </div>
            )}

            {cartUsedLiquidMl > 0 && (
              <div className="flex justify-between text-[11px] text-[#ffb3c1]/60">
                <span>Base liquid reserved</span>
                <span>{roundMoney(cartUsedLiquidMl)} ML</span>
              </div>
            )}

            <div className="pt-2.5 border-t border-[#3a1220] flex justify-between items-baseline">
              <span className="font-sans text-sm font-bold text-[#fff0f3]">Grand Total</span>
              <span className="font-mono tabular-nums text-2xl font-bold text-[#fff0f3]">
                {formatMoney(financials.grandTotal, settings.currencySymbol)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClearCart}
              disabled={cart.length === 0}
              className="h-11 px-3.5 rounded-xl bg-[#240b13] hover:bg-[#35111d] border border-[#4a1829] text-xs font-medium text-[#ffccd5] transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={onOpenPaymentModal}
              disabled={cart.length === 0}
              className="flex-1 h-11 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-white font-bold text-xs tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay &amp; Issue 80mm Receipt</span>
            </button>
          </div>
        </div>
      </aside>

      {/* POPUP: 3-Step Decanting & Bottle Configurator Modal */}
      {activeFragrance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#1b0910] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#4a1829] shadow-2xl">
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#3a1220] flex items-center justify-between bg-[#16070c] shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#ff8fa3]">
                  Configure Decant · {activeFragrance.category}
                </p>
                <h3 className="font-serif text-xl font-bold text-white mt-0.5 truncate">
                  {activeFragrance.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveFragrance(null)}
                aria-label="Close configurator"
                className="w-9 h-9 rounded-lg bg-[#240b13] hover:bg-[#35111d] text-[#ffb3c1] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 text-xs overflow-y-auto custom-scroll flex-1 min-h-0">
              {/* Rate Snapshot */}
              <div className="bg-[#120509] border border-[#3a1220] p-3 rounded-xl grid grid-cols-3 gap-2 items-center font-mono tabular-nums">
                <div>
                  <span className="text-[#ffb3c1]/65 block text-[10px]">Oil / ML</span>
                  <span className="text-sm font-bold text-[#ffccd5]">
                    {formatMoney(activeFragrance.pricePerMl, settings.currencySymbol)}
                  </span>
                </div>
                <div className="text-center border-x border-[#3a1220] px-2">
                  <span className="text-[#ffb3c1]/65 block text-[10px]">Base / ML</span>
                  <span className="text-sm font-bold text-emerald-300">
                    {formatMoney(liquidPricePerMl, settings.currencySymbol)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[#ffb3c1]/65 block text-[10px]">Available</span>
                  <span className="font-bold text-[#fff0f3] block">{activeFragrance.stockMl} ML</span>
                  <span className="text-[10px] text-[#ffb3c1]/60">{liquidStock.stockMl} ML tank</span>
                </div>
              </div>

              {/* Step 1: Select ML Size */}
              <div className="space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#ff8fa3] font-semibold">
                  1. Select Volume (ML)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {mlSizes
                    .filter((s) => s.isActive)
                    .map((size) => {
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
                            const comp = bottles.filter((b) => b.isActive && b.sizeMl === size.ml);
                            if (comp.length > 0) setChosenBottleId(comp[0].id);
                          }}
                          className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer font-mono tabular-nums ${
                            isSelected
                              ? 'bg-[#a4133c]/25 border-[#ff8fa3] text-white'
                              : 'bg-[#120509] border-[#3a1220] text-[#ffb3c1] hover:border-[#ff8fa3]/40'
                          }`}
                        >
                          <div className="text-sm font-bold">{size.label}</div>
                          <div className="text-[11px] text-[#ffccd5] mt-0.5 font-semibold">
                            {formatMoney(fragrancePortionPrice, settings.currencySymbol)}
                          </div>
                          <div className="text-[10px] text-[#ffb3c1]/65 mt-0.5">
                            {sizeRatios.oilMl}+{sizeRatios.liquidMl}ml
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Step 2: Vessel / Bottle Selection */}
              <div className="space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#ff8fa3] font-semibold">
                  2. Bottle Option
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWithBottle(true)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      withBottle
                        ? 'bg-[#a4133c]/25 border-[#ff8fa3] text-white'
                        : 'bg-[#120509] border-[#3a1220] text-[#ffb3c1] hover:border-[#ff8fa3]/40'
                    }`}
                  >
                    <div className="font-semibold text-xs flex items-center justify-between">
                      <span>With Bottle</span>
                      {withBottle && <Check className="w-3.5 h-3.5 text-[#ff8fa3]" />}
                    </div>
                    <div className="text-[10px] text-[#ffb3c1]/70 mt-0.5">
                      New flacon from stock
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWithBottle(false)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      !withBottle
                        ? 'bg-[#a4133c]/25 border-[#ff8fa3] text-white'
                        : 'bg-[#120509] border-[#3a1220] text-[#ffb3c1] hover:border-[#ff8fa3]/40'
                    }`}
                  >
                    <div className="font-semibold text-xs flex items-center justify-between">
                      <span>Own Bottle (Refill)</span>
                      {!withBottle && <Check className="w-3.5 h-3.5 text-[#ff8fa3]" />}
                    </div>
                    <div className="text-[10px] text-[#ffb3c1]/70 mt-0.5">
                      No bottle charge (Rs. 0)
                    </div>
                  </button>
                </div>

                {withBottle && (
                  <div className="space-y-1.5 pt-1">
                    {compatibleBottles.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-800/40 text-amber-100 text-xs">
                        No bottles configured for {chosenMl} ML. Proceeding without bottle charge.
                      </div>
                    ) : (
                      compatibleBottles.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setChosenBottleId(b.id)}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                            selectedBottle?.id === b.id
                              ? 'bg-[#2b1019] border-[#ff8fa3] text-white'
                              : 'bg-[#120509] border-[#3a1220] text-[#ffb3c1] hover:border-[#ff8fa3]/40'
                          }`}
                        >
                          <div>
                            <div className="font-medium text-xs text-[#fff0f3]">{b.name}</div>
                            <div className="text-[10px] text-[#ffb3c1]/70 font-mono tabular-nums">
                              {b.stockPieces} pieces in stock
                            </div>
                          </div>
                          <div className="font-mono tabular-nums text-xs font-bold text-[#ffccd5]">
                            +{formatMoney(b.price, settings.currencySymbol)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Step 3: Quantity & Stock Impact */}
              {(() => {
                const r = resolveMixRatios(chosenMl, mixFormulas);
                const oilMlLine = roundMoney(r.oilMl * configQty);
                const liquidMlLine = roundMoney(r.liquidMl * configQty);
                const oilCostLine = roundMoney(oilMlLine * activeFragrance.pricePerMl);
                const liquidCostLine = roundMoney(liquidMlLine * liquidPricePerMl);
                const bottleCostLine = roundMoney(
                  (withBottle && selectedBottle ? selectedBottle.price : 0) * configQty
                );
                const totalConfigured = roundMoney(oilCostLine + liquidCostLine + bottleCostLine);

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#ff8fa3] font-semibold">
                        3. Quantity
                      </span>
                      <div className="flex items-center gap-2 bg-[#120509] border border-[#3a1220] rounded-lg p-1">
                        <button
                          type="button"
                          onClick={() => setConfigQty(Math.max(1, configQty - 1))}
                          aria-label="Decrease quantity"
                          className="w-7 h-7 flex items-center justify-center rounded text-[#ffb3c1] hover:text-white hover:bg-[#2b1019] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono tabular-nums font-bold text-sm text-white">
                          {configQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfigQty(configQty + 1)}
                          aria-label="Increase quantity"
                          className="w-7 h-7 flex items-center justify-center rounded text-[#ffb3c1] hover:text-white hover:bg-[#2b1019] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#120509] border border-[#3a1220] space-y-1.5 text-[11px] font-mono tabular-nums">
                      <div className="flex items-center justify-between text-[#ffb3c1]/80 pb-1.5 border-b border-[#2c0d18]">
                        <span>
                          Mix Breakdown ({chosenMl} ML × {configQty})
                        </span>
                        <span className="text-[10px] text-emerald-400">Stock deduction preview</span>
                      </div>
                      <div className="flex items-center justify-between text-[#ffccd5]">
                        <span>Oil (-{oilMlLine} ML)</span>
                        <span className="text-white">
                          {formatMoney(oilCostLine, settings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#ffb3c1]">
                        <span>Base Liquid (-{liquidMlLine} ML)</span>
                        <span className="text-white">
                          {formatMoney(liquidCostLine, settings.currencySymbol)}
                        </span>
                      </div>
                      {withBottle && selectedBottle ? (
                        <div className="flex items-center justify-between text-[#ffb3c1]">
                          <span>Bottle (-{configQty} pc · {selectedBottle.name})</span>
                          <span className="text-white">
                            {formatMoney(bottleCostLine, settings.currencySymbol)}
                          </span>
                        </div>
                      ) : !withBottle ? (
                        <div className="flex items-center justify-between text-emerald-400">
                          <span>Bottle (Own bottle)</span>
                          <span>{formatMoney(0, settings.currencySymbol)}</span>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between pt-1.5 border-t border-[#2c0d18] text-xs font-bold text-white">
                        <span>Total</span>
                        <span className="text-sm">
                          {formatMoney(totalConfigured, settings.currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-[#16070c] border-t border-[#3a1220] flex items-center justify-between gap-3 shrink-0">
              <div>
                <span className="text-[10px] uppercase font-mono text-[#ffb3c1]/65 block">
                  Line Total
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-white">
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
                  className="h-10 px-4 rounded-xl bg-[#240b13] hover:bg-[#35111d] border border-[#4a1829] text-xs font-medium text-[#ffccd5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddToCart}
                  className="h-10 px-5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Add to Ticket</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
