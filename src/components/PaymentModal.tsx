import React, { useEffect, useState } from 'react';
import { 
  Banknote, 
  CreditCard, 
  QrCode, 
  X, 
  Check, 
  Split, 
  Mail 
} from 'lucide-react';
import { 
  CartLineItem, 
  Customer, 
  PaymentMethod, 
  SplitPaymentDetail, 
  BusinessSettings 
} from '../types/pos';
import { formatMoney, roundMoney } from '../utils/money';
import { toastService } from '../utils/toast';
import { gmailService } from '../services/gmailService';

interface PaymentModalProps {
  cart: CartLineItem[];
  customer: Customer | null;
  staffName: string;
  subtotal: number;
  totalCost: number;
  discountAmount: number;
  taxAmount: number;
  taxRatePercent: number;
  grandTotal: number;
  grossProfit: number;
  settings: BusinessSettings;
  onClose: () => void;
  onPaymentSuccess: (params: {
    paymentMethod: PaymentMethod;
    tenderAmount: number;
    changeDue: number;
    splitDetails?: SplitPaymentDetail;
    notes?: string;
    customerEmail?: string;
    sendReceiptEmail?: boolean;
  }) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  cart,
  customer,
  settings,
  grandTotal,
  onClose,
  onPaymentSuccess,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cashTendered, setCashTendered] = useState<string>(grandTotal.toString());
  const [splitCash, setSplitCash] = useState<string>(Math.floor(grandTotal / 2).toString());
  const [splitElecMethod, setSplitElecMethod] = useState<'card' | 'bank_transfer'>('card');
  const [customerEmail, setCustomerEmail] = useState<string>(customer?.email || '');
  const [confirmSendEmail, setConfirmSendEmail] = useState<boolean>(
    Boolean(customer?.email && customer.email.includes('@'))
  );
  const [notes, setNotes] = useState('');
  const connectedGmail = gmailService.getConnectedEmail();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Quick cash chips for PKR
  const quickCashOptions = [
    grandTotal,
    Math.ceil(grandTotal / 500) * 500,
    Math.ceil(grandTotal / 1000) * 1000,
    grandTotal + 500,
    grandTotal + 1000,
  ].filter((v, i, a) => v >= grandTotal && a.indexOf(v) === i);

  const numCashTendered = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, roundMoney(numCashTendered - grandTotal));

  const numSplitCash = parseFloat(splitCash) || 0;
  const splitElectronic = Math.max(0, roundMoney(grandTotal - numSplitCash));

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmail = customerEmail.trim() || undefined;
    const shouldSendEmail = Boolean(cleanEmail && cleanEmail.includes('@') && confirmSendEmail);

    if (method === 'cash') {
      if (numCashTendered < grandTotal) {
        toastService.warning(
          'Insufficient Tender Amount',
          `Tendered cash is less than the total due of ${formatMoney(grandTotal, settings.currencySymbol)}.`
        );
        return;
      }
      onPaymentSuccess({
        paymentMethod: 'cash',
        tenderAmount: numCashTendered,
        changeDue,
        notes,
        customerEmail: cleanEmail,
        sendReceiptEmail: shouldSendEmail,
      });
    } else if (method === 'split') {
      if (numSplitCash > grandTotal) {
        toastService.warning('Split Payment Error', 'Cash portion exceeds the grand total!');
        return;
      }
      onPaymentSuccess({
        paymentMethod: 'split',
        tenderAmount: grandTotal,
        changeDue: 0,
        splitDetails: {
          cashAmount: numSplitCash,
          electronicAmount: splitElectronic,
          electronicMethod: splitElecMethod,
        },
        notes,
        customerEmail: cleanEmail,
        sendReceiptEmail: shouldSendEmail,
      });
    } else {
      onPaymentSuccess({
        paymentMethod: method,
        tenderAmount: grandTotal,
        changeDue: 0,
        notes,
        customerEmail: cleanEmail,
        sendReceiptEmail: shouldSendEmail,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#1d0b11] border border-[#c9184a]/45 rounded-2xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Pinned Header */}
        <div className="p-4 sm:p-5 border-b border-[#3a1220] flex items-center justify-between bg-[#19080e] shrink-0">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#ffccd5] font-bold">
              Checkout &amp; Payment
            </span>
            <h3 className="font-serif text-lg font-bold text-[#fff0f3] mt-0.5">
              Complete POS Sale
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-lg bg-[#260d16] text-[#ffb3c1] hover:text-white hover:bg-[#35111e] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Independently Scrollable Form Body */}
        <form
          id="pos-payment-form"
          onSubmit={handleComplete}
          className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-4 text-xs"
        >
          {/* Total display */}
          <div className="bg-[#13060a] border border-[#4a1829] rounded-xl p-4 text-center">
            <span className="text-[11px] text-[#ff8fa3] font-mono block">
              Total Amount Due
            </span>
            <div className="font-mono text-3xl font-bold text-[#ffccd5] mt-1 tabular-nums">
              {formatMoney(grandTotal, settings.currencySymbol)}
            </div>
            <div className="text-[10px] text-[#ff8fa3] mt-1">
              {cart.length} item(s) · Customer: {customer ? customer.name : 'Walk-in Customer'}
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setMethod('cash')}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                method === 'cash'
                  ? 'bg-[#a4133c]/35 border-[#ff8fa3] text-[#fff0f3] font-bold'
                  : 'bg-[#240c14] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
              }`}
            >
              <Banknote className="w-4 h-4 mx-auto mb-1 text-[#ff8fa3]" />
              <span>Cash</span>
            </button>

            <button
              type="button"
              onClick={() => setMethod('card')}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                method === 'card'
                  ? 'bg-[#a4133c]/35 border-[#ff8fa3] text-[#fff0f3] font-bold'
                  : 'bg-[#240c14] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
              }`}
            >
              <CreditCard className="w-4 h-4 mx-auto mb-1 text-[#ff8fa3]" />
              <span>Card</span>
            </button>

            <button
              type="button"
              onClick={() => setMethod('bank_transfer')}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                method === 'bank_transfer'
                  ? 'bg-[#a4133c]/35 border-[#ff8fa3] text-[#fff0f3] font-bold'
                  : 'bg-[#240c14] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
              }`}
            >
              <QrCode className="w-4 h-4 mx-auto mb-1 text-[#ff8fa3]" />
              <span>Transfer</span>
            </button>

            <button
              type="button"
              onClick={() => setMethod('split')}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                method === 'split'
                  ? 'bg-[#a4133c]/35 border-[#ff8fa3] text-[#fff0f3] font-bold'
                  : 'bg-[#240c14] border-[#4a1829] text-[#ffb3c1] hover:bg-[#2b1019]'
              }`}
            >
              <Split className="w-4 h-4 mx-auto mb-1 text-[#ff8fa3]" />
              <span>Split</span>
            </button>
          </div>

          {/* Conditional Method Details */}
          {method === 'cash' && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="text-[#ffccd5] font-medium block mb-1">
                  Cash Received ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-lg font-mono font-bold text-[#fff0f3] rounded-xl px-3.5 py-2.5 outline-none"
                />
              </div>

              {/* Fast Denomination Chips */}
              <div className="flex flex-wrap gap-1.5">
                {quickCashOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setCashTendered(opt.toString())}
                    className="px-2.5 py-1 rounded-lg bg-[#2b1019] hover:bg-[#3a1220] border border-[#4a1829] text-xs font-mono text-[#ffccd5] transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Banknote className="w-3 h-3 text-[#ff8fa3]" />
                    <span>{formatMoney(opt, settings.currencySymbol)}</span>
                  </button>
                ))}
              </div>

              {/* Change due breakdown */}
              <div className="p-3 bg-[#13060a] border border-[#4a1829] rounded-xl flex items-center justify-between font-mono">
                <span className="text-[#ff8fa3]">Change Due:</span>
                <span className={`text-base font-bold tabular-nums ${changeDue > 0 ? 'text-emerald-400' : 'text-[#fff0f3]'}`}>
                  {formatMoney(changeDue, settings.currencySymbol)}
                </span>
              </div>
            </div>
          )}

          {method === 'split' && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="text-[#ffccd5] font-medium block mb-1">
                  Cash Portion ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  step="any"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-sm font-mono font-bold text-[#fff0f3] rounded-xl px-3 py-2 outline-none"
                />
              </div>

              <div className="p-3 bg-[#13060a] border border-[#4a1829] rounded-xl space-y-2 font-mono">
                <div className="flex justify-between">
                  <span className="text-[#ff8fa3]">Electronic Portion:</span>
                  <span className="font-bold text-[#ffccd5] tabular-nums">
                    {formatMoney(splitElectronic, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1.5 border-t border-[#3a1220]">
                  <span className="text-[10px] text-[#ff8fa3]">Remainder via:</span>
                  <select
                    value={splitElecMethod}
                    onChange={(e) => setSplitElecMethod(e.target.value as 'card' | 'bank_transfer')}
                    className="bg-[#240c14] border border-[#4a1829] text-[11px] text-[#fff0f3] rounded-lg px-2 py-1 outline-none cursor-pointer"
                  >
                    <option value="card">Card Terminal</option>
                    <option value="bank_transfer">Bank Transfer / Raast</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {(method === 'card' || method === 'bank_transfer') && (
            <div className="p-3.5 bg-[#13060a] border border-[#4a1829] rounded-xl text-center space-y-1 text-xs">
              <span className="text-[#ffb3c1] font-semibold block">
                {method === 'card' ? 'Terminal Card Payment' : 'Instant Bank Transfer / Raast IBFT'}
              </span>
              <p className="text-[11px] text-[#ff8fa3]">
                Verify receipt of {formatMoney(grandTotal, settings.currencySymbol)} on the payment machine or mobile banking app before finalizing invoice.
              </p>
            </div>
          )}

          {/* Optional Order Note */}
          <div>
            <label className="text-[#ffb3c1] font-medium block mb-1">
              Sale Notes <span className="text-[#ff8fa3]/70 font-mono text-[10px]">(Optional)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gift box, special decant ratio, reference..."
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff8fa3] text-white rounded-xl px-3 py-2 outline-none text-xs"
            />
          </div>

          {/* Optional Customer Email for Gmail + EmailJS Thank-You Receipt */}
          <div className="pt-2 border-t border-[#3a1220] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[#ffccd5] font-medium flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#ff8fa3]" />
                <span>Customer Email</span>
                <span className="text-[#ff8fa3] font-mono text-[10px]">(Optional E-Receipt)</span>
              </label>
              {connectedGmail && (
                <span className="text-[10px] font-mono text-emerald-400 truncate max-w-[140px]">
                  Gmail: {connectedGmail}
                </span>
              )}
            </div>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => {
                const nextVal = e.target.value;
                setCustomerEmail(nextVal);
                if (nextVal.includes('@')) {
                  setConfirmSendEmail(true);
                }
              }}
              placeholder="e.g. customer@gmail.com (optional)"
              className="w-full bg-[#13060a] border border-[#4a1829] focus:border-[#ff758f] text-white rounded-xl px-3 py-2 outline-none font-sans text-xs transition-colors"
            />
            {customerEmail.trim().includes('@') && (
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#19080e] border border-emerald-500/30 text-[11px] text-emerald-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmSendEmail}
                  onChange={(e) => setConfirmSendEmail(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#c9184a] cursor-pointer"
                />
                <span>
                  Send Thank-You Email &amp; Receipt to this customer upon generating slip
                </span>
              </label>
            )}
          </div>
        </form>

        {/* Pinned Footer Actions — Always reachable on any screen height */}
        <div className="p-4 sm:px-5 bg-[#19080e] border-t border-[#3a1220] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-[#260d16] hover:bg-[#35111e] border border-[#4a1829] text-[#ffccd5] inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="submit"
            form="pos-payment-form"
            className="flex-1 py-2.5 px-5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Confirm &amp; Generate Invoice</span>
          </button>
        </div>
      </div>
    </div>
  );
};

