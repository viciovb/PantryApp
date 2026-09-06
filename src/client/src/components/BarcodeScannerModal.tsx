import React, { useState, useEffect, useRef } from 'react';
import { BrowserMultiFormatReader } from '@zxing/library';
import { X, Camera, Flashlight, AlertCircle, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { identifyProductFromImage } from '../api.js';
import { RecognizedProductResult } from '../types.js';
import { compressImageFile } from '../utils/image.js';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBarcodeDetected: (barcode: string) => void;
  onProductIdentified?: (product: RecognizedProductResult) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onBarcodeDetected,
  onProductIdentified
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [hasCamera, setHasCamera] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isIdentifyingPhoto, setIsIdentifyingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    const reader = new BrowserMultiFormatReader();
    readerRef.current = reader;

    async function startCamera() {
      try {
        setIsScanning(true);
        setCameraError(null);

        const videoInputDevices = await reader.listVideoInputDevices();
        if (!mounted) return;

        if (videoInputDevices.length === 0) {
          setHasCamera(false);
          setCameraError('No camera found on this device. You can type the barcode below.');
          setIsScanning(false);
          return;
        }

        setHasCamera(true);

        // Prefer environment / back camera
        const backCamera = videoInputDevices.find(device =>
          /back|rear|environment/i.test(device.label)
        );
        const selectedDeviceId = backCamera ? backCamera.deviceId : videoInputDevices[0].deviceId;

        if (videoRef.current) {
          await reader.decodeFromVideoDevice(
            selectedDeviceId,
            videoRef.current,
            (result, err) => {
              if (result && mounted) {
                const text = result.getText();
                // Play audio beep
                try {
                  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                  const osc = ctx.createOscillator();
                  osc.frequency.setValueAtTime(880, ctx.currentTime);
                  osc.connect(ctx.destination);
                  osc.start();
                  osc.stop(ctx.currentTime + 0.1);
                } catch {
                  // audio not allowed, ignore
                }

                stopCamera();
                onBarcodeDetected(text);
              }
            }
          );

          // Check if torch is supported
          if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            streamRef.current = stream;
            const track = stream.getVideoTracks()[0];
            const capabilities = (track.getCapabilities?.() || {}) as any;
            if (capabilities.torch) {
              setHasTorch(true);
            }
          }
        }
      } catch (err: any) {
        if (!mounted) return;
        setHasCamera(false);
        setCameraError('Camera access denied or not available. Please enter the barcode manually.');
      } finally {
        if (mounted) setIsScanning(false);
      }
    }

    startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [isOpen]);

  const stopCamera = () => {
    if (readerRef.current) {
      try {
        readerRef.current.reset();
      } catch {}
      readerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    try {
      await (track as any).applyConstraints({
        advanced: [{ torch: !torchOn }]
      });
      setTorchOn(!torchOn);
    } catch {}
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    stopCamera();
    onBarcodeDetected(manualCode.trim());
  };

  const handleSnapPhotoFromCamera = async () => {
    if (!videoRef.current) return;
    setIsIdentifyingPhoto(true);
    setPhotoError(null);
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not access canvas context');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

      const product = await identifyProductFromImage(dataUrl, 'image/jpeg');
      stopCamera();
      onProductIdentified?.(product);
    } catch (err: any) {
      setPhotoError(err.message || 'AI could not identify the product. Try taking another photo or typing the barcode.');
    } finally {
      setIsIdentifyingPhoto(false);
    }
  };

  const handlePhotoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsIdentifyingPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file);
      const product = await identifyProductFromImage(compressed, 'image/jpeg');
      stopCamera();
      onProductIdentified?.(product);
    } catch (err: any) {
      setPhotoError(err.message || 'AI could not identify the product from photo.');
    } finally {
      setIsIdentifyingPhoto(false);
      if (e.target) e.target.value = '';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-800/20 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-600" />
            <h3 className="font-semibold text-slate-800 text-sm">Scan Product Barcode</h3>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Scanner Viewport */}
        <div className="relative bg-black h-64 sm:h-72 flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />

          {/* Scanner Targeting Frame */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
            <div className="w-60 h-36 border-2 border-emerald-400/80 rounded-xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]">
              {/* Animated laser line */}
              <div className="absolute left-0 right-0 h-0.5 bg-emerald-400 animate-pulse top-1/2 -translate-y-1/2 shadow-[0_0_8px_#34d399]"></div>
            </div>
          </div>

          {/* Torch toggle button */}
          {hasTorch && (
            <button
              onClick={toggleTorch}
              className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-colors ${
                torchOn ? 'bg-amber-400 text-slate-900' : 'bg-black/40 text-white hover:bg-black/60'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-slate-900/90 text-white p-6 flex flex-col items-center justify-center text-center">
              <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
              <p className="text-xs text-slate-300 mb-3">{cameraError}</p>
            </div>
          )}
        </div>

        {/* AI Photo Option */}
        <div className="px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-teal-50 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Barcode missing or damaged?</span>
            </p>
            <p className="text-[11px] text-slate-500 truncate">Snap a photo and AI will identify it</p>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotoFileUpload}
          />

          <button
            type="button"
            onClick={hasCamera ? handleSnapPhotoFromCamera : () => photoInputRef.current?.click()}
            disabled={isIdentifyingPhoto}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 shrink-0 shadow-sm transition-colors"
          >
            {isIdentifyingPhoto ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
            ) : (
              <Camera className="w-3.5 h-3.5 text-white" />
            )}
            <span>{isIdentifyingPhoto ? 'AI Identifying...' : '📷 Snap with AI'}</span>
          </button>
        </div>

        {photoError && (
          <div className="px-4 py-2 bg-rose-50 border-t border-rose-100 text-rose-700 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{photoError}</span>
          </div>
        )}

        {/* Manual Barcode Input Fallback */}
        <div className="p-4 bg-white border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-2">Or enter UK barcode manually:</p>
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={e => setManualCode(e.target.value)}
              placeholder="e.g. 5000128000000"
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium flex items-center gap-1 transition-colors"
            >
              <span>Submit</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
