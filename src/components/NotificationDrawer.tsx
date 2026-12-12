import React from 'react';
import {
  X,
  Bell,
  Trash2,
  ShoppingBag,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertTriangle,
  CheckCheck,
} from 'lucide-react';
import { RealtimeNotification, Student } from '../types/database';
import { formatRelativeTimeIndo, formatRupiah } from '../utils/format';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: RealtimeNotification[];
  selectedStudent: Student | null;
  onClearAll: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onRefresh?: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onClearAll,
  onMarkAllRead,
  onMarkRead,
}) => {
  if (!isOpen) return null;

  const getNotifIcon = (type: RealtimeNotification['type']) => {
    switch (type) {
      case 'TRANSACTION':
        return <ShoppingBag className="w-4 h-4 text-emerald-600" />;
      case 'WITHDRAWAL':
        return <ArrowDownCircle className="w-4 h-4 text-rose-600" />;
      case 'TOP_UP':
        return <ArrowUpCircle className="w-4 h-4 text-emerald-600" />;
      case 'FINE':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      case 'LOW_BALANCE':
        return <AlertTriangle className="w-4 h-4 text-rose-600" />;
      default:
        return <Bell className="w-4 h-4 text-emerald-600" />;
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-stone-50 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="bg-emerald-900 text-white px-4 py-3.5 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-800 text-amber-300">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Pemberitahuan Realtime</h3>
              <p className="text-[11px] text-emerald-300">
                {unreadCount > 0 ? `${unreadCount} belum dibaca` : 'Semua sudah dibaca'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-emerald-800 text-emerald-200 hover:text-white transition"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Read All & Clear All */}
        <div className="px-4 py-2.5 bg-stone-100 border-b border-stone-200 flex items-center justify-between text-xs text-stone-600">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-stone-700">{notifications.length} Aktivitas</span>
            {unreadCount > 0 && (
              <span className="bg-rose-100 text-rose-700 font-bold px-1.5 py-0.2 rounded-full text-[10px]">
                {unreadCount} Baru
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="flex items-center gap-1 text-emerald-800 hover:text-emerald-950 font-bold bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-200 transition active:scale-95 text-[11px]"
                title="Tandai semua pesan sebagai sudah dibaca"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tandai Semua Dibaca</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="flex items-center gap-1 text-stone-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-lg border border-stone-300 transition active:scale-95 text-[11px]"
                title="Hapus semua riwayat pemberitahuan"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Semua</span>
              </button>
            )}
          </div>
        </div>

        {/* Notifications Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-stone-500">
              <div className="w-12 h-12 rounded-full bg-stone-200 flex items-center justify-center mx-auto mb-3 text-stone-500">
                <Bell className="w-6 h-6" />
              </div>
              <p className="font-bold text-sm text-stone-700">Belum Ada Pemberitahuan</p>
              <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
                Setiap transaksi belanja jajan, mutasi tarik tunai, dan penindakan denda santri akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => onMarkRead(notif.id)}
                className={`p-3.5 rounded-2xl border transition cursor-pointer relative ${
                  notif.read
                    ? 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                    : 'bg-emerald-50/80 border-emerald-400 shadow-2xs text-stone-900 ring-1 ring-emerald-500/20'
                }`}
              >
                {/* Unread dot indicator */}
                {!notif.read && (
                  <span className="absolute top-3.5 right-3.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
                  </span>
                )}

                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      notif.read ? 'bg-stone-100' : 'bg-white shadow-2xs border border-emerald-200'
                    }`}
                  >
                    {getNotifIcon(notif.type)}
                  </div>
                  <div className="flex-1 min-w-0 pr-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className={`text-xs ${notif.read ? 'font-semibold text-stone-700' : 'font-extrabold text-stone-900'}`}>
                        {notif.title}
                      </h4>
                      {notif.student_name && (
                        <span className="text-[10px] bg-stone-200/80 text-stone-700 px-1.5 py-0.2 rounded font-medium">
                          {notif.student_name}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs mt-1 leading-relaxed ${notif.read ? 'text-stone-500' : 'text-stone-700'}`}>
                      {notif.message}
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-stone-100 text-[10px] text-stone-500">
                      <span>{formatRelativeTimeIndo(notif.created_at)}</span>
                      {notif.amount && (
                        <span className="font-bold font-mono text-emerald-800">
                          {formatRupiah(notif.amount)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
