import React, { useState, useEffect, useCallback } from 'react';
import { Navbar, TabType } from './components/Navbar.js';
import { Dashboard } from './components/Dashboard.js';
import { InventoryView } from './components/InventoryView.js';
import { ItemFormModal } from './components/ItemFormModal.js';
import { BarcodeScannerModal } from './components/BarcodeScannerModal.js';
import { RecipeSuggestions } from './components/RecipeSuggestions.js';
import { SettingsView } from './components/SettingsView.js';
import { PantryItem, CreateItemInput, RecognizedProductResult } from './types.js';
import { fetchItems, fetchSettings, createItem, updateItem, deleteItem, lookupBarcode, updateSettings } from './api.js';

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabType>('dashboard');
  const [items, setItems] = useState<PantryItem[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  // Preselected ingredient for recipes
  const [selectedIngredientForRecipe, setSelectedIngredientForRecipe] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedItems, fetchedSettings] = await Promise.all([
        fetchItems(),
        fetchSettings()
      ]);
      setItems(fetchedItems);
      setSettings(fetchedSettings as Record<string, string>);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const defaultThreshold = parseFloat(settings.default_low_stock_threshold || '1');

  // Quantity quick update (+ / -)
  const handleUpdateQuantity = async (id: number, delta: number) => {
    const item = items.find(i => i.id === id);
    if (!item) return;

    const newQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    try {
      const updated = await updateItem(id, { quantity: newQty });
      setItems(prev => prev.map(i => (i.id === id ? updated : i)));
    } catch (err) {
      console.error('Failed to update quantity:', err);
    }
  };

  // Delete item
  const handleDeleteItem = async (id: number) => {
    if (!window.confirm('Are you sure you want to remove this item from your pantry?')) return;
    try {
      await deleteItem(id);
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      console.error('Failed to delete item:', err);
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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-10">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenAddModal={() => {
          setEditingItem(null);
          setIsItemModalOpen(true);
        }}
        expiringCount={items.filter(i => {
          if (!i.expiry_date) return false;
          const diff = Math.round((new Date(i.expiry_date).getTime() - new Date().setHours(0,0,0,0)) / 86400000);
          return diff <= 2;
        }).length}
        lowStockCount={items.filter(i => {
          const t = i.low_stock_threshold !== null && i.low_stock_threshold !== undefined ? i.low_stock_threshold : defaultThreshold;
          return i.quantity <= t;
        }).length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentTab === 'dashboard' && (
          <Dashboard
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
      />

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onBarcodeDetected={handleBarcodeScanned}
        onProductIdentified={handleProductIdentified}
      />
    </div>
  );
}
