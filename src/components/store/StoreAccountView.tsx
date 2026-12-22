import React, { useEffect, useState } from 'react';
import {
  Heart,
  LogIn,
  LogOut,
  Package,
  UserPlus,
  User,
  Loader2,
  ArrowRight,
  Truck,
} from 'lucide-react';
import { authApi, AuthUser } from '../../api/auth';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { OnlineOrder, StorefrontProduct } from '../../types/storefront';
import { SculpturalProductCard } from './SculpturalProductCard';
import { LineRevealHeading } from './StoreMotion';

interface StoreAccountViewProps {
  currentUser: AuthUser | null;
  products: StorefrontProduct[];
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onLoginSuccess: (user: AuthUser) => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

export const StoreAccountView: React.FC<StoreAccountViewProps> = ({
  currentUser,
  products,
  wishlistIds,
  onToggleWishlist,
  compareIds,
  onToggleCompare,
  onLoginSuccess,
  onLogout,
  onNavigate,
  onAddToCart,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const wishlistedProducts = products.filter((p) => wishlistIds.includes(p.id));

  useEffect(() => {
    if (!currentUser) {
      setOrders([]);
      return;
    }
    let active = true;
    setOrdersLoading(true);
    onlineOrdersApi
      .getMyOrders()
      .then((res) => {
        if (active && Array.isArray(res)) setOrders(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setOrdersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await authApi.registerCustomer({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
            })
          : await authApi.login({
              email: email.trim(),
              password,
            });
      if (res?.user) {
        onLoginSuccess(res.user);
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to sign in. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-12">
      {/* Header */}
      <div className="rounded-3xl bg-[#062B2F] text-[#E8F1EF] p-6 sm:p-10 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold">
            Client Sanctuary
          </p>
          <LineRevealHeading
            as="h1"
            lines={[currentUser ? `Welcome, ${currentUser.fullName}` : 'Your ZYROG Account & Saved']}
            className="text-3xl sm:text-5xl font-semibold text-[#E8F1EF]"
          />
          <p className="text-base text-[#E8F1EF]/80 max-w-2xl">
            Manage your saved wishlist fragrances and view past online orders.
          </p>
        </div>

        {currentUser && (
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-5 rounded-xl bg-[#0A373C] hover:bg-[#0E5960] border border-[#E8F1EF]/20 text-xs font-semibold uppercase tracking-[0.14em] text-[#E8F1EF] inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#F2A63B]" />
            <span>Sign Out</span>
          </button>
        )}
      </div>

      {/* Account Auth or Order History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-5">
          {currentUser ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#E8F1EF] flex items-center justify-center text-[#062B2F]">
                  <User className="w-5 h-5 text-[#6C5CE7]" />
                </div>
                <div>
                  <p className="font-serif text-2xl font-semibold text-[#101819]">
                    {currentUser.fullName}
                  </p>
                  <p className="text-sm text-[#101819]/70">{currentUser.email}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-[#062B2F]/10 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/shop')}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Shop Perfumes</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/track')}
                  className="min-h-[44px] px-5 rounded-xl bg-[#062B2F] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Truck className="w-4 h-4 text-[#F2A63B]" />
                  <span>Track Order</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#E8F1EF]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setAuthError(null);
                  }}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                    mode === 'signin' ? 'bg-[#062B2F] text-[#E8F1EF]' : 'text-[#101819]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setAuthError(null);
                  }}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                    mode === 'register' ? 'bg-[#062B2F] text-[#E8F1EF]' : 'text-[#101819]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                      Full Name *
                    </span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full min-h-[46px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 focus:outline-none focus:border-[#6C5CE7]"
                    />
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                    Email Address *
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full min-h-[46px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 focus:outline-none focus:border-[#6C5CE7]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                    Password *
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[46px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 focus:outline-none focus:border-[#6C5CE7]"
                  />
                </label>

                {authError && (
                  <p className="text-sm text-red-700 font-medium">{authError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : mode === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>{mode === 'register' ? 'Create Account' : 'Sign In'}</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Order History */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#101819] inline-flex items-center gap-2">
              <Package className="w-5 h-5 text-[#6C5CE7]" />
              <span>Order History</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/track')}
              className="text-xs font-semibold text-[#0E5960] hover:text-[#6C5CE7] cursor-pointer"
            >
              Track by Order # →
            </button>
          </div>

          {!currentUser ? (
            <div className="rounded-2xl p-6 bg-[#F5FAF9] border border-[#062B2F]/10 space-y-2 text-sm text-[#101819]/80">
              <p className="font-semibold text-[#101819]">
                Sign in to view past orders saved to your account.
              </p>
              <p>
                Ordered as a guest? Use the{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/track')}
                  className="font-semibold text-[#062B2F] underline cursor-pointer"
                >
                  Track Order
                </button>{' '}
                page with your order number and phone number anytime.
              </p>
            </div>
          ) : ordersLoading ? (
            <div className="py-10 text-center text-sm text-[#101819]/70 inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#6C5CE7]" />
              <span>Loading your orders...</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl p-6 bg-[#F5FAF9] border border-[#062B2F]/10 space-y-3">
              <p className="text-base text-[#101819]/80">You have not placed an account order yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="min-h-[44px] px-5 rounded-xl bg-[#062B2F] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl p-4 bg-[#F5FAF9] border border-[#062B2F]/12 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-[#062B2F]">{ord.orderNumber}</span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#062B2F] text-[#E8F1EF] text-xs font-mono">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#101819]/70 mt-1">
                      {new Date(ord.createdAt).toLocaleDateString()} · {ord.items.length} item(s) · {ord.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-[#101819] tabular-nums">
                      Rs. {Number(ord.grandTotal || 0).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `/track?order=${encodeURIComponent(ord.orderNumber)}&phone=${encodeURIComponent(
                            ord.customerPhone || ''
                          )}`
                        )
                      }
                      className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#062B2F]/20 text-xs font-semibold text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer"
                    >
                      Track
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Wishlist Section */}
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold inline-flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-[#6C5CE7]" />
              <span>Saved Scents ({wishlistedProducts.length})</span>
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#101819]">
              Your Saved Perfumes
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[44px] px-5 rounded-xl border border-[#062B2F]/20 text-xs font-semibold text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer"
          >
            Browse More
          </button>
        </div>

        {wishlistedProducts.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#062B2F]/12 p-10 text-center space-y-3">
            <p className="font-serif text-2xl font-semibold text-[#101819]">No saved scents yet</p>
            <p className="text-base text-[#101819]/75 max-w-md mx-auto">
              Tap the heart icon on any ZYROG perfume card to keep your favorites ready here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wishlistedProducts.map((prod) => (
              <SculpturalProductCard
                key={prod.id}
                product={prod}
                isWishlisted={true}
                onToggleWishlist={onToggleWishlist}
                isCompared={compareIds.includes(prod.id)}
                onToggleCompare={onToggleCompare}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
