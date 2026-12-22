import React, { useState } from 'react';
import { X, UserPlus, Check } from 'lucide-react';
import { Customer } from '../types/pos';

interface NewCustomerModalProps {
  onClose: () => void;
  onAddCustomer: (customer: Customer) => void;
}

export const NewCustomerModal: React.FC<NewCustomerModalProps> = ({
  onClose,
  onAddCustomer,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newCust: Customer = {
      id: `cust-${Date.now()}`,
      name: name.trim(),
      phone: phone.trim() || '+92 300 0000000',
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      city: city.trim() || undefined,
      notes: notes.trim() || undefined,
      totalOrdersCount: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
    };

    onAddCustomer(newCust);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#ff8fa3]" />
            <h3 className="font-serif text-lg font-bold text-[#fff0f3]">
              Register New Customer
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
              Customer Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tariq Mehmood"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none font-mono"
              />
            </div>
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@email.com"
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Shop # 4, Main Mall"
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
              />
            </div>
            <div>
              <label className="text-[#ffccd5] font-medium block mb-1">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore / Karachi"
                className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[#ffccd5] font-medium block mb-1">
              Preferences / Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Likes pure oud, prefers citrus top notes"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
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
              <span>Save &amp; Select Customer</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
