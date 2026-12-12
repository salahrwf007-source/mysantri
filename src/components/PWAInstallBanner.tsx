import React, { useState } from 'react';
import { Download, X, Smartphone, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  if (isInstallable) {
    return (
      <div className="bg-gradient-to-r from-emerald-800 to-emerald-900 text-white px-4 py-2.5 shadow-md flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-700/80 text-amber-300">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <p className="font-bold leading-tight">Pasang Aplikasi di HP Android / Laptop</p>
            <p className="text-[10px] text-emerald-200">Akses cepat tanpa browser & notifikasi langsung</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={install}
            className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold px-3 py-1.5 rounded-xl shadow-xs active:scale-95 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="text-emerald-300 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className="bg-gradient-to-r from-emerald-900 to-stone-900 text-white px-4 py-2 shadow-sm flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px]">Pasang di Layar Utama iPhone/iPad</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowIOSGuide(true)}
              className="text-[11px] font-bold text-amber-300 bg-emerald-800/80 px-2.5 py-1 rounded-lg border border-emerald-700 hover:bg-emerald-700"
            >
              Petunjuk
            </button>
            <button onClick={() => setDismissed(true)} className="p-1 text-stone-400">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-xs bg-white text-stone-900 rounded-3xl p-5 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                <h4 className="font-bold text-sm">Pasang di iPhone / iPad</h4>
                <button onClick={() => setShowIOSGuide(false)} className="text-stone-400 hover:text-stone-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-xs text-stone-600 list-decimal list-inside">
                <li>
                  Ketuk tombol <strong className="text-stone-900">Bagikan (Share)</strong>{' '}
                  <Share className="inline w-3.5 h-3.5 mx-0.5 text-blue-600" /> di Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih{' '}
                  <strong className="text-stone-900">Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>Ketuk <strong className="text-stone-900">Tambah (Add)</strong> di pojok kanan atas.</li>
              </ol>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 bg-emerald-700 text-white rounded-xl font-bold text-xs"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
