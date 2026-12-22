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

  const tabClass = (active: boolean) =>
    `px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'bg-[#a4133c] text-[#fff0f3] font-semibold'
        : 'text-[#e0a8b4] hover:text-white hover:bg-[#2b1019]'
    }`;

  return (
    <header className="bg-[#19080e] border-b border-[#ffccd5]/15 px-3 sm:px-5 py-2 select-none shrink-0 relative z-20">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 bg-white border border-[#ffccd5]/30 flex items-center justify-center overflow-hidden shrink-0">
            <ZyrogLogo size={30} showText={false} />
          </div>
          <div className="leading-tight">
            <h1 className="font-serif text-base sm:text-lg font-semibold text-[#fff0f3] tracking-[0.14em] uppercase">
              {settings.businessName || 'ZYROG'}
            </h1>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#ff8fa3]">
              Boutique Terminal
            </p>
          </div>
        </div>

        {/* Categorized Navigation */}
        <nav className="flex items-center gap-0.5 bg-[#110509] p-0.5 border border-[#ffccd5]/12 overflow-x-auto no-scrollbar max-w-full">
          <button type="button" onClick={() => onSelectTab('pos')} className={tabClass(activeTab === 'pos')}>
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>POS</span>
            {cartCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 bg-[#fff0f3] text-[#590d22] text-[10px] font-mono font-bold">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('online-orders')}
            className={tabClass(activeTab === 'online-orders')}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Orders</span>
            {pendingOnlineOrdersCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 bg-[#ff4d6d] text-white text-[10px] font-mono font-bold">
                {pendingOnlineOrdersCount}
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className={tabClass(activeTab === 'dashboard')}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectTab('inventory')}
            className={tabClass(activeTab === 'inventory')}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Inventory</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onSelectTab('reports')}
                className={tabClass(activeTab === 'reports')}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Reports</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('catalog')}
                className={tabClass(activeTab === 'catalog')}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Catalog</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('website-editor')}
                className={tabClass(activeTab === 'website-editor')}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Store CMS</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('settings')}
                className={tabClass(activeTab === 'settings')}
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
            </>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#590d22] border border-[#ff8fa3]/40 text-[10px] font-mono text-[#ffccd5]">
              <WifiOff className="w-3 h-3" />
              <span>OFFLINE</span>
            </div>
          )}

          {queuedCount > 0 && (
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="flex items-center gap-1 px-2 py-1 bg-[#800f2f] hover:bg-[#a4133c] border border-[#ff8fa3]/30 text-[10px] font-mono text-[#fff0f3] cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{queuedCount}</span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2 bg-[#110509] border border-[#ffccd5]/15 px-2.5 py-1 text-xs">
            {isAdmin ? (
              <ShieldCheck className="w-3.5 h-3.5 text-[#ff8fa3] shrink-0" />
            ) : (
              <UserCheck className="w-3.5 h-3.5 text-[#ffccd5] shrink-0" />
            )}
            <div className="leading-tight">
              <span className="text-[#fff0f3] font-medium block text-[11px] truncate max-w-[110px]">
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
              className="flex items-center gap-1 px-2.5 py-1.5 bg-[#2b1019] hover:bg-[#381520] border border-[#ffccd5]/15 text-[#ffccd5] hover:text-white transition-colors text-xs cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Store</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#2b1019] hover:bg-[#590d22] border border-[#ffccd5]/15 text-[#e0a8b4] hover:text-white transition-colors text-xs cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Exit</span>
          </button>
        </div>
      </div>
    </header>
  );
};
