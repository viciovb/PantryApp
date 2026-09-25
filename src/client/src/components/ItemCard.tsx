import React from 'react';
import { Package, Clock, AlertTriangle, Trash2 } from 'lucide-react';
import { PantryItem } from '../types.js';

interface ItemCardProps {
  item: PantryItem;
  defaultThreshold?: number;
  onUpdateQuantity?: (id: number, delta: number) => void;
  onEdit: (item: PantryItem) => void;
  onDelete: (id: number) => void;
  onCookWithThis?: (item: PantryItem) => void;
  onLogWasteOrConsumption?: (item: PantryItem) => void;
  onAddToShoppingList?: (item: PantryItem) => void;
  onToggleLow?: (item: PantryItem) => void;
  trackQuantities?: boolean;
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
      colorClass: 'text-rose-600 bg-rose-50 border-rose-200 font-medium'
    };
  }

  if (diffDays === 1) {
    return {
      label: 'Expires Tomorrow!',
      isExpiringSoon: true,
      isExpired: false,
      colorClass: 'text-rose-600 bg-rose-50 border-rose-200 font-medium'
    };
  }

  if (diffDays === 2) {
    return {
      label: 'Expires in 2 days',
      isExpiringSoon: true,
      isExpired: false,
      colorClass: 'text-amber-700 bg-amber-50 border-amber-200 font-medium'
    };
  }

  if (diffDays <= 7) {
    return {
      label: `Expires in ${diffDays} days`,
      isExpiringSoon: false,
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
  onUpdateQuantity,
  onEdit,
  onDelete,
  onToggleLow
}) => {
  const isLow = item.quantity <= 0;
  const expiryStatus = getExpiryStatus(item.expiry_date);

  const handleLowClick = () => {
    if (onToggleLow) {
      onToggleLow(item);
    } else if (onUpdateQuantity) {
      onUpdateQuantity(item.id, -item.quantity);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col justify-between group">
      {/* Clickable Card Body to Edit */}
      <div 
        onClick={() => onEdit(item)}
        className="cursor-pointer"
        title="Click to edit item details"
      >
        {/* Image & Clean Name */}
        <div className="flex items-start gap-3 mb-3">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-14 h-14 object-contain rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-700 shrink-0"
              onError={(e) => {
                // Fallback to placeholder on broken image
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-800/60">
              <Package className="w-6 h-6" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-snug line-clamp-2 mt-0.5 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors" title={item.name}>
              {item.name}
            </h3>

            {item.notes && (
              <p className="text-xs text-slate-400 dark:text-slate-500 italic mt-0.5 truncate">{item.notes}</p>
            )}
          </div>
        </div>

        {/* Status Indicators */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${expiryStatus.colorClass}`}>
            <Clock className="w-3 h-3" />
            <span>{expiryStatus.label}</span>
          </span>

          {isLow && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 font-medium">
              <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span>Low</span>
            </span>
          )}
        </div>
      </div>

      {/* Only Two Action Buttons: Low & Delete */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleLowClick();
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
            isLow
              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
              : 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
          }`}
          title={isLow ? "Item is Low / Finished. Click to mark In Stock." : "Mark as Low / Finished"}
          aria-label="Low"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>Low</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item.id);
          }}
          className="p-1.5 text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
          title="Delete Item"
          aria-label="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

