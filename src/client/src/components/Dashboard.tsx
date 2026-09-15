import React, { useState, useMemo } from 'react';
import { Package, Clock, AlertTriangle, Plus, Search, Sparkles, ArrowUp, ArrowDown, Receipt, X } from 'lucide-react';
import { PantryItem, STANDARD_LOCATIONS, WasteStats, WasteLog } from '../types.js';
import { ItemCard, getExpiryStatus } from './ItemCard.js';
import { WasteStatsWidget } from './WasteStatsWidget.js';
import { sortPantryItems, SortField, SortDirection } from '../utils/sorting.js';
import { CATEGORY_ICONS } from '../utils/categorizer.js';

interface DashboardProps {
  items: PantryItem[];
  defaultThreshold?: number;
  wasteStats?: WasteStats | null;
  onUpdateQuantity: (id: number, delta: number) => void;
  onEditItem: (item: PantryItem) => void;
  onDeleteItem: (id: number) => void;
  onCookWithItem: (item?: PantryItem) => void;
  onOpenAddModal: () => void;
  onOpenReceiptScanner?: () => void;
  onLogWasteOrConsumption?: (item: PantryItem) => void;
  onEditWasteLog?: (log: WasteLog) => void;
  onDeleteWasteLog?: (id: number) => void;
  onAddToShoppingList?: (item: PantryItem) => void;
  onToggleLow?: (item: PantryItem) => void;
  trackQuantities?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  items,
  defaultThreshold,
  wasteStats,
  onUpdateQuantity,
  onEditItem,
  onDeleteItem,
  onCookWithItem,
  onOpenAddModal,
  onOpenReceiptScanner,
  onLogWasteOrConsumption,
  onEditWasteLog,
  onDeleteWasteLog,
  onAddToShoppingList,
  onToggleLow,
  trackQuantities = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'expiring'>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach(i => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set).sort();
  }, [items]);

  // Expiring items (<= 2 days or already expired)
  const expiringItems = useMemo(() => {
    return items.filter(item => {
      const status = getExpiryStatus(item.expiry_date);
      return status.isExpiringSoon;
    }).sort((a, b) => {
      if (!a.expiry_date) return 1;
      if (!b.expiry_date) return -1;
      return a.expiry_date.localeCompare(b.expiry_date);
    });
  }, [items]);

  // Low stock items (quantity <= 0)
  const lowStockItems = useMemo(() => {
    return items.filter(item => item.quantity <= 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  // Filtered inventory
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = !searchTerm.trim() ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.brand && item.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.barcode && item.barcode.includes(searchTerm));

      const matchesLocation = selectedLocation === 'all' || (item.location || 'Dispensa') === selectedLocation;
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'low' && item.quantity <= 0) ||
        (statusFilter === 'expiring' && getExpiryStatus(item.expiry_date).isExpiringSoon);

      return matchesSearch && matchesLocation && matchesCat && matchesStatus;
    });
  }, [items, searchTerm, selectedLocation, selectedCategory, statusFilter]);

  // Sorted inventory
  const sortedItems = useMemo(() => {
    return sortPantryItems(filteredItems, sortField, sortDirection);
  }, [filteredItems, sortField, sortDirection]);

  const toggleSortDirection = () => {
    setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <div className="space-y-8">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Items */}
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          aria-label="kpi-total"
          className={`text-left p-5 rounded-2xl border shadow-sm flex items-center gap-4 transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-500/60 ring-2 ring-emerald-500/20'
              : 'bg-white dark:bg-slate-800/90 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Items</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{items.length}</p>
          </div>
        </button>

        {/* Expiring Soon */}
        <div
          className={`p-5 rounded-2xl border shadow-sm flex items-center justify-between gap-4 transition-all ${
            statusFilter === 'expiring'
              ? 'bg-rose-50/60 dark:bg-rose-950/40 border-rose-500/60 ring-2 ring-rose-500/20'
              : 'bg-white dark:bg-slate-800/90 border-rose-100 dark:border-rose-900/40'
          }`}
        >
          <button
            type="button"
            onClick={() => setStatusFilter(prev => prev === 'expiring' ? 'all' : 'expiring')}
            aria-label="kpi-expiring"
            className="flex items-center gap-4 text-left cursor-pointer flex-1"
          >
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">Expiring Soon</p>
              <p className="text-2xl font-bold text-rose-900 dark:text-rose-100">{expiringItems.length}</p>
            </div>
          </button>
          {expiringItems.length > 0 && (
            <button
              onClick={() => onCookWithItem()}
              className="text-xs font-medium px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-lg transition-colors flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Cook now</span>
            </button>
          )}
        </div>

        {/* Low */}
        <button
          type="button"
          onClick={() => setStatusFilter(prev => prev === 'low' ? 'all' : 'low')}
          aria-label="kpi-low"
          className={`text-left p-5 rounded-2xl border shadow-sm flex items-center gap-4 transition-all cursor-pointer ${
            statusFilter === 'low'
              ? 'bg-amber-50/60 dark:bg-amber-950/40 border-amber-500/60 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-slate-800/90 border-amber-100 dark:border-amber-900/40 hover:border-amber-200 dark:hover:border-amber-800/60'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">Low</p>
            <p className="text-2xl font-bold text-amber-900 dark:text-amber-100">{lowStockItems.length}</p>
          </div>
        </button>
      </div>

      {/* Interactive KPI Section: Expiring Soon */}
      {statusFilter === 'expiring' && (
        <section className="bg-rose-50/40 dark:bg-rose-950/20 rounded-2xl p-5 border border-rose-200 dark:border-rose-900/60 transition-all">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Expiring Soon Items
              </h2>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300">
                {expiringItems.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {expiringItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onCookWithItem()}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Suggest AI Recipes</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                title="Close section"
                aria-label="Close expiring section"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {expiringItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {expiringItems.map(item => (
                <ItemCard
                  key={item.id}
                  item={item}
                  defaultThreshold={defaultThreshold}
                  onUpdateQuantity={onUpdateQuantity}
                  onEdit={onEditItem}
                  onDelete={onDeleteItem}
                  onCookWithThis={onCookWithItem}
                  onLogWasteOrConsumption={onLogWasteOrConsumption}
                  onAddToShoppingList={onAddToShoppingList}
                  onToggleLow={onToggleLow}
                  trackQuantities={trackQuantities}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
              No items currently expiring soon. Everything is fresh!
            </p>
          )}
        </section>
      )}

      {/* Interactive KPI Section: Low */}
      {statusFilter === 'low' && (
        <section className="bg-amber-50/40 dark:bg-amber-950/20 rounded-2xl p-5 border border-amber-200 dark:border-amber-900/60 transition-all">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Low Stock Items
              </h2>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                {lowStockItems.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              title="Close section"
              aria-label="Close low section"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {lowStockItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {lowStockItems.map(item => (
                <ItemCard
                  key={item.id}
                  item={item}
                  defaultThreshold={defaultThreshold}
                  onUpdateQuantity={onUpdateQuantity}
                  onEdit={onEditItem}
                  onDelete={onDeleteItem}
                  onCookWithThis={onCookWithItem}
                  onLogWasteOrConsumption={onLogWasteOrConsumption}
                  onAddToShoppingList={onAddToShoppingList}
                  onToggleLow={onToggleLow}
                  trackQuantities={trackQuantities}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
              No items currently low on stock. Your pantry is well supplied!
            </p>
          )}
        </section>
      )}

      {/* Full Pantry Inventory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Pantry Inventory</h2>
              {statusFilter !== 'all' && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${
                  statusFilter === 'low'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}>
                  <span>Filtered: {statusFilter.toUpperCase()}</span>
                  <button type="button" onClick={() => setStatusFilter('all')} className="hover:opacity-75 cursor-pointer ml-0.5" title="Clear filter">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Manage and browse all items in your kitchen</p>
          </div>

          {/* Search, Sort, and Add Item */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search items..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-36 sm:w-48 transition-colors"
              />
            </div>

            {/* Sort Field */}
            <select
              aria-label="Sort by"
              value={sortField}
              onChange={e => setSortField(e.target.value as SortField)}
              className="px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors"
            >
              <option value="name">Sort: Name</option>
              <option value="category">Sort: Category</option>
              <option value="expiry_date">Sort: Expiry</option>
              <option value="quantity">Sort: Quantity</option>
            </select>

            {/* Direction Toggle */}
            <button
              type="button"
              onClick={toggleSortDirection}
              title={`Sort ${sortDirection === 'asc' ? 'Ascending' : 'Descending'}`}
              className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium flex items-center transition-colors"
            >
              {sortDirection === 'asc' ? (
                <ArrowUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ArrowDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </button>

            {onOpenReceiptScanner && (
              <button
                type="button"
                onClick={onOpenReceiptScanner}
                className="px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors shrink-0"
                title="Scan Supermarket Receipt"
              >
                <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Scan Receipt</span>
              </button>
            )}

            <button
              onClick={onOpenAddModal}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Item</span>
            </button>

          </div>
        </div>

        {/* Storage Location Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 pb-1">
          <button
            type="button"
            onClick={() => setSelectedLocation('all')}
            className={`text-xs px-3 py-1 rounded-xl border transition-colors flex items-center gap-1.5 font-medium ${
              selectedLocation === 'all'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <span>🏠</span>
            <span>All Zones ({items.length})</span>
          </button>
          {STANDARD_LOCATIONS.map(loc => {
            const count = items.filter(i => (i.location || 'Dispensa') === loc.id).length;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedLocation(selectedLocation === loc.id ? 'all' : loc.id)}
                className={`text-xs px-2.5 py-1 rounded-xl border transition-colors flex items-center gap-1.5 ${
                  selectedLocation === loc.id
                    ? 'bg-emerald-600 text-white border-emerald-600 font-semibold shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <span>{loc.icon}</span>
                <span>{loc.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedLocation === loc.id
                    ? 'bg-emerald-700 text-emerald-100'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Filter Chips */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`text-xs px-3 py-1 rounded-full border transition-colors flex items-center gap-1 ${
                selectedCategory === 'all'
                  ? 'bg-emerald-600 text-white border-emerald-600 font-semibold shadow-sm'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <span>All ({items.length})</span>
            </button>
            {categories.map(c => {
              const count = items.filter(i => i.category === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCategory(selectedCategory === c ? 'all' : c)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors flex items-center gap-1.5 ${
                    selectedCategory === c
                      ? 'bg-emerald-600 text-white border-emerald-600 font-semibold shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{CATEGORY_ICONS[c] || '📦'}</span>
                  <span>{c}</span>
                  <span className={`text-[10px] px-1 rounded-full ${
                    selectedCategory === c ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Grid or Empty state */}
        {sortedItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedItems.map(item => (
              <ItemCard
                key={item.id}
                item={item}
                defaultThreshold={defaultThreshold}
                onUpdateQuantity={onUpdateQuantity}
                onEdit={onEditItem}
                onDelete={onDeleteItem}
                onCookWithThis={onCookWithItem}
                onLogWasteOrConsumption={onLogWasteOrConsumption}
                onAddToShoppingList={onAddToShoppingList}
                onToggleLow={onToggleLow}
                trackQuantities={trackQuantities}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center flex flex-col items-center justify-center transition-colors">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
              {searchTerm || selectedCategory !== 'all' ? 'No matching products' : 'Your pantry is empty'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
              {searchTerm || selectedCategory !== 'all'
                ? 'Try adjusting your search query or filter.'
                : 'Scan barcodes or add items manually to start tracking your groceries and get AI recipe ideas.'}
            </p>
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Item</span>
            </button>
          </div>
        )}
      </section>

      {/* Food Waste & Consumption Impact Widget */}
      <WasteStatsWidget
        stats={wasteStats || null}
        onEditLog={onEditWasteLog}
        onDeleteLog={onDeleteWasteLog}
      />
    </div>
  );
};
