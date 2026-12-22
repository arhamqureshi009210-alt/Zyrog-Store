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
  Compass,
  Scale,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { WebsiteConfig } from '../../types/storefront';
import { AuthUser } from '../../api/auth';
import { ZyrogLogo } from '../ZyrogLogo';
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

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#E8F1EF] text-[#101819] font-sans selection:bg-[#F2A63B]/35 selection:text-[#101819]">
      {/* Announcement Bar */}
      {config.announcementEnabled && config.announcementText && !bannerDismissed && (
        <div className="relative min-h-[38px] py-2 px-10 bg-[#062B2F] text-[#E8F1EF] flex items-center justify-center text-xs tracking-wide font-medium text-center border-b border-[#F2A63B]/20">
          <span className="truncate">{config.announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#E8F1EF]/75 hover:text-[#F2A63B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pearl Sticky Header */}
      <header className="sticky top-0 z-40 w-full bg-[#E8F1EF]/95 border-b border-[#062B2F]/12 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-2.5 min-h-[44px] cursor-pointer shrink-0 whitespace-nowrap"
            aria-label="ZYROG Home"
          >
            <span className="w-9 h-9 rounded-lg flex items-center justify-center bg-white border border-[#062B2F]/15 overflow-hidden shrink-0">
              <ZyrogLogo size={26} showText={false} />
            </span>
            <span className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.18em] text-[#062B2F] uppercase">
              {config.brandName || 'ZYROG'}
            </span>
          </button>

          {/* Desktop Primary Nav + Search */}
          <nav className="hidden md:flex items-center gap-1.5" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => handleLink('/shop')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                cleanPath === '/shop'
                  ? 'bg-[#062B2F] text-[#E8F1EF]'
                  : 'text-[#101819] hover:bg-[#062B2F]/8'
              }`}
            >
              Shop
            </button>

            <button
              type="button"
              onClick={() => handleLink('/track')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                cleanPath === '/track'
                  ? 'bg-[#062B2F] text-[#E8F1EF]'
                  : 'text-[#101819] hover:bg-[#062B2F]/8'
              }`}
            >
              Track Order
            </button>

            <button
              type="button"
              onClick={() => handleLink('/scent-finder')}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                cleanPath === '/scent-finder'
                  ? 'bg-[#062B2F] text-[#E8F1EF]'
                  : 'text-[#062B2F] hover:bg-[#062B2F]/8'
              }`}
            >
              <Compass className="w-4 h-4 text-[#6C5CE7]" />
              <span>Scent Finder</span>
            </button>

            <form onSubmit={handleSearchSubmit} className="relative ml-2">
              <Search className="w-4 h-4 text-[#062B2F]/65 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search perfumes or notes..."
                aria-label="Search perfumes"
                className="w-48 xl:w-64 min-h-[42px] pl-9 pr-3 rounded-xl text-sm bg-white border border-[#062B2F]/15 text-[#101819] placeholder:text-[#101819]/50 focus:border-[#6C5CE7] focus:outline-none"
              />
            </form>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {compareCount > 0 && onOpenCompare && (
              <button
                type="button"
                onClick={onOpenCompare}
                aria-label={`Compare ${compareCount} perfumes`}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#062B2F]/15 bg-white text-xs font-semibold text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer"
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
              className="hidden lg:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-[#062B2F] hover:bg-[#062B2F]/8 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleLink('/account')}
              aria-label="Account and saved wishlist"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#101819] hover:bg-[#062B2F]/8 cursor-pointer"
            >
              {wishlistCount > 0 ? (
                <Heart className="w-4 h-4 text-[#6C5CE7] fill-current" />
              ) : (
                <User className="w-4 h-4 text-[#062B2F]" />
              )}
              <span className="hidden lg:inline">
                {currentUser && currentUser.role === 'CUSTOMER'
                  ? 'Account'
                  : wishlistCount > 0
                  ? `Saved (${wishlistCount})`
                  : 'Account'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#062B2F] hover:bg-[#062B2F]/8 cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Bag Button Target for Flying Drop Animation */}
            <motion.button
              key={bagPulseKey}
              type="button"
              data-bag-target="true"
              onClick={onOpenCart}
              initial={bagPulseKey > 0 ? { scale: 1.12 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="min-h-[44px] px-4 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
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

        {/* Mobile Expandable Search */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-[#062B2F]/10 px-4 py-3 bg-[#E8F1EF] overflow-hidden"
            >
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search perfumes or notes..."
                  autoFocus
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15 focus:outline-none focus:border-[#6C5CE7]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Find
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
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { label: 'Shop Perfumes', path: '/shop' },
                  { label: 'Track Order', path: '/track' },
                  { label: 'Scent Finder', path: '/scent-finder' },
                  { label: `Saved & Account${wishlistCount > 0 ? ` (${wishlistCount})` : ''}`, path: '/account' },
                  { label: 'Shipping & Delivery', path: '/shipping' },
                  { label: 'Contact Boutique', path: '/contact' },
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

      {/* Deep Teal Editorial Footer (POS/Admin strictly excluded) */}
      <footer className="mt-16 bg-[#062B2F] text-[#E8F1EF] border-t border-[#F2A63B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg flex items-center justify-center bg-white overflow-hidden">
                <ZyrogLogo size={26} showText={false} />
              </span>
              <span className="font-serif text-2xl font-semibold tracking-[0.18em] text-[#E8F1EF] uppercase">
                {config.brandName || 'ZYROG'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#E8F1EF]/85 max-w-xs">
              Artisanal concentrated perfumes bottled fresh in 18ML, 30ML, and 50ML flacons with nationwide delivery across Pakistan.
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
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">Shop</h3>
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
              Contact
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
                <span>{config.contactEmail}</span>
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
            <span>Cash on Delivery &amp; Bank Transfer across Pakistan</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
