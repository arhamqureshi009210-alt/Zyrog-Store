import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  LayoutDashboard,
  Boxes,
  Settings as SettingsIcon,
  LogOut,
  ShieldCheck,
  UserCheck,
  WifiOff,
  RefreshCw,
  Sparkles,
  Globe,
  Palette,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import { BusinessSettings } from '../types/pos';
import { AuthUser } from '../api/auth';
import { ZyrogLogo } from './ZyrogLogo';
import { offlineManager } from '../utils/offlineManager';

export type ActiveTab =
  | 'pos'
  | 'online-orders'
  | 'dashboard'
  | 'reports'
  | 'inventory'
  | 'catalog'
  | 'website-editor'
  | 'settings';

interface HeaderProps {
  settings: BusinessSettings;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentUser: AuthUser | null;
  onLogout: () => void;
  onResetData: () => void;
  cartCount: number;
  pendingOnlineOrdersCount?: number;
  onOpenStorefront?: () => void;
}

interface NavGroup {
  groupLabel: string;
  items: Array<{
    id: ActiveTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
    badge?: number;
    badgeTone?: 'light' | 'alert';
  }>;
}

export const Header: React.FC<HeaderProps> = ({
  settings,
  activeTab,
  onSelectTab,
  currentUser,
  onLogout,
  onResetData,
  cartCount,
  pendingOnlineOrdersCount = 0,
  onOpenStorefront,
}) => {
  const isAdmin = currentUser?.role === 'ADMIN';

  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void handleSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    setQueuedCount(offlineManager.getQueuedSales().length);
    const interval = setInterval(() => {
      setQueuedCount(offlineManager.getQueuedSales().length);
    }, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await offlineManager.syncQueuedSales();
      setQueuedCount(offlineManager.getQueuedSales().length);
      if (res.success > 0) {
        onResetData();
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const navGroups: NavGroup[] = [
    {
      groupLabel: 'Sell',
      items: [
        {
          id: 'pos',
          label: 'POS',
          Icon: ShoppingBag,
          badge: cartCount > 0 ? cartCount : undefined,
          badgeTone: 'light',
        },
        {
          id: 'online-orders',
          label: 'Orders',
          Icon: Globe,
          badge: pendingOnlineOrdersCount > 0 ? pendingOnlineOrdersCount : undefined,
          badgeTone: 'alert',
        },
      ],
    },
    {
      groupLabel: 'Stock',
      items: [
        { id: 'inventory', label: 'Inventory', Icon: Boxes },
        { id: 'catalog', label: 'Catalog', Icon: Sparkles, adminOnly: true },
      ],
    },
    {
      groupLabel: 'Finance',
      items: [
        { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard, adminOnly: true },
        { id: 'reports', label: 'Reports', Icon: BarChart3, adminOnly: true },
      ],
    },
    {
      groupLabel: 'System',
      items: [
        { id: 'website-editor', label: 'Store CMS', Icon: Palette, adminOnly: true },
        { id: 'settings', label: 'Settings', Icon: SettingsIcon, adminOnly: true },
      ],
    },
  ];

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.adminOnly || isAdmin),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <header className="bg-[#16070c] border-b border-[#3a1220] px-3 sm:px-5 py-2 select-none shrink-0 relative z-20">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-white border border-[#ffccd5]/30 flex items-center justify-center overflow-hidden shrink-0">
            <ZyrogLogo size={26} showText={false} />
          </div>
          <span className="font-serif text-base sm:text-lg font-extrabold text-[#fff0f3] tracking-[0.16em] uppercase whitespace-nowrap">
            {settings.businessName || 'ZYROG'}
          </span>
        </div>

        {/* Zone 2: Categorized Navigation Groups */}
        <nav
          aria-label="Portal sections"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full py-0.5"
        >
          {visibleGroups.map((group, gIdx) => (
            <div
              key={group.groupLabel}
              className={`flex items-center gap-1 shrink-0 ${
                gIdx > 0 ? 'pl-2 ml-1 border-l border-[#4a1829]' : ''
              }`}
            >
              <span className="hidden 2xl:inline text-[10px] font-mono uppercase tracking-[0.14em] text-[#ffb3c1]/45 pr-1 select-none">
                {group.groupLabel}
              </span>
              <div className="flex items-center gap-0.5 bg-[#100408] border border-[#3a1220] rounded-xl p-0.5">
                {group.items.map(({ id, label, Icon, badge, badgeTone }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTab(id)}
                      className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#a4133c] text-[#fff0f3] font-semibold'
                          : 'text-[#e0a8b4] hover:text-white hover:bg-[#260c15]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                      {typeof badge === 'number' && (
                        <span
                          className={`ml-0.5 px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums font-bold ${
                            badgeTone === 'alert'
                              ? 'bg-[#ff4d6d] text-white'
                              : active
                              ? 'bg-[#fff0f3] text-[#590d22]'
                              : 'bg-[#3a1220] text-[#fff0f3]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Zone 3: Connectivity, User & Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#590d22] border border-[#ff8fa3]/40 text-[10px] font-mono text-[#ffccd5] whitespace-nowrap">
              <WifiOff className="w-3 h-3" />
              <span>Offline</span>
            </div>
          )}

          {queuedCount > 0 && (
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              title="Sync offline queued sales"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#800f2f] hover:bg-[#a4133c] border border-[#ff8fa3]/30 text-[10px] font-mono tabular-nums text-[#fff0f3] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{queuedCount} queued</span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2 bg-[#100408] border border-[#3a1220] rounded-lg px-2.5 py-1 text-xs">
            {isAdmin ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[#ff8fa3] shrink-0" />
            ) : (
              <UserCheck className="w-3.5 h-3.5 text-[#ffccd5] shrink-0" />
            )}
            <div className="leading-tight">
              <span className="text-[#fff0f3] font-medium block text-[11px] truncate max-w-[100px]">
                {currentUser?.fullName || currentUser?.name || 'User'}
              </span>
              <span className="text-[9px] font-mono uppercase tracking-wider text-[#ff8fa3]">
                {currentUser?.role || 'STAFF'}
              </span>
            </div>
          </div>

          {onOpenStorefront && (
            <button
              type="button"
              onClick={onOpenStorefront}
              title="Open Customer Storefront"
              className="min-h-[34px] flex items-center gap-1.5 px-2.5 rounded-lg bg-[#240b13] hover:bg-[#35111d] border border-[#4a1829] text-[#ffccd5] hover:text-white transition-colors text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Store</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className="min-h-[34px] flex items-center gap-1.5 px-2.5 rounded-lg bg-[#240b13] hover:bg-[#590d22] border border-[#4a1829] text-[#e0a8b4] hover:text-white transition-colors text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Exit</span>
          </button>
        </div>
      </div>
    </header>
  );
};
