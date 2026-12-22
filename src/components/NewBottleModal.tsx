import React, { useState } from 'react';
import { X, Package, Check } from 'lucide-react';
import { Bottle, BusinessSettings } from '../types/pos';

interface NewBottleModalProps {
  settings: BusinessSettings;
  onClose: () => void;
  onAddBottle: (bottle: Bottle) => void;
}

export const NewBottleModal: React.FC<NewBottleModalProps> = ({
  settings,
  onClose,
  onAddBottle,
}) => {
  const [name, setName] = useState('');
  const [sizeMl, setSizeMl] = useState('50');
  const [cost, setCost] = useState('80.00');
  const [price, setPrice] = useState('150.00');
  const [stockPieces, setStockPieces] = useState('50');
  const [minAlertPieces, setMinAlertPieces] = useState('10');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newBottle: Bottle = {
      id: `bot-${Date.now()}`,
      name: name.trim(),
      sizeMl: parseFloat(sizeMl) || 50,
      cost: parseFloat(cost) || 0,
      price: parseFloat(price) || 0,
      stockPieces: parseInt(stockPieces, 10) || 0,
      minStockAlertPieces: parseInt(minAlertPieces, 10) || 5,
      isActive: true,
      description: description.trim() || undefined,
    };

    onAddBottle(newBottle);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#ff8fa3]" />
            <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
              Add New Bottle Inventory SKU
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg bg-[#260d16] hover:bg-[#35111e] text-[#ffb3c1] hover:text-[#fff0f3] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 text-xs">
          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Bottle Model Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Royal Crystal Flacon 50ml"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Compatible Volume (ML) *
              </label>
              <input
                type="number"
                required
                value={sizeMl}
                onChange={(e) => setSizeMl(e.target.value)}
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
              />
            </div>

            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Bottle Cost ({settings.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Selling Price / Charge ({settings.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0 if free with fragrance"
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#ffccd5] rounded-xl px-3.5 py-2 outline-none font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Initial Stock (Pieces)
              </label>
              <input
                type="number"
                required
                value={stockPieces}
                onChange={(e) => setStockPieces(e.target.value)}
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Minimum Low Stock Alert (Pieces)
            </label>
            <input
              type="number"
              value={minAlertPieces}
              onChange={(e) => setMinAlertPieces(e.target.value)}
              className="w-full bg-[#13060a] border border-[#4a1829] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-mono"
            />
          </div>

          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Heavy thick-glass atomizer flacon"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-[#3a1220] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Add Bottle SKU</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
