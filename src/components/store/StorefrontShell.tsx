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
  Home,
  Sparkles,
  Crown,
  Info,
  Truck,
  HelpCircle,
  LogOut,
  ShieldCheck,
  FileText,
  RefreshCw,
  ChevronRight,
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
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  currentUser: AuthUser | null;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { label: 'Collection', path: '/shop', Icon: Sparkles },
  { label: 'Signatures', path: '/shop?filter=signature', Icon: Crown },
  { label: 'House', path: '/about', Icon: Info },
  { label: 'Track', path: '/track', Icon: Truck },
  { label: 'Support', path: '/support', Icon: HelpCircle },
];

export const StorefrontShell: React.FC<StorefrontShellProps> = ({
  config,
  currentPath,
  onNavigate,
  cartCount,
  onOpenCart,
  themePref,
  onChangeTheme,
  currentUser,
  onLogout,
  children,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLink = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#fff7f8] text-[#2b0b15] dark:bg-[#12060a] dark:text-[#fff0f3] transition-colors duration-300 font-sans selection:bg-[#ffccd5] selection:text-[#590d22] dark:selection:bg-[#800f2f] dark:selection:text-[#fff0f3]">
      {/* Slim Dismissible Announcement Bar */}
      {config.announcementEnabled && config.announcementText && !bannerDismissed && (
        <div className="relative h-8 px-10 bg-[#590d22] text-[#fff0f3] flex items-center justify-center text-[10px] tracking-[0.2em] uppercase font-medium">
          <span className="truncate">{config.announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#ffccd5] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sleek Floating Rounded Maison Navigation Ribbon (NO POS/Admin links anywhere) */}
      <header className="sticky top-0 z-40 w-full px-3 sm:px-5 pt-2.5 pb-1.5 pointer-events-none">
        <div className="pointer-events-auto max-w-7xl mx-auto h-14 md:h-[60px] px-4 sm:px-6 rounded-2xl bg-[#fffafb]/94 dark:bg-[#1c0910]/94 border border-[#590d22]/12 dark:border-[#ffccd5]/12 shadow-[0_10px_30px_-14px_rgba(89,13,34,0.2)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)] backdrop-blur-md flex items-center justify-between gap-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="flex items-center gap-2.5 group cursor-pointer shrink-0 whitespace-nowrap"
            aria-label="ZYROG Home"
          >
            <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-[#590d22]/15 dark:border-[#ffccd5]/25 overflow-hidden shrink-0">
              <ZyrogLogo size={24} showText={false} />
            </span>
            <span className="font-serif text-xl md:text-2xl font-semibold tracking-[0.2em] text-[#590d22] dark:text-[#fff0f3] uppercase">
              {config.brandName || 'ZYROG'}
            </span>
          </button>

          {/* Zone 2: Minimal Typography Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ label, path, Icon }) => {
              const isActive =
                path === '/shop'
                  ? currentPath === '/shop'
                  : currentPath === path.split('?')[0] && path.indexOf('?') === -1;
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => handleLink(path)}
                  className={`px-3.5 py-2 rounded-xl text-[11px] font-medium tracking-[0.12em] uppercase transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] dark:text-[#fff0f3]'
                      : 'text-[#590d22]/75 hover:text-[#590d22] hover:bg-[#ffccd5]/30 dark:text-[#ffccd5]/78 dark:hover:text-[#fff0f3] dark:hover:bg-[#33111c]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 stroke-[1.7] shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Bag Action + Compact App + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:block">
              <PWAInstallButton
                variant="subtle"
                label="App"
                className="!rounded-xl !py-2 !px-3 !text-[10px]"
              />
            </div>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#590d22] hover:bg-[#800f2f] dark:bg-[#ffccd5] dark:hover:bg-[#fff0f3] text-[#fff0f3] dark:text-[#590d22] text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 stroke-[1.9]" />
              <span className="hidden sm:inline">Bag</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-xl text-[#590d22] dark:text-[#fff0f3] hover:bg-[#ffccd5]/30 dark:hover:bg-[#33111c] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Floating Drawer */}
        {mobileMenuOpen && (
          <div className="pointer-events-auto lg:hidden mt-2 max-w-7xl mx-auto rounded-2xl bg-[#fffafb] dark:bg-[#19080e] border border-[#590d22]/15 dark:border-[#ffccd5]/15 shadow-2xl p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleLink('/')}
                className="text-left text-xs font-medium uppercase tracking-[0.14em] px-3 py-2.5 rounded-xl bg-[#fff0f3] dark:bg-[#270e16] text-[#590d22] dark:text-[#fff0f3] cursor-pointer flex items-center gap-2"
              >
                <Home className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                <span>Home</span>
              </button>
              {NAV_ITEMS.map(({ label, path, Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => handleLink(path)}
                  className="text-left text-xs font-medium uppercase tracking-[0.14em] px-3 py-2.5 rounded-xl bg-[#fff0f3] dark:bg-[#270e16] text-[#590d22] dark:text-[#fff0f3] cursor-pointer flex items-center gap-2"
                >
                  <Icon className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                  <span>{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleLink('/contact')}
                className="text-left text-xs font-medium uppercase tracking-[0.14em] px-3 py-2.5 rounded-xl bg-[#fff0f3] dark:bg-[#270e16] text-[#590d22] dark:text-[#fff0f3] cursor-pointer flex items-center gap-2"
              >
                <Mail className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                <span>Contact</span>
              </button>
              <button
                type="button"
                onClick={() => handleLink('/cart')}
                className="text-left text-xs font-medium uppercase tracking-[0.14em] px-3 py-2.5 rounded-xl bg-[#fff0f3] dark:bg-[#270e16] text-[#590d22] dark:text-[#fff0f3] cursor-pointer flex items-center gap-2"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                <span>Bag ({cartCount})</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 flex flex-col gap-3">
              <PWAInstallButton
                variant="primary"
                label="Install ZYROG App"
                className="w-full !rounded-xl"
              />

              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#fff0f3] dark:bg-[#270e16]">
                  {([
                    { id: 'system', label: 'Auto', Icon: Monitor },
                    { id: 'light', label: 'Light', Icon: Sun },
                    { id: 'dark', label: 'Dark', Icon: Moon },
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeTheme(id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] uppercase tracking-wider cursor-pointer inline-flex items-center gap-1 ${
                        themePref === id
                          ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] font-semibold'
                          : 'text-[#800f2f] dark:text-[#ffb3c1]'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {currentUser && currentUser.role === 'CUSTOMER' && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="text-xs uppercase tracking-wider text-[#800f2f] dark:text-[#ff8fa3] cursor-pointer inline-flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className={`flex-1 w-full ${currentPath === '/' ? '-mt-[72px] md:-mt-[76px]' : 'pt-2'}`}>
        {children}
      </main>

      {/* Sculpted Rounded Editorial Footer (POS/Admin completely hidden) */}
      <footer className="mt-14 px-3 sm:px-5 pb-4">
        <div className="max-w-7xl mx-auto rounded-[2rem] bg-[#590d22] text-[#fff0f3] dark:bg-[#19070d] border border-[#ffccd5]/15 overflow-hidden">
          <div className="px-6 sm:px-10 md:px-14 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            {/* Brand & Install */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-white overflow-hidden">
                  <ZyrogLogo size={28} showText={false} />
                </span>
                <span className="font-serif text-2xl font-semibold tracking-[0.2em] text-[#fff0f3] uppercase">
                  {config.brandName || 'ZYROG'}
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[#ffccd5]/85 max-w-xs">
                Contemporary fine perfumery poured in concentrated extrait strengths for unmistakable character and lasting wear.
              </p>
              <div className="flex items-center gap-2 pt-1 text-xs text-[#ffb3c1]">
                <Instagram className="w-3.5 h-3.5" />
                <span>{config.instagramHandle || '@zyrogfragrance'}</span>
              </div>
              <div className="pt-2">
                <PWAInstallButton
                  variant="outline"
                  label="Install Web App"
                  className="!rounded-xl !bg-[#800f2f] !text-[#fff0f3] !border-[#ff8fa3]/35 hover:!bg-[#a4133c]"
                />
              </div>
            </div>

            {/* Explore */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#ff8fa3]">
                Collections
              </h3>
              <ul className="space-y-2.5 text-xs text-[#fff0f3]/90">
                {[
                  { label: 'All Extraits', path: '/shop' },
                  { label: 'Signature Icons', path: '/shop?filter=signature' },
                  { label: "Men's Line", path: '/shop?filter=men' },
                  { label: "Women's Line", path: '/shop?filter=women' },
                  { label: 'Unisex Editions', path: '/shop?filter=unisex' },
                ].map((link) => (
                  <li key={link.path}>
                    <button
                      type="button"
                      onClick={() => handleLink(link.path)}
                      className="hover:text-[#ffb3c1] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ChevronRight className="w-3 h-3 text-[#ff8fa3]/75 shrink-0" />
                      <span>{link.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Care & Policies */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#ff8fa3]">
                Client Care
              </h3>
              <ul className="space-y-2.5 text-xs text-[#fff0f3]/90">
                {[
                  { label: 'Track Your Order', path: '/track', Icon: Truck },
                  { label: 'Support & Help Center', path: '/support', Icon: HelpCircle },
                  { label: '7-Day Returns & Exchanges', path: '/returns', Icon: RefreshCw },
                  { label: 'Privacy Policy', path: '/privacy', Icon: ShieldCheck },
                  { label: 'Terms of Service', path: '/terms', Icon: FileText },
                ].map(({ label, path, Icon }) => (
                  <li key={path}>
                    <button
                      type="button"
                      onClick={() => handleLink(path)}
                      className="hover:text-[#ffb3c1] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Icon className="w-3 h-3 text-[#ff8fa3]/80 shrink-0" />
                      <span>{label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Boutique + Theme */}
            <div className="lg:col-span-3 space-y-4">
              <h3 className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#ff8fa3]">
                Boutique
              </h3>
              <ul className="space-y-2.5 text-xs text-[#ffccd5]/90">
                <li className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#ff8fa3]" />
                  <span>{config.contactAddress}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-[#ff8fa3]" />
                  <span>{config.contactPhone}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#ff8fa3]" />
                  <span>{config.contactEmail}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-[#ff8fa3]" />
                  <span>{config.contactHours}</span>
                </li>
              </ul>

              <div className="pt-1">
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
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                        themePref === id
                          ? 'bg-[#ffccd5] text-[#590d22] font-semibold'
                          : 'text-[#ffccd5]/80 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#ffccd5]/12 px-6 sm:px-10 md:px-14 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#ffccd5]/75">
            <span>
              © {new Date().getFullYear()} {config.brandName || 'ZYROG'} Fragrance House. All rights reserved.
            </span>
            <span>Nationwide Cash on Delivery · 7-Day Verified Receipt Care</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
