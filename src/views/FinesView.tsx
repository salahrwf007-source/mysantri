import React, { useState } from 'react';
import {
  ShieldAlert,
  CreditCard,
  Banknote,
  Clock,
  UserCheck,
  CheckCircle2,
  FileText,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { Fine, Student } from '../types/database';
import { formatRupiah, formatFullDateTimeIndo } from '../utils/format';

interface FinesViewProps {
  student: Student;
  fines: Fine[];
}

export const FinesView: React.FC<FinesViewProps> = ({ student, fines }) => {
  const [filterPayment, setFilterPayment] = useState<'ALL' | 'POTONG_SALDO' | 'TUNAI' | 'BELUM_LUNAS'>('ALL');

  const potongSaldoCount = fines.filter((f) => f.payment_method === 'POTONG_SALDO').length;
  const tunaiCount = fines.filter((f) => f.payment_method === 'TUNAI').length;
  const belumLunasCount = fines.filter((f) => f.payment_method === 'BELUM_LUNAS').length;

  const totalAmount = fines.reduce((sum, f) => sum + f.fine_amount, 0);

  const filteredFines = fines.filter((f) => {
    if (filterPayment === 'ALL') return true;
    return f.payment_method === filterPayment;
  });

  const getCategoryColor = (cat?: string) => {
    const c = (cat || '').toUpperCase();
    if (c.includes('IBADAH') || c.includes('SHOLAT')) {
      return 'bg-purple-50 text-purple-700 border-purple-200';
    }
    if (c.includes('BAHASA')) {
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
    if (c.includes('DISIPLIN') || c.includes('SERAGAM')) {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    if (c.includes('KEBERSIHAN')) {
      return 'bg-teal-50 text-teal-700 border-teal-200';
    }
    return 'bg-stone-100 text-stone-700 border-stone-200';
  };

  return (
    <div className="space-y-3.5 pb-20">
      {/* 1. Minimalist Top Summary Header */}
      <div className="bg-stone-900 text-white rounded-2xl p-4 shadow-sm border border-stone-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-stone-100">Kedisiplinan Santri</h2>
              <p className="text-[11px] text-stone-400">{student.full_name}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-stone-400 block font-medium">Total Denda</span>
            <span className="text-base font-extrabold text-amber-400 font-mono">
              {formatRupiah(totalAmount)}
            </span>
          </div>
        </div>

        {/* Quick Compact Stats Bar */}
        <div className="mt-3 pt-2.5 border-t border-stone-800 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5 bg-stone-800/60 px-2.5 py-1.5 rounded-xl border border-stone-700/50">
            <CreditCard className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-stone-400 text-[11px]">Potong Saldo:</span>
            <span className="font-bold text-emerald-300 font-mono text-[11px] ml-auto">
              {potongSaldoCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-stone-800/60 px-2.5 py-1.5 rounded-xl border border-stone-700/50">
            <Banknote className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="text-stone-400 text-[11px]">Bayar Tunai:</span>
            <span className="font-bold text-sky-300 font-mono text-[11px] ml-auto">
              {tunaiCount}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Minimalist Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs no-scrollbar">
        <button
          onClick={() => setFilterPayment('ALL')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition active:scale-95 ${
            filterPayment === 'ALL'
              ? 'bg-stone-900 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
          }`}
        >
          Semua ({fines.length})
        </button>

        <button
          onClick={() => setFilterPayment('POTONG_SALDO')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition flex items-center gap-1.5 active:scale-95 ${
            filterPayment === 'POTONG_SALDO'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-emerald-50 hover:text-emerald-800'
          }`}
        >
          <CreditCard className="w-3 h-3" />
          <span>Potong Saldo ({potongSaldoCount})</span>
        </button>

        <button
          onClick={() => setFilterPayment('TUNAI')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition flex items-center gap-1.5 active:scale-95 ${
            filterPayment === 'TUNAI'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200 hover:bg-sky-50 hover:text-sky-800'
          }`}
        >
          <Banknote className="w-3 h-3" />
          <span>Bayar Tunai ({tunaiCount})</span>
        </button>

        {belumLunasCount > 0 && (
          <button
            onClick={() => setFilterPayment('BELUM_LUNAS')}
            className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition flex items-center gap-1.5 active:scale-95 ${
              filterPayment === 'BELUM_LUNAS'
                ? 'bg-rose-700 text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-rose-50 hover:text-rose-800'
            }`}
          >
            <AlertCircle className="w-3 h-3" />
            <span>Belum Selesai ({belumLunasCount})</span>
          </button>
        )}
      </div>

      {/* 3. Detailed & Minimalist Violation Cards */}
      <div className="space-y-2.5">
        {filteredFines.length === 0 ? (
          <div className="bg-white rounded-2xl p-7 text-center border border-stone-200/90 shadow-2xs space-y-1.5">
            <CheckCircle2 className="w-9 h-9 mx-auto text-emerald-600" />
            <p className="font-bold text-sm text-stone-800">Tidak Ada Catatan Kedisiplinan</p>
            <p className="text-xs text-stone-400">
              {filterPayment === 'ALL'
                ? 'Alhamdulillah, santri tertib dan tidak memiliki catatan denda.'
                : 'Tidak ada data denda pada kategori ini.'}
            </p>
          </div>
        ) : (
          filteredFines.map((fine) => {
            const isPotongSaldo = fine.payment_method === 'POTONG_SALDO';
            const isTunai = fine.payment_method === 'TUNAI';

            return (
              <div
                key={fine.id}
                className="bg-white rounded-2xl p-3.5 border border-stone-200/90 shadow-2xs hover:border-stone-300 transition space-y-2.5"
              >
                {/* Header: Violation Title & Payment Badge */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      {fine.category && (
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border ${getCategoryColor(
                            fine.category
                          )}`}
                        >
                          {fine.category}
                        </span>
                      )}
                      {fine.violation_code && (
                        <span className="text-[9px] font-mono font-semibold bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded border border-stone-200">
                          {fine.violation_code}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-stone-400">
                        #{fine.penalty_number}
                      </span>
                    </div>

                    <h4 className="font-bold text-xs text-stone-900 leading-snug">
                      {fine.violation_name_snapshot}
                    </h4>
                  </div>

                  {/* Nominal & Method Badge */}
                  <div className="text-right shrink-0">
                    <span className="text-sm font-black text-stone-900 font-mono block">
                      {formatRupiah(fine.fine_amount)}
                    </span>
                    {isPotongSaldo && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full mt-0.5">
                        <CreditCard className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Potong Saldo</span>
                      </span>
                    )}
                    {isTunai && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full mt-0.5">
                        <Banknote className="w-2.5 h-2.5 text-sky-600" />
                        <span>Bayar Tunai</span>
                      </span>
                    )}
                    {!isPotongSaldo && !isTunai && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full mt-0.5">
                        <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                        <span>Belum Selesai</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Specific Violation Details (Deskripsi & Catatan Saksi) */}
                {(fine.description || fine.witness_note) && (
                  <div className="bg-stone-50 rounded-xl p-2.5 border border-stone-150 space-y-1 text-xs">
                    {fine.description && (
                      <p className="text-[11px] text-stone-700 leading-relaxed font-medium">
                        {fine.description}
                      </p>
                    )}
                    {fine.witness_note && (
                      <p className="text-[10px] text-stone-500 italic flex items-start gap-1">
                        <span className="font-semibold text-stone-600 not-italic">Catatan:</span>
                        <span>{fine.witness_note.replace(/\d{8,}/g, '')}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Balance Mutation Trail (If Potong Saldo) */}
                {isPotongSaldo &&
                  fine.balance_before !== undefined &&
                  fine.balance_after !== undefined && (
                    <div className="flex items-center justify-between bg-emerald-50/60 rounded-xl px-2.5 py-1.5 border border-emerald-150 text-[11px] font-mono text-emerald-900">
                      <span className="text-[10px] font-sans font-medium text-emerald-700">
                        Mutasi Saldo Kartu:
                      </span>
                      <div className="flex items-center gap-1 text-[11px]">
                        <span className="line-through text-emerald-600/70">
                          {formatRupiah(fine.balance_before)}
                        </span>
                        <ArrowRight className="w-3 h-3 text-emerald-600" />
                        <span className="font-bold text-emerald-950">
                          {formatRupiah(fine.balance_after)}
                        </span>
                      </div>
                    </div>
                  )}

                {/* Footer: Date & Officer Info */}
                <div className="flex items-center justify-between text-[10px] text-stone-400 pt-1 border-t border-stone-100">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-stone-400" />
                    <span>{formatFullDateTimeIndo(fine.created_at)}</span>
                  </span>
                  <span className="flex items-center gap-1 text-stone-500 font-medium">
                    <UserCheck className="w-3 h-3 text-stone-400" />
                    <span>Petugas: {fine.officer_name || 'Biro Kedisiplinan'}</span>
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
