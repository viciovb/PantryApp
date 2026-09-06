import React, { useState, useEffect } from 'react';
import { X, Scan, Calendar, AlertCircle, Sparkles, RefreshCw, Check, Camera, Loader2 } from 'lucide-react';
import { PantryItem, CreateItemInput } from '../types.js';
import { lookupBarcode, identifyProductFromImage } from '../api.js';
import { CameraCaptureModal } from './CameraCaptureModal.js';
import { inferCategory, STANDARD_CATEGORIES, CATEGORY_ICONS } from '../utils/categorizer.js';

interface ItemFormModalProps {
  isOpen: boolean;
  item?: PantryItem | null;
  onClose: () => void;
  onSave: (data: CreateItemInput) => Promise<void> | void;
  onOpenScanner?: () => void;
}

const COMMON_UNITS = [
  'pcs',
  'packs',
  'cans',
  'bottles',
  'boxes',
  'bags',
  'g',
  'kg',
  'ml',
  'l',
  'slices',
  'loaves'
];

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  item,
  onClose,
  onSave,
  onOpenScanner
}) => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [autoCategorized, setAutoCategorized] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [quantity, setQuantity] = useState<number | string>(1);
  const [unit, setUnit] = useState('pcs');
  const [expiryDate, setExpiryDate] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState<number | string>('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const handleNameChange = (newName: string) => {
    setName(newName);
    if (!categoryManuallySet && newName.trim().length > 1) {
      const inferred = inferCategory(newName);
      setCategory(inferred);
      setAutoCategorized(true);
    }
  };

  const handleAutoFill = async (codeToLookup?: string) => {
    const code = (codeToLookup || barcode).trim();
    if (!code) return;

    try {
      setIsLookingUp(true);
      setLookupFeedback(null);
      const result = await lookupBarcode(code);
      if (result.found) {
        setName(result.name || '');
        if (result.brand) setBrand(result.brand);
        if (result.category) {
          setCategory(result.category);
          setCategoryManuallySet(true);
          setAutoCategorized(false);
        } else if (result.name) {
          setCategory(inferCategory(result.name));
          setAutoCategorized(true);
        }
        if (result.image_url) setImageUrl(result.image_url);
        if (result.suggested_quantity) setQuantity(result.suggested_quantity);
        if (result.suggested_unit) setUnit(result.suggested_unit);
        setLookupFeedback({
          type: 'success',
          text: `Product found! Information auto-filled.`
        });
      } else {
        setLookupFeedback({
          type: 'warning',
          text: 'Barcode not found in online databases. You can enter details manually.'
        });
      }
    } catch {
      setLookupFeedback({
        type: 'error',
        text: 'Failed to query database. Please check your connection.'
      });
    } finally {
      setIsLookingUp(false);
    }
  };

  useEffect(() => {
    if (item) {
      setName(item.name || '');
      setBarcode(item.barcode || '');
      setBrand(item.brand || '');
      setCategory(item.category || '');
      setImageUrl(item.image_url || '');
      setQuantity(item.quantity ?? 1);
      setUnit(item.unit || 'pcs');
      setExpiryDate(item.expiry_date || '');
      setLowStockThreshold(item.low_stock_threshold !== null && item.low_stock_threshold !== undefined ? item.low_stock_threshold : '');
      setNotes(item.notes || '');
      setCategoryManuallySet(Boolean(item.category && item.id > 0));
      setAutoCategorized(false);
    } else {
      setName('');
      setBarcode('');
      setBrand('');
      setCategory('');
      setImageUrl('');
      setQuantity(1);
      setUnit('pcs');
      setExpiryDate('');
      setLowStockThreshold('');
      setNotes('');
      setCategoryManuallySet(false);
      setAutoCategorized(false);
    }
    setError(null);
  }, [item, isOpen]);

  if (!isOpen) return null;

  const handleCameraCapture = async (base64Image: string) => {
    setIsAnalyzingPhoto(true);
    setError(null);
    setLookupFeedback(null);

    try {
      const result = await identifyProductFromImage(base64Image, 'image/jpeg');

      if (result.name) setName(result.name);
      if (result.brand) setBrand(result.brand);
      if (result.category) {
        setCategory(result.category);
        setCategoryManuallySet(true);
        setAutoCategorized(false);
      } else if (result.name) {
        setCategory(inferCategory(result.name));
        setAutoCategorized(true);
      }
      if (result.suggested_quantity) setQuantity(result.suggested_quantity);
      if (result.suggested_unit) setUnit(result.suggested_unit);
      if (result.expiry_date) setExpiryDate(result.expiry_date);

      setIsCameraOpen(false);
      setLookupFeedback({
        type: 'success',
        text: `AI identified "${result.name}" from camera photo!`
      });
    } catch (err: any) {
      setIsCameraOpen(false);
      setLookupFeedback({
        type: 'error',
        text: err.message || 'Failed to identify product from camera. You can enter details manually.'
      });
    } finally {
      setIsAnalyzingPhoto(false);
    }
  };

  const handleAddDays = (days: number) => {
    const target = new Date();
    target.setDate(target.getDate() + days);
    setExpiryDate(target.toISOString().split('T')[0]);
  };

  const handleAddMonths = (months: number) => {
    const target = new Date();
    target.setMonth(target.getMonth() + months);
    setExpiryDate(target.toISOString().split('T')[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required');
      return;
    }

    const parsedQty = typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1;
    const parsedThreshold = lowStockThreshold !== '' ? parseFloat(String(lowStockThreshold)) : null;

    setIsSaving(true);
    setError(null);
    try {
      const finalCategory = category.trim() || inferCategory(name.trim());
      await onSave({
        name: name.trim(),
        barcode: barcode.trim() || null,
        brand: brand.trim() || null,
        category: finalCategory || null,
        image_url: imageUrl.trim() || null,
        quantity: parsedQty,
        unit: unit || 'pcs',
        expiry_date: expiryDate || null,
        low_stock_threshold: !isNaN(parsedThreshold as number) ? parsedThreshold : null,
        notes: notes.trim() || null
      });
    } catch (err: any) {
      setError(err.message || 'Failed to save item. Please check your connection.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="text-lg font-bold text-slate-900">
            {item && item.id > 0 ? 'Edit Pantry Item' : 'Add New Item'}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Smart Auto-fill Options: AI Photo & Barcode */}
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">
                Instant Auto-Fill Options
              </span>
              <span className="text-[10px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                AI & Barcodes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Camera snap button */}
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                disabled={isAnalyzingPhoto}
                className="w-full px-3 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
              >
                {isAnalyzingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Camera className="w-4 h-4 text-white" />
                )}
                <span>{isAnalyzingPhoto ? 'AI Analyzing Photo...' : '📷 Open Camera & Snap (AI)'}</span>
              </button>

              {/* Barcode scanner button */}
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="w-full px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Scan className="w-4 h-4 text-emerald-600" />
                  <span>Scan Barcode Camera</span>
                </button>
              )}
            </div>

            {/* Manual Barcode input row */}
            <div>
              <label htmlFor="barcode-input" className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Barcode (UK / EAN-13)
              </label>
              <div className="flex gap-2">
                <input
                  id="barcode-input"
                  type="text"
                  value={barcode}
                  onChange={e => setBarcode(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAutoFill();
                    }
                  }}
                  placeholder="Or enter barcode (e.g. 5051007000000)"
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => handleAutoFill()}
                  disabled={!barcode.trim() || isLookingUp}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
                  title="Lookup barcode online"
                >
                  {isLookingUp ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  <span>Auto-fill</span>
                </button>
              </div>
            </div>

            {lookupFeedback && (
              <div className={`text-xs flex items-center gap-1.5 ${
                lookupFeedback.type === 'success' ? 'text-emerald-700 font-medium' :
                lookupFeedback.type === 'warning' ? 'text-amber-700' : 'text-rose-600'
              }`}>
                {lookupFeedback.type === 'success' && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                {lookupFeedback.type === 'warning' && <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                {lookupFeedback.type === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                <span>{lookupFeedback.text}</span>
              </div>
            )}
          </div>

          {/* Name & Brand */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="product-name" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Product Name *
              </label>
              <input
                id="product-name"
                type="text"
                required
                value={name}
                onChange={e => handleNameChange(e.target.value)}
                placeholder="e.g. Semi-Skimmed Milk"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="product-brand" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Brand / Store
              </label>
              <input
                id="product-brand"
                type="text"
                value={brand}
                onChange={e => setBrand(e.target.value)}
                placeholder="e.g. Tesco / M&S"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          {/* Category & Image URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="product-category" className="block text-xs font-semibold uppercase text-slate-500">
                  Category
                </label>
                {autoCategorized && category && (
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-medium">
                    ✨ Auto-detected
                  </span>
                )}
              </div>
              <input
                id="product-category"
                list="standard-categories"
                type="text"
                value={category}
                onChange={e => {
                  setCategory(e.target.value);
                  setCategoryManuallySet(true);
                  setAutoCategorized(false);
                }}
                placeholder="e.g. Dairy & Eggs, Bakery..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
              <datalist id="standard-categories">
                {STANDARD_CATEGORIES.map(c => (
                  <option key={c} value={c}>
                    {CATEGORY_ICONS[c] || '📦'} {c}
                  </option>
                ))}
              </datalist>

              {/* Quick Category Chips */}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {STANDARD_CATEGORIES.slice(0, 6).map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCategory(c);
                      setCategoryManuallySet(true);
                      setAutoCategorized(false);
                    }}
                    className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                      category === c
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold'
                        : 'bg-slate-100/70 hover:bg-slate-200 text-slate-600 border-slate-200'
                    }`}
                  >
                    <span>{CATEGORY_ICONS[c]} {c}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="product-image" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Image URL
              </label>
              <input
                id="product-image"
                type="url"
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="quantity" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Quantity *
              </label>
              <input
                id="quantity"
                type="number"
                step="any"
                min="0"
                required
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="unit" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Unit *
              </label>
              <select
                id="unit"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              >
                {COMMON_UNITS.map(u => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expiry Date + Shortcut buttons */}
          <div>
            <label htmlFor="expiry-date" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Expiry Date
            </label>
            <div className="flex items-center gap-2">
              <input
                id="expiry-date"
                type="date"
                value={expiryDate}
                onChange={e => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
              {expiryDate && (
                <button
                  type="button"
                  onClick={() => setExpiryDate('')}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1"
                >
                  Clear
                </button>
              )}
            </div>
            {/* Quick helper buttons */}
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <button
                type="button"
                onClick={() => handleAddDays(3)}
                className="text-xs px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md"
              >
                +3 Days
              </button>
              <button
                type="button"
                onClick={() => handleAddDays(7)}
                className="text-xs px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md"
              >
                +1 Week
              </button>
              <button
                type="button"
                onClick={() => handleAddMonths(1)}
                className="text-xs px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md"
              >
                +1 Month
              </button>
              <button
                type="button"
                onClick={() => handleAddMonths(6)}
                className="text-xs px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md"
              >
                +6 Months
              </button>
            </div>
          </div>

          {/* Low stock threshold */}
          <div>
            <label htmlFor="low-stock-threshold" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Low Stock Alert Threshold (Optional)
            </label>
            <input
              id="low-stock-threshold"
              type="number"
              step="any"
              min="0"
              placeholder="Leave empty for global setting"
              value={lowStockThreshold}
              onChange={e => setLowStockThreshold(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. In the top fridge shelf"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 rounded-lg shadow-sm transition-colors flex items-center gap-2"
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSaving ? 'Saving...' : 'Save to Pantry'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Live Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
        title="Snap Product Label with Camera"
      />
    </div>
  );
};
