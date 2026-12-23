import React, { useState } from 'react';
import { 
  Sparkles, 
  Plus, 
  Search, 
  Edit3, 
  Check, 
  X, 
  Droplet,
  Power,
  Lock,
  Trash2
} from 'lucide-react';
import { Fragrance, BusinessSettings } from '../types/pos';
import { formatMoney } from '../utils/money';
import { toastService } from '../utils/toast';

interface FragranceCatalogViewProps {
  fragrances: Fragrance[];
  settings: BusinessSettings;
  onSaveFragrance: (fragrance: any) => void;
  onUpdateFragrance?: (id: string, updates: Partial<Fragrance>) => void;
  onToggleStatus?: (id: string) => void;
  onDeleteFragrance?: (id: string) => Promise<void> | void;
  canEditCost?: boolean;
}

export const FragranceCatalogView: React.FC<FragranceCatalogViewProps> = ({
  fragrances,
  settings,
  onSaveFragrance,
  onUpdateFragrance,
  onToggleStatus,
  onDeleteFragrance,
  canEditCost = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingFragrance, setEditingFragrance] = useState<Fragrance | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [costPerMl, setCostPerMl] = useState('10.00');
  const [pricePerMl, setPricePerMl] = useState('20.00');
  const [stockMl, setStockMl] = useState('1000');
  const [minAlertMl, setMinAlertMl] = useState('200');
  const [sku, setSku] = useState('');

  const handleOpenAddModal = () => {
    if (!canEditCost) {
      toastService.warning('Access Restricted', 'Only Administrators can create new fragrance catalog products.');
      return;
    }
    setIsNew(true);
    setName('');
    setCategory('Woody & Oriental');
    setDescription('');
    setCostPerMl('10.00');
    setPricePerMl('20.00');
    setStockMl('1000');
    setMinAlertMl('200');
    setSku(`FRG-${Math.floor(100 + Math.random() * 900)}`);
    setEditingFragrance({
      id: `frag-${Date.now()}`,
      name: '',
      category: 'Woody & Oriental',
      description: '',
      costPerMl: 10,
      pricePerMl: 20,
      stockMl: 1000,
      minStockAlertMl: 200,
      isActive: true,
      sku: `FRG-${Math.floor(100 + Math.random() * 900)}`,
    });
  };

  const handleOpenEditModal = (f: Fragrance) => {
    setIsNew(false);
    setName(f.name);
    setCategory(f.category);
    setDescription(f.description || '');
    setCostPerMl((f.costPerMl ?? 0).toString());
    setPricePerMl(f.pricePerMl.toString());
    setStockMl(f.stockMl.toString());
    setMinAlertMl(f.minStockAlertMl.toString());
    setSku(f.sku || '');
    setEditingFragrance(f);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFragrance) return;

    const payload = {
      name: name.trim(),
      category: category.trim(),
      description: description.trim() || undefined,
      costPerMl: parseFloat(costPerMl) || 0,
      pricePerMl: parseFloat(pricePerMl) || 0,
      stockMl: parseFloat(stockMl) || 0,
      minStockAlertMl: parseFloat(minAlertMl) || 0,
      sku: sku.trim() || undefined,
      isActive: editingFragrance.isActive !== false,
    };

    if (isNew) {
      onSaveFragrance(payload);
    } else {
      if (onUpdateFragrance) {
        onUpdateFragrance(editingFragrance.id, payload);
      } else {
        onSaveFragrance({ ...editingFragrance, ...payload });
      }
    }

    setEditingFragrance(null);
  };

  const filtered = fragrances.filter((f) => {
    const q = searchQuery.toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q) ||
      (f.sku && f.sku.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#13060a] text-[#fff0f3]">
      
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#fff0f3]">
            Fragrance Oil Catalog
          </h2>
          <p className="text-xs text-[#ff8fa3] mt-0.5">
            Artisanal perfume oils, wholesale cost prices, and retail per-ML rates.
          </p>
        </div>

        {canEditCost && (
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 rounded-xl bg-[#ff8fa3] hover:bg-[#ffb3c1] text-[#13060a] font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Fragrance SKU</span>
          </button>
        )}
      </div>

      {/* Catalog Table Card */}
      <div className="bg-[#15151E] border border-[#3a1220] rounded-2xl p-5 space-y-4">
        
        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search oil name, category, SKU..."
            className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-xs text-[#fff0f3] pl-9 pr-4 py-2 rounded-xl outline-none"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#232330] text-[#ff8fa3] uppercase tracking-wider font-mono">
                <th className="py-2.5 px-3">Fragrance</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">SKU</th>
                {canEditCost && <th className="py-2.5 px-3 text-right">Cost / ML</th>}
                <th className="py-2.5 px-3 text-right">Price / ML</th>
                <th className="py-2.5 px-3 text-right">Current Stock</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                {canEditCost && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D1D27]">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-[#1d0b11]/60 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-medium text-[#fff0f3] flex items-center gap-2">
                      <Droplet className="w-3.5 h-3.5 text-[#ff8fa3]" />
                      <span>{f.name}</span>
                    </div>
                    {f.description && (
                      <div className="text-[11px] text-[#ff8fa3] line-clamp-1">{f.description}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[#ffb3c1]">{f.category}</td>
                  <td className="py-3 px-3 font-mono text-[#ff8fa3] text-[11px]">{f.sku || '—'}</td>
                  {canEditCost && (
                    <td className="py-3 px-3 text-right font-mono text-[#E0DCD2]">
                      {formatMoney(f.costPerMl ?? 0, settings.currencySymbol)}
                    </td>
                  )}
                  <td className="py-3 px-3 text-right font-mono font-bold text-[#ffccd5]">
                    {formatMoney(f.pricePerMl, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    <span className={f.stockMl <= f.minStockAlertMl ? 'text-[#ff8fa3] font-bold' : 'text-[#fff0f3]'}>
                      {f.stockMl} ML
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono ${
                        f.isActive !== false
                          ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {f.isActive !== false ? 'Active' : 'Archived'}
                    </span>
                  </td>
                  {canEditCost && (
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(f)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#ff8fa3] hover:text-[#ffccd5] bg-[#2b1019] hover:bg-[#3a1522] px-2.5 py-1 rounded transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        {onDeleteFragrance && (
                          confirmDeleteId === f.id ? (
                            <>
                              <button
                                type="button"
                                disabled={deletingId === f.id}
                                onClick={async () => {
                                  setDeletingId(f.id);
                                  try {
                                    await onDeleteFragrance(f.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setDeletingId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-rose-700 hover:bg-rose-600 px-2.5 py-1 rounded transition-colors cursor-pointer disabled:opacity-60"
                              >
                                <Check className="w-3 h-3" />
                                <span>{deletingId === f.id ? 'Deleting...' : 'Confirm'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#ffb3c1] hover:text-white bg-[#260d16] hover:bg-[#35111e] px-2 py-1 rounded transition-colors cursor-pointer"
                                aria-label="Cancel delete"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(f.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-100 bg-rose-950/50 hover:bg-rose-900/70 border border-rose-900/60 px-2.5 py-1 rounded transition-colors cursor-pointer"
                              title="Delete fragrance permanently"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      {/* Edit / Add Modal */}
      {editingFragrance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#ff8fa3]" />
                <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
                  {isNew ? 'Create New Fragrance' : `Edit ${editingFragrance.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingFragrance(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-[#fff0f3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1">
                    Fragrance Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Royal Amber Oud"
                    className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Woody, Oriental, Fresh"
                    className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  Description / Olfactory Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Notes, formulation summary..."
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1 flex items-center justify-between">
                    <span>Cost per ML ({settings.currencySymbol}) *</span>
                    {!canEditCost && <Lock className="w-3 h-3 text-[#ff8fa3]" />}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    disabled={!canEditCost}
                    value={costPerMl}
                    onChange={(e) => setCostPerMl(e.target.value)}
                    className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] disabled:opacity-50 text-[#fff0f3] font-mono rounded-xl px-3 py-2 outline-none"
                  />
                  {!canEditCost && (
                    <span className="text-[10px] text-[#ff8fa3]/80 mt-0.5 block">
                      Admin authorization required to change cost
                    </span>
                  )}
                </div>
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1 flex items-center justify-between">
                    <span>Selling Price per ML ({settings.currencySymbol}) *</span>
                    {!canEditCost && <Lock className="w-3 h-3 text-[#ff8fa3]" />}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    disabled={!canEditCost}
                    value={pricePerMl}
                    onChange={(e) => setPricePerMl(e.target.value)}
                    className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] disabled:opacity-50 text-[#fff0f3] font-mono font-bold text-[#ffccd5] rounded-xl px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1">
                    Initial Stock (ML) *
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    disabled={!isNew}
                    value={stockMl}
                    onChange={(e) => setStockMl(e.target.value)}
                    className="w-full bg-[#101015] border border-[#323242] disabled:opacity-50 text-[#fff0f3] font-mono rounded-xl px-3 py-2 outline-none"
                  />
                  {!isNew && (
                    <span className="text-[10px] text-[#ff8fa3] mt-0.5 block">
                      Adjust stock via Inventory tab
                    </span>
                  )}
                </div>
                <div>
                  <label className="text-[#C8C4B9] font-medium block mb-1">
                    Min Stock Alert (ML) *
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={minAlertMl}
                    onChange={(e) => setMinAlertMl(e.target.value)}
                    className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] font-mono rounded-xl px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#C8C4B9] font-medium block mb-1">
                  SKU / Identifier Code
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="e.g. FRG-101"
                  className="w-full bg-[#101015] border border-[#323242] focus:border-[#ff8fa3] text-[#fff0f3] font-mono rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#3a1220] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFragrance(null)}
                  className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isNew ? 'Create Fragrance' : 'Update Fragrance'}</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
