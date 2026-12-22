import React from 'react';
import { X, Plus, Minus, Trash2, ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react';
import { StoreCartItem, WebsiteConfig } from '../../types/storefront';
import { ProductVisual } from './ProductVisual';

interface StoreCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: StoreCartItem[];
  config: WebsiteConfig;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onCheckout: () => void;
  onViewCart: () => void;
}

export const StoreCartDrawer: React.FC<StoreCartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  config,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onViewCart,
}) => {
  if (!isOpen) return null;

  const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
  const threshold = Number(config.freeShippingThresholdPkr) || 0;
  const shippingFee =
    subtotal === 0 || (threshold > 0 && subtotal >= threshold)
      ? 0
      : Number(config.shippingFeePkr) || 0;
  const remaining = threshold > 0 ? Math.max(0, threshold - subtotal) : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end p-0 sm:p-3">
      <div
        className="absolute inset-0 bg-[#13060a]/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Shopping Bag"
        className="relative z-10 w-full max-w-md h-full sm:rounded-3xl bg-[#fff8fa] dark:bg-[#19070d] text-[#2b0b15] dark:text-[#fff0f3] border border-[#590d22]/15 dark:border-[#ffccd5]/15 flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#590d22]/10 dark:border-[#ffccd5]/10 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight">Your Bag</h2>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#800f2f] dark:text-[#ffb3c1]">
              {items.reduce((s, i) => s + i.quantity, 0)} item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 rounded-xl hover:bg-[#ffccd5]/35 dark:hover:bg-[#32101d] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        {items.length > 0 && threshold > 0 && (
          <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-[#fff0f3] dark:bg-[#240b14] text-xs">
            {remaining > 0 ? (
              <p className="text-[#590d22] dark:text-[#ffccd5]">
                Add <strong className="font-mono tabular-nums">Rs. {remaining.toLocaleString()}</strong> more for complimentary delivery.
              </p>
            ) : (
              <p className="text-[#800f2f] dark:text-[#ffb3c1] font-medium">
                Complimentary nationwide delivery unlocked.
              </p>
            )}
            <div className="mt-2 h-1.5 rounded-full w-full bg-[#590d22]/10 dark:bg-[#ffccd5]/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#a4133c] dark:bg-[#ff8fa3] transition-all duration-300"
                style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#fff0f3] dark:bg-[#240b14] flex items-center justify-center text-[#a4133c] dark:text-[#ff8fa3]">
                <ShoppingBag className="w-7 h-7 stroke-[1.4]" />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-2xl">Your bag is empty</p>
                <p className="text-xs text-[#800f2f]/80 dark:text-[#ffb3c1]/80">
                  Explore the official ZYROG extrait collection to begin.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Continue Browsing</span>
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-2xl bg-white dark:bg-[#220b13] border border-[#590d22]/8 dark:border-[#ffccd5]/8 flex gap-3.5"
              >
                <div className="w-20 h-24 shrink-0 rounded-xl overflow-hidden bg-[#f9e7ec] dark:bg-[#2b1019]">
                  <ProductVisual product={item.product} />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-xl leading-tight truncate">
                        {item.product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.product.name}`}
                        className="text-[#800f2f]/60 hover:text-red-600 dark:hover:text-red-400 cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] font-mono text-[#800f2f] dark:text-[#ffb3c1] mt-0.5">
                      {item.ml}ML · Rs. {item.unitPrice.toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center rounded-xl bg-[#fff0f3] dark:bg-[#2d101a]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 hover:text-[#a4133c] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 hover:text-[#a4133c] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-semibold">
                      Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer totals */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 bg-[#fff0f3] dark:bg-[#14050a] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#590d22]/75 dark:text-[#ffccd5]/75">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#590d22]/75 dark:text-[#ffccd5]/75">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-sm font-semibold">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">
                  Rs. {(subtotal + shippingFee).toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full py-3.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] hover:bg-[#800f2f] dark:hover:bg-[#c9184a] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onViewCart();
              }}
              className="w-full py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#800f2f] dark:text-[#ffb3c1] hover:underline transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>View Full Bag</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
