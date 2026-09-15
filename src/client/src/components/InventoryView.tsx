import React, { useState, useMemo } from 'react';
import { 
  Package, 
  Search, 
  Plus, 
  SlidersHorizontal, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  LayoutGrid, 
  FolderTree, 
  Clock, 
  AlertTriangle,
  X,
  Receipt
} from 'lucide-react';
import { PantryItem, STANDARD_LOCATIONS, LOCATION_ICONS } from '../types.js';
import { ItemCard, getExpiryStatus } from './ItemCard.js';
import { sortPantryItems, SortField, SortDirection } from '../utils/sorting.js';
import { STANDARD_CATEGORIES, CATEGORY_ICONS } from '../utils/categorizer.js';

interface InventoryViewProps {
  items: PantryItem[];
  defaultThreshold?: number;
  onUpdateQuantity: (id: number, delta: number) => void;
  onEditItem: (item: PantryItem) => void;
  onDeleteItem: (id: number) => void;
  onCookWithItem: (item?: PantryItem) => void;
  onOpenAddModal: () => void;
  onOpenReceiptScanner?: () => void;
  onLogWasteOrConsumption?: (item: PantryItem) => void;
  onAddToShoppingList?: (item: PantryItem) => void;
  onToggleLow?: (item: PantryItem) => void;
  trackQuantities?: boolean;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  items,
  defaultThreshold,
  onUpdateQuantity,
  onEditItem,
  onDeleteItem,
  onCookWithItem,
  onOpenAddModal,
  onOpenReceiptScanner,
  onLogWasteOrConsumption,
  onAddToShoppingList,
  onToggleLow,
  trackQuantities = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'expiring'>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'grouped'>('grouped');
  const [groupBy, setGroupBy] = useState<'category' | 'location'>('category');

  // Compute all unique categories currently in the pantry + category stats
  const categoryStats = useMemo(() => {
    const stats: Record<string, { total: number; expiring: number; lowStock: number }> = {};
    
    items.forEach(item => {
      const cat = item.category?.trim() || 'Other';
      if (!stats[cat]) {
        stats[cat] = { total: 0, expiring: 0, lowStock: 0 };
      }
      stats[cat].total += 1;

      const expiry = getExpiryStatus(item.expiry_date);
      if (expiry.isExpiringSoon) {
        stats[cat].expiring += 1;
      }

      if (item.quantity <= 0) {
        stats[cat].lowStock += 1;
      }
    });

    return stats;
  }, [items]);

  // List of active categories sorted: standard categories that have items first, then any custom ones
  const availableCategories = useMemo(() => {
    const categoriesWithItems = Object.keys(categoryStats);
    const standardPresent = STANDARD_CATEGORIES.filter(c => categoriesWithItems.includes(c));
    const customPresent = categoriesWithItems
      .filter(c => !STANDARD_CATEGORIES.includes(c as any))
      .sort();
    return [...standardPresent, ...customPresent];
  }, [categoryStats]);

