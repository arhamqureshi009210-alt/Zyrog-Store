import React, { useState, useEffect } from 'react';
import { 
  Droplet, 
  Package, 
  History, 
  Plus, 
  ArrowUpRight, 
  Search,
  CheckCircle2,
  X,
  FlaskConical,
  Trash2,
  Save,
  ShieldCheck,
  Edit3
} from 'lucide-react';
import { 
  Fragrance, 
  Bottle, 
  InventoryMovement, 
  BusinessSettings, 
  InventoryMovementType,
  LiquidStockState,
  MlMixFormula
} from '../types/pos';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS } from '../data/initialData';
import { formatMoney } from '../utils/money';

interface InventoryViewProps {
  fragrances: Fragrance[];
  bottles: Bottle[];
  liquidStock?: LiquidStockState;
  mixFormulas?: MlMixFormula[];
  movements: InventoryMovement[];
  settings: BusinessSettings;
  staffName: string;
  onRecordMovement: (params: {
    itemType: 'fragrance' | 'bottle' | 'liquid';
    itemId: string;
    movementType: InventoryMovementType;
    quantityChange: number;
    performedBy: string;
    notes?: string;
  }) => void;
  onUpdateLiquidSettings?: (
    patch: Partial<Pick<LiquidStockState, 'name' | 'minStockAlertMl' | 'costPerMl' | 'pricePerMl'>>
  ) => Promise<void>;
  onUpdateMixFormulas?: (formulas: MlMixFormula[]) => Promise<void>;
  onUpdateBottle?: (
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
  ) => Promise<void>;
  onOpenNewBottleModal: () => void;
  isAdmin?: boolean;
  pendingReorderTarget?: { itemType: 'fragrance' | 'bottle' | 'liquid'; itemId: string } | null;
  onClearReorderTarget?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  fragrances,
  bottles,
  liquidStock = DEFAULT_LIQUID_STOCK,
  mixFormulas = DEFAULT_ML_MIX_FORMULAS,
  movements,
  settings,
  staffName,
  onRecordMovement,
  onUpdateLiquidSettings,
  onUpdateMixFormulas,
  onUpdateBottle,
  onOpenNewBottleModal,
  isAdmin = false,
  pendingReorderTarget = null,
  onClearReorderTarget,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'fragrances' | 'bottles' | 'liquid' | 'audit'>('fragrances');
  const [searchQuery, setSearchQuery] = useState('');

  // Editable Base Liquid Settings & Mixing Formulas (Admin only)
  const [liqName, setLiqName] = useState(liquidStock.name);
  const [liqMinAlert, setLiqMinAlert] = useState(String(liquidStock.minStockAlertMl));
  const [liqCostPerMl, setLiqCostPerMl] = useState(String(liquidStock.costPerMl ?? 1.5));
  const [liqPricePerMl, setLiqPricePerMl] = useState(String(liquidStock.pricePerMl ?? 5));
  const [savingLiqSettings, setSavingLiqSettings] = useState(false);

  const [editableFormulas, setEditableFormulas] = useState<MlMixFormula[]>(mixFormulas);
  const [newFormulaMl, setNewFormulaMl] = useState('');
  const [newFormulaOil, setNewFormulaOil] = useState('');
  const [newFormulaLiquid, setNewFormulaLiquid] = useState('');
  const [savingFormulas, setSavingFormulas] = useState(false);

  useEffect(() => {
    setLiqName(liquidStock.name);
    setLiqMinAlert(String(liquidStock.minStockAlertMl));
    setLiqCostPerMl(String(liquidStock.costPerMl ?? 1.5));
    setLiqPricePerMl(String(liquidStock.pricePerMl ?? 5));
  }, [liquidStock]);

  useEffect(() => {
    setEditableFormulas(mixFormulas);
  }, [mixFormulas]);

