import React, { useState, useEffect } from 'react';
import { X, Scan, Calendar, AlertCircle, Sparkles, RefreshCw, Check, Camera, Loader2, Receipt } from 'lucide-react';
import { PantryItem, CreateItemInput, STANDARD_LOCATIONS, LOCATION_ICONS } from '../types.js';
import { lookupBarcode, identifyProductFromImage } from '../api.js';
import { CameraCaptureModal } from './CameraCaptureModal.js';
import { inferCategory, STANDARD_CATEGORIES, CATEGORY_ICONS } from '../utils/categorizer.js';

interface ItemFormModalProps {
  isOpen: boolean;
  item?: PantryItem | null;
  onClose: () => void;
  onSave: (data: CreateItemInput) => Promise<void> | void;
  onOpenScanner?: () => void;
  onOpenReceiptScanner?: () => void;
}


function inferLocationFromCategory(cat: string): string {
  const c = cat.toLowerCase();
  if (c.includes('dairy') || c.includes('milk') || c.includes('cheese') || c.includes('yogurt') ||
      c.includes('meat') || c.includes('poultry') || c.includes('fish') || c.includes('seafood') ||
      c.includes('fresh') || c.includes('chilled')) {
    return 'Frigo';
  }
  if (c.includes('frozen') || c.includes('gelato') || c.includes('ice cream')) {
    return 'Freezer';
  }
  if (c.includes('wine') || c.includes('vino') || c.includes('alcohol') || c.includes('beer') || c.includes('liquor')) {
    return 'Cantina';
  }
  return 'Dispensa';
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
  onOpenScanner,
  onOpenReceiptScanner
}) => {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [autoCategorized, setAutoCategorized] = useState(false);
  const [location, setLocation] = useState('Dispensa');
  const [locationManuallySet, setLocationManuallySet] = useState(false);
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

  const formBodyRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && formBodyRef.current) {
      if (typeof formBodyRef.current.scrollTo === 'function') {
        formBodyRef.current.scrollTo({ top: 0 });
      } else {
        formBodyRef.current.scrollTop = 0;
      }
    }
  }, [isOpen]);

  const handleNameChange = (newName: string) => {
    setName(newName);
    if (!categoryManuallySet && newName.trim().length > 1) {
      const inferred = inferCategory(newName);
      setCategory(inferred);
      setAutoCategorized(true);
      if (!locationManuallySet) {
        setLocation(inferLocationFromCategory(inferred));
      }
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
          if (!locationManuallySet) {
            setLocation(inferLocationFromCategory(result.category));
          }
        } else if (result.name) {
          const inferred = inferCategory(result.name);
          setCategory(inferred);
          setAutoCategorized(true);
          if (!locationManuallySet) {
            setLocation(inferLocationFromCategory(inferred));
          }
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
      setLocation(item.location || 'Dispensa');
      setImageUrl(item.image_url || '');
      setQuantity(item.quantity ?? 1);
      setUnit(item.unit || 'pcs');
      setExpiryDate(item.expiry_date || '');
      setLowStockThreshold(item.low_stock_threshold !== null && item.low_stock_threshold !== undefined ? item.low_stock_threshold : '');
      setNotes(item.notes || '');
      setCategoryManuallySet(Boolean(item.category && item.id > 0));
      setLocationManuallySet(Boolean(item.location && item.id > 0));
      setAutoCategorized(false);
    } else {
      setName('');
      setBarcode('');
      setBrand('');
      setCategory('');
      setLocation('Dispensa');
      setImageUrl('');
      setQuantity(1);
      setUnit('pcs');
      setExpiryDate('');
      setLowStockThreshold('');
      setNotes('');
      setCategoryManuallySet(false);
      setLocationManuallySet(false);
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
        if (!locationManuallySet) {
          setLocation(inferLocationFromCategory(result.category));
        }
      } else if (result.name) {
        const inferred = inferCategory(result.name);
        setCategory(inferred);
        setAutoCategorized(true);
        if (!locationManuallySet) {
          setLocation(inferLocationFromCategory(inferred));
        }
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
        location: location.trim() || 'Dispensa',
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
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
      <div className="bg-white dark:bg-slate-800 rounded-none sm:rounded-3xl max-w-lg w-full shadow-2xl border-0 sm:border sm:border-slate-100 dark:sm:border-slate-700 overflow-hidden my-0 sm:my-auto h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[calc(100dvh-3rem)] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur shrink-0 sticky top-0 z-10">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {item && item.id > 0 ? 'Edit Pantry Item' : 'Add New Item'}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Scrollable Form Body */}
          <div ref={formBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Smart Auto-fill Options: AI Photo & Barcode */}
            <div className="p-3.5 bg-slate-50/90 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                  Instant Auto-Fill Options
                </span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800">
                  AI & Barcodes
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Camera snap button */}
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  disabled={isAnalyzingPhoto}
                  className="w-full px-3.5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98] text-white rounded-xl text-xs sm:text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
                >
                  {isAnalyzingPhoto ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                  ) : (
                    <Camera className="w-4 h-4 text-white shrink-0" />
                  )}
                  <span>{isAnalyzingPhoto ? 'AI Analyzing Photo...' : '📷 Open Camera & Snap (AI)'}</span>
                </button>

                {/* Barcode scanner button */}
                {onOpenScanner && (
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98] text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-xl text-xs sm:text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <Scan className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Scan Barcode Camera</span>
                  </button>
                )}

                {/* Receipt scanner button */}
                {onOpenReceiptScanner && (
                  <button
                    type="button"
                    onClick={onOpenReceiptScanner}
                    className="w-full sm:col-span-2 px-3.5 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-[0.98] text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs sm:text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all"
                  >
                    <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>🧾 Scan Supermarket Receipt (Multi-Item)</span>
                  </button>
                )}
              </div>


            {/* Manual Barcode input row */}
            <div>
              <label htmlFor="barcode-input" className="block text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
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
                  className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => handleAutoFill()}
                  disabled={!barcode.trim() || isLookingUp}
                  className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 disabled:opacity-40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
                  title="Lookup barcode online"
                >
                  {isLookingUp ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>Auto-fill</span>
                </button>
              </div>
            </div>

            {lookupFeedback && (
              <div className={`text-xs flex items-center gap-1.5 ${
                lookupFeedback.type === 'success' ? 'text-emerald-700 dark:text-emerald-400 font-medium' :
                lookupFeedback.type === 'warning' ? 'text-amber-700 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {lookupFeedback.type === 'success' && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                {lookupFeedback.type === 'warning' && <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                {lookupFeedback.type === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />}
                <span>{lookupFeedback.text}</span>
              </div>
            )}
          </div>

          {/* Name & Brand */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="product-name" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Product Name *
              </label>
              <input
                id="product-name"
                type="text"
                required
                value={name}
                onChange={e => handleNameChange(e.target.value)}
                placeholder="e.g. Semi-Skimmed Milk"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="product-brand" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Brand / Store
              </label>
              <input
                id="product-brand"
                type="text"
                value={brand}
                onChange={e => setBrand(e.target.value)}
                placeholder="e.g. Tesco / M&S"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          {/* Category & Image URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="product-category" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                  Category
                </label>
                {autoCategorized && category && (
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-medium">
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
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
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
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-semibold'
                        : 'bg-slate-100/70 dark:bg-slate-750 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>{CATEGORY_ICONS[c]} {c}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="product-image" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Image URL
              </label>
              <input
                id="product-image"
                type="url"
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          {/* Storage Location: Frigo, Freezer, Dispensa, Cantina */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
              Storage Location
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STANDARD_LOCATIONS.map(loc => {
                const isSelected = (location || 'Dispensa') === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setLocation(loc.id);
                      setLocationManuallySet(true);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all border ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>{loc.icon}</span>
                    <span>{loc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="quantity" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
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
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="unit" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Unit *
              </label>
              <select
                id="unit"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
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
            <label htmlFor="expiry-date" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Expiry Date
            </label>
            <div className="flex items-center gap-2">
              <input
                id="expiry-date"
                type="date"
                value={expiryDate}
                onChange={e => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
              />
              {expiryDate && (
                <button
                  type="button"
                  onClick={() => setExpiryDate('')}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1"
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
                className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-md"
              >
                +3 Days
              </button>
              <button
                type="button"
                onClick={() => handleAddDays(7)}
                className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-md"
              >
                +1 Week
              </button>
              <button
                type="button"
                onClick={() => handleAddMonths(1)}
                className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-md"
              >
                +1 Month
              </button>
              <button
                type="button"
                onClick={() => handleAddMonths(6)}
                className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-md"
              >
                +6 Months
              </button>
            </div>
          </div>

          {/* Low stock threshold */}
          <div>
            <label htmlFor="low-stock-threshold" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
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
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
            />
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. In the top fridge shelf"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900"
            />
          </div>

          </div>

          {/* Actions - Sticky Footer */}
          <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-100 dark:border-slate-700 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur shrink-0 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-sm transition-all flex items-center gap-2"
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
