import React, { useState } from 'react';
import { X, DollarSign, Check } from 'lucide-react';
import { Expense, BusinessSettings } from '../types/pos';

interface ExpenseModalProps {
  settings: BusinessSettings;
  staffName: string;
  onClose: () => void;
  onAddExpense: (expense: Expense) => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  settings,
  staffName,
  onClose,
  onAddExpense,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Expense['category']>('Utilities');
  const [amount, setAmount] = useState('1500');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const numAmount = parseFloat(amount) || 0;
    if (numAmount <= 0) return;

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      title: title.trim(),
      category,
      amount: numAmount,
      notes: notes.trim() || undefined,
      recordedBy: staffName,
    };

    onAddExpense(newExpense);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#ff8fa3]" />
            <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
              Record Operating Expense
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

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 text-xs">
          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Expense Description *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Electricity Bill &amp; Lighting"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Expense['category'])}
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3 py-2 outline-none cursor-pointer"
              >
                <option value="Utilities">Utilities</option>
                <option value="Rent">Rent</option>
                <option value="Electricity">Electricity</option>
                <option value="Salary">Salary</option>
                <option value="Delivery">Delivery</option>
                <option value="Packaging">Packaging</option>
                <option value="Advertisement">Advertisement</option>
                <option value="Transport">Transport</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Amount ({settings.currencySymbol}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#ffccd5] rounded-xl px-3.5 py-2 outline-none font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details..."
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2 outline-none"
            />
          </div>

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
              <span>Record Expense</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
