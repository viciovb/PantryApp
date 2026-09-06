import React, { useState, useEffect, useCallback } from 'react';
import { Navbar, TabType } from './components/Navbar.js';
import { PantryItem, AppSettings } from './types.js';
import { fetchItems, fetchSettings } from './api.js';

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabType>('dashboard');
  const [items, setItems] = useState<PantryItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>({});
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedItems, fetchedSettings] = await Promise.all([
        fetchItems(),
        fetchSettings()
      ]);
      setItems(fetchedItems);
      setSettings(fetchedSettings);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const threshold = parseFloat(settings.default_low_stock_threshold || '1');
  const today = new Date();
  const twoDaysAhead = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

  const expiringItems = items.filter(item => {
    if (!item.expiry_date) return false;
    const expiry = new Date(item.expiry_date);
    return expiry <= twoDaysAhead;
  });

  const lowStockItems = items.filter(item => {
    const itemThreshold = item.low_stock_threshold !== null && item.low_stock_threshold !== undefined
      ? item.low_stock_threshold
      : threshold;
    return item.quantity <= itemThreshold;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-10">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        expiringCount={expiringItems.length}
        lowStockCount={lowStockItems.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentTab === 'dashboard' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pantry Dashboard</h1>
            <p className="text-slate-600">Track and manage your groceries, reduce waste, and never run out of staples.</p>
          </div>
        )}

        {currentTab === 'inventory' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">All Pantry Items</h1>
            <p className="text-slate-600">Complete catalogue of your kitchen inventory.</p>
          </div>
        )}

        {currentTab === 'recipes' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">AI Recipe Suggestions</h1>
            <p className="text-slate-600">Smart meal ideas combining items currently in your pantry.</p>
          </div>
        )}

        {currentTab === 'settings' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Settings & Backup</h1>
            <p className="text-slate-600">Configure thresholds, API keys, and manage JSON backups.</p>
          </div>
        )}
      </main>
    </div>
  );
}
