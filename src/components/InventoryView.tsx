import React, { useState, useEffect } from 'react';
import { 
  Boxes, 
  Droplet, 
  Package, 
  History, 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft, 
  AlertTriangle, 
  Search,
  Filter,
  CheckCircle2,
  X
} from 'lucide-react';
import { 
  Fragrance, 
  Bottle, 
  InventoryMovement, 
  BusinessSettings, 
  InventoryMovementType 
} from '../types/pos';
import { formatMoney } from '../utils/money';

interface InventoryViewProps {
  fragrances: Fragrance[];
  bottles: Bottle[];
  movements: InventoryMovement[];
  settings: BusinessSettings;
  staffName: string;
  onRecordMovement: (params: {
    itemType: 'fragrance' | 'bottle';
    itemId: string;
    movementType: InventoryMovementType;
    quantityChange: number;
    performedBy: string;
    notes?: string;
  }) => void;
  onOpenNewBottleModal: () => void;
  isAdmin?: boolean;
  pendingReorderTarget?: { itemType: 'fragrance' | 'bottle'; itemId: string } | null;
  onClearReorderTarget?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  fragrances,
  bottles,
  movements,
  settings,
  staffName,
  onRecordMovement,
  onOpenNewBottleModal,
  isAdmin = false,
  pendingReorderTarget = null,
  onClearReorderTarget,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'fragrances' | 'bottles' | 'audit'>('fragrances');
  const [searchQuery, setSearchQuery] = useState('');

  // Stock Adjustment Modal
  const [adjustItem, setAdjustItem] = useState<{
    itemType: 'fragrance' | 'bottle';
    item: Fragrance | Bottle;
  } | null>(null);
  const [adjType, setAdjType] = useState<InventoryMovementType>('Stock In');
  const [adjQty, setAdjQty] = useState<string>('500');
  const [adjNotes, setAdjNotes] = useState<string>('Supplier batch receipt');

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
  }, [pendingReorderTarget, fragrances, bottles, isAdmin, onClearReorderTarget]);

  const handleConfirmAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;

    const qty = parseFloat(adjQty) || 0;
    if (qty <= 0) return;

    // Determine sign: Stock In, Adjustment In, Return are positive; Adjustment Out, Damaged are negative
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

  const filteredFragrances = fragrances.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredBottles = bottles.filter((b) =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3] custom-scroll min-h-0">
      
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#fff0f3]">
            Inventory &amp; Stock Operations
          </h2>
          <p className="text-xs text-[#ff8fa3] mt-0.5">
            Independent tracking for Fragrance Concentrates (in ML) and Bottles (in Pieces).
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-1 bg-[#171720] border border-[#3a1220] p-1 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setActiveSubTab('fragrances')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium ${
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
            onClick={() => setActiveSubTab('bottles')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium ${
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
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium ${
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

      {/* SUB-TAB 2: Bottles Inventory (Pieces) */}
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
                className="px-3 py-1.5 rounded-xl bg-[#ff8fa3] hover:bg-[#ffb3c1] text-[#13060a] font-semibold text-xs flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add New Bottle SKU</span>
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
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustItem({ itemType: 'bottle', item: b });
                              setAdjType('Stock In');
                              setAdjQty('25');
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

      {/* SUB-TAB 3: Inventory Movement Audit Log */}
      {activeSubTab === 'audit' && (
        <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
              Inventory Transaction Audit Log ({movements.length})
            </h3>
            <span className="text-xs text-[#ff8fa3] font-mono">
              Immutable journal of all Sales, Stock Ins, Adjustments &amp; Damaged items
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
                  <option value="Damaged">Damaged / Broken Flacon (- Loss)</option>
                  <option value="Return">Customer Return (+ Restock)</option>
                  <option value="Correction">Audit Correction</option>
                </select>
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Quantity ({adjustItem.itemType === 'fragrance' ? 'ML' : 'Pieces'}) *
                </label>
                <input
                  type="number"
                  step="1"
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

    </div>
  );
};
