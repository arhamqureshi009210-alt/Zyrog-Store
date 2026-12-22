import React from 'react';
import { X, Plus, Minus, Trash2, ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
  const reduced = useReducedMotion();

  const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
  const threshold = Number(config.freeShippingThresholdPkr) || 0;
  const shippingFee =
    subtotal === 0 || (threshold > 0 && subtotal >= threshold)
      ? 0
      : Number(config.shippingFeePkr) || 0;
  const remaining = threshold > 0 ? Math.max(0, threshold - subtotal) : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end p-0 sm:p-3">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.22 }}
            className="absolute inset-0 bg-[#062B2F]/60 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-label="Shopping Bag"
            initial={reduced ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reduced ? undefined : { x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md h-full sm:rounded-2xl bg-[#E8F1EF] text-[#101819] border border-[#062B2F]/15 flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-white border-b border-[#062B2F]/12 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-[#101819]">Your Bag</h2>
                <p className="text-xs font-mono text-[#0E5960]">
                  {items.reduce((s, i) => s + i.quantity, 0)} item(s)
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#E8F1EF] text-[#062B2F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {items.length > 0 && threshold > 0 && (
              <div className="mx-5 mt-4 p-3.5 rounded-xl bg-white border border-[#062B2F]/10 text-xs">
                {remaining > 0 ? (
                  <p className="text-[#101819]">
                    Add <strong className="font-mono tabular-nums">Rs. {remaining.toLocaleString()}</strong> more for complimentary delivery.
                  </p>
                ) : (
                  <p className="text-[#062B2F] font-semibold">
                    Complimentary nationwide delivery unlocked.
                  </p>
                )}
                <div className="mt-2 h-2 rounded-full w-full bg-[#DCE8E5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#062B2F] transition-all duration-300"
                    style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#062B2F]/10 flex items-center justify-center text-[#062B2F]">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-serif text-2xl font-semibold text-[#101819]">Your bag is empty</p>
                    <p className="text-sm text-[#101819]/70">
                      Explore ZYROG extraits to add your preferred bottle volume.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-6 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer inline-flex items-center gap-2 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Continue Shopping</span>
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.key}
                    className="p-3 rounded-xl bg-white border border-[#062B2F]/12 flex gap-3.5"
                  >
                    <div className="w-20 h-24 shrink-0 rounded-lg overflow-hidden bg-[#DCE8E5]">
                      <ProductVisual product={item.product} />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-xl font-semibold leading-tight truncate text-[#101819]">
                            {item.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label={`Remove ${item.product.name}`}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#101819]/60 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs font-mono text-[#0E5960] mt-0.5">
                          {item.ml}ML · Rs. {item.unitPrice.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center rounded-xl bg-[#E8F1EF]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            aria-label="Decrease quantity"
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:text-[#062B2F] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-mono tabular-nums font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            aria-label="Increase quantity"
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:text-[#062B2F] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-mono tabular-nums font-bold text-[#101819]">
                          Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="px-6 py-5 border-t border-[#062B2F]/12 bg-white space-y-3">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#101819]/75">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[#101819]/75">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums">
                      {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#062B2F]/12 text-base font-bold text-[#101819]">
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
                  className="w-full min-h-[48px] rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewCart();
                  }}
                  className="w-full min-h-[44px] text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:text-[#6C5CE7] cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>View Full Bag</span>
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
