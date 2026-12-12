import React, { useState } from 'react';
import { X, UserPlus, ShieldCheck, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { dataService } from '../services/dataService';
import { Student } from '../types/database';

interface LinkChildModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChildLinked: (student: Student) => void;
}

export const LinkChildModal: React.FC<LinkChildModalProps> = ({
  isOpen,
  onClose,
  onChildLinked,
}) => {
  const [nis, setNis] = useState('');
  const [rfidCode, setRfidCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await dataService.linkChild(nis, rfidCode);
      if (res.success && res.student) {
        setSuccessMsg(res.message);
        setTimeout(() => {
          onChildLinked(res.student!);
          onClose();
          setNis('');
          setRfidCode('');
          setSuccessMsg('');
        }, 1200);
      } else {
        setErrorMsg(res.message);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg('Gagal memverifikasi data santri: ' + msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-emerald-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-800 text-amber-300">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Hubungkan Data Santri</h3>
              <p className="text-[11px] text-emerald-300">NUHA PABEDILAN-BABAKAN</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-emerald-200 hover:text-white hover:bg-emerald-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 text-xs text-emerald-900 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              Masukkan <strong>NIS</strong> dan <strong>Kode Kartu RFID</strong> yang sudah didaftarkan pada aplikasi POS Kasir Pondok Pesantren.
            </p>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nomor Induk Santri (NIS)
            </label>
            <input
              type="text"
              placeholder="Masukkan NIS Santri"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-sm font-mono tracking-wide"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1 flex items-center justify-between">
              <span>Kode Kartu RFID</span>
              <span className="text-[10px] text-stone-400 font-normal">Tercetak di kartu fisik</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Masukkan Kode Kartu RFID"
                value={rfidCode}
                onChange={(e) => setRfidCode(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-sm font-mono uppercase tracking-widest pl-9"
                required
              />
              <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow-md active:scale-98 transition flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Verifikasi & Tautkan Santri</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
