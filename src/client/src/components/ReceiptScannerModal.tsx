import React, { useState, useEffect, useRef } from 'react';
import { X, Camera, Upload, AlertCircle, Loader2, Check, Sparkles, Store, Calendar, Plus, Minus, Trash2 } from 'lucide-react';
import { CreateItemInput, PantryItem, STANDARD_LOCATIONS, LOCATION_ICONS } from '../types.js';
import { scanReceiptImage } from '../api.js';
import { findDuplicateItem } from './ItemFormModal.js';

export interface EditableReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  location: string;
  selected: boolean;
}

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveBatch: (items: CreateItemInput[]) => Promise<void> | void;
  existingItems?: PantryItem[];
}

const COMMON_UNITS = ['pcs', 'packs', 'cans', 'bottles', 'boxes', 'bags', 'g', 'kg', 'ml', 'l'];

export const ReceiptScannerModal: React.FC<ReceiptScannerModalProps> = ({
  isOpen,
  onClose,
  onSaveBatch,
  existingItems = []
}) => {
  const [phase, setPhase] = useState<'capture' | 'analyzing' | 'review'>('capture');
  const [items, setItems] = useState<EditableReceiptItem[]>([]);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [receiptDate, setReceiptDate] = useState<string | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize camera when modal opens in capture phase
  useEffect(() => {
    if (!isOpen || phase !== 'capture') {
      stopCamera();
      return;
    }

    let mounted = true;

    async function startCamera() {
      try {
        setCameraError(null);
        setIsCapturing(false);

        if (!navigator?.mediaDevices?.getUserMedia) {
          throw new Error('Camera access is not supported by your browser or requires HTTPS / localhost.');
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920 },
              height: { ideal: 1080 }
            }
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }

        if (!mounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch {}
        }
      } catch (err: any) {
        if (!mounted) return;
        setCameraError(err.message || 'Could not access camera. You can also upload a receipt photo.');
      }
    }

    startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [isOpen, phase]);

  const stopCamera = () => {
    if (streamRef.current && typeof streamRef.current.getTracks === 'function') {
      const tracks = streamRef.current.getTracks();
      if (Array.isArray(tracks)) {
        tracks.forEach(t => t.stop?.());
      }
      streamRef.current = null;
    }
  };


  // Reset when closed
  const handleClose = () => {
    stopCamera();
    setPhase('capture');
    setItems([]);
    setStoreName(null);
    setReceiptDate(null);
    setScanError(null);
    setCameraError(null);
    onClose();
  };

  // Process captured/uploaded image with Gemini Vision
  const processReceiptImage = async (dataUrl: string) => {
    stopCamera();
    setPhase('analyzing');
    setScanError(null);

    try {
      const result = await scanReceiptImage(dataUrl, 'image/jpeg');

      if (!result.items || result.items.length === 0) {
        throw new Error('No grocery products were recognized on this receipt. Please ensure it is well-lit and legible.');
      }

      const parsedItems: EditableReceiptItem[] = result.items.map((item, index) => ({
        id: `receipt_item_${Date.now()}_${index}`,
        name: item.name || 'Grocery Item',
        quantity: item.quantity && item.quantity > 0 ? item.quantity : 1,
        unit: item.unit || 'pcs',
        category: item.category || 'Pantry Staples',
        location: item.location || 'Dispensa',
        selected: true
      }));

      setStoreName(result.store || null);
      setReceiptDate(result.date || null);
      setItems(parsedItems);
      setPhase('review');
    } catch (err: any) {
      setScanError(err.message || 'Failed to analyze receipt. Please try another photo or enter manually.');
      setPhase('capture');
    }
  };

  // Capture photo from video stream
  const handleTakePhoto = async () => {
    if (!videoRef.current || isCapturing) return;

    setIsCapturing(true);
    try {
      const video = videoRef.current;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize canvas context');

      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

      await processReceiptImage(dataUrl);
    } catch (err: any) {
      setScanError(err.message || 'Failed to capture photo');
      setIsCapturing(false);
    }
  };

  // Upload photo from file / gallery
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        await processReceiptImage(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    // Reset file input value so same file can be re-uploaded if needed
    e.target.value = '';
  };

  // Item modifications in Review phase
  const toggleItemSelection = (id: string) => {
    setItems(prev => prev.map(i => (i.id === id ? { ...i, selected: !i.selected } : i)));
  };

  const toggleSelectAll = () => {
    const allSelected = items.every(i => i.selected);
    setItems(prev => prev.map(i => ({ ...i, selected: !allSelected })));
  };

  const updateItemField = (id: string, field: keyof EditableReceiptItem, val: any) => {
    setItems(prev => prev.map(i => (i.id === id ? { ...i, [field]: val } : i)));
  };

  const removeItem = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const selectedCount = items.filter(i => i.selected).length;

  // Batch submit selected items
  const handleConfirmSave = async () => {
    const selectedItems = items.filter(i => i.selected && i.name.trim());
    if (selectedItems.length === 0) return;

    setIsSaving(true);
    try {
      const inputs: CreateItemInput[] = selectedItems.map(item => ({
        name: item.name.trim(),
        quantity: item.quantity,
        unit: item.unit,
        category: item.category,
        location: item.location || 'Dispensa',
        barcode: null,
        brand: null,
        image_url: null,
        expiry_date: null,
        low_stock_threshold: null,
        notes: null
      }));

      await onSaveBatch(inputs);
      handleClose();
    } catch (err: any) {
      setScanError(err.message || 'Failed to save items to pantry');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
      <div className="bg-white dark:bg-slate-800 rounded-none sm:rounded-2xl max-w-2xl w-full shadow-2xl border-0 sm:border sm:border-slate-800/20 dark:sm:border-slate-700 overflow-hidden flex flex-col my-0 sm:my-auto h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[92dvh]">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-800/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200/60 dark:border-emerald-800/60">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base leading-snug">
                Scan Supermarket Receipt
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {phase === 'review' ? 'Review and select products to add' : 'AI Multi-Item Receipt Reader'}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isSaving}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
          {/* Error Banner */}
          {scanError && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="flex-1">
                <span className="font-semibold">Scan Error: </span>
                <span>{scanError}</span>
              </div>
            </div>
          )}

          {/* Phase 1: Camera Capture & File Upload */}
          {phase === 'capture' && (
            <div className="space-y-4">
              <div className="relative bg-black rounded-xl overflow-hidden aspect-[4/3] sm:h-80 flex items-center justify-center">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  autoPlay
                  muted
                />

                {/* Vertical Receipt Guide Frame */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-4 sm:p-6">
                  <div className="w-full h-full max-w-xs border-2 border-emerald-400/80 rounded-xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex flex-col justify-between p-3">
                    <span className="text-[11px] text-white/95 bg-black/70 backdrop-blur-sm self-center px-2.5 py-0.5 rounded-full font-medium shadow-sm">
                      Align receipt in frame
                    </span>
                  </div>
                </div>

                {/* Camera Error Overlay */}
                {cameraError && (
                  <div className="absolute inset-0 bg-slate-950/90 text-white p-6 flex flex-col items-center justify-center text-center z-10">
                    <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
                    <p className="text-xs text-slate-200 max-w-xs mb-3">{cameraError}</p>
                    <span className="text-[11px] text-slate-400">Use the Upload button below to select a photo</span>
                  </div>
                )}
              </div>

              {/* Action Buttons: Camera Snap & File Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleTakePhoto}
                  disabled={isCapturing || Boolean(cameraError)}
                  className="w-full px-4 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Camera className="w-4 h-4 text-white" />
                  <span>Take Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-600 shadow-sm transition-all"
                >
                  <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Upload Receipt Image</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  <strong>Tip:</strong> Ensure good lighting and smooth out folds on the receipt. Gemini AI will automatically extract all grocery items and filter out prices, totals, and taxes.
                </p>
              </div>
            </div>
          )}

          {/* Phase 2: Analyzing Loading State */}
          {phase === 'analyzing' && (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 flex items-center justify-center border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 shadow-inner">
                  <Loader2 className="w-8 h-8 animate-spin" />
                </div>
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base">Reading Supermarket Receipt...</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  Gemini Vision is parsing grocery items, quantities, and auto-detecting storage locations.
                </p>
              </div>
            </div>
          )}

          {/* Phase 3: Review & Batch Selection */}
          {phase === 'review' && (
            <div className="space-y-4">
              {/* Store & Date Detected Header */}
              {(storeName || receiptDate) && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  {storeName && (
                    <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                      <Store className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {storeName}
                    </span>
                  )}
                  {receiptDate && (
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      {receiptDate}
                    </span>
                  )}
                </div>
              )}

              {/* Selection Summary & Master Toggle */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  {items.every(i => i.selected) ? 'Deselect All' : 'Select All'}
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {selectedCount} of {items.length} items selected
                </span>
              </div>

              {/* Items List */}
              <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border transition-all ${
                      item.selected
                        ? 'bg-white dark:bg-slate-800/90 border-emerald-300 dark:border-emerald-700/80 shadow-xs'
                        : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleItemSelection(item.id)}
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-1 transition-colors ${
                          item.selected
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                        }`}
                      >
                        {item.selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>

                      {/* Item Details Editor */}
                      <div className="flex-1 min-w-0 space-y-2">
                        {/* Name Input */}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={item.name}
                            onChange={e => updateItemField(item.id, 'name', e.target.value)}
                            className="flex-1 font-semibold text-sm bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 px-1 py-0.5 rounded text-slate-900 dark:text-slate-100 outline-none"
                            placeholder="Product name"
                          />
                          {findDuplicateItem(item.name, null, existingItems) && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                              Already in pantry
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="text-slate-400 hover:text-rose-500 p-1 rounded transition-colors"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Controls: Quantity, Unit, Location */}
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Quantity control */}
                          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900/60 px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => updateItemField(item.id, 'quantity', Math.max(1, item.quantity - 1))}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min="0.1"
                              step="any"
                              value={item.quantity}
                              onChange={e => updateItemField(item.id, 'quantity', parseFloat(e.target.value) || 1)}
                              className="w-12 text-center text-xs font-semibold bg-transparent text-slate-800 dark:text-slate-200 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateItemField(item.id, 'quantity', item.quantity + 1)}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Unit select */}
                          <select
                            value={item.unit}
                            onChange={e => updateItemField(item.id, 'unit', e.target.value)}
                            className="text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-300 outline-none"
                          >
                            {COMMON_UNITS.map(u => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>

                          {/* Location Selector Chips */}
                          <div className="flex items-center gap-1 ml-auto">
                            {STANDARD_LOCATIONS.map(loc => {
                              const isActive = item.location === loc.id;
                              return (
                                <button
                                  key={loc.id}
                                  type="button"
                                  onClick={() => updateItemField(item.id, 'location', loc.id)}
                                  className={`text-[11px] font-medium px-2 py-0.5 rounded-md border transition-colors flex items-center gap-1 ${
                                    isActive
                                      ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 font-semibold'
                                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                                  }`}
                                  title={`Store in ${loc.label}`}
                                >
                                  <span>{loc.icon}</span>
                                  <span className="hidden sm:inline">{loc.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3 shrink-0">
          {phase === 'review' ? (
            <>
              <button
                type="button"
                onClick={() => setPhase('capture')}
                disabled={isSaving}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Scan Another
              </button>

              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={isSaving || selectedCount === 0}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition-all"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Check className="w-4 h-4 text-white" />
                )}
                <span>Add {selectedCount} Items to Pantry</span>
              </button>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                disabled={isCapturing}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
