import React, { useState, useMemo } from 'react';
import { 
  Package, 
  Search, 
  Plus, 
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

interface InventoryViewProps {
  items: PantryItem[];
  defaultThreshold?: number;
  onUpdateQuantity: (id: number, delta: number) => void;
  onEditItem: (item: PantryItem) => void;
  onDeleteItem: (id: number) => void;
  onCookWithItem: (item?: PantryItem) => void;
  onOpenAddModal: () => void;
  onOpenReceiptScanner?: () => void;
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
  onAddToShoppingList,
  onToggleLow,
  trackQuantities = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'expiring'>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'grouped'>('grouped');

  // Filter items by search term, storage location, and status
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = !searchTerm.trim() ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.brand && item.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.barcode && item.barcode.includes(searchTerm));

      const itemLocation = item.location?.trim() || 'Dispensa';
      const matchesLocation = selectedLocation === 'all' || itemLocation === selectedLocation;

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'low' && item.quantity <= 0) ||
        (statusFilter === 'expiring' && getExpiryStatus(item.expiry_date).isExpiringSoon);

      return matchesSearch && matchesLocation && matchesStatus;
    });
  }, [items, searchTerm, selectedLocation, statusFilter]);

  // Sort filtered items
  const sortedItems = useMemo(() => {
    return sortPantryItems(filteredItems, sortField, sortDirection);
  }, [filteredItems, sortField, sortDirection]);

  // Group items by location for "grouped" view
  const groupedItems = useMemo(() => {
    const groups: Record<string, PantryItem[]> = {};
    
    sortedItems.forEach(item => {
      const key = item.location?.trim() || 'Dispensa';
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(item);
    });

    return groups;
  }, [sortedItems]);

  const toggleSortDirection = () => {
    setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <div className="space-y-8">
      {/* Header with Title & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <span>Pantry & Zones</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Organize, browse by storage zone, and sort all products in your kitchen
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

          {/* Controls: Sort field, Direction, View mode */}
          <div className="flex flex-wrap items-center gap-2">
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
        viewMode === 'grouped' ? (
          /* Grouped View by Storage Zone */
          <div className="space-y-8">
            {Object.keys(groupedItems).map(groupName => {
              const groupList = groupedItems[groupName];
              const icon = LOCATION_ICONS[groupName] || '📍';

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

                    <button
                      onClick={() => setSelectedLocation(groupName)}
                      className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 font-medium"
                    >
                      Filter this zone only →
                    </button>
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
            {searchTerm || selectedLocation !== 'all' ? 'No matching products found' : 'Your pantry is empty'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
            {searchTerm || selectedLocation !== 'all'
              ? 'Try changing the zone filter or searching for another term.'
              : 'Add items or scan barcodes to build your pantry inventory.'}
          </p>
          {searchTerm || selectedLocation !== 'all' ? (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedLocation('all');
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
