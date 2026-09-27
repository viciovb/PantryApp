import React, { useState, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  Check,
  Trash2,
  Sparkles,
  RefreshCw,
  PackageCheck,
  CheckSquare,
  Square
} from 'lucide-react';
import { ShoppingItem, CreateShoppingItemInput } from '../types.js';

interface ShoppingListViewProps {
  items: ShoppingItem[];
  onAddItem: (item: CreateShoppingItemInput) => Promise<void>;
  onUpdateItem: (id: number, data: Partial<CreateShoppingItemInput>) => Promise<void>;
  onDeleteItem: (id: number) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  onAutoGenerate: () => Promise<void>;
  onRestockItem?: (id: number) => Promise<void>;
}

export const ShoppingListView: React.FC<ShoppingListViewProps> = ({
  items,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onClearCompleted,
  onAutoGenerate
}) => {
  const [quickName, setQuickName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isAutoGenerating, setIsAutoGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeItems = useMemo(() => {
    return items.filter(i => !i.is_checked);
  }, [items]);

  const completedItems = useMemo(() => {
    return items.filter(i => Boolean(i.is_checked));
  }, [items]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;

    try {
      setIsAdding(true);
      await onAddItem({
        name: quickName.trim(),
        quantity: 1,
        unit: 'pcs',
        category: 'Pantry',
        location: 'Dispensa'
      });
      setQuickName('');
    } catch {
      setFeedback('Error adding item to shopping list.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleAutoGenerate = async () => {
    try {
      setIsAutoGenerating(true);
      setFeedback(null);
      await onAutoGenerate();
      setFeedback('Low stock pantry items scanned and added to your list!');
      setTimeout(() => setFeedback(null), 4000);
    } catch {
      setFeedback('Failed to auto-generate shopping list.');
    } finally {
      setIsAutoGenerating(false);
    }
  };

  const handleToggleCheck = async (item: ShoppingItem) => {
    await onUpdateItem(item.id, { is_checked: !item.is_checked });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-emerald-100 text-xs font-semibold mb-3">
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Smart Restock & Grocery Planner</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
              Shopping List
            </h1>
            <p className="text-emerald-100 text-xs sm:text-sm max-w-xl leading-relaxed">
              Auto-sync with your pantry low-stock alerts. Check off groceries as you buy them and delete them when done.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAutoGenerate}
            disabled={isAutoGenerating}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 font-bold text-xs sm:text-sm shadow-md transition-all shrink-0 disabled:opacity-50"
          >
            {isAutoGenerating ? (
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
            ) : (
              <Sparkles className="w-4 h-4 text-emerald-600" />
            )}
            <span>⚡️ Auto-Add Low Stock</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Quick Add Form */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 sm:p-5 shadow-sm space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Quick Add to Shopping List
        </h2>
        <form onSubmit={handleQuickAdd} className="flex gap-2">
          <input
            type="text"
            placeholder="Add item (e.g. Milk, Eggs, Pasta)..."
            value={quickName}
            onChange={e => setQuickName(e.target.value)}
            className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={isAdding || !quickName.trim()}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Active Grocery Items List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <span>To Buy</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              {activeItems.length}
            </span>
          </h2>
        </div>

        {activeItems.length === 0 ? (
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-8 text-center">
            <PackageCheck className="w-10 h-10 text-emerald-500/70 mx-auto mb-2" />
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm mb-1">
              Your shopping list is clear!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Add items manually or tap "Auto-Add Low Stock" to pull from your pantry.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeItems.map(item => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-3.5 flex items-center justify-between gap-3 shadow-sm hover:shadow transition-shadow"
              >
                {/* Left: Checkbox & Name in full */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggleCheck(item)}
                    className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shrink-0 p-1"
                    title="Mark as bought"
                    aria-label="Mark as bought"
                  >
                    <Square className="w-5 h-5" />
                  </button>

                  <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 break-words flex-1 min-w-0">
                    {item.name}
                  </span>
                </div>

                {/* Right: Delete button */}
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  title="Remove from list"
                  aria-label="Remove from list"
                  className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed / Bought Items */}
      {completedItems.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400">
                Purchased / Completed ({completedItems.length})
              </h3>
            </div>

            <button
              type="button"
              onClick={onClearCompleted}
              className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
            >
              Clear Completed
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {completedItems.map(item => (
              <div
                key={item.id}
                className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200/50 dark:border-slate-700/50 p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggleCheck(item)}
                    className="text-emerald-600 dark:text-emerald-400 shrink-0 p-1"
                    title="Uncheck"
                    aria-label="Uncheck"
                  >
                    <CheckSquare className="w-4 h-4" />
                  </button>
                  <span className="line-through text-slate-400 dark:text-slate-500 break-words flex-1 min-w-0 text-sm">
                    {item.name}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  title="Remove from list"
                  aria-label="Remove from list"
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