  // Stock Adjustment Modal
  const [adjustItem, setAdjustItem] = useState<{
    itemType: 'fragrance' | 'bottle' | 'liquid';
    item: Fragrance | Bottle | LiquidStockState;
  } | null>(null);
  const [adjType, setAdjType] = useState<InventoryMovementType>('Stock In');
  const [adjQty, setAdjQty] = useState<string>('500');
  const [adjNotes, setAdjNotes] = useState<string>('Supplier batch receipt');

  // Edit Bottle SKU Modal
  const [editingBottle, setEditingBottle] = useState<Bottle | null>(null);
  const [bottleForm, setBottleForm] = useState({
    name: '',
    sizeMl: '50',
    cost: '0',
    price: '0',
    minStockAlertPieces: '10',
    description: '',
    isActive: true,
  });
  const [savingBottle, setSavingBottle] = useState(false);

  const openEditBottle = (b: Bottle) => {
    setEditingBottle(b);
    setBottleForm({
      name: b.name,
      sizeMl: String(b.sizeMl),
      cost: String(b.cost ?? 0),
      price: String(b.price ?? 0),
      minStockAlertPieces: String(b.minStockAlertPieces ?? 10),
      description: b.description || '',
      isActive: b.isActive !== false,
    });
  };

  const handleSaveBottleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBottle || !onUpdateBottle) return;
    setSavingBottle(true);
    try {
      await onUpdateBottle(editingBottle.id, {
        name: bottleForm.name.trim(),
        sizeMl: Math.max(1, Math.round(Number(bottleForm.sizeMl) || editingBottle.sizeMl)),
        cost: Math.max(0, Number(bottleForm.cost) || 0),
        price: Math.max(0, Number(bottleForm.price) || 0),
        minStockAlertPieces: Math.max(0, Math.round(Number(bottleForm.minStockAlertPieces) || 0)),
        description: bottleForm.description.trim(),
        isActive: bottleForm.isActive,
      });
      setEditingBottle(null);
    } finally {
      setSavingBottle(false);
    }
  };

  useEffect(() => {
    if (!pendingReorderTarget) return;

    if (pendingReorderTarget.itemType === 'fragrance') {
      setActiveSubTab('fragrances');
      const targetFrag = fragrances.find((f) => f.id === pendingReorderTarget.itemId);
      if (targetFrag && isAdmin) {
        setAdjustItem({ itemType: 'fragrance', item: targetFrag });
        setAdjType('Stock In');
        const suggested = Math.max(500, Math.ceil((targetFrag.minStockAlertMl * 2) / 100) * 100);
        setAdjQty(String(suggested));
        setAdjNotes('Reorder from Low Stock Alert');
      }
    } else if (pendingReorderTarget.itemType === 'liquid') {
      setActiveSubTab('liquid');
      if (isAdmin) {
        setAdjustItem({ itemType: 'liquid', item: liquidStock });
        setAdjType('Stock In');
        setAdjQty(String(Math.max(2000, Math.ceil((liquidStock.minStockAlertMl * 2) / 500) * 500)));
        setAdjNotes('Base liquid solvent reorder');
      }
    } else {
      setActiveSubTab('bottles');
      const targetBottle = bottles.find((b) => b.id === pendingReorderTarget.itemId);
      if (targetBottle && isAdmin) {
        setAdjustItem({ itemType: 'bottle', item: targetBottle });
        setAdjType('Stock In');
        const suggested = Math.max(25, Math.ceil((targetBottle.minStockAlertPieces * 2) / 5) * 5);
        setAdjQty(String(suggested));
        setAdjNotes('Reorder from Low Stock Alert');
      }
    }

    onClearReorderTarget?.();
  }, [pendingReorderTarget, fragrances, bottles, liquidStock, isAdmin, onClearReorderTarget]);

  const handleConfirmAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;

    const qty = parseFloat(adjQty) || 0;
    if (qty <= 0) return;

    let signedChange = qty;
    if (adjType === 'Adjustment Out' || adjType === 'Damaged') {
      signedChange = -qty;
    }

    onRecordMovement({
      itemType: adjustItem.itemType,
      itemId: adjustItem.item.id,
      movementType: adjType,
      quantityChange: signedChange,
      performedBy: staffName,
      notes: adjNotes,
    });

    setAdjustItem(null);
  };

  const handleSaveLiquidSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateLiquidSettings) return;
    setSavingLiqSettings(true);
    try {
      await onUpdateLiquidSettings({
        name: liqName.trim() || liquidStock.name,
        minStockAlertMl: Math.max(0, Number(liqMinAlert) || 0),
        costPerMl: Math.max(0, Number(liqCostPerMl) || 0),
        pricePerMl: Math.max(0, Number(liqPricePerMl) || 0),
      });
    } finally {
      setSavingLiqSettings(false);
    }
  };

  const handleAddFormula = () => {
    const ml = Math.round(Number(newFormulaMl) || 0);
    const oilMl = Number(newFormulaOil) || 0;
    const liquidMl = Number(newFormulaLiquid) || 0;
    if (ml <= 0 || oilMl + liquidMl <= 0) return;

    const next = [
      ...editableFormulas.filter((f) => Number(f.ml) !== ml),
      { ml, label: `${ml} ML`, oilMl, liquidMl },
    ].sort((a, b) => a.ml - b.ml);
    setEditableFormulas(next);
    setNewFormulaMl('');
    setNewFormulaOil('');
    setNewFormulaLiquid('');
  };

  const handleSaveFormulas = async () => {
    if (!onUpdateMixFormulas) return;
    setSavingFormulas(true);
    try {
      await onUpdateMixFormulas(editableFormulas);
    } finally {
      setSavingFormulas(false);
    }
  };

  const filteredFragrances = fragrances.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredBottles = bottles.filter((b) =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isLiquidLow = liquidStock.stockMl <= liquidStock.minStockAlertMl;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3] custom-scroll min-h-0">
      
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#fff0f3]">
            Inventory &amp; Stock Operations
          </h2>
          <p className="text-xs text-[#ff8fa3] mt-0.5">
            Track Fragrance Concentrates, Base Liquid Solvent &amp; Bottle Mixing Formulas, and Flacons.
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1 bg-[#171720] border border-[#3a1220] p-1 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setActiveSubTab('fragrances')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium cursor-pointer ${
              activeSubTab === 'fragrances'
                ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
                : 'text-[#ffb3c1] hover:text-[#fff0f3]'
            }`}
          >
            <Droplet className="w-3.5 h-3.5" />
            <span>Fragrance Oils ({fragrances.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('liquid')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium cursor-pointer ${
              activeSubTab === 'liquid'
                ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
                : 'text-[#ffb3c1] hover:text-[#fff0f3]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Base Liquid &amp; Ratios</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('bottles')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium cursor-pointer ${
              activeSubTab === 'bottles'
                ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
                : 'text-[#ffb3c1] hover:text-[#fff0f3]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Bottles ({bottles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('audit')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium cursor-pointer ${
              activeSubTab === 'audit'
                ? 'bg-[#ff8fa3] text-[#13060a] font-semibold'
                : 'text-[#ffb3c1] hover:text-[#fff0f3]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Movement Audit Log ({movements.length})</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: Fragrance Oils Stock (ML) */}
      {activeSubTab === 'fragrances' && (
        <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fragrance by name or category..."
                className="w-full bg-[#13060a] border border-[#4a1829] text-xs text-[#fff0f3] rounded-xl pl-9 pr-3 py-2 outline-none"
              />
            </div>
            <div className="text-xs text-[#ff8fa3] font-mono">
              Total Concentrates in Stock: <strong>{fragrances.reduce((s, f) => s + f.stockMl, 0).toLocaleString()} ML</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#232330] text-[#ff8fa3] font-mono text-[11px]">
                  <th className="pb-2.5">Fragrance</th>
                  <th className="pb-2.5">Category</th>
                  {isAdmin && <th className="pb-2.5 text-right">Cost / ML</th>}
                  <th className="pb-2.5 text-right">Selling Price / ML</th>
                  <th className="pb-2.5 text-right">Stock (ML)</th>
                  <th className="pb-2.5 text-right">Min Alert</th>
                  <th className="pb-2.5 text-center">Status</th>
                  {isAdmin && <th className="pb-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F2B]">
                {filteredFragrances.map((f) => {
                  const isLow = f.stockMl <= f.minStockAlertMl;
                  return (
                    <tr key={f.id} className="hover:bg-[#1A1A26]">
                      <td className="py-3">
                        <div className="font-serif font-bold text-sm text-[#fff0f3]">{f.name}</div>
                        <div className="text-[10px] text-[#7A756D] font-mono">{f.sku}</div>
                      </td>
                      <td className="py-3 text-[#ff8fa3]">{f.category}</td>
                      {isAdmin && (
                        <td className="py-3 text-right font-mono text-[#ffb3c1]">
                          {formatMoney(f.costPerMl ?? 0, settings.currencySymbol)}
                        </td>
                      )}
                      <td className="py-3 text-right font-mono font-bold text-[#ffccd5]">
                        {formatMoney(f.pricePerMl, settings.currencySymbol)}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-base text-[#fff0f3]">
                        {f.stockMl} ML
                      </td>
                      <td className="py-3 text-right font-mono text-[#ff8fa3]">
                        {f.minStockAlertMl} ML
                      </td>
                      <td className="py-3 text-center">
                        {isLow ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/40 text-[#ffccd5] border border-amber-800/40">
                            Low Stock
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/40 text-emerald-400 border border-emerald-800/40">
                            Normal
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustItem({ itemType: 'fragrance', item: f });
                              setAdjType('Stock In');
                              setAdjQty('500');
                              setAdjNotes('Supplier batch receipt');
                            }}
                            className="px-3 py-1 rounded-lg bg-[#3a1220] hover:bg-[#4a1829] text-[#ffccd5] font-medium text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#ff8fa3]" />
                            <span>Stock In / Adjust</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Base Liquid Tank & Internal Mix Formulas */}
      {activeSubTab === 'liquid' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Base Liquid Stock Tank */}
          <div className="lg:col-span-5 bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8fa3]">
                  Carrier / Blending Solvent Tank
                </span>
                <h3 className="font-serif text-xl font-bold text-[#fff0f3] mt-0.5">
                  {liquidStock.name}
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                  isLiquidLow
                    ? 'bg-rose-950/50 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {isLiquidLow ? 'Low Tank' : 'Healthy'}
              </span>
            </div>

            <div className="bg-[#13060a] border border-[#4a1829] rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-[#ff8fa3]">Available Base Liquid</div>
                <div className="text-3xl font-mono font-bold text-[#fff0f3] mt-1">
                  {liquidStock.stockMl.toLocaleString()} <span className="text-sm text-[#ff8fa3]">ML</span>
                </div>
                <div className="text-[11px] font-mono text-[#ffb3c1]/70 mt-1">
                  Alert threshold: {liquidStock.minStockAlertMl.toLocaleString()} ML
                </div>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdjustItem({ itemType: 'liquid', item: liquidStock });
                    setAdjType('Stock In');
                    setAdjQty('5000');
                    setAdjNotes('Perfumer base liquid canister refill');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Stock In / Adjust</span>
                </button>
              )}
            </div>

            {isAdmin && onUpdateLiquidSettings && (
              <form onSubmit={handleSaveLiquidSettings} className="space-y-3 pt-2 border-t border-[#232330] text-xs">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#ff8fa3]">
                  Admin Liquid Tank Settings
                </div>
                <div>
                  <label className="text-[#ffb3c1] block mb-1">Display Name</label>
                  <input
                    type="text"
                    value={liqName}
                    onChange={(e) => setLiqName(e.target.value)}
                    className="w-full bg-[#13060a] border border-[#4a1829] rounded-xl px-3 py-2 text-[#fff0f3] outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[#ffb3c1] block mb-1">Min Alert (ML)</label>
                    <input
                      type="number"
                      min="0"
                      value={liqMinAlert}
                      onChange={(e) => setLiqMinAlert(e.target.value)}
                      className="w-full bg-[#13060a] border border-[#4a1829] rounded-xl px-3 py-2 font-mono text-[#fff0f3] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[#ffb3c1] block mb-1">Cost / ML ({settings.currencySymbol})</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={liqCostPerMl}
                      onChange={(e) => setLiqCostPerMl(e.target.value)}
                      className="w-full bg-[#13060a] border border-[#4a1829] rounded-xl px-3 py-2 font-mono text-[#fff0f3] outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[#ffb3c1] block mb-1">POS Price / ML ({settings.currencySymbol})</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={liqPricePerMl}
                      onChange={(e) => setLiqPricePerMl(e.target.value)}
                      className="w-full bg-[#13060a] border border-[#ff8fa3]/50 rounded-xl px-3 py-2 font-mono text-[#ffccd5] font-bold outline-none"
                    />
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#ffb3c1]/85 bg-[#13060a] border border-[#3a1220] rounded-xl px-3 py-2">
                  POS adds <strong>Oil (ML × Fragrance Rate)</strong> + <strong>Liquid (ML × {formatMoney(Number(liqPricePerMl) || 0, settings.currencySymbol)})</strong> automatically on bottled sales.
                </div>
                <button
                  type="submit"
                  disabled={savingLiqSettings}
                  className="px-4 py-2 rounded-xl bg-[#3a1220] hover:bg-[#4a1829] text-[#ffccd5] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingLiqSettings ? 'Saving...' : 'Save Tank Settings'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Oil + Liquid Mixing Formulas per Bottle Size */}
          <div className="lg:col-span-7 bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
                  Bottle Oil vs. Base Liquid Formulas
                </h3>
                <p className="text-xs text-[#ff8fa3] mt-0.5">
                  Automatically splits every bottled sale &amp; web order between Fragrance Oil and Base Liquid.
                </p>
              </div>
              {isAdmin && onUpdateMixFormulas && (
                <button
                  type="button"
                  onClick={handleSaveFormulas}
                  disabled={savingFormulas}
                  className="px-4 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingFormulas ? 'Saving...' : 'Save Formulas'}</span>
                </button>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#19080e] border border-emerald-500/30 flex items-center gap-2 text-[11px] text-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Internal only: oil &amp; liquid proportions are deducted silently from inventory and never printed on customer receipts or online tracking pages.
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232330] text-[#ff8fa3] font-mono text-[11px]">
                    <th className="pb-2">Bottle Size</th>
                    <th className="pb-2">Fragrance Oil (ML)</th>
                    <th className="pb-2">Base Liquid (ML)</th>
                    <th className="pb-2 text-right">Blend Total</th>
                    {isAdmin && <th className="pb-2 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F1F2B]">
                  {editableFormulas.map((formula) => {
                    const totalMix = Math.round((formula.oilMl + formula.liquidMl) * 100) / 100;
                    const oilPct = totalMix > 0 ? Math.round((formula.oilMl / totalMix) * 100) : 0;
                    return (
                      <tr key={formula.ml} className="hover:bg-[#1A1A26]">
                        <td className="py-2.5 font-mono font-bold text-[#fff0f3]">
                          {formula.label}
                        </td>
                        <td className="py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            disabled={!isAdmin}
                            value={formula.oilMl}
                            onChange={(e) => {
                              const nextOil = Math.max(0, Number(e.target.value) || 0);
                              setEditableFormulas((prev) =>
                                prev.map((row) =>
                                  row.ml === formula.ml ? { ...row, oilMl: nextOil } : row
                                )
                              );
                            }}
                            className="w-24 bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] rounded-lg px-2.5 py-1.5 font-mono text-[#ffccd5] outline-none disabled:opacity-60"
                          />
                        </td>
                        <td className="py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            disabled={!isAdmin}
                            value={formula.liquidMl}
                            onChange={(e) => {
                              const nextLiq = Math.max(0, Number(e.target.value) || 0);
                              setEditableFormulas((prev) =>
                                prev.map((row) =>
                                  row.ml === formula.ml ? { ...row, liquidMl: nextLiq } : row
                                )
                              );
                            }}
                            className="w-24 bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] rounded-lg px-2.5 py-1.5 font-mono text-[#ffb3c1] outline-none disabled:opacity-60"
                          />
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#ffccd5]">
                          <div>
                            {totalMix} ML <span className="text-[10px] text-[#ff8fa3]">({oilPct}% oil)</span>
                          </div>
                          <div className="text-[10px] text-emerald-300">
                            Liquid +{formatMoney(formula.liquidMl * (Number(liqPricePerMl) || 0), settings.currencySymbol)}
                          </div>
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 text-right">
                            {editableFormulas.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditableFormulas((prev) =>
                                    prev.filter((row) => row.ml !== formula.ml)
                                  )
                                }
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 cursor-pointer"
                                title="Remove bottle formula"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isAdmin && (
              <div className="pt-3 border-t border-[#232330] flex flex-wrap items-end gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-mono text-[#ff8fa3] block mb-1">Bottle ML</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 75"
                    value={newFormulaMl}
                    onChange={(e) => setNewFormulaMl(e.target.value)}
                    className="w-24 bg-[#13060a] border border-[#4a1829] rounded-lg px-2.5 py-1.5 font-mono text-[#fff0f3] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-[#ff8fa3] block mb-1">Oil ML</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 27"
                    value={newFormulaOil}
                    onChange={(e) => setNewFormulaOil(e.target.value)}
                    className="w-24 bg-[#13060a] border border-[#4a1829] rounded-lg px-2.5 py-1.5 font-mono text-[#fff0f3] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-[#ff8fa3] block mb-1">Liquid ML</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 48"
                    value={newFormulaLiquid}
                    onChange={(e) => setNewFormulaLiquid(e.target.value)}
                    className="w-24 bg-[#13060a] border border-[#4a1829] rounded-lg px-2.5 py-1.5 font-mono text-[#fff0f3] outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddFormula}
                  className="px-3.5 py-1.5 rounded-lg bg-[#2b1019] hover:bg-[#3a1220] border border-[#4a1829] text-[#ffccd5] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Size</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: Bottles Inventory (Pieces) */}
      {activeSubTab === 'bottles' && (
        <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bottle name..."
                className="w-full bg-[#13060a] border border-[#4a1829] text-xs text-[#fff0f3] rounded-xl pl-9 pr-3 py-2 outline-none"
              />
            </div>
            
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenNewBottleModal}
                className="px-3 py-1.5 rounded-xl bg-[#ff8fa3] hover:bg-[#ffb3c1] text-[#13060a] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Bottle SKU</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#232330] text-[#ff8fa3] font-mono text-[11px]">
                  <th className="pb-2.5">Bottle Name</th>
                  <th className="pb-2.5">Compatible Size</th>
                  {isAdmin && <th className="pb-2.5 text-right">Cost</th>}
                  <th className="pb-2.5 text-right">Price / Charge</th>
                  <th className="pb-2.5 text-right">Stock (Pieces)</th>
                  <th className="pb-2.5 text-right">Min Alert</th>
                  <th className="pb-2.5 text-center">Status</th>
                  {isAdmin && <th className="pb-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1F2B]">
                {filteredBottles.map((b) => {
                  const isLow = b.stockPieces <= b.minStockAlertPieces;
                  return (
                    <tr key={b.id} className="hover:bg-[#1A1A26]">
                      <td className="py-3">
                        <div className="font-medium text-sm text-[#fff0f3]">{b.name}</div>
                        <div className="text-[10px] text-[#7A756D]">{b.description}</div>
                      </td>
                      <td className="py-3 font-mono text-[#ffb3c1]">{b.sizeMl} ML</td>
                      {isAdmin && (
                        <td className="py-3 text-right font-mono text-[#ffb3c1]">
                          {formatMoney(b.cost ?? 0, settings.currencySymbol)}
                        </td>
                      )}
                      <td className="py-3 text-right font-mono font-bold text-[#ffccd5]">
                        {formatMoney(b.price, settings.currencySymbol)}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-base text-[#fff0f3]">
                        {b.stockPieces} pcs
                      </td>
                      <td className="py-3 text-right font-mono text-[#ff8fa3]">
                        {b.minStockAlertPieces} pcs
                      </td>
                      <td className="py-3 text-center">
                        {isLow ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950/40 text-rose-300 border border-rose-800/40">
                            Low Stock
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/40 text-emerald-400 border border-emerald-800/40">
                            In Stock
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {onUpdateBottle && (
                              <button
                                type="button"
                                onClick={() => openEditBottle(b)}
                                className="px-2.5 py-1 rounded-lg bg-[#260d16] hover:bg-[#3a1220] border border-[#4a1829] text-[#ffccd5] font-medium text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#ff8fa3]" />
                                <span>Edit</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustItem({ itemType: 'bottle', item: b });
                                setAdjType('Stock In');
                                setAdjQty('25');
                                setAdjNotes('Supplier batch receipt');
                              }}
                              className="px-3 py-1 rounded-lg bg-[#3a1220] hover:bg-[#4a1829] text-[#ffccd5] font-medium text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5 text-[#ff8fa3]" />
                              <span>Stock In / Adjust</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: Inventory Movement Audit Log */}
      {activeSubTab === 'audit' && (
        <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
              Inventory Transaction Audit Log ({movements.length})
            </h3>
            <span className="text-xs text-[#ff8fa3] font-mono">
              Immutable journal of all Sales, Base Liquid, Stock Ins, Adjustments &amp; Damaged items
            </span>
          </div>

          <div className="overflow-x-auto">
            {movements.length === 0 ? (
              <div className="text-center py-12 text-[#7E7A70] text-xs">
                No inventory transactions recorded yet. Complete a sale or Stock In to generate audit entries.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232330] text-[#ff8fa3] font-mono text-[11px]">
                    <th className="pb-2.5">Date &amp; Time</th>
                    <th className="pb-2.5">Item Name</th>
                    <th className="pb-2.5">Type</th>
                    <th className="pb-2.5">Movement</th>
                    <th className="pb-2.5 text-right">Quantity Change</th>
                    <th className="pb-2.5 text-right">Balance After</th>
                    <th className="pb-2.5">Reference / Notes</th>
                    <th className="pb-2.5">Performed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F1F2B]">
                  {movements.map((mov) => {
                    const isPositive = mov.quantityChange > 0;
                    return (
                      <tr key={mov.id} className="hover:bg-[#1A1A26]">
                        <td className="py-2.5 text-[#ff8fa3] font-mono">
                          {new Date(mov.timestamp).toLocaleString()}
                        </td>
                        <td className="py-2.5 font-medium text-[#fff0f3]">
                          {mov.itemName}
                        </td>
                        <td className="py-2.5 text-[10px] uppercase font-mono text-[#ff8fa3]">
                          {mov.itemType}
                        </td>
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                            mov.movementType === 'Sale'
                              ? 'bg-[#3a1220] text-[#ffb3c1]'
                              : mov.movementType === 'Stock In'
                              ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-800/40'
                              : 'bg-amber-950/40 text-[#ffccd5] border border-amber-800/40'
                          }`}>
                            {mov.movementType}
                          </span>
                        </td>
                        <td className={`py-2.5 text-right font-mono font-bold ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          {isPositive ? `+${mov.quantityChange}` : mov.quantityChange} {mov.unit}
                        </td>
                        <td className="py-2.5 text-right font-mono text-[#fff0f3]">
                          {mov.newStock} {mov.unit}
                        </td>
                        <td className="py-2.5 text-[#ffb3c1]">
                          {mov.referenceId && <span className="font-mono text-[#ff8fa3] mr-1.5">{mov.referenceId}</span>}
                          {mov.notes}
                        </td>
                        <td className="py-2.5 text-[#ff8fa3] font-mono">
                          {mov.performedBy}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* POPUP: Stock In / Adjustment Modal */}
      {adjustItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8fa3]">
                  Adjust Stock Quantity
                </span>
                <h3 className="font-serif text-lg font-bold text-[#fff0f3] mt-0.5">
                  {adjustItem.item.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAdjustItem(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-[#fff0f3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAdjustment} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 text-xs">
              <div>
                <label className="text-[#ffccd5] font-medium block mb-1">
                  Movement Reason / Type
                </label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as InventoryMovementType)}
                  className="w-full bg-[#13060a] border border-[#4a1829] text-[#fff0f3] rounded-xl px-3 py-2 outline-none cursor-pointer"
                >
                  <option value="Stock In">Stock In (Purchase Receipt / Inward)</option>
                  <option value="Adjustment In">Adjustment In (+ Surplus Count)</option>
                  <option value="Adjustment Out">Adjustment Out (- Discrepancy)</option>
                  <option value="Damaged">Damaged / Spilled (- Loss)</option>
                  <option value="Return">Customer Return (+ Restock)</option>
                  <option value="Correction">Audit Correction</option>
                </select>
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Quantity ({adjustItem.itemType === 'bottle' ? 'Pieces' : 'ML'}) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  min="1"
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-sm font-mono font-bold text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
                />
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Reference Note / Supplier Batch #
                </label>
                <input
                  type="text"
                  value={adjNotes}
                  onChange={(e) => setAdjNotes(e.target.value)}
                  placeholder="e.g. PO-7890 from Lahore Fragrance Lab"
                  className="w-full bg-[#101015] border border-[#323242] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#3a1220] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setAdjustItem(null)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Movement</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP: Edit Bottle SKU Modal */}
      {editingBottle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8fa3]">
                  Edit Bottle Details
                </span>
                <h3 className="font-serif text-lg font-bold text-[#fff0f3] mt-0.5">
                  {editingBottle.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBottle(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-[#fff0f3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBottleEdit} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="text-[#ffccd5] font-medium">Bottle Name *</span>
                <input
                  type="text"
                  required
                  value={bottleForm.name}
                  onChange={(e) => setBottleForm({ ...bottleForm, name: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[#ffccd5] font-medium">Size (ML) *</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={bottleForm.sizeMl}
                    onChange={(e) => setBottleForm({ ...bottleForm, sizeMl: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] font-mono text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#ffccd5] font-medium">Min Stock Alert (pcs)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={bottleForm.minStockAlertPieces}
                    onChange={(e) => setBottleForm({ ...bottleForm, minStockAlertPieces: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] font-mono text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[#ffccd5] font-medium">Bottle Cost ({settings.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={bottleForm.cost}
                    onChange={(e) => setBottleForm({ ...bottleForm, cost: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] font-mono text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#ffccd5] font-medium">Bottle Price ({settings.currencySymbol}) *</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={bottleForm.price}
                    onChange={(e) => setBottleForm({ ...bottleForm, price: e.target.value })}
                    className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] font-mono font-bold text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[#ffccd5] font-medium">Description</span>
                <input
                  type="text"
                  value={bottleForm.description}
                  onChange={(e) => setBottleForm({ ...bottleForm, description: e.target.value })}
                  className="w-full bg-[#13060a] border border-[#4a1829] text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                />
              </label>

              <label className="flex items-center gap-2 text-[#ffccd5] pt-1">
                <input
                  type="checkbox"
                  checked={bottleForm.isActive}
                  onChange={(e) => setBottleForm({ ...bottleForm, isActive: e.target.checked })}
                  className="accent-[#ff8fa3]"
                />
                <span>Active in POS Register</span>
              </label>

              <div className="pt-3 border-t border-[#3a1220] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingBottle(null)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={savingBottle}
                  className="px-5 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] disabled:opacity-50 text-[#fff0f3] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingBottle ? 'Saving...' : 'Save Bottle'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
