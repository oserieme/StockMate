import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Check,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  Plus,
  Settings,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { AppView, Business } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewBusiness: () => void;
  lowStockCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: ArrowLeftRight },
  { id: 'sales', label: 'Sales', icon: ShoppingBag },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Business Profile', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  products: 'Products',
  inventory: 'Inventory',
  sales: 'Sales',
  reports: 'Reports',
  settings: 'Business Profile',
};

export function AppShell({
  activeView,
  onNavigate,
  onOpenNewBusiness,
  lowStockCount,
  children,
}: AppShellProps) {
  const { user, businesses, activeBusiness, selectBusiness, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const handleSwitchBusiness = (biz: Business) => {
    selectBusiness(biz.id);
    setSwitcherOpen(false);
  };

  const userInitial = (user?.displayName || user?.email || 'S').charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0F624A] flex items-center justify-center shrink-0">
            <PackageCheck className="w-4 h-4 text-white" />
          </div>
          <span className="text-[17px] font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            StockMate
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Business Switcher */}
      <div className="px-3 pt-4 pb-2 relative shrink-0">
        <button
          type="button"
          onClick={() => setSwitcherOpen((v) => !v)}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition-colors text-left"
        >
          <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center text-[#0F624A] shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-900 truncate">
              {activeBusiness?.name ?? 'Select shop'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {activeBusiness?.category ?? 'Retail'}
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              switcherOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {switcherOpen && (
          <div className="mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 relative">
            <div className="max-h-48 overflow-y-auto py-1">
              {businesses.map((biz) => {
                const isActive = biz.id === activeBusiness?.id;
                return (
                  <button
                    key={biz.id}
                    type="button"
                    onClick={() => handleSwitchBusiness(biz)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                      isActive ? 'bg-[#EFFAF5] text-[#0F624A] font-medium' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{biz.name}</div>
                      <div className="text-[11px] text-slate-500 font-normal truncate">{biz.category}</div>
                    </div>
                    {isActive && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  setMobileOpen(false);
                  onOpenNewBusiness();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#0F624A] hover:bg-[#EFFAF5] rounded-md transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add another business
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary navigation" className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#EFFAF5] text-[#0F624A] font-medium'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#0F624A]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{label}</span>
              </span>
              {id === 'inventory' && lowStockCount > 0 && (
                <span className="text-xs font-mono tabular-nums font-medium text-amber-700 shrink-0">
                  {lowStockCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {userInitial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-900 truncate">
              {user?.displayName || 'Shop Owner'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate max-w-[200px]">
                {activeBusiness?.name}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 whitespace-nowrap">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeView !== 'sales' && (
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Sale
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
