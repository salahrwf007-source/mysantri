/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Student,
  Card,
  Transaction,
  BalanceLedger,
  Fine,
  ParentUser,
  RealtimeNotification,
} from './types/database';
import { dataService } from './services/dataService';
import { Header } from './components/Header';
import { BottomNav, NavTab } from './components/BottomNav';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { ReceiptModal } from './components/ReceiptModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { LinkChildModal } from './components/LinkChildModal';
import { AuthView } from './views/AuthView';
import { DashboardView } from './views/DashboardView';
import { TransactionsView } from './views/TransactionsView';
import { LedgerView } from './views/LedgerView';
import { FinesView } from './views/FinesView';
import { AccountView } from './views/AccountView';
import {
  Bell,
  BellRing,
  ShoppingBag,
  ArrowDownCircle,
  AlertTriangle,
  X,
  WifiOff,
  Loader2,
} from 'lucide-react';
import { formatRupiah } from './utils/format';
import {
  getNotificationPermissionState,
  initServiceWorker,
  requestOsNotificationPermission,
  triggerBackgroundSyncCheck,
} from './utils/swClient';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [currentUser, setCurrentUser] = useState<ParentUser | null>(() =>
    dataService.getCurrentUser()
  );
  const [linkedStudents, setLinkedStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [cards, setCards] = useState<Card[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [ledger, setLedger] = useState<BalanceLedger[]>([]);
  const [fines, setFines] = useState<Fine[]>([]);
  const [notifications, setNotifications] = useState<RealtimeNotification[]>([]);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);

  // Modals & Drawers state
  const [receiptModalTrx, setReceiptModalTrx] = useState<Transaction | null>(null);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [isLinkChildOpen, setIsLinkChildOpen] = useState(false);
  const [isHeaderDropdownOpen, setIsHeaderDropdownOpen] = useState(false);

  // Notification permission prompt banner
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);

  // In-app Realtime Toast Popup & Hardware Back Exit Toast
  const [activeToast, setActiveToast] = useState<RealtimeNotification | null>(null);
  const [exitToastVisible, setExitToastVisible] = useState(false);

  // Offline detection
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Refs for hardware Back button handling without stale closures
  const tabHistoryRef = useRef<NavTab[]>(['dashboard']);
  const currentTabRef = useRef<NavTab>('dashboard');
  const receiptModalTrxRef = useRef<Transaction | null>(null);
  const isNotifDrawerOpenRef = useRef<boolean>(false);
  const isLinkChildOpenRef = useRef<boolean>(false);
  const isHeaderDropdownOpenRef = useRef<boolean>(false);
  const subBackHandlerRef = useRef<(() => boolean) | null>(null);
  const exitArmedUntilRef = useRef<number>(0);
  const allowNativeExitRef = useRef<boolean>(false);
  const exitToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    currentTabRef.current = currentTab;
  }, [currentTab]);

  useEffect(() => {
    receiptModalTrxRef.current = receiptModalTrx;
  }, [receiptModalTrx]);

  useEffect(() => {
    isNotifDrawerOpenRef.current = isNotifDrawerOpen;
  }, [isNotifDrawerOpen]);

  useEffect(() => {
    isLinkChildOpenRef.current = isLinkChildOpen;
  }, [isLinkChildOpen]);

  useEffect(() => {
    isHeaderDropdownOpenRef.current = isHeaderDropdownOpen;
  }, [isHeaderDropdownOpen]);

  const registerSubBackHandler = useCallback((handler: (() => boolean) | null) => {
    subBackHandlerRef.current = handler;
  }, []);

  const ensureHistoryGuard = useCallback(() => {
    if (typeof window === 'undefined' || allowNativeExitRef.current) return;
    try {
      if (window.history.state?.mysantriGuard !== true) {
        window.history.pushState({ mysantriGuard: true }, '');
      }
    } catch {
      // ignore restricted history environments
    }
  }, []);

  const navigateToTab = useCallback(
    (tab: NavTab) => {
      if (tab === 'dashboard') {
        tabHistoryRef.current = ['dashboard'];
      } else {
        const hist = tabHistoryRef.current;
        if (hist[hist.length - 1] !== tab) {
          tabHistoryRef.current = [...hist.slice(-5), tab];
        }
      }
      setCurrentTab(tab);
      ensureHistoryGuard();
    },
    [ensureHistoryGuard]
  );

  // Hardware Back button handler (Android Back / Browser Back / Capacitor Back)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      if (!window.history.state?.mysantriRoot && !window.history.state?.mysantriGuard) {
        window.history.replaceState({ mysantriRoot: true }, '');
        window.history.pushState({ mysantriGuard: true }, '');
      } else if (window.history.state?.mysantriGuard !== true) {
        window.history.pushState({ mysantriGuard: true }, '');
      }
    } catch {
      // ignore
    }

    const handleHardwareBack = (): boolean => {
      // 1. Close top-most overlays first
      if (receiptModalTrxRef.current) {
        setReceiptModalTrx(null);
        return true;
      }
      if (isLinkChildOpenRef.current) {
        setIsLinkChildOpen(false);
        return true;
      }
      if (isNotifDrawerOpenRef.current) {
        setIsNotifDrawerOpen(false);
        return true;
      }
      if (isHeaderDropdownOpenRef.current) {
        setIsHeaderDropdownOpen(false);
        return true;
      }
      if (subBackHandlerRef.current && subBackHandlerRef.current()) {
        return true;
      }

      // 2. Navigate back through tabs toward dashboard
      if (currentTabRef.current !== 'dashboard') {
        const hist = tabHistoryRef.current;
        if (hist.length > 1) {
          const nextHist = hist.slice(0, -1);
          tabHistoryRef.current = nextHist;
          setCurrentTab(nextHist[nextHist.length - 1] || 'dashboard');
        } else {
          tabHistoryRef.current = ['dashboard'];
          setCurrentTab('dashboard');
        }
        return true;
      }

      // 3. Double-press Back on root screen to exit safely
      const now = Date.now();
      if (now < exitArmedUntilRef.current) {
        if (exitToastTimerRef.current) {
          clearTimeout(exitToastTimerRef.current);
        }
        setExitToastVisible(false);
        return false; // allow exit
      }

      exitArmedUntilRef.current = now + 2200;
      setExitToastVisible(true);
      if (exitToastTimerRef.current) {
        clearTimeout(exitToastTimerRef.current);
      }
      exitToastTimerRef.current = setTimeout(() => {
        setExitToastVisible(false);
        exitArmedUntilRef.current = 0;
      }, 2200);

      return true;
    };

    const onPopState = () => {
      if (allowNativeExitRef.current) return;

      const handled = handleHardwareBack();
      if (handled) {
        try {
          window.history.pushState({ mysantriGuard: true }, '');
        } catch {
          // ignore
        }
      } else {
        allowNativeExitRef.current = true;
        window.history.back();
      }
    };

    // Support Cordova/Capacitor/Android WebView native backbutton event if present
    const onNativeBackButton = (e: Event) => {
      const handled = handleHardwareBack();
      if (handled) {
        e.preventDefault();
      }
    };

    // Ensure Chrome registers a user-activated history entry upon first tap/key
    const onFirstInteraction = () => {
      ensureHistoryGuard();
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('backbutton', onNativeBackButton);
    window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
    window.addEventListener('keydown', onFirstInteraction, { passive: true });

    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('backbutton', onNativeBackButton);
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
      if (exitToastTimerRef.current) {
        clearTimeout(exitToastTimerRef.current);
      }
    };
  }, [ensureHistoryGuard]);

  // Re-arm history guard whenever modals/overlays open
  useEffect(() => {
    if (receiptModalTrx || isNotifDrawerOpen || isLinkChildOpen || isHeaderDropdownOpen) {
      ensureHistoryGuard();
    }
  }, [
    receiptModalTrx,
    isNotifDrawerOpen,
    isLinkChildOpen,
    isHeaderDropdownOpen,
    ensureHistoryGuard,
  ]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      dataService.fetchPosData(false);
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load student-specific data from fast local cache (0 network calls)
  const loadStudentDetails = useCallback(async (studentId: string) => {
    const [trxData, ldgData, finesData] = await Promise.all([
      dataService.getTransactions(studentId),
      dataService.getBalanceLedger(studentId),
      dataService.getFines(studentId),
    ]);
    setTransactions(trxData);
    setLedger(ldgData);
    setFines(finesData);
  }, []);

  // Load all data from local cache
  const loadData = useCallback(async () => {
    const user = dataService.getCurrentUser();
    setCurrentUser(user);

    const sbCfg = dataService.getSupabaseConfig();
    setIsSupabaseConnected(sbCfg.isConnected);

    const studentsData = await dataService.getStudents();
    const cardsData = await dataService.getCards();
    setCards(cardsData);

    const notifs = dataService.getNotifications();
    setNotifications(notifs);

    // Determine linked students for this session
    if (user && user.linked_student_ids && user.linked_student_ids.length > 0) {
      const linkedIdsSet = new Set(user.linked_student_ids.map(String));
      const linked = studentsData.filter((s) => linkedIdsSet.has(String(s.id)));
      setLinkedStudents(linked);

      setSelectedStudent((prev) => {
        const nextSelected =
          !prev || !linked.some((s) => String(s.id) === String(prev.id))
            ? linked.length > 0
              ? linked[0]
              : null
            : linked.find((s) => String(s.id) === String(prev.id)) || prev;

        if (nextSelected) {
          loadStudentDetails(nextSelected.id);
        }
        return nextSelected;
      });
    } else {
      setLinkedStudents([]);
      setSelectedStudent(null);
    }

    setIsInitialLoading(false);
  }, [loadStudentDetails]);

  useEffect(() => {
    // Initialize Service Worker & Background Notification Listeners
    initServiceWorker({
      onBgNotifications: async () => {
        await dataService.syncPendingBgNotifications();
        loadData();
      },
      onOpenNotifications: () => {
        setIsNotifDrawerOpen(true);
      },
    });

    // Pull any notifications captured while app was closed, then run delta sync
    dataService.syncPendingBgNotifications().then(() => loadData());
    dataService.fetchPosData(false);

    // Subscribe to realtime notification events
    const unsubNotif = dataService.subscribeNotifications((notif) => {
      setActiveToast(notif);
      setNotifications(dataService.getNotifications());
      loadData();

      setTimeout(() => {
        setActiveToast((current) => (current?.id === notif.id ? null : current));
      }, 5000);
    });

    // Subscribe to local cache / realtime updates
    const unsubData = dataService.subscribeDataChanges(() => {
      loadData();
    });

    // Throttled delta catch-up when returning to app
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        setNotifPerm(getNotificationPermissionState());
        await dataService.syncPendingBgNotifications();
        await dataService.fetchPosData(false);
        loadData();
      }
    };

    const handleWindowFocus = async () => {
      setNotifPerm(getNotificationPermissionState());
      await dataService.syncPendingBgNotifications();
      await dataService.fetchPosData(false);
      loadData();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      unsubNotif();
      unsubData();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [loadData]);

  useEffect(() => {
    if (selectedStudent) {
      loadStudentDetails(selectedStudent.id);
    } else {
      setTransactions([]);
      setLedger([]);
      setFines([]);
    }
  }, [selectedStudent, loadStudentDetails]);

  // Calculations for dashboard
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();

  const spentToday = transactions
    .filter((t) => new Date(t.created_at).getTime() >= startOfToday)
    .reduce((sum, t) => sum + t.total_amount, 0);

  const spentThisWeek = transactions
    .filter((t) => new Date(t.created_at).getTime() >= startOfWeek)
    .reduce((sum, t) => sum + t.total_amount, 0);

  const handleLogoutParent = () => {
    dataService.setCurrentUser(null);
    setCurrentUser(null);
    setSelectedStudent(null);
    setLinkedStudents([]);
    tabHistoryRef.current = ['dashboard'];
    setCurrentTab('dashboard');
    loadData();
  };

  const handleUnlinkStudent = (studentId: string) => {
    dataService.unlinkChild(studentId);
    if (selectedStudent?.id === studentId) {
      setSelectedStudent(null);
    }
    loadData();
  };

  const handleClearNotifications = () => {
    dataService.clearAllNotifications();
    setNotifications([]);
  };

  const handleMarkAllNotificationsRead = () => {
    const updated = dataService.markAllNotificationsAsRead();
    setNotifications(updated);
  };

  const handleMarkNotificationRead = (id: string) => {
    const updated = dataService.markNotificationAsRead(id);
    setNotifications(updated);
  };

  const handleEnableNotificationsPrompt = async () => {
    const res = await requestOsNotificationPermission();
    setNotifPerm(res);
    if (res !== 'default') {
      setNotifBannerDismissed(true);
    }
    if (res === 'granted') {
      await triggerBackgroundSyncCheck();
    }
  };

  const selectedStudentCard = cards.find((c) => c.student_id === selectedStudent?.id);
  const unreadNotifsCount = notifications.filter((n) => !n.read).length;
  const hasActiveSession =
    Boolean(currentUser) &&
    Array.isArray(currentUser?.linked_student_ids) &&
    currentUser!.linked_student_ids.length > 0;

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-start text-stone-900 font-sans">
      {/* Mobile container boundary */}
      <div className="w-full max-w-md min-h-screen bg-stone-50 flex flex-col shadow-2xl relative border-x border-stone-200/60">
        {/* Offline notification banner */}
        {!isOnline && (
          <div className="bg-amber-600 text-white text-xs px-3 py-1.5 flex items-center justify-center gap-1.5 font-medium sticky top-0 z-50 shadow-xs">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Mode Luar Jaringan (Offline) - Menggunakan data tersimpan</span>
          </div>
        )}

        {/* PWA Install Banner */}
        <PWAInstallBanner />

        {/* Realtime Toast Banner */}
        {activeToast && (
          <div className="fixed top-3 left-4 right-4 max-w-md mx-auto z-50 animate-in slide-in-from-top-4 duration-300">
            <div
              onClick={() => {
                dataService.markNotificationAsRead(activeToast.id);
                setIsNotifDrawerOpen(true);
                setActiveToast(null);
              }}
              className="bg-stone-900 text-white p-3.5 rounded-2xl shadow-2xl border border-emerald-500/50 flex items-start gap-3 cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 mt-0.5">
                {activeToast.type === 'TRANSACTION' ? (
                  <ShoppingBag className="w-4 h-4" />
                ) : activeToast.type === 'FINE' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-300" />
                ) : activeToast.type === 'WITHDRAWAL' ? (
                  <ArrowDownCircle className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-emerald-300 truncate">
                    {activeToast.title}
                  </h4>
                  <span className="text-[10px] text-stone-400">Baru saja</span>
                </div>
                <p className="text-xs text-stone-200 mt-0.5 line-clamp-2">
                  {activeToast.message}
                </p>
                {activeToast.amount && (
                  <p className="text-[11px] font-mono font-bold text-amber-300 mt-1">
                    {formatRupiah(activeToast.amount)}
                  </p>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveToast(null);
                }}
                className="text-stone-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Double-Back-to-Exit Toast */}
        {exitToastVisible && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl border border-stone-700 whitespace-nowrap animate-in fade-in duration-150">
            Tekan tombol kembali sekali lagi untuk keluar
          </div>
        )}

        {/* Top bar when on NIS+RFID entry screen */}
        {!hasActiveSession && (
          <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-950 text-[11px] font-medium text-emerald-200 border-b border-emerald-900 shadow-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-bold tracking-wide">NUHA PABEDILAN-BABAKAN</span>
            </div>
            <span className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider">
              MY SANTRI
            </span>
          </div>
        )}

        {/* App Header with Pesantren title, Child Switcher, and Notification Bell */}
        {hasActiveSession && (
          <Header
            students={linkedStudents}
            selectedStudent={selectedStudent}
            onSelectStudent={(st) => setSelectedStudent(st)}
            onOpenLinkChild={() => setIsLinkChildOpen(true)}
            onOpenNotifications={() => setIsNotifDrawerOpen(true)}
            unreadNotifsCount={unreadNotifsCount}
            isSupabaseConnected={isSupabaseConnected}
            isDropdownOpen={isHeaderDropdownOpen}
            onDropdownOpenChange={setIsHeaderDropdownOpen}
          />
        )}

        {/* Background Notification Permission Prompt */}
        {hasActiveSession && notifPerm === 'default' && !notifBannerDismissed && (
          <div className="mx-4 mt-3 bg-emerald-900 text-white rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-sm border border-emerald-700/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-xl bg-emerald-800 text-amber-300 shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight">Aktifkan Notifikasi Latar</p>
                <p className="text-[10px] text-emerald-200 leading-snug mt-0.5">
                  Agar transaksi baru masuk ke panel HP saat aplikasi ditutup
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleEnableNotificationsPrompt}
                className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-[11px] px-2.5 py-1.5 rounded-xl transition active:scale-95"
              >
                Aktifkan
              </button>
              <button
                type="button"
                onClick={() => setNotifBannerDismissed(true)}
                className="p-1 text-emerald-300 hover:text-white"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 p-4">
          {!hasActiveSession ? (
            /* Masuk langsung dengan NIS dan Kode Kartu RFID */
            <AuthView
              onAuthSuccess={(user, student) => {
                setCurrentUser(user);
                if (student) {
                  setSelectedStudent(student);
                }
                tabHistoryRef.current = ['dashboard'];
                setCurrentTab('dashboard');
                ensureHistoryGuard();
                loadData();
              }}
            />
          ) : !selectedStudent && currentTab !== 'account' ? (
            <div className="py-16 px-4 text-center space-y-3">
              {isInitialLoading ? (
                <>
                  <Loader2 className="w-8 h-8 text-emerald-700 animate-spin mx-auto" />
                  <p className="text-xs text-stone-500 font-medium">
                    Memuat data santri dari sistem POS...
                  </p>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-stone-600">
                    Data santri belum termuat. Periksa koneksi internet atau hubungkan ulang kartu santri.
                  </p>
                  <button
                    onClick={() => dataService.fetchPosData(true).then(() => loadData())}
                    className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold"
                  >
                    Muat Ulang Data
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {currentTab === 'dashboard' && selectedStudent && (
                <DashboardView
                  student={selectedStudent}
                  card={selectedStudentCard}
                  transactions={transactions}
                  ledger={ledger}
                  fines={fines}
                  spentToday={spentToday}
                  spentThisWeek={spentThisWeek}
                  onNavigateTab={navigateToTab}
                  onSelectTransactionForReceipt={(trx) => setReceiptModalTrx(trx)}
                  onOpenLinkChild={() => setIsLinkChildOpen(true)}
                  onOpenNotifications={() => setIsNotifDrawerOpen(true)}
                />
              )}

              {currentTab === 'transactions' && selectedStudent && (
                <TransactionsView
                  student={selectedStudent}
                  transactions={transactions}
                  onSelectTransaction={(trx) => setReceiptModalTrx(trx)}
                />
              )}

              {currentTab === 'ledger' && selectedStudent && (
                <LedgerView student={selectedStudent} ledger={ledger} />
              )}

              {currentTab === 'fines' && selectedStudent && (
                <FinesView student={selectedStudent} fines={fines} />
              )}

              {currentTab === 'account' && (
                <AccountView
                  currentUser={currentUser}
                  linkedStudents={linkedStudents}
                  onOpenLinkChild={() => setIsLinkChildOpen(true)}
                  onLogout={handleLogoutParent}
                  onUnlinkStudent={handleUnlinkStudent}
                  onRefresh={loadData}
                  onRegisterBackHandler={registerSubBackHandler}
                />
              )}
            </>
          )}
        </main>

        {/* Bottom Navigation Bar */}
        {hasActiveSession && (
          <BottomNav
            currentTab={currentTab}
            onChangeTab={navigateToTab}
            finesCount={fines.filter((f) => f.payment_method === 'BELUM_LUNAS').length}
          />
        )}

        {/* Struk Kasir POS Modal */}
        <ReceiptModal
          transaction={receiptModalTrx}
          onClose={() => setReceiptModalTrx(null)}
        />

        {/* Realtime Notification Drawer */}
        <NotificationDrawer
          isOpen={isNotifDrawerOpen}
          onClose={() => setIsNotifDrawerOpen(false)}
          notifications={notifications}
          selectedStudent={selectedStudent}
          onClearAll={handleClearNotifications}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onMarkRead={handleMarkNotificationRead}
          onRefresh={loadData}
        />

        {/* Hubungkan Anak (Tautkan Santri) Modal */}
        <LinkChildModal
          isOpen={isLinkChildOpen}
          onClose={() => setIsLinkChildOpen(false)}
          onChildLinked={(st) => {
            setSelectedStudent(st);
            loadData();
          }}
        />
      </div>
    </div>
  );
}
