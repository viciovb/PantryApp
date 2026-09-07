import React, { useState, useEffect, useRef } from 'react';
import { X, Camera, AlertCircle, Loader2 } from 'lucide-react';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (base64Image: string) => Promise<void> | void;
  title?: string;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title = 'Capture Product Photo'
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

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
          // Fallback for laptops / Macs without back camera (FaceTime camera)
          stream = await navigator.mediaDevices.getUserMedia({
            video: true
          });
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
        setCameraError(err.message || 'Could not access camera. Please verify camera permissions.');
      }
    }

    startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [isOpen]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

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
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

      stopCamera();
      await onCapture(dataUrl);
    } catch (err: any) {
      setCameraError(err.message || 'Failed to capture photo');
      setIsCapturing(false);
    }
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
      <div className="bg-white dark:bg-slate-800 rounded-none sm:rounded-2xl max-w-lg w-full shadow-2xl border-0 sm:border sm:border-slate-800/20 dark:sm:border-slate-700 overflow-hidden flex flex-col my-0 sm:my-auto h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[calc(100dvh-4rem)]">
        {/* Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-800/90 shrink-0 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{title}</h3>
          </div>
          <button
            onClick={handleClose}
            disabled={isCapturing}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Viewport */}
        <div className="relative bg-black aspect-video sm:h-80 flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            autoPlay
            muted
          />

          {/* Viewfinder Frame */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
            <div className="w-full h-full max-w-md border-2 border-white/60 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex flex-col justify-between p-3">
              <span className="text-[11px] text-white/90 bg-black/60 backdrop-blur-sm self-center px-2 py-0.5 rounded-full font-medium">
                Hold product label in frame
              </span>
            </div>
          </div>

          {/* Loading overlay when capturing/processing */}
          {isCapturing && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white z-20 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
              <p className="text-sm font-medium">AI is analyzing product label...</p>
            </div>
          )}

          {/* Error display */}
          {cameraError && (
            <div className="absolute inset-0 bg-slate-900/90 text-white p-6 flex flex-col items-center justify-center text-center z-20">
              <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
              <p className="text-xs text-slate-200 max-w-xs mb-3">{cameraError}</p>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-xs font-medium"
              >
                Close
              </button>
            </div>
          )}
        </div>

        {/* Controls Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Center the product name, brand, or ingredients
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isCapturing}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleTakePhoto}
              disabled={isCapturing || Boolean(cameraError)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-sm transition-all"
            >
              {isCapturing ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Camera className="w-4 h-4 text-white" />
              )}
              <span>Take Photo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
