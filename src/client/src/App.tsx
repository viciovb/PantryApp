import React, { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { Navbar, TabType } from './components/Navbar.js';
import { Dashboard } from './components/Dashboard.js';
import { InventoryView } from './components/InventoryView.js';
import { ShoppingListView } from './components/ShoppingListView.js';
import { ItemFormModal } from './components/ItemFormModal.js';
import { BarcodeScannerModal } from './components/BarcodeScannerModal.js';
import { ReceiptScannerModal } from './components/ReceiptScannerModal.js';
import { RecipeSuggestions } from './components/RecipeSuggestions.js';
import { SettingsView } from './components/SettingsView.js';
import { WasteLogModal } from './components/WasteLogModal.js';
import { EditWasteLogModal } from './components/EditWasteLogModal.js';
import {
  PantryItem,
  CreateItemInput,
  RecognizedProductResult,
  ShoppingItem,
  CreateShoppingItemInput,
  WasteStats,
  CreateWasteLogInput,
  WasteLog
} from './types.js';
import {
  fetchItems,
  fetchSettings,
  createItem,
  createItemsBatch,
  updateItem,
  deleteItem,
  lookupBarcode,
  updateSettings,
  fetchShoppingList,
  createShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  clearCompletedShoppingItems,
  autoGenerateShoppingList,
  restockShoppingItemToPantry,
  logWaste,
  getWasteStats,
  updateWasteLog,
  deleteWasteLog
} from './api.js';
import { getInitialTheme, applyTheme, Theme } from './utils/theme.js';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { AuthView } from './components/AuthView.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';

function MainApp() {
  const { loading: authLoading, setupNeeded, isAuthenticated } = useAuth();
  const [currentTab, setCurrentTab] = useState<TabType>('dashboard');
  const [items, setItems] = useState<PantryItem[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isReceiptScannerOpen, setIsReceiptScannerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  // Preselected ingredient for recipes
  const [selectedIngredientForRecipe, setSelectedIngredientForRecipe] = useState<number | null>(null);

  // Reset token from URL (?reset_token=...)
  const [resetToken, setResetToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('reset_token');
    }
    return null;
  });

  const handleClearResetToken = () => {
    setResetToken(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('reset_token');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
    }
  };

  // Waste & Consumption tracking
  const [wasteStats, setWasteStats] = useState<WasteStats | null>(null);
  const [wasteModalItem, setWasteModalItem] = useState<PantryItem | null>(null);
  const [isWasteModalOpen, setIsWasteModalOpen] = useState(false);
  const [editingWasteLog, setEditingWasteLog] = useState<WasteLog | null>(null);
  const [isEditWasteModalOpen, setIsEditWasteModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedItems, fetchedSettings, fetchedShopping, fetchedStats] = await Promise.all([
        fetchItems(),
        fetchSettings(),
        fetchShoppingList().catch(() => []),
        getWasteStats().catch(() => null)
      ]);
      setItems(fetchedItems);
      setSettings(fetchedSettings as Record<string, string>);
      setShoppingList(Array.isArray(fetchedShopping) ? fetchedShopping : []);
      setWasteStats(fetchedStats);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated, loadData]);

  const defaultThreshold = parseFloat(settings.default_low_stock_threshold || '1');

  // Open waste/consumption log modal
  const handleOpenWasteModal = (item: PantryItem) => {
    setWasteModalItem(item);
    setIsWasteModalOpen(true);
  };

  // Confirm waste or consumption
  const handleConfirmWaste = async (wasteData: CreateWasteLogInput | null) => {
    if (!wasteModalItem) return;
    try {
      if (wasteData) {
        await logWaste(wasteData);
        getWasteStats().then(setWasteStats).catch(console.error);
      }
      await deleteItem(wasteModalItem.id);
      setItems(prev => prev.filter(i => i.id !== wasteModalItem.id));
    } catch (err) {
      console.error('Failed to process waste/consumption:', err);
    }
  };

  const handleOpenEditWasteLog = (log: WasteLog) => {
    setEditingWasteLog(log);
    setIsEditWasteModalOpen(true);
  };

  const handleSaveEditedWasteLog = async (
    id: number,
    data: { name: string; quantity: number; unit: string; action: 'consumed' | 'wasted'; reason: string | null }
  ) => {
    try {
      await updateWasteLog(id, data);
      const refreshed = await getWasteStats();
      setWasteStats(refreshed);
    } catch (err) {
      console.error('Failed to update waste log:', err);
    }
  };

  const handleDeleteWasteLog = async (id: number) => {
    try {
      await deleteWasteLog(id);
      const refreshed = await getWasteStats();
      setWasteStats(refreshed);
    } catch (err) {
      console.error('Failed to delete waste log:', err);
    }
  };

  // Toggle Low status without deleting item
  const handleToggleLow = async (item: PantryItem) => {
    try {
      const isCurrentlyLow = item.quantity <= 0;
      const targetQty = isCurrentlyLow ? 1 : 0;
      const updated = await updateItem(item.id, { quantity: targetQty });
      setItems(prev => prev.map(i => (i.id === item.id ? updated : i)));
      setToast(
        targetQty === 0
          ? `${item.name} marked as Low / Finished`
          : `${item.name} restored to In Stock`
      );
    } catch (err) {
      console.error('Failed to toggle low status:', err);
    }
  };

  // Quantity quick update (+ / -)
  const handleUpdateQuantity = async (id: number, delta: number) => {
    const item = items.find(i => i.id === id);
    if (!item) return;

    if (item.quantity + delta <= 0) {
      // Reached zero -> offer to log consumption/waste
      handleOpenWasteModal(item);
      return;
    }

    const newQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    try {
      const updated = await updateItem(id, { quantity: newQty });
      setItems(prev => prev.map(i => (i.id === id ? updated : i)));
    } catch (err) {
      console.error('Failed to update quantity:', err);
    }
  };

  // Delete item: trigger waste modal for choice
  const handleDeleteItem = (id: number) => {
    const item = items.find(i => i.id === id);
    if (item) {
      handleOpenWasteModal(item);
    }
  };

  // Edit item
  const handleEditItem = (item: PantryItem) => {
    setEditingItem(item);
    setIsItemModalOpen(true);
  };

  // Save (create or edit)
  const handleSaveItem = async (data: CreateItemInput) => {
    try {
      if (editingItem && editingItem.id > 0) {
        const updated = await updateItem(editingItem.id, data);
        setItems(prev => prev.map(i => (i.id === editingItem.id ? updated : i)));
      } else {
        const created = await createItem(data as any);
        setItems(prev => [created, ...prev]);
      }
      setIsItemModalOpen(false);
      setEditingItem(null);
    } catch (err) {
      console.error('Failed to save item:', err);
      throw err;
    }
  };

  // Batch save items from receipt scanner
  const handleSaveReceiptItems = async (batchItems: CreateItemInput[]) => {
    try {
      const created = await createItemsBatch(batchItems as any);
      setItems(prev => [...created, ...prev]);
    } catch (err) {
      console.error('Failed to save receipt items:', err);
      throw err;
    }
  };

  // Toast notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => prev?.message === message ? null : prev);
    }, 3000);
  };

  // Add item to grocery shopping list
  const handleAddToShoppingList = async (item: PantryItem) => {
    const existing = shoppingList.find(
      s => !s.is_checked && s.name.toLowerCase().trim() === item.name.toLowerCase().trim()
    );

    if (existing) {
      showToast(`"${item.name}" is already in your shopping list`, 'info');
      return;
    }

    try {
      const created = await createShoppingItem({
        name: item.name,
        quantity: 1,
        unit: item.unit || 'pcs',
        category: item.category,
        location: item.location || 'Dispensa'
      });
      setShoppingList(prev => [created, ...prev]);
      showToast(`Added "${item.name}" to shopping list`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to add item to shopping list', 'info');
    }
  };

  // Barcode scanned
  const handleBarcodeScanned = async (barcode: string) => {
    setIsScannerOpen(false);
    try {
      const lookup = await lookupBarcode(barcode);
      if (lookup.found) {
        setEditingItem({
          id: 0,
          barcode: lookup.barcode,
          name: lookup.name,
          brand: lookup.brand,
          category: lookup.category,
          image_url: lookup.image_url,
          quantity: lookup.suggested_quantity || 1,
          unit: lookup.suggested_unit || 'pcs',
          expiry_date: null,
          low_stock_threshold: null,
          notes: null,
          created_at: '',
          updated_at: ''
        });
      } else {
        setEditingItem({
          id: 0,
          barcode,
          name: '',
          brand: null,
          category: null,
          image_url: null,
          quantity: 1,
          unit: 'pcs',
          expiry_date: null,
          low_stock_threshold: null,
          notes: null,
          created_at: '',
          updated_at: ''
        });
      }
      setIsItemModalOpen(true);
    } catch {
      setEditingItem({
        id: 0,
        barcode,
        name: '',
        brand: null,
        category: null,
        image_url: null,
        quantity: 1,
        unit: 'pcs',
        expiry_date: null,
        low_stock_threshold: null,
        notes: null,
        created_at: '',
        updated_at: ''
      });
      setIsItemModalOpen(true);
    }
  };

  const handleCookWithItem = (item?: PantryItem) => {
    if (item) {
      setSelectedIngredientForRecipe(item.id);
    }
    setCurrentTab('recipes');
  };

  const handleProductIdentified = (product: RecognizedProductResult) => {
    setIsScannerOpen(false);
    setEditingItem({
      id: 0,
      barcode: null,
      name: product.name,
      brand: product.brand,
      category: product.category,
      location: 'Dispensa',
      image_url: null,
      quantity: product.suggested_quantity || 1,
      unit: product.suggested_unit || 'pcs',
      expiry_date: product.expiry_date || null,
      low_stock_threshold: null,
      notes: null,
      created_at: '',
      updated_at: ''
    });
    setIsItemModalOpen(true);
  };

  // Shopping list handlers
  const handleAddShoppingItem = async (data: CreateShoppingItemInput) => {
    const created = await createShoppingItem(data);
    setShoppingList(prev => [created, ...prev]);
  };

  const handleUpdateShoppingItem = async (id: number, data: Partial<CreateShoppingItemInput>) => {
    const updated = await updateShoppingItem(id, data);
    setShoppingList(prev => prev.map(s => (s.id === id ? updated : s)));
  };

  const handleDeleteShoppingItem = async (id: number) => {
    await deleteShoppingItem(id);
    setShoppingList(prev => prev.filter(s => s.id !== id));
  };

  const handleClearCompletedShopping = async () => {
    await clearCompletedShoppingItems();
    setShoppingList(prev => prev.filter(s => !s.is_checked));
  };

  const handleAutoGenerateShopping = async () => {
    await autoGenerateShoppingList();
    const updated = await fetchShoppingList();
    setShoppingList(updated);
  };

  const handleRestockShoppingItem = async (id: number) => {
    await restockShoppingItemToPantry(id);
    // Refresh both pantry items and shopping list
    const [freshItems, freshShopping] = await Promise.all([
      fetchItems(),
      fetchShoppingList()
    ]);
    setItems(freshItems);
    setShoppingList(freshShopping);
  };

  const activeShoppingCount = Array.isArray(shoppingList)
    ? shoppingList.filter(s => !s.is_checked).length
    : 0;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          Loading Pantry Hub...
        </p>
      </div>
    );
  }

  if (resetToken) {
    return (
      <AuthView
        resetToken={resetToken}
        onClearResetToken={handleClearResetToken}
      />
    );
  }

  if (setupNeeded) {
    return <AuthView forcedMode="setup" />;
  }

  if (!isAuthenticated) {
    return <AuthView forcedMode="login" />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pb-20 md:pb-10 transition-colors duration-200">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAddModal={() => {
          setEditingItem(null);
          setIsItemModalOpen(true);
        }}
        expiringCount={items.filter(i => {
          if (!i.expiry_date) return false;
          const diff = Math.round((new Date(i.expiry_date).getTime() - new Date().setHours(0,0,0,0)) / 86400000);
          return diff <= 2;
        }).length}
        lowStockCount={items.filter(i => i.quantity <= 0).length}
        shoppingCount={activeShoppingCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6">
        {currentTab === 'dashboard' && (
          <Dashboard
            items={items}
            defaultThreshold={defaultThreshold}
            wasteStats={wasteStats}
            onUpdateQuantity={handleUpdateQuantity}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
            onCookWithItem={handleCookWithItem}
            onOpenAddModal={() => {
              setEditingItem(null);
              setIsItemModalOpen(true);
            }}
            onOpenReceiptScanner={() => setIsReceiptScannerOpen(true)}
            onLogWasteOrConsumption={handleOpenWasteModal}
            onEditWasteLog={handleOpenEditWasteLog}
            onDeleteWasteLog={handleDeleteWasteLog}
            onAddToShoppingList={handleAddToShoppingList}
            onToggleLow={handleToggleLow}
            trackQuantities={settings.track_quantities !== 'false'}
          />
        )}

        {currentTab === 'inventory' && (
          <InventoryView
            items={items}
            defaultThreshold={defaultThreshold}
            onUpdateQuantity={handleUpdateQuantity}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
            onCookWithItem={handleCookWithItem}
            onOpenAddModal={() => {
              setEditingItem(null);
              setIsItemModalOpen(true);
            }}
            onOpenReceiptScanner={() => setIsReceiptScannerOpen(true)}
            onLogWasteOrConsumption={handleOpenWasteModal}
            onAddToShoppingList={handleAddToShoppingList}
            onToggleLow={handleToggleLow}
            trackQuantities={settings.track_quantities !== 'false'}
          />
        )}

        {currentTab === 'shopping' && (
          <ShoppingListView
            items={shoppingList}
            onAddItem={handleAddShoppingItem}
            onUpdateItem={handleUpdateShoppingItem}
            onDeleteItem={handleDeleteShoppingItem}
            onClearCompleted={handleClearCompletedShopping}
            onAutoGenerate={handleAutoGenerateShopping}
            onRestockItem={handleRestockShoppingItem}
          />
        )}

        {currentTab === 'recipes' && (
          <RecipeSuggestions
            items={items}
            initialSelectedId={selectedIngredientForRecipe}
            onNavigateToSettings={() => setCurrentTab('settings')}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsView
            settings={settings}
            onSaveSettings={async (newSettings) => {
              const updated = await updateSettings(newSettings);
              setSettings(updated as Record<string, string>);
            }}
            onRestoreComplete={loadData}
          />
        )}
      </main>

      {/* Item Form Modal */}
      <ItemFormModal
        isOpen={isItemModalOpen}
        item={editingItem && editingItem.id !== 0 ? editingItem : editingItem}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
        onOpenScanner={() => {
          setIsItemModalOpen(false);
          setIsScannerOpen(true);
        }}
        onOpenReceiptScanner={() => {
          setIsItemModalOpen(false);
          setIsReceiptScannerOpen(true);
        }}
        trackQuantities={settings.track_quantities !== 'false'}
      />

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onBarcodeDetected={handleBarcodeScanned}
        onProductIdentified={handleProductIdentified}
      />

      {/* Receipt Scanner Modal */}
      <ReceiptScannerModal
        isOpen={isReceiptScannerOpen}
        onClose={() => setIsReceiptScannerOpen(false)}
        onSaveBatch={handleSaveReceiptItems}
      />

      {/* Food Waste & Consumption Modal */}
      <WasteLogModal
        isOpen={isWasteModalOpen}
        item={wasteModalItem}
        onClose={() => {
          setIsWasteModalOpen(false);
          setWasteModalItem(null);
        }}
        onConfirm={handleConfirmWaste}
      />

      {/* Edit Waste Log Modal */}
      <EditWasteLogModal
        isOpen={isEditWasteModalOpen}
        log={editingWasteLog}
        onClose={() => {
          setIsEditWasteModalOpen(false);
          setEditingWasteLog(null);
        }}
        onSave={handleSaveEditedWasteLog}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-8 right-4 z-50 max-w-sm bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-slate-700 dark:border-slate-300 transition-all">
          <div className="flex-1 text-sm font-medium">
            {toast.message}
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 dark:text-slate-600 hover:text-white dark:hover:text-slate-900 p-1"
            aria-label="Close notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
