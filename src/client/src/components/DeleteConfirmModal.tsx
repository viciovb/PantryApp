import React from 'react';
import { ShoppingCart, Trash2, X, AlertTriangle } from 'lucide-react';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  itemName: string;
  onConfirmWithShoppingList: () => void;
  onConfirmDeleteOnly: () => void;
  onClose: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  itemName,
  onConfirmWithShoppingList,
  onConfirmDeleteOnly,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div 
        className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-5 animate-in fade-in zoom-in-95 duration-150 transition-colors"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-200/60 dark:border-amber-800/60">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="delete-dialog-title" className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
              Elimina Prodotto
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Stai per rimuovere questo elemento dalla dispensa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 dark:bg-slate-700/40 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-700">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Vuoi inserire <span className="font-semibold text-slate-900 dark:text-white underline decoration-emerald-500 underline-offset-2">{itemName}</span> nella lista della spesa prima di eliminarlo?
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onConfirmWithShoppingList}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Aggiungi alla Spesa ed Elimina</span>
          </button>

          <button
            type="button"
            onClick={onConfirmDeleteOnly}
            className="w-full py-2.5 px-4 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-700/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-600 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span>Elimina soltanto</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer mt-1"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
};
