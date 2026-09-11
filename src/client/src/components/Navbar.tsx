import React from 'react';
import { UtensilsCrossed, LayoutDashboard, Package, Sparkles, Settings, Plus, Sun, Moon, ShoppingCart, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

export type TabType = 'dashboard' | 'inventory' | 'shopping' | 'recipes' | 'settings';

interface NavbarProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  onOpenAddModal: () => void;
  expiringCount?: number;
  lowStockCount?: number;
  shoppingCount?: number;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddModal,
  expiringCount = 0,
  lowStockCount = 0,
  shoppingCount = 0,
  theme = 'light',
  onToggleTheme
}) => {
  const totalAlerts = expiringCount + lowStockCount;
  let authContext: ReturnType<typeof useAuth> | undefined;
  try {
    authContext = useAuth();
  } catch {
    authContext = undefined;
  }
  const user = authContext?.user;
  const logout = authContext?.logout || (() => Promise.resolve());
  const isAdmin = user?.role === 'admin';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => onSelectTab('dashboard')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-1.5">
                Pantry Hub
                <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">UK</span>
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">Smart Pantry & Kitchen Assistant</p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            <button
              onClick={() => onSelectTab('dashboard')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                currentTab === 'dashboard'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
              {totalAlerts > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 rounded-full text-xs font-semibold">
                  {totalAlerts}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectTab('inventory')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                currentTab === 'inventory'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Package className="w-4 h-4" />
              Pantry & Zones
            </button>

            <button
              onClick={() => onSelectTab('shopping')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                currentTab === 'shopping'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              Shopping List
              {shoppingCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded-full text-xs font-semibold">
                  {shoppingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectTab('recipes')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                currentTab === 'recipes'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              What to Cook
            </button>

            <button
              onClick={() => onSelectTab('settings')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                currentTab === 'settings'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Settings className="w-4 h-4" />
              {isAdmin ? 'Settings & Backup' : 'Settings'}
            </button>
          </nav>

          {/* Action Buttons: Theme Toggle, Settings (Mobile), Add Item (Desktop), Logout */}
          <div className="flex items-center gap-2">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-600" />
                )}
              </button>
            )}

            {/* Mobile Settings Icon Button */}
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              aria-label={isAdmin ? 'Settings & Backup' : 'Settings'}
              title={isAdmin ? 'Settings & Backup' : 'Settings'}
              className={`md:hidden p-2 rounded-xl transition-colors border ${
                currentTab === 'settings'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Desktop Add Item Button */}
            <button
              onClick={onOpenAddModal}
              aria-label="Add / Scan Item"
              title="Add / Scan Item"
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium text-sm shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>

            {user && (
              <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-slate-800 shrink-0">
                <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center font-bold text-xs uppercase">
                    {user.displayName.charAt(0) || user.username.charAt(0)}
                  </span>
                  <span className="max-w-[100px] truncate" title={user.displayName}>{user.displayName}</span>
                  {user.mfaEnabled && (
                    <span title="MFA Active" className="text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => logout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar ("Action Hub") */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center justify-around shadow-lg transition-colors pb-safe">
        {/* Slot 1: Dashboard */}
        <button
          onClick={() => onSelectTab('dashboard')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium py-1 px-2 rounded-lg relative transition-colors ${
            currentTab === 'dashboard' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Dashboard</span>
          {totalAlerts > 0 && (
            <span className="absolute top-0.5 right-2 min-w-4 h-4 px-1 bg-amber-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
              {totalAlerts}
            </span>
          )}
        </button>

        {/* Slot 2: Pantry & Zones */}
        <button
          onClick={() => onSelectTab('inventory')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium py-1 px-2 rounded-lg transition-colors ${
            currentTab === 'inventory' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Package className="w-5 h-5" />
          <span>Pantry</span>
        </button>

        {/* Slot 3: Center Elevated Add Action Button */}
        <button
          onClick={onOpenAddModal}
          aria-label="Add / Scan Item"
          title="Add / Scan Item"
          className="-mt-5 w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 active:scale-95 transition-transform border-4 border-white dark:border-slate-900 shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>

        {/* Slot 4: Shopping List */}
        <button
          onClick={() => onSelectTab('shopping')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium py-1 px-2 rounded-lg relative transition-colors ${
            currentTab === 'shopping' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ShoppingCart className="w-5 h-5" />
          <span>Shopping</span>
          {shoppingCount > 0 && (
            <span className="absolute top-0.5 right-2 min-w-4 h-4 px-1 bg-emerald-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
              {shoppingCount}
            </span>
          )}
        </button>

        {/* Slot 5: What to Cook */}
        <button
          onClick={() => onSelectTab('recipes')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium py-1 px-2 rounded-lg transition-colors ${
            currentTab === 'recipes' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span>Cook</span>
        </button>
      </div>
    </header>
  );
};
