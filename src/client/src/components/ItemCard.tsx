import React from 'react';
import { Package, Clock, AlertTriangle, Sparkles, Plus, Minus, Edit2, Trash2 } from 'lucide-react';
import { PantryItem } from '../types.js';

interface ItemCardProps {
  item: PantryItem;
  defaultThreshold: number;
  onUpdateQuantity: (id: number, delta: number) => void;
  onEdit: (item: PantryItem) => void;
  onDelete: (id: number) => void;
  onCookWithThis?: (item: PantryItem) => void;
}

export function getExpiryStatus(expiryDateStr: string | null): {
  label: string;
  isExpiringSoon: boolean;
  isExpired: boolean;
  colorClass: string;
} {
  if (!expiryDateStr) {
    return { label: 'No expiry set', isExpiringSoon: false, isExpired: false, colorClass: 'text-slate-400 bg-slate-100' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(expiryDateStr);
  expiry.setHours(0, 0, 0, 0);

  const diffDays = Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: `Expired (${Math.abs(diffDays)}d ago)`,
      isExpiringSoon: true,
      isExpired: true,
      colorClass: 'text-rose-700 bg-rose-50 border-rose-200'
    };
  }

  if (diffDays === 0) {
    return {
      label: 'Expires Today!',
      isExpiringSoon: true,
      isExpired: false,
      colorClass: 'text-rose-700 bg-rose-50 border-rose-200 font-semibold'
    };
  }

  if (diffDays === 1) {
    return {
      label: 'Expires Tomorrow',
      isExpiringSoon: true,
      isExpired: false,
      colorClass: 'text-amber-800 bg-amber-50 border-amber-200 font-semibold'
    };
  }

  if (diffDays === 2) {
    return {
      label: 'Expires in 2 days',
      isExpiringSoon: true,
      isExpired: false,
      colorClass: 'text-amber-800 bg-amber-50 border-amber-200'
    };
  }

  return {
    label: `Expires: ${expiryDateStr}`,
    isExpiringSoon: false,
    isExpired: false,
    colorClass: 'text-slate-600 bg-slate-50 border-slate-200'
  };
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  defaultThreshold,
  onUpdateQuantity,
  onEdit,
  onDelete,
  onCookWithThis
}) => {
  const threshold = item.low_stock_threshold !== null && item.low_stock_threshold !== undefined
    ? item.low_stock_threshold
    : defaultThreshold;

  const isLowStock = item.quantity <= threshold;
  const expiryStatus = getExpiryStatus(item.expiry_date);

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col justify-between group">
      <div>
        {/* Top badges & Image */}
        <div className="flex items-start gap-3 mb-3">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-14 h-14 object-contain rounded-lg bg-slate-50 border border-slate-100 shrink-0"
              onError={(e) => {
                // Fallback to placeholder on broken image
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Package className="w-6 h-6" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              {item.brand && (
                <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide truncate">
                  {item.brand}
                </span>
              )}
              {item.category && (
                <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded truncate ml-auto">
                  {item.category}
                </span>
              )}
            </div>

            <h3 className="font-semibold text-slate-900 text-sm leading-snug line-clamp-2 mt-0.5" title={item.name}>
              {item.name}
            </h3>

            {item.notes && (
              <p className="text-xs text-slate-400 italic mt-0.5 truncate">{item.notes}</p>
            )}
          </div>
        </div>

        {/* Status Indicators */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${expiryStatus.colorClass}`}>
            <Clock className="w-3 h-3" />
            <span>{expiryStatus.label}</span>
          </span>

          {isLowStock && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-200 font-medium">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              <span>Low Stock (min: {threshold})</span>
            </span>
          )}
        </div>
      </div>

      {/* Quantity bar & Quick actions */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        {/* Quantity Controls */}
        <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
          <button
            onClick={() => onUpdateQuantity(item.id, -1)}
            disabled={item.quantity <= 0}
            className="p-1 rounded-md hover:bg-white text-slate-600 disabled:opacity-30 transition-colors"
            title="Decrease quantity by 1"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-xs font-bold text-slate-800 min-w-12 text-center">
            {item.quantity} <span className="font-normal text-[11px] text-slate-500">{item.unit}</span>
          </span>
          <button
            onClick={() => onUpdateQuantity(item.id, 1)}
            className="p-1 rounded-md hover:bg-white text-slate-600 transition-colors"
            title="Increase quantity by 1"
            aria-label="+1"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1">
          {onCookWithThis && (
            <button
              onClick={() => onCookWithThis(item)}
              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
              title="Find AI recipes with this item"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => onEdit(item)}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            title="Edit Item"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => onDelete(item.id)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            title="Delete Item"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
