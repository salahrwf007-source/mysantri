import React from 'react';
import { Wallet, AlertTriangle, ArrowUpRight, TrendingUp, ShieldAlert, Sparkles, CreditCard, ChevronRight } from 'lucide-react';
import { Student, Card } from '../types/database';
import { formatRupiah } from '../utils/format';

interface WalletSummaryCardProps {
  student: Student;
  card?: Card;
  spentToday: number;
  spentThisWeek: number;
  onTopUpGuide?: () => void;
  onViewTransactions?: () => void;
}

export const WalletSummaryCard: React.FC<WalletSummaryCardProps> = ({
  student,
  card,
  spentToday,
  spentThisWeek,
  onTopUpGuide,
  onViewTransactions,
}) => {
  const isLowBalance = student.balance < 15000;
  const dailyLimit = card?.daily_spending_limit || 25000;
  const limitUsagePercent = Math.min(100, Math.round((spentToday / dailyLimit) * 100));

  return (
    <div className="space-y-3">
      {/* 1. WARNING BANNER IF LOW BALANCE */}
      {isLowBalance && (
        <div className="relative overflow-hidden bg-rose-50 border-2 border-rose-300 rounded-2xl p-3.5 shadow-sm text-rose-900 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-rose-500 text-white shrink-0 shadow-xs">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-rose-900">Perhatian: Saldo Menipis!</h4>
                <span className="text-[10px] font-bold bg-rose-200 text-rose-800 px-2 py-0.5 rounded-full uppercase">
                  &lt; Rp 15.000
                </span>
              </div>
              <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                Sisa saldo dompet <strong>{student.full_name.split(' ')[0]}</strong> hanya{' '}
                <span className="font-bold text-rose-900 underline">{formatRupiah(student.balance)}</span>. 
                Segera lakukan pengisian saldo (Top-Up) agar kebutuhan santri tidak terhambat.
              </p>
              {onTopUpGuide && (
                <button
                  onClick={onTopUpGuide}
                  className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-rose-800 bg-white hover:bg-rose-100 border border-rose-300 px-3 py-1 rounded-lg transition active:scale-95 shadow-2xs"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Petunjuk Isi Uang Saku</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN BALANCE WALLET CARD */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-stone-200/90 relative overflow-hidden">
        {/* Subtle decorative background accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full pointer-events-none -mr-6 -mt-6" />

        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2 text-stone-600">
            <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Sisa Saldo Dompet Santri
            </span>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2.5 py-0.5 rounded-full">
            Terkoneksi Realtime
          </span>
        </div>

        {/* Large Rupiah balance display */}
        <div className="mt-2.5 relative z-10">
          <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight flex items-baseline gap-1">
            <span>{formatRupiah(student.balance)}</span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            Saldo digital resmi santri di kasir & bendahara pondok
          </p>
        </div>

        {/* Daily Spending Limit Progress */}
        <div className="mt-4 pt-3.5 border-t border-stone-100 relative z-10">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-stone-600 font-medium">Batas Belanja Jajan Harian:</span>
            <span className="font-semibold text-stone-800">
              {formatRupiah(spentToday)} / <span className="text-emerald-700">{formatRupiah(dailyLimit)}</span>
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                limitUsagePercent >= 90
                  ? 'bg-rose-500'
                  : limitUsagePercent >= 60
                  ? 'bg-amber-500'
                  : 'bg-emerald-600'
              }`}
              style={{ width: `${limitUsagePercent}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[10px] text-stone-600 mt-1">
            <span>Terpakai {limitUsagePercent}% hari ini</span>
            <span>Sisa jajan hari ini: {formatRupiah(Math.max(0, dailyLimit - spentToday))}</span>
          </div>
        </div>
      </div>

      {/* 3. SUMMARY CARDS: TODAY & THIS WEEK EXPENSES */}
      <div className="grid grid-cols-2 gap-3">
        <div
          onClick={onViewTransactions}
          className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs hover:border-emerald-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-medium text-stone-500">Jajan Hari Ini</span>
            <div className="p-1 rounded bg-amber-50 text-amber-600">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-lg font-bold text-stone-900">{formatRupiah(spentToday)}</p>
          <span className="text-[10px] text-emerald-600 font-medium flex items-center gap-0.5 mt-0.5">
            <span>Lihat rincian</span>
            <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>

        <div
          onClick={onViewTransactions}
          className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs hover:border-emerald-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-stone-400 mb-1">
            <span className="text-[11px] font-medium text-stone-500">Jajan Pekan Ini</span>
            <div className="p-1 rounded bg-emerald-50 text-emerald-600">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-lg font-bold text-stone-900">{formatRupiah(spentThisWeek)}</p>
          <span className="text-[10px] text-stone-600 mt-0.5 block">
            Aktivitas 7 hari terakhir
          </span>
        </div>
      </div>
    </div>
  );
};
