import React, { useState } from 'react';
import { ShoppingBag, Search, Calendar, ChevronRight, FileText, Clock, Store } from 'lucide-react';
import { Transaction, Student } from '../types/database';
import { formatRupiah, formatFullDateTimeIndo, formatTimeIndo } from '../utils/format';

interface TransactionsViewProps {
  student: Student;
  transactions: Transaction[];
  onSelectTransaction: (trx: Transaction) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  student,
  transactions,
  onSelectTransaction,
}) => {
  const [filterPeriod, setFilterPeriod] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Filtering
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const filteredTransactions = transactions.filter((trx) => {
    const trxTime = new Date(trx.created_at).getTime();

    if (filterPeriod === 'TODAY' && trxTime < startOfToday) return false;
    if (filterPeriod === 'WEEK' && trxTime < startOfWeek) return false;
    if (filterPeriod === 'MONTH' && trxTime < startOfMonth) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inInvoice = trx.invoice_no?.toLowerCase().includes(q);
      const inCashier = trx.cashier_name?.toLowerCase().includes(q);
      const inItems = trx.details?.some((d) => d.name.toLowerCase().includes(q));
      return inInvoice || inCashier || inItems;
    }

    return true;
  });

  const totalFilteredSpent = filteredTransactions.reduce((sum, t) => sum + t.total_amount, 0);

  return (
    <div className="space-y-4 pb-20">
      {/* Header Info */}
      <div className="bg-emerald-900 text-white rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-amber-300" />
            <h2 className="font-extrabold text-base">Riwayat Belanja Jajan Santri</h2>
          </div>
          <span className="text-[11px] bg-emerald-800 text-emerald-200 px-2 py-0.5 rounded-full font-mono">
            {student.full_name.split(' ')[0]}
          </span>
        </div>
        <p className="text-xs text-emerald-200 mt-1">
          Daftar seluruh transaksi pembelian makanan, minuman, dan ATK di kantin resmi pondok.
        </p>

        {/* Total Summary */}
        <div className="mt-3 pt-3 border-t border-emerald-800/80 flex items-center justify-between text-xs">
          <span className="text-emerald-300">Total Belanja Periode Ini:</span>
          <span className="font-extrabold text-amber-300 font-mono text-sm">
            {formatRupiah(totalFilteredSpent)}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setFilterPeriod('ALL')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition ${
            filterPeriod === 'ALL'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Semua ({transactions.length})
        </button>
        <button
          onClick={() => setFilterPeriod('TODAY')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition ${
            filterPeriod === 'TODAY'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Hari Ini
        </button>
        <button
          onClick={() => setFilterPeriod('WEEK')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition ${
            filterPeriod === 'WEEK'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          7 Hari Terakhir
        </button>
        <button
          onClick={() => setFilterPeriod('MONTH')}
          className={`py-1.5 px-3 rounded-xl font-bold whitespace-nowrap transition ${
            filterPeriod === 'MONTH'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-stone-600 border border-stone-200'
          }`}
        >
          Bulan Ini
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          placeholder="Cari nama barang (misal: susu, roti, buku)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-stone-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 shadow-2xs"
        />
        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
      </div>

      {/* Transactions List */}
      <div className="space-y-3">
        {filteredTransactions.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-stone-500 border border-stone-200">
            <ShoppingBag className="w-10 h-10 mx-auto text-stone-300 mb-2" />
            <p className="font-bold text-sm text-stone-700">Tidak Ada Transaksi</p>
            <p className="text-xs text-stone-400 mt-1">
              Tidak ditemukan data belanja untuk filter atau pencarian saat ini.
            </p>
          </div>
        ) : (
          filteredTransactions.map((trx) => (
            <div
              key={trx.id}
              onClick={() => onSelectTransaction(trx)}
              className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs hover:border-emerald-300 transition cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-2.5">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded font-bold">
                      {trx.invoice_no || `TRX-${trx.id.slice(-6)}`}
                    </span>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">
                      POS Lunas
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{formatFullDateTimeIndo(trx.created_at)}</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-base font-extrabold text-stone-900 font-mono block">
                    {formatRupiah(trx.total_amount)}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {trx.details?.length || 1} macam item
                  </span>
                </div>
              </div>

              {/* Items preview */}
              <div className="pt-2.5 flex items-center justify-between">
                <div className="flex-1 min-w-0 pr-2">
                  <div className="text-xs text-stone-700 font-medium truncate">
                    {trx.details?.map((d) => `${d.name} (${d.qty}x)`).join(', ')}
                  </div>
                  <p className="text-[10px] text-stone-400 mt-0.5 truncate">
                    Lokasi: {trx.cashier_name || 'Kantin Utama Pesantren'}
                  </p>
                </div>

                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 shrink-0 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-xl transition"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Struk</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
