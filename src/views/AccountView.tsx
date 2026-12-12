import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  Trash2,
  UserPlus,
  LogOut,
  Smartphone,
  MessageCircle,
  RotateCcw,
  AlertTriangle,
  Camera,
  ExternalLink,
  BellRing,
  CheckCircle2,
  BellOff,
} from 'lucide-react';
import { ParentUser, Student } from '../types/database';
import { dataService } from '../services/dataService';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getNotificationPermissionState,
  requestOsNotificationPermission,
  showOsSystemNotification,
  triggerBackgroundSyncCheck,
} from '../utils/swClient';

interface AccountViewProps {
  currentUser: ParentUser | null;
  linkedStudents: Student[];
  onOpenLinkChild: () => void;
  onLogout: () => void;
  onUnlinkStudent: (studentId: string) => void;
  onRefresh: () => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  currentUser,
  linkedStudents,
  onOpenLinkChild,
  onLogout,
  onUnlinkStudent,
  onRefresh,
  onRegisterBackHandler,
}) => {
  const { isInstallable, install } = usePWAInstall();

  // In-app modal / confirmation states
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [studentToUnlink, setStudentToUnlink] = useState<Student | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // OS Background Notification permission state
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [testSentMsg, setTestSentMsg] = useState('');

  // Photo upload state
  const [activeUploadStudentId, setActiveUploadStudentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Allow hardware Back button to close open confirmation dialogs in AccountView
  useEffect(() => {
    if (!onRegisterBackHandler) return;

    if (confirmLogoutOpen || studentToUnlink || confirmResetOpen) {
      onRegisterBackHandler(() => {
        if (confirmLogoutOpen) {
          setConfirmLogoutOpen(false);
          return true;
        }
        if (studentToUnlink) {
          setStudentToUnlink(null);
          return true;
        }
        if (confirmResetOpen) {
          setConfirmResetOpen(false);
          return true;
        }
        return false;
      });
    } else {
      onRegisterBackHandler(null);
    }

    return () => {
      onRegisterBackHandler(null);
    };
  }, [confirmLogoutOpen, studentToUnlink, confirmResetOpen, onRegisterBackHandler]);

  const handleEnableBackgroundNotif = async () => {
    const result = await requestOsNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      await triggerBackgroundSyncCheck();
      await showOsSystemNotification({
        title: 'Notifikasi MY SANTRI Aktif',
        body: 'Anda akan menerima pemberitahuan saat ada transaksi kantin, top-up, atau catatan kedisiplinan baru.',
        tag: 'mysantri-notif-enabled',
      });
    }
  };

  const handleTestOsNotification = async () => {
    const ok = await showOsSystemNotification({
      title: 'Uji Notifikasi Latar MY SANTRI',
      body: 'Notifikasi sistem berhasil tampil. Transaksi santri siap dikirim ke panel notifikasi HP.',
      tag: 'mysantri-test-notif',
    });
    setTestSentMsg(
      ok
        ? 'Notifikasi sistem berhasil dikirim ke panel HP!'
        : 'Izin notifikasi belum aktif di browser/HP Anda.'
    );
    setTimeout(() => setTestSentMsg(''), 3500);
  };

  const handleExecuteLogout = () => {
    setConfirmLogoutOpen(false);
    onLogout();
  };

  const handleExecuteUnlink = () => {
    if (studentToUnlink) {
      onUnlinkStudent(studentToUnlink.id);
      setStudentToUnlink(null);
    }
  };

  const handleExecuteReset = () => {
    setConfirmResetOpen(false);
    dataService.resetToDefaultSeed();
    onRefresh();
  };

  const handleTriggerUpload = (studentId: string) => {
    setActiveUploadStudentId(studentId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadStudentId) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 380;
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxDim) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else if (h > maxDim) {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);

        dataService.setCustomStudentPhoto(activeUploadStudentId, compressed);
        onRefresh();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const adminContacts = [
    {
      label: 'Admin 1',
      phone: '0821-2903-8102',
      cleanNumber: '6282129038102',
    },
    {
      label: 'Admin 2',
      phone: '0851-1142-2123',
      cleanNumber: '6285111422123',
    },
    {
      label: 'Admin 3',
      phone: '0878-7454-7922',
      cleanNumber: '6287874547922',
    },
  ];

  return (
    <div className="space-y-4 pb-24">
      {/* Hidden file input for uploading student photo */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handlePhotoFileChange}
        className="hidden"
      />

      {/* 1. Info Sesi Wali Santri */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-800 text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
              {currentUser?.full_name ? currentUser.full_name.charAt(0) : 'W'}
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-stone-900 truncate">
                {currentUser?.full_name || 'Monitoring Santri'}
              </h3>
              <p className="text-xs text-stone-500 font-mono truncate">
                {currentUser?.username ? `NIS: ${currentUser.username}` : 'Sesi Aktif'}
              </p>
              <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full inline-block mt-0.5">
                NUHA PABEDILAN-BABAKAN
              </span>
            </div>
          </div>

          {currentUser && (
            <button
              onClick={() => setConfirmLogoutOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-xl transition active:scale-95 shrink-0"
              title="Keluar dari Aplikasi"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Pengaturan Notifikasi Latar Belakang */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                notifPerm === 'granted'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {notifPerm === 'granted' ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
            </div>
            <div>
              <h4 className="font-bold text-xs text-stone-900">
                Notifikasi Latar Belakang
              </h4>
              <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                {notifPerm === 'granted'
                  ? 'Aktif. Pemberitahuan transaksi baru dikirim ke panel notifikasi HP saat aplikasi tidak dibuka.'
                  : notifPerm === 'denied'
                  ? 'Izin notifikasi diblokir. Aktifkan izin notifikasi di Pengaturan Aplikasi / Browser HP Anda.'
                  : notifPerm === 'unsupported'
                  ? 'Perangkat/browser ini belum mendukung notifikasi sistem latar belakang.'
                  : 'Aktifkan agar transaksi kantin & top-up masuk ke panel notifikasi HP meskipun aplikasi ditutup.'}
              </p>
            </div>
          </div>

          {notifPerm === 'granted' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              Aktif
            </span>
          )}
        </div>

        {notifPerm === 'default' && (
          <button
            type="button"
            onClick={handleEnableBackgroundNotif}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition active:scale-98 flex items-center justify-center gap-1.5"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Aktifkan Notifikasi Latar Belakang</span>
          </button>
        )}

        {notifPerm === 'granted' && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleTestOsNotification}
              className="w-full py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs border border-stone-200 transition active:scale-98"
            >
              Uji Tampilan Notifikasi di Panel HP
            </button>
            {testSentMsg && (
              <p className="text-[11px] text-emerald-700 font-medium text-center">
                {testSentMsg}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 3. Daftar Santri Terhubung & Pengaturan Foto Profil */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-bold text-xs text-stone-800 block">
              Santri Terhubung ({linkedStudents.length})
            </span>
            <span className="text-[10px] text-stone-400">
              Ubah foto profil atau kelola koneksi santri
            </span>
          </div>
          <button
            onClick={onOpenLinkChild}
            className="flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold py-1.5 px-3 rounded-xl shadow-xs transition active:scale-95"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Tautkan Anak</span>
          </button>
        </div>

        {linkedStudents.length === 0 ? (
          <div className="text-center py-6 text-stone-400 text-xs space-y-2 bg-stone-50 rounded-xl p-3 border border-stone-100">
            <p>Belum ada santri yang ditautkan.</p>
            <button
              onClick={onOpenLinkChild}
              className="text-emerald-700 font-bold hover:underline"
            >
              + Masukkan NIS & Kartu Santri
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {linkedStudents.map((std) => {
              const customPhoto = dataService.getCustomStudentPhoto(std.id);
              const studentPhoto =
                customPhoto ||
                (std.photo_url && !std.photo_url.includes('unsplash')
                  ? std.photo_url
                  : null);

              return (
                <div key={std.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Student Photo with Camera Edit Overlay */}
                    <div
                      onClick={() => handleTriggerUpload(std.id)}
                      className="relative shrink-0 cursor-pointer group"
                      title="Klik untuk mengubah foto profil santri ini"
                    >
                      {studentPhoto ? (
                        <img
                          src={studentPhoto}
                          alt={std.full_name}
                          className="w-12 h-12 rounded-xl object-cover ring-2 ring-emerald-500/40 group-hover:opacity-85 transition"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-950 to-stone-900 border border-emerald-500/40 text-emerald-300 flex items-center justify-center ring-2 ring-emerald-500/40 shadow-xs group-hover:bg-emerald-900 transition">
                          <User className="w-6 h-6 text-emerald-300" />
                        </div>
                      )}
                      <div className="absolute -bottom-1 -right-1 bg-emerald-700 text-white p-1 rounded-full border border-white shadow-xs group-hover:scale-110 transition">
                        <Camera className="w-3 h-3" />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-stone-900 truncate">{std.full_name}</h4>
                      <p className="text-[10px] text-stone-500">
                        NIS: {std.nis} • {std.class_room}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleTriggerUpload(std.id)}
                        className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-0.5 mt-0.5"
                      >
                        <Camera className="w-3 h-3" />
                        <span>Ubah Foto Profil</span>
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => setStudentToUnlink(std)}
                    className="flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition active:scale-95 shrink-0"
                    title="Putuskan sambungan ke santri ini"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Lepas Sambungan</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Pusat Bantuan Pondok Pesantren NUHA PABEDILAN-BABAKAN */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden">
        <div className="bg-emerald-950 text-white p-3.5 flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-800 text-amber-300">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-emerald-100">
              Pusat Bantuan Pondok Pesantren
            </h4>
            <p className="text-[10px] text-emerald-300">
              NUHA PABEDILAN-BABAKAN
            </p>
          </div>
        </div>

        <div className="p-3 divide-y divide-stone-100 space-y-1">
          <p className="text-[11px] text-stone-500 px-1 py-1">
            Silakan hubungi kontak WhatsApp resmi admin pondok di bawah:
          </p>

          {adminContacts.map((adm, index) => (
            <a
              key={index}
              href={`https://wa.me/${adm.cleanNumber}?text=Assalamu%27alaikum%20${adm.label}%2C%20saya%20Wali%20Santri%20NUHA%20PABEDILAN-BABAKAN%20ingin%20berkonsultasi.`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-2.5 hover:bg-stone-50 rounded-xl transition group text-xs text-stone-800"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs group-hover:bg-emerald-600 group-hover:text-white transition">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-xs block text-stone-900">
                    {adm.label}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                    {adm.phone}
                  </span>
                </div>
              </div>

              <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 group-hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-200">
                <span>Chat WA</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* 5. Pasang Aplikasi di HP (PWA) jika belum terpasang */}
      {isInstallable && (
        <div className="bg-emerald-900 text-white rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <p className="font-bold text-xs">Pasang di Layar Utama HP</p>
              <p className="text-[10px] text-emerald-200">Akses cepat tanpa browser seperti aplikasi Android</p>
            </div>
          </div>
          <button
            onClick={install}
            className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition active:scale-95 shrink-0"
          >
            Pasang
          </button>
        </div>
      )}

      {/* 6. Tombol Utama Keluar */}
      {currentUser && (
        <div className="pt-2">
          <button
            onClick={() => setConfirmLogoutOpen(true)}
            className="w-full py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md active:scale-98 transition flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar (Ganti NIS / Kartu Santri)</span>
          </button>
        </div>
      )}

      {/* 7. Bersihkan Data Perangkat */}
      <div className="text-center pt-1">
        <button
          onClick={() => setConfirmResetOpen(true)}
          className="text-[11px] text-stone-400 hover:text-stone-600 transition flex items-center justify-center gap-1 mx-auto"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset cache data perangkat</span>
        </button>
      </div>

      {/* Footer Branding */}
      <div className="text-center pt-2 text-[10px] text-stone-400">
        <p className="font-bold text-stone-600 uppercase tracking-wider">MY SANTRI</p>
        <p>Pondok Pesantren NUHA PABEDILAN-BABAKAN</p>
      </div>

      {/* IN-APP MODAL: KONFIRMASI LOGOUT */}
      {confirmLogoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-white rounded-3xl p-5 text-center shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <LogOut className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-stone-900">
                Keluar dari Sesi Santri?
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Anda akan kembali ke halaman awal untuk memasukkan NIS dan Kode Kartu RFID.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmLogoutOpen(false)}
                className="flex-1 py-2 px-3 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition"
              >
                Batal
              </button>
              <button
                onClick={handleExecuteLogout}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP MODAL: KONFIRMASI LEPAS TAUTAN SANTRI */}
      {studentToUnlink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-white rounded-3xl p-5 text-center shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-stone-900">
                Lepas Sambungan Santri?
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Data santri <strong>{studentToUnlink.full_name}</strong> akan dilepas dari perangkat ini. Data di POS pesantren tetap aman dan bisa dihubungkan kembali.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setStudentToUnlink(null)}
                className="flex-1 py-2 px-3 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition"
              >
                Batal
              </button>
              <button
                onClick={handleExecuteUnlink}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
              >
                Lepas Sambungan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP MODAL: KONFIRMASI RESET PERANGKAT */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xs bg-white rounded-3xl p-5 text-center shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center mx-auto">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-stone-900">
                Bersihkan Cache Perangkat?
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Data lokal yang tersimpan sementara di perangkat ini akan diatur ulang.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmResetOpen(false)}
                className="flex-1 py-2 px-3 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition"
              >
                Batal
              </button>
              <button
                onClick={handleExecuteReset}
                className="flex-1 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold shadow-sm transition"
              >
                Ya, Bersihkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
