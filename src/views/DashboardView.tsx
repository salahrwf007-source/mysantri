import React from 'react';
import { ShieldAlert, ChevronRight, HeartHandshake, BookOpen } from 'lucide-react';
import { Student, Card, Transaction, BalanceLedger, Fine } from '../types/database';
import { DigitalCard } from '../components/DigitalCard';
import { WalletSummaryCard } from '../components/WalletSummaryCard';
import { NavTab } from '../components/BottomNav';

interface DashboardViewProps {
  student: Student;
  card?: Card;
  transactions: Transaction[];
  ledger: BalanceLedger[];
  fines: Fine[];
  spentToday: number;
  spentThisWeek: number;
  onNavigateTab: (tab: NavTab) => void;
  onSelectTransactionForReceipt: (trx: Transaction) => void;
  onOpenLinkChild: () => void;
  onOpenNotifications: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  student,
  card,
  fines,
  spentToday,
  spentThisWeek,
  onNavigateTab,
}) => {
  const unpaidFines = fines.filter((f) => f.payment_method === 'BELUM_LUNAS');

  return (
    <div className="space-y-4 pb-20">
      {/* 1. Islamic Greeting & Parent Greeting */}
      <div className="flex items-center justify-between px-1">
        <div>
          <p className="text-xs text-stone-500 font-medium font-arabic text-emerald-800">
            Assalamu’alaikum Warahmatullahi Wabarakatuh
          </p>
          <h2 className="text-base font-extrabold text-stone-800">
            Monitoring Santri: <span className="text-emerald-800">{student.full_name}</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            Pondok Pesantren NUHA PABEDILAN-BABAKAN
          </p>
        </div>
      </div>

      {/* 2. Elegant Digital Student Card */}
      <DigitalCard student={student} card={card} />

      {/* 3. Main Balance & Spending Summary */}
      <WalletSummaryCard
        student={student}
        card={card}
        spentToday={spentToday}
        spentThisWeek={spentThisWeek}
        onTopUpGuide={() => onNavigateTab('ledger')}
        onViewTransactions={() => onNavigateTab('transactions')}
      />

      {/* 4. Unpaid Fines Alert if any */}
      {unpaidFines.length > 0 && (
        <div
          onClick={() => onNavigateTab('fines')}
          className="bg-amber-50 border border-amber-300 rounded-2xl p-3 flex items-center justify-between cursor-pointer hover:bg-amber-100/60 transition"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500 text-white">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-900">
                Ada {unpaidFines.length} Denda Kedisiplinan Belum Lunas
              </p>
              <p className="text-[10px] text-amber-700">Ketuk untuk rincian tata tertib pesantren</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-800" />
        </div>
      )}

      {/* 5. Pesan Renungan & Nasihat Penguat untuk Wali Santri */}
      <div className="bg-white rounded-2xl border border-emerald-900/15 shadow-sm overflow-hidden">
        {/* Table Header */}
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white px-4 py-3 flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-700/80 text-amber-300">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-100">
              Pesan Cinta & Penguat Hati Ayah Bunda
            </h3>
            <p className="text-[10px] text-emerald-300">
              Pondok Pesantren NUHA PABEDILAN-BABAKAN
            </p>
          </div>
        </div>

        {/* Content Table / Body */}
        <div className="p-4 sm:p-5 space-y-3.5 text-xs text-stone-700 leading-relaxed bg-stone-50/50">
          {/* Main Quote Highlight */}
          <div className="bg-emerald-50 border-l-4 border-emerald-700 p-3.5 rounded-r-xl">
            <p className="font-bold text-emerald-950 text-xs sm:text-sm italic leading-snug">
              “Tidak semua tangis anak harus dibalas dengan kepulangan. Kadang, rasa rindu adalah bagian dari proses belajar menjadi dewasa.”
            </p>
          </div>

          <p>
            Wahai Ayah dan Bunda, ketika anak meminta pulang karena rindu, lelah, atau sedang menghadapi kesulitan, jangan selalu buru-buru mengabulkannya.
          </p>

          <p>
            Sebab pondok bukan hanya tempat menuntut ilmu, tetapi juga tempat belajar sabar, mandiri, disiplin, dan bertahan dalam perjuangan.
          </p>

          <p className="font-medium text-stone-800">
            Jika setiap kali anak merasa berat lalu kita membawanya pulang, kapan ia akan belajar menghadapi beratnya kehidupan?
          </p>

          <p>
            Biarkan ia belajar bahwa tidak semua keinginan harus segera dipenuhi, tidak semua kesulitan harus dihindari, dan tidak setiap kerinduan harus berakhir dengan kepulangan.
          </p>

          <p>
            Mungkin hari ini ia menangis karena ingin pulang, tetapi insyaAllah suatu hari nanti ia akan berterima kasih karena dahulu Ayah dan Bundanya memilih untuk menguatkannya, bukan sekadar menuruti keinginannya.
          </p>

          <div className="bg-amber-50/80 border border-amber-200/90 rounded-xl p-3">
            <p className="font-semibold text-amber-950 text-[11px]">
              Pondok adalah masa perjuangan. Jangan biarkan rasa kasihan sesaat mengalahkan harapan besar untuk masa depan anak.
            </p>
          </div>

          {/* Closing Quote */}
          <div className="bg-emerald-900 text-emerald-50 p-3.5 rounded-xl border border-emerald-800/80 shadow-xs">
            <p className="italic text-center text-xs font-medium leading-relaxed text-amber-200">
              “Tegaslah dalam mendidik, lembutlah dalam menyayangi. Karena terkadang bentuk kasih sayang terbaik kepada anak bukan mengabulkan apa yang ia minta, tetapi menjaganya tetap berada di jalan yang baik.”
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
