import React, { useState } from 'react';
import { ArrowLeftRight, ArrowDownCircle, ArrowUpCircle, Clock, ShieldAlert } from 'lucide-react';
import { BalanceLedger, Student } from '../types/database';
import { formatRupiah, formatFullDateTimeIndo } from '../utils/format';

interface LedgerViewProps {
  student: Student;
  ledger: BalanceLedger[];
}

export const LedgerView: React.FC<LedgerViewProps> = ({ student, ledger }) => {
  const [filterType, setFilterType] = useState<'ALL' | 'TOP_UP' | 'DEDUCTION'>('ALL');

  // Helper: Detect whether a ledger item is a fine deduction
  const isFineDeduction = (item: BalanceLedger) => {
    return (
      item.type === 'FINE_PENALTY' ||
      item.note.toLowerCase().includes('denda') ||
      item.note.toLowerCase().includes('potong saldo denda')
    );
  };

  // Helper: Detect whether a ledger item is any deduction (pengurangan)
  const isDeduction = (item: BalanceLedger) => {
    return (
      item.type === 'WITHDRAWAL' ||
      item.type === 'PURCHASE' ||
      isFineDeduction(item) ||
      item.balance_after < item.balance_before
    );
  };

  const filteredLedger = ledger.filter((item) => {
    if (filterType === 'ALL') return true;
    if (filterType === 'TOP_UP') return !isDeduction(item);
    if (filterType === 'DEDUCTION') return isDeduction(item);
    return true;
  });

  const totalTopUp = ledger
    .filter((i) => !isDeduction(i))
    .reduce((sum, i) => sum + i.amount, 0);

  const totalDeduction = ledger
    .filter((i) => isDeduction(i))
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-4 pb-20">
      {/* Top Banner */}
      <div className="bg-teal-900 text-white rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-teal-300" />
            <h2 className="font-extrabold text-base">Mutasi Saldo & Tarik Tunai</h2>
          </div>
          <span className="text-[11px] bg-teal-800 text-teal-200 px-2 py-0.5 rounded-full font-mono">
            {student.full_name.split(' ')[0]}
          </span>
        </div>
        <p className="text-xs text-teal-200 mt-1">
          Catatan resmi mutasi uang masuk (Top-Up) dan pengurangan saldo (Tarik Tunai / Potong Denda) di pondok.
        </p>

        {/* Balance summary grid */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-teal-800/80">
          <div className="bg-teal-950/60 p-2.5 rounded-xl border border-teal-800">
            <span className="text-[10px] text-teal-300 block">Total Uang Masuk</span>
            <span className="text-sm font-bold text-emerald-300 font-mono">
              +{formatRupiah(totalTopUp)}
            </span>
          </div>
          <div className="bg-teal-950/60 p-2.5 rounded-xl border border-teal-800">
            <span className="text-[10px] text-teal-300 block">Total Pengurangan Saldo</span>
            <span className="text-sm font-bold text-rose-300 font-mono">
              -{formatRupiah(totalDeduction)}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 text-xs">
        <button
          onClick={() => setFilterType('ALL')}
          className={`flex-1 py-2 px-3 rounded-xl font-bold transition text-center ${
            filterType === 'ALL'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Semua Mutasi ({ledger.length})
        </button>
        <button
          onClick={() => setFilterType('TOP_UP')}
          className={`flex-1 py-2 px-3 rounded-xl font-bold transition text-center ${
            filterType === 'TOP_UP'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Uang Masuk (+)
        </button>
        <button
          onClick={() => setFilterType('DEDUCTION')}
          className={`flex-1 py-2 px-3 rounded-xl font-bold transition text-center ${
            filterType === 'DEDUCTION'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Pengurangan Saldo (-)
        </button>
      </div>

      {/* Ledger Feed */}
      <div className="space-y-3">
        {filteredLedger.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-stone-500 border border-stone-200">
            <ArrowLeftRight className="w-10 h-10 mx-auto text-stone-300 mb-2" />
            <p className="font-bold text-sm text-stone-700">Tidak Ada Riwayat Mutasi</p>
            <p className="text-xs text-stone-400 mt-1">Belum tercatat mutasi untuk kategori ini.</p>
          </div>
        ) : (
          filteredLedger.map((item) => {
            const deduction = isDeduction(item);
            const isFine = isFineDeduction(item);
            const isTopUp = !deduction;

            // Determine badge styling and label
            let badgeLabel = 'Uang Masuk / Top-Up';
            let badgeClass = 'bg-emerald-100 text-emerald-800';
            if (isFine) {
              badgeLabel = 'Potong Saldo Denda';
              badgeClass = 'bg-amber-100 text-amber-900 border border-amber-300';
            } else if (item.type === 'WITHDRAWAL') {
              badgeLabel = 'Tarik Tunai Uang Saku';
              badgeClass = 'bg-rose-100 text-rose-800';
            } else if (item.type === 'PURCHASE') {
              badgeLabel = 'Belanja Kantin';
              badgeClass = 'bg-orange-100 text-orange-800';
            } else if (deduction) {
              badgeLabel = 'Pengurangan Saldo';
              badgeClass = 'bg-rose-100 text-rose-800';
            }

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2 rounded-xl shrink-0 ${
                        isTopUp
                          ? 'bg-emerald-100 text-emerald-700'
                          : isFine
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isTopUp ? (
                        <ArrowUpCircle className="w-5 h-5" />
                      ) : isFine ? (
                        <ShieldAlert className="w-5 h-5" />
                      ) : (
                        <ArrowDownCircle className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-stone-800 mt-1 leading-snug">
                        {item.note}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-base font-extrabold font-mono ${
                        isTopUp ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isTopUp ? '+' : '-'} {formatRupiah(item.amount)}
                    </span>
                  </div>
                </div>

                {/* Audit trail before/after balance */}
                <div className="bg-stone-50 rounded-xl p-2.5 border border-stone-100 flex items-center justify-between text-[11px] text-stone-600">
                  <div className="space-y-0.5">
                    <span className="text-stone-400 block text-[10px]">Saldo Sebelum:</span>
                    <span className="font-mono font-medium">{formatRupiah(item.balance_before)}</span>
                  </div>
                  <div className="text-stone-300 font-bold">➔</div>
                  <div className="space-y-0.5 text-right">
                    <span className="text-stone-400 block text-[10px]">Saldo Sesudah:</span>
                    <span
                      className={`font-mono font-bold ${
                        isTopUp ? 'text-emerald-800' : 'text-stone-900'
                      }`}
                    >
                      {formatRupiah(item.balance_after)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-stone-400 pt-1 border-t border-stone-100">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-stone-400" />
                    <span>{formatFullDateTimeIndo(item.created_at)}</span>
                  </span>
                  {item.operator_name && (
                    <span className="truncate max-w-[150px]">Oleh: {item.operator_name}</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
