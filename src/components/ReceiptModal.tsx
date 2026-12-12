import React from 'react';
import { X, Printer, Share2, CheckCircle2, ShoppingBag } from 'lucide-react';
import { Transaction } from '../types/database';
import { formatRupiah, formatFullDateTimeIndo } from '../utils/format';

interface ReceiptModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ transaction, onClose }) => {
  const [copied, setCopied] = React.useState(false);

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    const text = `Struk Kantin NUHA PABEDILAN-BABAKAN\nSantri: ${transaction.student_name_snapshot}\nTotal: ${formatRupiah(
      transaction.total_amount
    )}\nWaktu: ${formatFullDateTimeIndo(transaction.created_at)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Struk Belanja Santri - ${transaction.student_name_snapshot}`,
          text: text,
        });
      } catch {
        // user dismissed
      }
    } else {
      await navigator.clipboard.writeText(text).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Close Bar */}
        <div className="bg-emerald-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-emerald-300" />
            <span className="font-bold text-sm tracking-wide">STRUK RESMI KANTIN</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-emerald-200 hover:text-white hover:bg-emerald-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thermal Receipt Content Container */}
        <div className="p-6 bg-stone-50 overflow-y-auto max-h-[75vh] font-mono text-xs text-stone-800">
          {/* Receipt Header */}
          <div className="text-center pb-4 border-b border-dashed border-stone-300">
            <h3 className="font-extrabold text-sm text-stone-900 tracking-wider">
              KANTIN & KOPERASI PESANTREN
            </h3>
            <p className="text-[11px] text-stone-500 mt-0.5">Pondok Pesantren Al-Hikmah Terpadu</p>
            <p className="text-[10px] text-stone-400">Kompleks Santri • Layanan POS Mandiri</p>
          </div>

          {/* Metadata */}
          <div className="py-3 border-b border-dashed border-stone-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-stone-500">No. Nota:</span>
              <span className="font-bold text-stone-800">{transaction.invoice_no || `TRX-${transaction.id.slice(-6)}`}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Waktu:</span>
              <span className="text-stone-800 text-right">{formatFullDateTimeIndo(transaction.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Kasir:</span>
              <span className="text-stone-800">{transaction.cashier_name || 'Kasir Kantin POS'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Santri:</span>
              <span className="font-bold text-emerald-800">{transaction.student_name_snapshot}</span>
            </div>
          </div>

          {/* Items Table */}
          <div className="py-3 border-b border-dashed border-stone-300">
            <div className="flex justify-between font-bold text-stone-600 text-[10px] uppercase pb-1 mb-1 border-b border-stone-200">
              <span>Item / Qty</span>
              <span>Subtotal</span>
            </div>
            <div className="space-y-2.5">
              {transaction.details?.map((item, idx) => (
                <div key={idx} className="flex justify-between items-start text-[11px]">
                  <div className="flex-1 pr-2">
                    <p className="font-semibold text-stone-900 leading-tight">{item.name}</p>
                    <p className="text-[10px] text-stone-500">
                      {item.qty} x {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-bold text-stone-800 shrink-0">
                    {formatRupiah(item.subtotal || item.qty * item.unit_price)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Total & Payment Method */}
          <div className="py-3 space-y-1.5 border-b border-dashed border-stone-300">
            <div className="flex justify-between items-center text-sm font-extrabold text-stone-900">
              <span>TOTAL BELANJA</span>
              <span className="text-emerald-800 text-base">{formatRupiah(transaction.total_amount)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-stone-600 pt-1">
              <span>Metode Bayar:</span>
              <span className="font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Kartu Santri RFID</span>
              </span>
            </div>
            <div className="flex justify-between text-[10px] text-stone-500">
              <span>Status Transaksi:</span>
              <span className="text-emerald-700 font-semibold">LUNAS / BERHASIL</span>
            </div>
          </div>

          {/* Footer note */}
          <div className="text-center pt-4 text-[10px] text-stone-500 space-y-1">
            <p className="font-semibold text-stone-700">Jazakumullahu Khairan Katsiran</p>
            <p>Terima kasih atas kedisiplinan berbelanja di kantin resmi pondok.</p>
            <p className="text-[9px] text-stone-400 pt-1">
              Struk digital ini sah dan tersimpan otomatis di sistem POS.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-white border-t border-stone-200 flex gap-2">
          <button
            onClick={handleShare}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-stone-300 text-stone-700 font-bold text-xs hover:bg-stone-50 active:scale-95 transition"
          >
            <Share2 className="w-4 h-4" />
            <span>{copied ? 'Disalin!' : 'Bagikan'}</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm active:scale-95 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Nota</span>
          </button>
        </div>
      </div>
    </div>
  );
};
