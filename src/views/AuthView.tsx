import React, { useState } from 'react';
import {
  CreditCard,
  Hash,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { ParentUser, Student } from '../types/database';
import { dataService } from '../services/dataService';

interface AuthViewProps {
  onAuthSuccess: (user: ParentUser, student?: Student) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthSuccess }) => {
  const [nis, setNis] = useState('');
  const [rfidCode, setRfidCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await dataService.loginWithStudentCard(nis, rfidCode);
      if (res.success && res.user) {
        setSuccessMsg(res.message);
        setTimeout(() => {
          onAuthSuccess(res.user!, res.student);
          setLoading(false);
        }, 500);
      } else {
        setErrorMsg(res.message);
        setLoading(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg('Gagal memverifikasi data santri: ' + msg);
      setLoading(false);
    }
  };

  return (
    <div className="py-6 px-1 flex flex-col items-center justify-center animate-in fade-in duration-300">
      {/* Brand Icon & Title */}
      <div className="text-center mb-5">
        <div className="w-16 h-16 rounded-2xl bg-emerald-900 text-amber-300 flex items-center justify-center mx-auto shadow-md border border-emerald-700/60 mb-3">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">
          MY SANTRI
        </h2>
        <p className="text-xs font-semibold text-emerald-800 tracking-wide mt-0.5">
          NUHA PABEDILAN-BABAKAN
        </p>
        <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto leading-relaxed">
          Masukkan NIS dan Kode Kartu RFID santri untuk langsung memantau saldo dan aktivitas kantin.
        </p>
      </div>

      {/* Direct NIS + RFID Login Card */}
      <div className="w-full bg-white rounded-3xl shadow-sm border border-stone-200/90 overflow-hidden">
        <div className="bg-emerald-900 text-white px-5 py-3.5 flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-800 text-amber-300">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-100">
              Akses Monitoring Santri
            </h3>
            <p className="text-[10px] text-emerald-300">
              Verifikasi langsung dengan data POS Pondok
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              Nomor Induk Santri (NIS)
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Masukkan NIS Santri"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="w-full px-3.5 py-2.5 pl-9 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-sm font-mono tracking-wide"
                required
                autoComplete="off"
              />
              <Hash className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center justify-between">
              <span>Kode Kartu RFID</span>
              <span className="text-[10px] text-stone-400 font-normal">Tercetak di kartu</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Masukkan Kode Kartu RFID"
                value={rfidCode}
                onChange={(e) => setRfidCode(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 pl-9 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-sm font-mono uppercase tracking-widest"
                required
                autoComplete="off"
              />
              <CreditCard className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow-md active:scale-98 transition flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Masuk & Pantau Santri</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Security note */}
      <p className="text-[11px] text-stone-400 text-center mt-4 max-w-xs leading-relaxed">
        Terhubung langsung ke sistem POS Kantin NUHA PABEDILAN-BABAKAN secara aman (hanya baca).
      </p>
    </div>
  );
};
