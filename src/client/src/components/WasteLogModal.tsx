import React, { useState, useEffect } from 'react';
import { X, Utensils, Trash2, AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';
import { PantryItem, CreateWasteLogInput } from '../types.js';

interface WasteLogModalProps {
  isOpen: boolean;
  item: PantryItem | null;
  onClose: () => void;
  onConfirm: (wasteData: CreateWasteLogInput | null) => Promise<void> | void;
}

export const WasteLogModal: React.FC<WasteLogModalProps> = ({
  isOpen,
  item,
  onClose,
  onConfirm
}) => {
  if (!isOpen || !item) return null;

  const [action, setAction] = useState<'consumed' | 'wasted'>('consumed');
  const [quantity, setQuantity] = useState<number>(item.quantity || 1);
  const [reason, setReason] = useState<string>('Entirely consumed');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (item) {
      setQuantity(item.quantity || 1);
      setAction('consumed');
      setReason('Entirely consumed');
    }
  }, [item]);

  const handleActionChange = (newAction: 'consumed' | 'wasted') => {
    setAction(newAction);
    if (newAction === 'consumed') {
      setReason('Entirely consumed');
    } else {
      setReason('Expired');
    }
  };

  const handleSubmit = async (recordStats: boolean) => {
    try {
      setIsSubmitting(true);
      if (!recordStats) {
        await onConfirm(null);
      } else {
        await onConfirm({
          item_id: item.id,
          name: item.name,
          category: item.category,
          location: item.location,
          quantity: quantity,
          unit: item.unit,
          action,
          reason
        });
      }
      onClose();
    } catch {
      // handled by parent
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-900/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-0 sm:p-4">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-800 rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200/80 dark:sm:border-slate-700 overflow-hidden transform transition-all my-0 sm:my-auto h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[calc(100dvh-4rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-slate-700 shrink-0 sticky top-0 z-10 bg-white dark:bg-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">
                Food Waste & Consumption Log
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                How did you use or dispose of this item?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto overscroll-contain flex-1">
          {/* Target Item Pill */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Item</p>
              <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{item.name}</h4>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold px-2.5 py-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                {item.quantity} {item.unit}
              </span>
              <p className="text-[11px] text-slate-400 mt-1">{item.location || 'Pantry'}</p>
            </div>
          </div>

          {/* Action Selector Buttons */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Outcome
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleActionChange('consumed')}
                className={`flex flex-col items-center justify-center p-3.5 rounded-2xl border-2 transition-all ${
                  action === 'consumed'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <CheckCircle className={`w-6 h-6 mb-1.5 ${action === 'consumed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                <span className="text-xs font-bold">🍽️ Consumed</span>
                <span className="text-[10px] opacity-75 mt-0.5">Eaten / Cooked</span>
              </button>

              <button
                type="button"
                onClick={() => handleActionChange('wasted')}
                className={`flex flex-col items-center justify-center p-3.5 rounded-2xl border-2 transition-all ${
                  action === 'wasted'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <Trash2 className={`w-6 h-6 mb-1.5 ${action === 'wasted' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />
                <span className="text-xs font-bold">🗑️ Wasted</span>
                <span className="text-[10px] opacity-75 mt-0.5">Expired / Spoiled</span>
              </button>
            </div>
          </div>

          {/* Quantity consumed / wasted */}
          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Quantity
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0.1"
                  max={item.quantity}
                  step="any"
                  value={quantity}
                  onChange={e => setQuantity(parseFloat(e.target.value) || 1)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  {item.unit}
                </span>
              </div>
            </div>

            {/* Reason selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Reason
              </label>
              {action === 'consumed' ? (
                <select
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Entirely consumed">Entirely consumed</option>
                  <option value="Used in recipe">Used in recipe</option>
                  <option value="Quick snack">Quick snack</option>
                  <option value="Other">Other</option>
                </select>
              ) : (
                <select
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-rose-700 dark:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="Expired">Expired</option>
                  <option value="Spoiled / Moldy">Spoiled / Moldy</option>
                  <option value="Leftovers forgotten">Leftovers forgotten</option>
                  <option value="Damaged packaging">Damaged packaging</option>
                  <option value="Other">Other</option>
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-700 flex flex-col gap-2 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSubmit(true)}
            className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm transition-all flex items-center justify-center gap-2 ${
              action === 'consumed'
                ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800'
            }`}
          >
            {action === 'consumed' ? <CheckCircle className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
            <span>Log {action === 'consumed' ? 'Consumption' : 'Waste'} & Remove</span>
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit(false)}
              className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline font-medium"
            >
              Delete without recording stats
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
