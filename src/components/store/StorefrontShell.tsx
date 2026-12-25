import React, { useState } from 'react';
import {
  ShoppingBag,
  Menu,
  X,
  Instagram,
  Phone,
  Mail,
  MapPin,
  Clock,
  Search,
  Heart,
  User,
  Truck,
  HelpCircle,
  LogOut,
  ShieldCheck,
  FileText,
  RefreshCw,
  ChevronRight,
  Scale,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { WebsiteConfig } from '../../types/storefront';
import { AuthUser } from '../../api/auth';
import { PWAInstallButton } from '../PWAInstallButton';
import { useStoreMotion } from './StoreMotion';
import { isSoundMuted, setSoundMuted } from '../../utils/audioFeedback';

export type ThemePreference = 'system' | 'light' | 'dark';

interface StorefrontShellProps {
  config: WebsiteConfig;
  currentPath: string;
  onNavigate: (path: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  wishlistCount?: number;
  compareCount?: number;
  onOpenCompare?: () => void;
  themePref?: ThemePreference;
  onChangeTheme?: (pref: ThemePreference) => void;
  currentUser: AuthUser | null;
  onLogout: () => void;
  children: React.ReactNode;
}

export const StorefrontShell: React.FC<StorefrontShellProps> = ({
  config,
  currentPath,
  onNavigate,
  cartCount,
  onOpenCart,
  wishlistCount = 0,
  compareCount = 0,
  onOpenCompare,
  currentUser,
  onLogout,
  children,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const { bagPulseKey } = useStoreMotion();

  const handleToggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const handleLink = (path: string) => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    onNavigate(path);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    handleLink(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const cleanPath = currentPath.split('?')[0];
  const navItems = [
    { label: 'Shop', path: '/shop', active: cleanPath === '/shop' || cleanPath.startsWith('/collection/') },
    { label: 'Scent Finder', path: '/scent-finder', active: cleanPath === '/scent-finder' },
    { label: 'Track Order', path: '/track', active: cleanPath === '/track' },
    { label: 'Our House', path: '/about', active: cleanPath === '/about' },
  ];

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#E8F1EF] text-[#101819] font-sans selection:bg-[#F2A63B]/35 selection:text-[#101819]">
      {/* Slim Announcement Bar */}
      {config.announcementEnabled && config.announcementText && !bannerDismissed && (
        <div className="relative min-h-[36px] py-1.5 px-10 bg-[#062B2F] text-[#E8F1EF] flex items-center justify-center text-xs tracking-[0.06em] font-medium text-center border-b border-[#F2A63B]/20">
          <span className="truncate">{config.announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#E8F1EF]/70 hover:text-[#F2A63B] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Architectural 3-Zone Header */}
      <header className="sticky top-0 z-40 w-full bg-[#E8F1EF]/90 border-b border-[#062B2F]/12 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark & High-Contrast Crest */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-2.5 min-h-[44px] cursor-pointer shrink-0 whitespace-nowrap group"
            aria-label="ZYROG Home"
          >
            <img
              src="/zyrog-logo.svg?v=2"
              alt=""
              width={32}
              height={32}
              className="w-8 h-8 rounded-lg shadow-xs shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-serif text-xl sm:text-2xl font-extrabold tracking-[0.2em] text-[#062B2F] uppercase">
              {config.brandName || 'ZYROG'}
            </span>
          </button>

          {/* Zone 2: Clean Editorial Text Links (No Boxes/Pills) */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLink(item.path)}
                className={`relative min-h-[44px] py-2 text-xs font-semibold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  item.active ? 'text-[#062B2F]' : 'text-[#101819]/75 hover:text-[#062B2F]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-2 h-[2px] rounded-full transition-all duration-200 ${
                    item.active ? 'bg-[#F2A63B] opacity-100' : 'bg-[#6C5CE7]/40 opacity-0'
                  }`}
                />
              </button>
            ))}
          </nav>

          {/* Zone 3: Search, Utility & Primary Saffron Bag CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search perfumes"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#062B2F] hover:bg-[#062B2F]/8 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {compareCount > 0 && onOpenCompare && (
              <button
                type="button"
                onClick={onOpenCompare}
                aria-label={`Compare ${compareCount} perfumes`}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#062B2F]/15 bg-white text-xs font-semibold text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer whitespace-nowrap"
              >
                <Scale className="w-4 h-4 text-[#6C5CE7]" />
                <span>({compareCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={muted ? 'Unmute spray audio' : 'Mute spray audio'}
              title={muted ? 'Unmute spray sound' : 'Mute spray sound'}
              className="hidden lg:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[#062B2F]/80 hover:text-[#062B2F] hover:bg-[#062B2F]/8 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleLink('/account')}
              aria-label="Account and saved wishlist"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#101819] hover:bg-[#062B2F]/8 cursor-pointer whitespace-nowrap"
            >
              {wishlistCount > 0 ? (
                <Heart className="w-4 h-4 text-[#6C5CE7] fill-current" />
              ) : (
                <User className="w-4 h-4 text-[#062B2F]" />
              )}
              <span className="hidden xl:inline">
                {currentUser && currentUser.role === 'CUSTOMER'
                  ? 'Account'
                  : wishlistCount > 0
                  ? `Saved (${wishlistCount})`
                  : 'Account'}
              </span>
            </button>

            {/* Primary Bag Action Target */}
            <motion.button
              key={bagPulseKey}
              type="button"
              data-bag-target="true"
              onClick={onOpenCart}
              initial={bagPulseKey > 0 ? { scale: 1.12 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="min-h-[44px] px-4 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </motion.button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#062B2F] hover:bg-[#062B2F]/8 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar (Desktop & Mobile) */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-[#062B2F]/10 px-4 sm:px-6 lg:px-8 py-3 bg-[#F4FAF9] overflow-hidden"
            >
              <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#062B2F]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by perfume name, amber, citrus, oud, or mood..."
                    autoFocus
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15 focus:outline-none focus:border-[#6C5CE7]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                >
                  Search
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="md:hidden border-t border-[#062B2F]/12 bg-[#E8F1EF] px-4 py-4 space-y-3 shadow-lg"
            >
              <div className="grid grid-cols-1 gap-1">
                {[
                  { label: 'Shop Perfumes', path: '/shop' },
                  { label: 'Scent Finder', path: '/scent-finder' },
                  { label: 'Track Order', path: '/track' },
                  { label: `Saved & Account${wishlistCount > 0 ? ` (${wishlistCount})` : ''}`, path: '/account' },
                  { label: 'Our House', path: '/about' },
                  { label: 'Shipping & Delivery', path: '/shipping' },
                  { label: 'Contact Boutique', path: '/contact' },
                  { label: 'Staff Portal', path: '/login' },
                ].map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleLink(item.path)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl text-left text-sm font-medium text-[#101819] hover:bg-white flex items-center justify-between cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-[#062B2F]/60" />
                  </button>
                ))}
                {compareCount > 0 && onOpenCompare && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenCompare();
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl text-left text-sm font-medium text-[#062B2F] bg-white flex items-center justify-between cursor-pointer"
                  >
                    <span>Compare Selected ({compareCount})</span>
                    <Scale className="w-4 h-4 text-[#6C5CE7]" />
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-[#062B2F]/10 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#062B2F]/20 bg-white text-xs font-medium text-[#062B2F] inline-flex items-center gap-2 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
                </button>

                <PWAInstallButton variant="subtle" label="Install App" />

                {currentUser && currentUser.role === 'CUSTOMER' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="min-h-[44px] px-3 text-xs font-medium text-[#062B2F] cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">{children}</main>

      {/* Deep Teal Editorial Footer */}
      <footer className="mt-16 bg-[#062B2F] text-[#E8F1EF] border-t border-[#F2A63B]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/zyrog-logo.svg?v=2"
                alt=""
                width={36}
                height={36}
                className="w-9 h-9 rounded-lg shrink-0"
              />
              <span className="font-serif text-2xl font-extrabold tracking-[0.2em] text-[#E8F1EF] uppercase">
                {config.brandName || 'ZYROG'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#E8F1EF]/85 max-w-xs">
              Artisanal concentrated extraits compounded in small batches across 18ML, 30ML, and 50ML flacons for discerning fragrance collectors across Pakistan.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#F2A63B]">
              <Instagram className="w-4 h-4" />
              <span>{config.instagramHandle || '@zyrogfragrance'}</span>
            </div>
            <div className="pt-1">
              <PWAInstallButton variant="outline" label="Install Web App" />
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">Collections</h3>
            <ul className="space-y-1 text-sm text-[#E8F1EF]/90">
              {[
                { label: 'All Perfumes', path: '/shop' },
                { label: 'Signature Icons', path: '/shop?filter=signature' },
                { label: "Men's Collection", path: '/shop?filter=men' },
                { label: "Women's Collection", path: '/shop?filter=women' },
                { label: 'Scent Finder', path: '/scent-finder' },
              ].map((link) => (
                <li key={link.path}>
                  <button
                    type="button"
                    onClick={() => handleLink(link.path)}
                    className="min-h-[36px] py-1 hover:text-[#F2A63B] transition-colors cursor-pointer inline-flex items-center gap-1.5 text-left"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-[#6C5CE7] shrink-0" />
                    <span>{link.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">
              Client Care
            </h3>
            <ul className="space-y-1 text-sm text-[#E8F1EF]/90">
              {[
                { label: 'Track Order', path: '/track', Icon: Truck },
                { label: 'Shipping & Delivery', path: '/shipping', Icon: Truck },
                { label: 'Returns & Exchanges', path: '/returns', Icon: RefreshCw },
                { label: 'Support & Contact', path: '/support', Icon: HelpCircle },
                { label: 'Privacy Policy', path: '/privacy', Icon: ShieldCheck },
                { label: 'Terms of Service', path: '/terms', Icon: FileText },
              ].map(({ label, path, Icon }) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => handleLink(path)}
                    className="min-h-[36px] py-1 hover:text-[#F2A63B] transition-colors cursor-pointer inline-flex items-center gap-1.5 text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#F2A63B]/90 shrink-0" />
                    <span>{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">
              Boutique Concierge
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8F1EF]/85">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-1 text-[#F2A63B]" />
                <span>{config.contactAddress}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0 text-[#F2A63B]" />
                <span>{config.contactPhone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 shrink-0 text-[#F2A63B]" />
                <span>{config.contactEmail || 'zyrog.fragrance@gmail.com'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-[#F2A63B]" />
                <span>{config.contactHours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#E8F1EF]/12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#E8F1EF]/75">
            <span>
              © {new Date().getFullYear()} {config.brandName || 'ZYROG'}. All prices in PKR.
            </span>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <span>Nationwide Cash on Delivery &amp; Direct Bank Transfer across Pakistan</span>
              <button
                type="button"
                onClick={() => handleLink('/login')}
                className="text-[#F2A63B]/90 hover:text-[#F2A63B] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Staff Portal
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
