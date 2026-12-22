import React, { useState } from 'react';
import {
  ShoppingBag,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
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
} from 'lucide-react';
import { WebsiteConfig } from '../../types/storefront';
import { AuthUser } from '../../api/auth';
import { ZyrogLogo } from '../ZyrogLogo';
import { PWAInstallButton } from '../PWAInstallButton';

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
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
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
  themePref,
  onChangeTheme,
  currentUser,
  onLogout,
  children,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
    <div className="min-h-screen w-full flex flex-col bg-[#fffbfa] text-[#1c1114] dark:bg-[#12060a] dark:text-[#fff0f3] transition-colors duration-200 font-sans selection:bg-[#ffccd5] selection:text-[#590d22] dark:selection:bg-[#800f2f] dark:selection:text-[#fff0f3]">
      {/* Announcement Bar */}
      {config.announcementEnabled && config.announcementText && !bannerDismissed && (
        <div className="relative min-h-[36px] py-1.5 px-10 bg-[#590d22] text-[#fff0f3] flex items-center justify-center text-xs tracking-wide font-medium text-center">
          <span className="truncate">{config.announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#ffccd5] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Refined 360px-First Sticky Header (Logo, Shop, Track Order, Search, Account, Bag; NO /pos or /admin links) */}
      <header className="sticky top-0 z-40 w-full bg-[#fffbfa]/95 dark:bg-[#16070c]/95 border-b border-[#590d22]/10 dark:border-[#ffccd5]/12 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-2.5 min-h-[44px] cursor-pointer shrink-0 whitespace-nowrap"
            aria-label="ZYROG Home"
          >
            <span className="w-9 h-9 rounded-lg flex items-center justify-center bg-white border border-[#590d22]/15 dark:border-[#ffccd5]/25 overflow-hidden shrink-0">
              <ZyrogLogo size={26} showText={false} />
            </span>
            <span className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.18em] text-[#590d22] dark:text-[#fff0f3] uppercase">
              {config.brandName || 'ZYROG'}
            </span>
          </button>

          {/* Desktop Primary Nav + Inline Search */}
          <nav className="hidden md:flex items-center gap-2" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => handleLink('/shop')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                cleanPath === '/shop'
                  ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c]'
                  : 'text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#590d22]/6 dark:hover:bg-[#33111c]'
              }`}
            >
              Shop
            </button>

            <button
              type="button"
              onClick={() => handleLink('/track')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                cleanPath === '/track'
                  ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c]'
                  : 'text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#590d22]/6 dark:hover:bg-[#33111c]'
              }`}
            >
              Track Order
            </button>

            <button
              type="button"
              onClick={() => handleLink('/scent-finder')}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                cleanPath === '/scent-finder'
                  ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c]'
                  : 'text-[#590d22] dark:text-[#ffccd5] hover:bg-[#590d22]/6 dark:hover:bg-[#33111c]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#b08d57]" />
              <span>Scent Finder</span>
            </button>

            <form onSubmit={handleSearchSubmit} className="relative ml-2">
              <Search className="w-4 h-4 text-[#590d22]/60 dark:text-[#ffccd5]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search perfumes or notes..."
                aria-label="Search perfumes"
                className="w-52 xl:w-64 min-h-[40px] pl-9 pr-3 rounded-xl text-sm bg-[#f9f1f3] dark:bg-[#220d14] border border-[#590d22]/12 dark:border-[#ffccd5]/15 text-[#1c1114] dark:text-[#fff0f3] placeholder:text-[#1c1114]/50 dark:placeholder:text-[#ffccd5]/50 focus:border-[#590d22] dark:focus:border-[#ff8fa3] focus:outline-none"
              />
            </form>
          </nav>

          {/* Actions: Compare, Account/Wishlist, Search (mobile), Bag, Menu (mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {compareCount > 0 && onOpenCompare && (
              <button
                type="button"
                onClick={onOpenCompare}
                aria-label={`Compare ${compareCount} perfumes`}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#590d22]/15 dark:border-[#ffccd5]/20 text-xs font-medium text-[#590d22] dark:text-[#ffccd5] hover:bg-[#590d22]/6 cursor-pointer"
              >
                <Scale className="w-4 h-4 text-[#b08d57]" />
                <span>Compare ({compareCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleLink('/account')}
              aria-label="Account and saved wishlist"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#590d22]/6 dark:hover:bg-[#33111c] cursor-pointer"
            >
              {wishlistCount > 0 ? (
                <Heart className="w-4 h-4 text-[#590d22] dark:text-[#ff8fa3] fill-current" />
              ) : (
                <User className="w-4 h-4" />
              )}
              <span className="hidden lg:inline">
                {currentUser && currentUser.role === 'CUSTOMER' ? 'Account' : wishlistCount > 0 ? `Saved (${wishlistCount})` : 'Account'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#590d22]/8 cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#590d22] hover:bg-[#73122d] dark:bg-[#a4133c] dark:hover:bg-[#c9184a] text-[#fffbfa] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#590d22]/8 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search */}
        {searchOpen && (
          <div className="md:hidden border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 px-4 py-3 bg-[#fffbfa] dark:bg-[#19080e]">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search perfumes or notes..."
                autoFocus
                className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm bg-[#f9f1f3] dark:bg-[#240d15] border border-[#590d22]/15 dark:border-[#ffccd5]/15 focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#590d22] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Find
              </button>
            </form>
          </div>
        )}

        {/* Mobile Simple Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#590d22]/10 dark:border-[#ffccd5]/12 bg-[#fffbfa] dark:bg-[#19080e] px-4 py-4 space-y-3 shadow-lg">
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
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-left text-sm font-medium text-[#1c1114] dark:text-[#fff0f3] hover:bg-[#f9f1f3] dark:hover:bg-[#270e16] flex items-center justify-between cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#590d22]/50 dark:text-[#ffccd5]/50" />
                </button>
              ))}
              {compareCount > 0 && onOpenCompare && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCompare();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-left text-sm font-medium text-[#590d22] dark:text-[#ffccd5] bg-[#fff0f3] dark:bg-[#270e16] flex items-center justify-between cursor-pointer"
                >
                  <span>Compare Selected ({compareCount})</span>
                  <Scale className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f9f1f3] dark:bg-[#270e16]">
                {([
                  { id: 'system', label: 'Auto', Icon: Monitor },
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs cursor-pointer inline-flex items-center gap-1.5 ${
                      themePref === id
                        ? 'bg-[#590d22] text-white font-semibold'
                        : 'text-[#590d22] dark:text-[#ffccd5]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <PWAInstallButton variant="subtle" label="Install App" className="min-h-[44px]" />

              {currentUser && currentUser.role === 'CUSTOMER' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="min-h-[44px] px-3 text-xs font-medium text-[#800f2f] dark:text-[#ff8fa3] cursor-pointer inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">{children}</main>

      {/* Editorial Wine Footer (POS/Admin strictly excluded) */}
      <footer className="mt-16 bg-[#590d22] text-[#fff0f3] dark:bg-[#19070d] border-t border-[#ffccd5]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg flex items-center justify-center bg-white overflow-hidden">
                <ZyrogLogo size={26} showText={false} />
              </span>
              <span className="font-serif text-2xl font-semibold tracking-[0.18em] text-[#fff0f3] uppercase">
                {config.brandName || 'ZYROG'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#ffccd5]/90 max-w-xs">
              Artisanal concentrated perfumes bottled fresh in 18ML, 30ML, and 50ML flacons with nationwide delivery across Pakistan.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#ffb3c1]">
              <Instagram className="w-4 h-4" />
              <span>{config.instagramHandle || '@zyrogfragrance'}</span>
            </div>
            <div className="pt-1">
              <PWAInstallButton
                variant="outline"
                label="Install Web App"
                className="min-h-[44px] !rounded-xl !bg-[#800f2f] !text-[#fff0f3] !border-[#ff8fa3]/35 hover:!bg-[#a4133c]"
              />
            </div>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#d9c39e]">Shop</h3>
            <ul className="space-y-1 text-sm text-[#fff0f3]/90">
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
                    className="min-h-[36px] py-1 hover:text-[#ffb3c1] transition-colors cursor-pointer inline-flex items-center gap-1.5 text-left"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-[#ff8fa3]/75 shrink-0" />
                    <span>{link.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#d9c39e]">Client Care</h3>
            <ul className="space-y-1 text-sm text-[#fff0f3]/90">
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
                    className="min-h-[36px] py-1 hover:text-[#ffb3c1] transition-colors cursor-pointer inline-flex items-center gap-1.5 text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#ff8fa3]/85 shrink-0" />
                    <span>{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#d9c39e]">Contact</h3>
            <ul className="space-y-2.5 text-sm text-[#ffccd5]/90">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-1 text-[#ff8fa3]" />
                <span>{config.contactAddress}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0 text-[#ff8fa3]" />
                <span>{config.contactPhone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 shrink-0 text-[#ff8fa3]" />
                <span>{config.contactEmail}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-[#ff8fa3]" />
                <span>{config.contactHours}</span>
              </li>
            </ul>

            <div className="pt-1 hidden md:block">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#400818] dark:bg-[#2a0f18]">
                {([
                  { id: 'system', label: 'Auto', Icon: Monitor },
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      themePref === id
                        ? 'bg-[#ffccd5] text-[#590d22] font-semibold'
                        : 'text-[#ffccd5]/85 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#ffccd5]/12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#ffccd5]/80">
            <span>© {new Date().getFullYear()} {config.brandName || 'ZYROG'}. All prices in PKR.</span>
            <span>Cash on Delivery &amp; Bank Transfer across Pakistan</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
