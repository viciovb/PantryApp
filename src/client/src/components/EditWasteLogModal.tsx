import React, { useState, useEffect } from 'react';
import { X, Utensils, Trash2, Check } from 'lucide-react';
import { WasteLog } from '../types.js';

interface EditWasteLogModalProps {
  isOpen: boolean;
  log: WasteLog | null;
  onClose: () => void;
  onSave: (id: number, data: {
    name: string;
    quantity: number;
    unit: string;
    action: 'consumed' | 'wasted';
    reason: string | null;
  }) => Promise<void> | void;
}

const WASTED_REASONS = [
  'Expired',
  'Spoiled / Moldy',
  'Excess / Leftovers',
  'Did not like taste',
  'Freezer burn',
  'Damaged packaging',
  'Other'
];

const CONSUMED_REASONS = [
  'Entirely consumed',
  'Meal ingredient',
  'Snack',
  'Donated / Shared',
  'Other'
];

export const EditWasteLogModal: React.FC<EditWasteLogModalProps> = ({
  isOpen,
  log,
  onClose,
  onSave
}) => {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('pcs');
  const [action, setAction] = useState<'consumed' | 'wasted'>('consumed');
  const [reason, setReason] = useState('Entirely consumed');
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (log) {
      setName(log.name || '');
      setQuantity(log.quantity || 1);
      setUnit(log.unit || 'pcs');
      setAction(log.action);
      
      const currentReason = log.reason || '';
      const list = log.action === 'consumed' ? CONSUMED_REASONS : WASTED_REASONS;
      if (list.includes(currentReason)) {
        setReason(currentReason);
        setCustomReason('');
      } else if (currentReason) {
        setReason('Other');
        setCustomReason(currentReason);
      } else {
        setReason(log.action === 'consumed' ? 'Entirely consumed' : 'Expired');
        setCustomReason('');
      }
    }
  }, [log]);

  if (!isOpen || !log) return null;

  const handleActionChange = (newAction: 'consumed' | 'wasted') => {
    setAction(newAction);
    if (newAction === 'consumed') {
      setReason('Entirely consumed');
      setCustomReason('');
    } else {
      setReason('Expired');
      setCustomReason('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalReason = reason === 'Other' && customReason.trim() ? customReason.trim() : reason;

    try {
      setSubmitting(true);
      await onSave(log.id, {
        name: name.trim(),
        quantity: Number(quantity) || 1,
        unit: unit.trim() || 'pcs',
        action,
        reason: finalReason
      });
      onClose();
    } catch (err) {
      console.error('Failed to update log:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden transition-all">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700/80">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
              action === 'consumed'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
            }`}>
              {action === 'consumed' ? <Utensils className="w-5 h-5" /> : <Trash2 className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                Edit Activity Log
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update consumption or waste record
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Action Tabs */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
              Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleActionChange('consumed')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                  action === 'consumed'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Utensils className="w-4 h-4" />
                <span>Consumed</span>
              </button>
              <button
                type="button"
                onClick={() => handleActionChange('wasted')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                  action === 'wasted'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                <span>Wasted</span>
              </button>
            </div>
          </div>

          {/* Item Name */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Item Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Quantity and Unit */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Quantity
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                required
                value={quantity}
                onChange={e => setQuantity(parseFloat(e.target.value) || 1)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              {action === 'wasted' ? 'Reason for Waste' : 'Notes / Occasion'}
            </label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 mb-2"
            >
              {(action === 'consumed' ? CONSUMED_REASONS : WASTED_REASONS).map(r => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {reason === 'Other' && (
              <input
                type="text"
                placeholder="Specify reason..."
                value={customReason}
                onChange={e => setCustomReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{submitting ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