  // Filter items by search term, category, storage location, and status
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = !searchTerm.trim() ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.brand && item.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.barcode && item.barcode.includes(searchTerm));

      const itemCategory = item.category?.trim() || 'Other';
      const matchesCategory = selectedCategory === 'all' || itemCategory === selectedCategory;

      const itemLocation = item.location?.trim() || 'Dispensa';
      const matchesLocation = selectedLocation === 'all' || itemLocation === selectedLocation;

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'low' && item.quantity <= 0) ||
        (statusFilter === 'expiring' && getExpiryStatus(item.expiry_date).isExpiringSoon);

      return matchesSearch && matchesCategory && matchesLocation && matchesStatus;
    });
  }, [items, searchTerm, selectedCategory, selectedLocation, statusFilter]);

  // Sort filtered items
  const sortedItems = useMemo(() => {
    return sortPantryItems(filteredItems, sortField, sortDirection);
  }, [filteredItems, sortField, sortDirection]);

  // Group items by category or location for "grouped" view
  const groupedItems = useMemo(() => {
    const groups: Record<string, PantryItem[]> = {};
    
    sortedItems.forEach(item => {
      const key = groupBy === 'location'
        ? (item.location?.trim() || 'Dispensa')
        : (item.category?.trim() || 'Other');

      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(item);
    });

    return groups;
  }, [sortedItems, groupBy]);

  const toggleSortDirection = () => {
    setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <div className="space-y-8">
      {/* Header with Title & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <span>Pantry & Categories</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Organize, browse by category, and sort all products in your kitchen
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenReceiptScanner && (
            <button
              type="button"
              onClick={onOpenReceiptScanner}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-medium text-sm shadow-xs transition-all shrink-0"
            >
              <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Scan Receipt</span>
            </button>
          )}

          <button
            onClick={onOpenAddModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium text-sm shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add / Scan Item</span>
          </button>
        </div>
      </div>

      {/* Dedicated Categories Showcase Section */}
      <section className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg">🗂️</span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Categories Overview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any category to filter your pantry instantly
              </p>
            </div>
          </div>
          {selectedCategory !== 'all' && (
            <button
              onClick={() => setSelectedCategory('all')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg border border-emerald-200/60 dark:border-emerald-800/60 transition-colors flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset filter</span>
            </button>
          )}
        </div>

        {/* Categories Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {/* All Items Card */}
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
              selectedCategory === 'all'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-500/20 shadow-sm'
                : 'bg-slate-50/70 dark:bg-slate-700/40 hover:bg-slate-100/80 dark:hover:bg-slate-700/70 border-slate-200 dark:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl">🛒</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                selectedCategory === 'all' ? 'bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100' : 'bg-slate-200/80 dark:bg-slate-600 text-slate-700 dark:text-slate-200'
              }`}>
                {items.length}
              </span>
            </div>
            <div>
              <p className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">All Items</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Total pantry</p>
            </div>
          </button>

          {/* Cards for each category present */}
          {availableCategories.map(cat => {
            const stats = categoryStats[cat] || { total: 0, expiring: 0, lowStock: 0 };
            const icon = CATEGORY_ICONS[cat] || '📦';
            const isSelected = selectedCategory === cat;

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(isSelected ? 'all' : cat)}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-500/20 shadow-sm'
                    : 'bg-slate-50/70 dark:bg-slate-700/40 hover:bg-slate-100/80 dark:hover:bg-slate-700/70 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl">{icon}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100' : 'bg-slate-200/80 dark:bg-slate-600 text-slate-700 dark:text-slate-200'
                  }`}>
                    {stats.total}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-xs sm:text-sm text-slate-900 truncate" title={cat}>
                    {cat}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {stats.expiring > 0 && (
                      <span className="text-[10px] text-rose-700 font-medium flex items-center gap-0.5" title={`${stats.expiring} expiring soon`}>
                        <Clock className="w-2.5 h-2.5" />
                        <span>{stats.expiring}</span>
                      </span>
                    )}
                    {stats.lowStock > 0 && (
                      <span className="text-[10px] text-amber-700 font-medium flex items-center gap-0.5" title={`${stats.lowStock} running low`}>
                        <AlertTriangle className="w-2.5 h-2.5" />
                        <span>{stats.lowStock}</span>
                      </span>
                    )}
                    {stats.expiring === 0 && stats.lowStock === 0 && (
                      <span className="text-[11px] text-slate-400">In stock</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sorting, Filtering, and View Mode Toolbar */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 shadow-sm space-y-3 transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, brand, barcode..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-700 transition-colors"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Controls: Category, Sort field, Direction, View mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Category Dropdown */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="inventory-cat-filter" className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Category:
              </label>
              <select
                id="inventory-cat-filter"
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors"
              >
                <option value="all">All Categories ({items.length})</option>
                {availableCategories.map(c => (
                  <option key={c} value={c}>
                    {CATEGORY_ICONS[c] || '📦'} {c} ({categoryStats[c]?.total || 0})
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Field Dropdown */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="inventory-sort-field" className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Sort by:
              </label>
              <select
                id="inventory-sort-field"
                value={sortField}
                onChange={e => setSortField(e.target.value as SortField)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors"
              >
                <option value="name">Name (Nome)</option>
                <option value="category">Category (Categoria)</option>
                <option value="expiry_date">Expiry Date (Scadenza)</option>
                <option value="quantity">Quantity (Quantità)</option>
                <option value="created_at">Date Added (Aggiunto)</option>
              </select>
            </div>

            {/* Sort Direction Toggle Button */}
            <button
              type="button"
              onClick={toggleSortDirection}
              title={`Sorting: ${sortDirection === 'asc' ? 'Ascending' : 'Descending'}`}
              className="p-2 bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1 text-xs font-medium"
            >
              {sortDirection === 'asc' ? (
                <>
                  <ArrowUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Asc</span>
                </>
              ) : (
                <>
                  <ArrowDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Desc</span>
                </>
              )}
            </button>

            {/* Group By selector (only when viewMode is grouped) */}
            {viewMode === 'grouped' && (
              <div className="flex items-center bg-slate-100 dark:bg-slate-700/80 p-1 rounded-xl border border-slate-200 dark:border-slate-600">
                <button
                  type="button"
                  onClick={() => setGroupBy('category')}
                  className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                    groupBy === 'category'
                      ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  By Category
                </button>
                <button
                  type="button"
                  onClick={() => setGroupBy('location')}
                  className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                    groupBy === 'location'
                      ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  By Zone 🧊
                </button>
              </div>
            )}

            {/* View Mode Toggle: Grouped vs Grid */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-700/80 p-1 rounded-xl border border-slate-200 dark:border-slate-600">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                title="Grouped View"
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
                  viewMode === 'grouped'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FolderTree className="w-4 h-4" />
                <span className="hidden lg:inline">Grouped</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Flat Grid View"
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden lg:inline">Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* Storage Location Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Zone / Storage:
          </span>
          <button
            type="button"
            onClick={() => setSelectedLocation('all')}
            className={`text-xs px-3 py-1 rounded-xl border transition-colors flex items-center gap-1.5 font-medium ${
              selectedLocation === 'all'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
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
                    : 'bg-slate-50 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>{loc.icon}</span>
                <span>{loc.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedLocation === loc.id
                    ? 'bg-emerald-700 text-emerald-100'
                    : 'bg-slate-200/70 dark:bg-slate-600 text-slate-600 dark:text-slate-300'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Items Section */}
      {sortedItems.length > 0 ? (
        viewMode === 'grouped' && selectedCategory === 'all' ? (
          /* Grouped View */
          <div className="space-y-8">
            {Object.keys(groupedItems).map(groupName => {
              const groupList = groupedItems[groupName];
              const icon = groupBy === 'location'
                ? (LOCATION_ICONS[groupName] || '📍')
                : (CATEGORY_ICONS[groupName] || '📦');

              return (
                <section key={groupName} className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{icon}</span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{groupName}</h2>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        {groupList.length}
                      </span>
                    </div>

                    {groupBy === 'category' ? (
                      <button
                        onClick={() => setSelectedCategory(groupName)}
                        className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-medium"
                      >
                        Filter this category only →
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedLocation(groupName)}
                        className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-medium"
                      >
                        Filter this zone only →
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {groupList.map(item => (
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
                </section>
              );
            })}
          </div>
        ) : (
          /* Flat Grid View */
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
        )
      ) : (
        /* Empty State */
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center flex flex-col items-center justify-center transition-colors">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <Package className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
            {searchTerm || selectedCategory !== 'all' ? 'No matching products found' : 'Your pantry is empty'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
            {searchTerm || selectedCategory !== 'all'
              ? 'Try changing the category filter or searching for another term.'
              : 'Add items or scan barcodes to build your pantry inventory.'}
          </p>
          {searchTerm || selectedCategory !== 'all' ? (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('all');
              }}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-colors"
            >
              Clear filters
            </button>
          ) : (
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Item</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
