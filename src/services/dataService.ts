import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import {
  Student,
  Card,
  Transaction,
  BalanceLedger,
  Fine,
  ParentUser,
  RealtimeNotification,
  SupabaseConfig,
} from '../types/database';
import { playNotificationSound } from '../utils/sound';
import {
  consumePendingBgNotifications,
  saveBgSeenIds,
  saveBgSyncConfig,
} from '../utils/bgStorage';
import { showOsSystemNotification } from '../utils/swClient';

const STORAGE_KEYS = {
  USER: 'santripay_wali_user',
  STUDENTS: 'santripay_pos_students',
  CARDS: 'santripay_pos_cards',
  TRANSACTIONS: 'santripay_pos_transactions',
  LEDGER: 'santripay_pos_balance_ledger',
  FINES: 'santripay_pos_fines',
  NOTIFICATIONS: 'santripay_notifications',
  SUPABASE_CONFIG: 'santripay_supabase_config',
  SEEN_TRX_IDS: 'santripay_seen_trx_ids',
  SEEN_LEDGER_IDS: 'santripay_seen_ledger_ids',
  SEEN_FINE_IDS: 'santripay_seen_fine_ids',
  SYNC_CURSORS: 'santripay_sync_cursors',
};

interface SyncCursors {
  lastTrxAt?: string;
  lastLedgerAt?: string;
  lastFineAt?: string;
  seededStudentIds: string[];
}

export const DEFAULT_SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://slwprfyeedbobnppordq.supabase.co';
export const DEFAULT_SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Fwnfe7DzGYgGhirzC6H3Aw_x7YJqJKs';

class DataService {
  private supabase: SupabaseClient | null = null;
  private realtimeChannel: RealtimeChannel | null = null;
  private subscribedStudentKey = '';
  private isRealtimeSubscribed = false;
  private fallbackPollTimer: ReturnType<typeof setInterval> | null = null;

  private notificationListeners: ((notification: RealtimeNotification) => void)[] = [];
  private dataChangeListeners: (() => void)[] = [];
  private knownTransactionIds = new Set<string>();
  private knownLedgerIds = new Set<string>();
  private knownFineIds = new Set<string>();
  private syncCursors: SyncCursors = { seededStudentIds: [] };

  private lastFetchAt = 0;
  private inFlightSync: Promise<void> | null = null;

  // In-memory cache for linked POS data
  private cachedPosData: {
    students: Student[];
    cards: Card[];
    transactions: Transaction[];
    ledger: BalanceLedger[];
    fines: Fine[];
  } = {
    students: [],
    cards: [],
    transactions: [],
    ledger: [],
    fines: [],
  };

  constructor() {
    this.initStorage();
    this.initSupabase();
  }

  // 1. Initial Storage Setup & Migration Check
  private initStorage() {
    if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    }

    // Detect if stored config points to an older/deprecated Supabase project and migrate cleanly
    const storedCfgRaw = localStorage.getItem(STORAGE_KEYS.SUPABASE_CONFIG);
    if (storedCfgRaw) {
      try {
        const parsedCfg = JSON.parse(storedCfgRaw) as Partial<SupabaseConfig>;
        if (parsedCfg.url && parsedCfg.url !== DEFAULT_SUPABASE_URL) {
          this.clearPosDataCaches();
          localStorage.removeItem(STORAGE_KEYS.SUPABASE_CONFIG);
          // Also clear old session if it belonged to a different server's student IDs
          localStorage.removeItem(STORAGE_KEYS.USER);
        }
      } catch {
        localStorage.removeItem(STORAGE_KEYS.SUPABASE_CONFIG);
      }
    }

    try {
      const stdRaw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      const crdRaw = localStorage.getItem(STORAGE_KEYS.CARDS);
      const trxRaw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      const ldgRaw = localStorage.getItem(STORAGE_KEYS.LEDGER);
      const fineRaw = localStorage.getItem(STORAGE_KEYS.FINES);

      if (stdRaw) this.cachedPosData.students = JSON.parse(stdRaw);
      if (crdRaw) this.cachedPosData.cards = JSON.parse(crdRaw);
      if (trxRaw) this.cachedPosData.transactions = JSON.parse(trxRaw);
      if (ldgRaw) this.cachedPosData.ledger = JSON.parse(ldgRaw);
      if (fineRaw) this.cachedPosData.fines = JSON.parse(fineRaw);

      const storedTrx = localStorage.getItem(STORAGE_KEYS.SEEN_TRX_IDS);
      if (storedTrx) {
        const parsed = JSON.parse(storedTrx);
        if (Array.isArray(parsed)) this.knownTransactionIds = new Set(parsed);
      }
      const storedLedger = localStorage.getItem(STORAGE_KEYS.SEEN_LEDGER_IDS);
      if (storedLedger) {
        const parsed = JSON.parse(storedLedger);
        if (Array.isArray(parsed)) this.knownLedgerIds = new Set(parsed);
      }
      const storedFines = localStorage.getItem(STORAGE_KEYS.SEEN_FINE_IDS);
      if (storedFines) {
        const parsed = JSON.parse(storedFines);
        if (Array.isArray(parsed)) this.knownFineIds = new Set(parsed);
      }
      const storedCursors = localStorage.getItem(STORAGE_KEYS.SYNC_CURSORS);
      if (storedCursors) {
        const parsed = JSON.parse(storedCursors) as Partial<SyncCursors>;
        this.syncCursors = {
          lastTrxAt: parsed.lastTrxAt,
          lastLedgerAt: parsed.lastLedgerAt,
          lastFineAt: parsed.lastFineAt,
          seededStudentIds: Array.isArray(parsed.seededStudentIds)
            ? parsed.seededStudentIds.map(String)
            : [],
        };
      }
    } catch (e) {
      console.debug('Error loading cached POS data:', e);
    }
  }

  private clearPosDataCaches() {
    localStorage.removeItem(STORAGE_KEYS.STUDENTS);
    localStorage.removeItem(STORAGE_KEYS.CARDS);
    localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
    localStorage.removeItem(STORAGE_KEYS.LEDGER);
    localStorage.removeItem(STORAGE_KEYS.FINES);
    localStorage.removeItem(STORAGE_KEYS.SEEN_TRX_IDS);
    localStorage.removeItem(STORAGE_KEYS.SEEN_LEDGER_IDS);
    localStorage.removeItem(STORAGE_KEYS.SEEN_FINE_IDS);
    localStorage.removeItem(STORAGE_KEYS.SYNC_CURSORS);
    this.knownTransactionIds.clear();
    this.knownLedgerIds.clear();
    this.knownFineIds.clear();
    this.syncCursors = { seededStudentIds: [] };
    this.cachedPosData = {
      students: [],
      cards: [],
      transactions: [],
      ledger: [],
      fines: [],
    };
    this.lastFetchAt = 0;
  }

  // 2. Supabase Initialization
  private initSupabase() {
    const config = this.getSupabaseConfig();
    try {
      this.supabase = createClient(config.url, config.anonKey, {
        auth: { persistSession: false },
      });
      this.syncBgConfigToIndexedDb();
      this.refreshRealtimeSubscriptions();
      // Only fetch delta on startup if a student is already logged in
      const user = this.getCurrentUser();
      if (user && user.linked_student_ids?.length > 0) {
        this.fetchPosData(true);
      }
    } catch (error) {
      console.warn('Gagal menginisialisasi client Supabase:', error);
    }
  }

  private async syncBgConfigToIndexedDb(studentsOverride?: Student[]) {
    const config = this.getSupabaseConfig();
    const user = this.getCurrentUser();
    const studentsList =
      studentsOverride && studentsOverride.length > 0
        ? studentsOverride
        : this.cachedPosData.students;

    const studentNames: Record<string, string> = {};
    for (const s of studentsList) {
      studentNames[String(s.id)] = s.full_name;
    }

    await saveBgSyncConfig({
      supabaseUrl: config.url,
      supabaseKey: config.anonKey,
      linkedStudentIds:
        user && Array.isArray(user.linked_student_ids)
          ? user.linked_student_ids.map(String)
          : [],
      studentNames,
    });
  }

  public async syncPendingBgNotifications(): Promise<number> {
    const pending = await consumePendingBgNotifications();
    if (pending.length === 0) return 0;

    const existing = this.getNotifications();
    const existingIds = new Set(existing.map((n) => n.id));
    const uniqueNew = pending.filter((n) => !existingIds.has(n.id));
    if (uniqueNew.length === 0) return 0;

    const merged = [...uniqueNew, ...existing].slice(0, 100);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(merged));
    this.notifyDataChanged();
    return uniqueNew.length;
  }

  public getSupabaseConfig(): SupabaseConfig {
    const stored = localStorage.getItem(STORAGE_KEYS.SUPABASE_CONFIG);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as SupabaseConfig;
        if (parsed.url === DEFAULT_SUPABASE_URL) {
          return parsed;
        }
      } catch {}
    }
    return {
      url: DEFAULT_SUPABASE_URL,
      anonKey: DEFAULT_SUPABASE_KEY,
      isConnected: true,
    };
  }

  public async setSupabaseConfig(
    url: string,
    anonKey: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const client = createClient(url, anonKey, { auth: { persistSession: false } });
      const { error } = await client.from('pos_students').select('id').limit(1);
      if (error && error.code !== 'PGRST116') {
        return { success: false, message: 'Gagal terhubung: ' + error.message };
      }

      this.unsubscribeRealtime();
      this.supabase = client;

      const newConfig: SupabaseConfig = {
        url,
        anonKey,
        isConnected: true,
        lastSyncedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(newConfig));
      this.syncBgConfigToIndexedDb();
      this.refreshRealtimeSubscriptions();
      await this.fetchPosData(true);
      this.notifyDataChanged();

      return { success: true, message: 'Berhasil terhubung ke Supabase POS Kantin.' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, message: 'Koneksi error: ' + msg };
    }
  }

  // 3. Filtered Per-Student Realtime Subscriptions (Low Egress, Instant Notification)
  private refreshRealtimeSubscriptions() {
    if (!this.supabase) return;

    const user = this.getCurrentUser();
    const linkedIds =
      user && Array.isArray(user.linked_student_ids)
        ? [...new Set(user.linked_student_ids.map(String))].sort()
        : [];
    const nextKey = linkedIds.join(',');

    if (nextKey === this.subscribedStudentKey && this.realtimeChannel) {
      return;
    }

    this.unsubscribeRealtime();
    this.subscribedStudentKey = nextKey;

    if (linkedIds.length === 0) {
      return;
    }

    try {
      let channel = this.supabase.channel(`mysantri_rt_${nextKey}`);

      for (const sid of linkedIds) {
        channel = channel
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'pos_transactions',
              filter: `student_id=eq.${sid}`,
            },
            (payload) => {
              if (payload?.new) {
                this.handleRealtimeTransactionInsert(payload.new as Record<string, unknown>);
              }
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'pos_balance_ledger',
              filter: `student_id=eq.${sid}`,
            },
            (payload) => {
              if (payload?.new) {
                this.handleRealtimeLedgerInsert(payload.new as Record<string, unknown>);
              }
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'pos_fines',
              filter: `student_id=eq.${sid}`,
            },
            (payload) => {
              if (payload?.new) {
                this.handleRealtimeFineInsert(payload.new as Record<string, unknown>);
              }
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'pos_students',
              filter: `id=eq.${sid}`,
            },
            (payload) => {
              if (payload?.new) {
                this.handleRealtimeStudentUpdate(payload.new as Record<string, unknown>);
              }
            }
          );
      }

      this.realtimeChannel = channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this.isRealtimeSubscribed = true;
          this.stopFallbackDeltaPoll();
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          this.isRealtimeSubscribed = false;
          this.startFallbackDeltaPollIfNeeded();
        }
      });
    } catch (err) {
      console.warn('Realtime subscription error:', err);
      this.isRealtimeSubscribed = false;
      this.startFallbackDeltaPollIfNeeded();
    }
  }

  // Only runs a gentle 30s delta query if Realtime WebSocket failed AND tab is visible
  private startFallbackDeltaPollIfNeeded() {
    if (this.fallbackPollTimer || this.isRealtimeSubscribed) return;
    const user = this.getCurrentUser();
    if (!user?.linked_student_ids?.length) return;

    this.fallbackPollTimer = setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        !this.isRealtimeSubscribed
      ) {
        this.fetchPosData(true);
      }
    }, 30000);
  }

  private stopFallbackDeltaPoll() {
    if (this.fallbackPollTimer) {
      clearInterval(this.fallbackPollTimer);
      this.fallbackPollTimer = null;
    }
  }

  private unsubscribeRealtime() {
    this.isRealtimeSubscribed = false;
    this.subscribedStudentKey = '';
    this.stopFallbackDeltaPoll();
    if (this.realtimeChannel && this.supabase) {
      this.supabase.removeChannel(this.realtimeChannel);
      this.realtimeChannel = null;
    }
  }

  // Row Mappers matching relational Supabase POS tables
  private mapStudentRow(s: Record<string, unknown>): Student {
    return {
      id: String(s.id),
      nis: String(s.nis || '').trim(),
      full_name: String(s.full_name || s.fullName || 'Santri'),
      class_room: String(s.class_room || s.classRoom || '-'),
      dorm_room: String(s.dorm_room || s.dormRoom || '-'),
      balance: Number(s.balance) || 0,
      status: (s.status as Student['status']) || 'ACTIVE',
      photo_url: String(s.photo_url || s.photoUrl || '').trim(),
      gender: (s.gender as 'L' | 'P') || 'L',
    };
  }

  private mapCardRow(c: Record<string, unknown>): Card {
    return {
      id: String(c.id),
      card_uid: String(c.card_uid || c.cardUid || '').trim(),
      student_id: String(c.student_id || c.studentId),
      status: (c.status as Card['status']) || 'ACTIVE',
      daily_spending_limit: Number(c.daily_spending_limit || c.dailySpendingLimit) || 25000,
      last_used_at: String(c.updated_at || c.created_at || new Date().toISOString()),
    };
  }

  private mapTransactionRow(t: Record<string, unknown>): Transaction {
    const rawDetails = Array.isArray(t.details) ? (t.details as Array<Record<string, unknown>>) : [];
    return {
      id: String(t.uuid || t.id),
      student_id: String(t.student_id || t.studentId || t.studentIdSnapshot || ''),
      student_name_snapshot: String(t.student_name_snapshot || t.studentNameSnapshot || ''),
      total_amount: Number(t.total_amount || t.totalAmount) || 0,
      invoice_no: String(t.transaction_number || t.transactionNumber || t.invoice_no || 'TRX-' + t.id),
      cashier_name: String(t.cashier_name_snapshot || t.cashierNameSnapshot || t.cashier_name || 'Kasir Kantin'),
      created_at: t.created_at
        ? new Date(String(t.created_at)).toISOString()
        : new Date().toISOString(),
      details: rawDetails.map((dt) => ({
        product_id: String(dt.productId || dt.product_id || dt.id || ''),
        name: String(dt.productNameSnapshot || dt.name || 'Produk Kantin'),
        qty: Number(dt.quantity || dt.qty) || 1,
        unit_price: Number(dt.priceSnapshot || dt.unit_price) || 0,
        subtotal: Number(dt.subtotal) || 0,
      })),
    };
  }

  private mapLedgerRow(bt: Record<string, unknown>): BalanceLedger {
    const rawType = String(bt.type || '').trim().toUpperCase();
    const note = String(bt.note || '');
    const balBefore = Number(bt.balance_before ?? bt.balanceBefore) || 0;
    const balAfter = Number(bt.balance_after ?? bt.balanceAfter) || 0;

    let mutationType: BalanceLedger['type'] = 'TOP_UP';
    if (
      rawType === 'FINE_PENALTY' ||
      rawType.includes('FINE') ||
      rawType.includes('PENALTY') ||
      note.toLowerCase().includes('denda') ||
      note.toLowerCase().includes('potong saldo denda')
    ) {
      mutationType = 'FINE_PENALTY';
    } else if (rawType === 'WITHDRAWAL' || rawType.includes('WITHDRAW') || rawType === 'TARIK_TUNAI') {
      mutationType = 'WITHDRAWAL';
    } else if (rawType === 'PURCHASE' || rawType.includes('BELANJA')) {
      mutationType = 'PURCHASE';
    } else if (rawType === 'TOP_UP' || rawType === 'TOPUP') {
      mutationType = 'TOP_UP';
    } else if (balAfter < balBefore) {
      mutationType = 'WITHDRAWAL';
    }

    return {
      id: String(bt.uuid || bt.id),
      student_id: String(bt.student_id || bt.studentId),
      type: mutationType,
      amount: Number(bt.amount) || 0,
      balance_before: balBefore,
      balance_after: balAfter,
      note:
        note ||
        (mutationType === 'FINE_PENALTY'
          ? 'Potong Saldo Denda'
          : mutationType === 'TOP_UP'
          ? 'Top-Up Saldo'
          : 'Pengurangan Saldo'),
      operator_name: String(bt.user_name || bt.userName || bt.operator_name || 'Admin Kantin'),
      created_at: bt.created_at
        ? new Date(String(bt.created_at)).toISOString()
        : new Date().toISOString(),
    };
  }

  private mapFineRow(f: Record<string, unknown>): Fine {
    const details =
      f.details && typeof f.details === 'object' ? (f.details as Record<string, unknown>) : {};
    const rawMethod = String(f.payment_method || f.paymentMethod || f.method || '')
      .trim()
      .toUpperCase();

    let normalizedMethod: Fine['payment_method'] = 'POTONG_SALDO';
    if (
      rawMethod === 'CASH' ||
      rawMethod === 'TUNAI' ||
      rawMethod === 'BAYAR_TUNAI' ||
      rawMethod === 'BAYAR TUNAI'
    ) {
      normalizedMethod = 'TUNAI';
    } else if (
      rawMethod === 'CARD' ||
      rawMethod === 'POTONG_SALDO' ||
      rawMethod === 'POTONG SALDO' ||
      rawMethod === 'SALDO' ||
      rawMethod === 'RFID' ||
      rawMethod === 'DEBIT'
    ) {
      normalizedMethod = 'POTONG_SALDO';
    } else if (
      rawMethod === 'UNPAID' ||
      rawMethod === 'BELUM_LUNAS' ||
      rawMethod === 'BELUM LUNAS' ||
      rawMethod === 'PENDING' ||
      f.status === 'UNPAID'
    ) {
      normalizedMethod = 'BELUM_LUNAS';
    }

    const balBefore = details.balanceBefore ?? f.balance_before;
    const balAfter = details.balanceAfter ?? f.balance_after;

    return {
      id: String(f.uuid || f.id),
      student_id: String(f.student_id || f.studentId),
      penalty_number: String(f.penalty_number || f.penaltyNumber || 'DND-' + f.id),
      violation_name_snapshot: String(
        details.violationNameSnapshot ||
          details.violationName ||
          f.violation_name_snapshot ||
          f.violation_name ||
          'Pelanggaran Kedisiplinan'
      ),
      fine_amount: Number(f.fine_amount || f.fineAmount) || 0,
      payment_method: normalizedMethod,
      officer_name: String(
        f.officer_name_snapshot || f.officerNameSnapshot || f.officer_name || 'Biro Keamanan / Pengasuhan'
      ),
      category: String(
        details.violationCategorySnapshot || f.category || 'KEDISIPLINAN'
      ),
      description: String(details.description || f.description || ''),
      witness_note: String(details.witnessNote || f.witness_note || ''),
      balance_before: balBefore !== undefined ? Number(balBefore) : undefined,
      balance_after: balAfter !== undefined ? Number(balAfter) : undefined,
      violation_code: String(details.violationCodeSnapshot || f.violation_code || ''),
      created_at: f.created_at
        ? new Date(String(f.created_at)).toISOString()
        : new Date().toISOString(),
    };
  }

  // Direct Realtime Event Handlers (Zero Extra REST Calls)
  private handleRealtimeStudentUpdate(row: Record<string, unknown>) {
    const updated = this.mapStudentRow(row);
    const idx = this.cachedPosData.students.findIndex((s) => String(s.id) === String(updated.id));
    if (idx >= 0) {
      this.cachedPosData.students[idx] = updated;
    } else {
      this.cachedPosData.students.push(updated);
    }
    this.persistPosCache();
    this.notifyDataChanged();
  }

  private handleRealtimeTransactionInsert(row: Record<string, unknown>) {
    const trx = this.mapTransactionRow(row);
    const isNew = !this.knownTransactionIds.has(trx.id);
    this.knownTransactionIds.add(trx.id);

    this.cachedPosData.transactions = this.mergeById(
      [trx],
      this.cachedPosData.transactions
    );
    if (!this.syncCursors.lastTrxAt || trx.created_at > this.syncCursors.lastTrxAt) {
      this.syncCursors.lastTrxAt = trx.created_at;
    }

    if (isNew) {
      const student = this.cachedPosData.students.find(
        (s) => String(s.id) === String(trx.student_id)
      );
      const studentName = student?.full_name || trx.student_name_snapshot || 'Santri';
      const itemsDesc =
        trx.details && trx.details.length > 0
          ? trx.details.map((d) => d.name).slice(0, 2).join(', ') +
            (trx.details.length > 2 ? ' dll' : '')
          : 'Jajanan Kantin';

      this.addNotification({
        student_id: String(trx.student_id),
        student_name: studentName,
        type: 'TRANSACTION',
        title: 'Transaksi Kasir Kantin',
        message: `${studentName} bertransaksi di kasir kantin sebesar Rp ${trx.total_amount.toLocaleString(
          'id-ID'
        )} (${itemsDesc}).`,
        amount: trx.total_amount,
      });
    }

    this.saveSeenIdsAndCursors();
    this.persistPosCache();
    this.notifyDataChanged();
  }

  private handleRealtimeLedgerInsert(row: Record<string, unknown>) {
    const l = this.mapLedgerRow(row);
    const isNew = !this.knownLedgerIds.has(l.id);
    this.knownLedgerIds.add(l.id);

    this.cachedPosData.ledger = this.mergeById([l], this.cachedPosData.ledger);
    if (!this.syncCursors.lastLedgerAt || l.created_at > this.syncCursors.lastLedgerAt) {
      this.syncCursors.lastLedgerAt = l.created_at;
    }

    // Update student balance locally immediately from ledger balance_after
    const sIdx = this.cachedPosData.students.findIndex(
      (s) => String(s.id) === String(l.student_id)
    );
    if (sIdx >= 0 && l.balance_after >= 0) {
      this.cachedPosData.students[sIdx] = {
        ...this.cachedPosData.students[sIdx],
        balance: l.balance_after,
      };
    }

    if (isNew) {
      const studentName =
        (sIdx >= 0 ? this.cachedPosData.students[sIdx].full_name : '') || 'Santri';

      if (l.type === 'TOP_UP') {
        this.addNotification({
          student_id: String(l.student_id),
          student_name: studentName,
          type: 'TOP_UP',
          title: 'Top-Up Saldo Uang Saku',
          message: `Top-up saldo ${studentName} berhasil sebesar Rp ${l.amount.toLocaleString(
            'id-ID'
          )}. Saldo saat ini: Rp ${l.balance_after.toLocaleString('id-ID')}.`,
          amount: l.amount,
        });
      } else if (l.type === 'WITHDRAWAL') {
        this.addNotification({
          student_id: String(l.student_id),
          student_name: studentName,
          type: 'WITHDRAWAL',
          title: 'Tarik Tunai Uang Saku',
          message: `${studentName} melakukan penarikan tunai sebesar Rp ${l.amount.toLocaleString(
            'id-ID'
          )}. Sisa saldo: Rp ${l.balance_after.toLocaleString('id-ID')}.`,
          amount: l.amount,
        });
      }
    }

    this.saveSeenIdsAndCursors();
    this.persistPosCache();
    this.notifyDataChanged();
  }

  private handleRealtimeFineInsert(row: Record<string, unknown>) {
    const f = this.mapFineRow(row);
    const isNew = !this.knownFineIds.has(f.id);
    this.knownFineIds.add(f.id);

    this.cachedPosData.fines = this.mergeById([f], this.cachedPosData.fines);
    if (!this.syncCursors.lastFineAt || f.created_at > this.syncCursors.lastFineAt) {
      this.syncCursors.lastFineAt = f.created_at;
    }

    if (isNew) {
      const student = this.cachedPosData.students.find(
        (s) => String(s.id) === String(f.student_id)
      );
      const studentName = student?.full_name || 'Santri';

      this.addNotification({
        student_id: String(f.student_id),
        student_name: studentName,
        type: 'FINE',
        title: 'Catatan Kedisiplinan / Denda',
        message: `${studentName} tercatat pelanggaran: ${
          f.violation_name_snapshot
        } (Denda Rp ${f.fine_amount.toLocaleString('id-ID')}).`,
        amount: f.fine_amount,
      });
    }

    this.saveSeenIdsAndCursors();
    this.persistPosCache();
    this.notifyDataChanged();
  }

  private mergeById<T extends { id: string; created_at: string }>(
    incoming: T[],
    existing: T[],
    maxItems = 300
  ): T[] {
    const map = new Map<string, T>();
    for (const item of incoming) map.set(String(item.id), item);
    for (const item of existing) {
      const key = String(item.id);
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values())
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, maxItems);
  }

  private maxTimestamp(items: Array<{ created_at: string }>, current?: string): string | undefined {
    let best = current;
    for (const item of items) {
      if (!best || item.created_at > best) {
        best = item.created_at;
      }
    }
    return best;
  }

  // 4. Low-Egress Delta Sync on Relational Tables (Filtered by Linked Student IDs & Timestamp)
  public async fetchPosData(force = false): Promise<void> {
    if (!this.supabase) return;

    const currentUser = this.getCurrentUser();
    const linkedIds =
      currentUser && Array.isArray(currentUser.linked_student_ids)
        ? [...new Set(currentUser.linked_student_ids.map(String))]
        : [];

    // Do zero queries if no student is linked yet
    if (linkedIds.length === 0) {
      return;
    }

    const now = Date.now();
    if (!force && now - this.lastFetchAt < 15000) {
      return;
    }
    if (force && now - this.lastFetchAt < 3000 && this.inFlightSync) {
      return this.inFlightSync;
    }
    if (this.inFlightSync) {
      return this.inFlightSync;
    }

    this.inFlightSync = this.executeDeltaSync(linkedIds).finally(() => {
      this.inFlightSync = null;
    });
    return this.inFlightSync;
  }

  private async executeDeltaSync(linkedIds: string[]): Promise<void> {
    if (!this.supabase) return;
    this.lastFetchAt = Date.now();

    try {
      const queryIds = linkedIds.map((id) => (/^\d+$/.test(id) ? Number(id) : id));
      const seededSet = new Set(this.syncCursors.seededStudentIds);
      const isInitialForAnyStudent = linkedIds.some((id) => !seededSet.has(id));

      // 1. Fetch only linked students & cards (1-3 rows)
      const studentsPromise = this.supabase
        .from('pos_students')
        .select('id,nis,full_name,class_room,dorm_room,balance,status,updated_at')
        .in('id', queryIds);

      const cardsPromise = this.supabase
        .from('pos_cards')
        .select('id,card_uid,student_id,status,daily_spending_limit,updated_at')
        .in('student_id', queryIds);

      // 2. Delta query for transactions (only rows newer than cursor after initial seed)
      let trxQuery = this.supabase
        .from('pos_transactions')
        .select(
          'id,uuid,student_id,student_name_snapshot,total_amount,transaction_number,cashier_name_snapshot,details,created_at'
        )
        .in('student_id', queryIds)
        .order('created_at', { ascending: false });

      if (!isInitialForAnyStudent && this.syncCursors.lastTrxAt) {
        trxQuery = trxQuery.gt('created_at', this.syncCursors.lastTrxAt).limit(50);
      } else {
        trxQuery = trxQuery.limit(100);
      }

      // 3. Delta query for balance ledger
      let ledgerQuery = this.supabase
        .from('pos_balance_ledger')
        .select(
          'id,uuid,student_id,student_name,type,amount,balance_before,balance_after,user_name,note,created_at'
        )
        .in('student_id', queryIds)
        .order('created_at', { ascending: false });

      if (!isInitialForAnyStudent && this.syncCursors.lastLedgerAt) {
        ledgerQuery = ledgerQuery.gt('created_at', this.syncCursors.lastLedgerAt).limit(50);
      } else {
        ledgerQuery = ledgerQuery.limit(100);
      }

      // 4. Delta query for disciplinary fines
      let finesQuery = this.supabase
        .from('pos_fines')
        .select(
          'id,uuid,student_id,penalty_number,fine_amount,payment_method,officer_name_snapshot,status,details,created_at'
        )
        .in('student_id', queryIds)
        .order('created_at', { ascending: false });

      if (!isInitialForAnyStudent && this.syncCursors.lastFineAt) {
        finesQuery = finesQuery.gt('created_at', this.syncCursors.lastFineAt).limit(50);
      } else {
        finesQuery = finesQuery.limit(100);
      }

      const [stdRes, cardRes, trxRes, ledgerRes, finesRes] = await Promise.all([
        studentsPromise,
        cardsPromise,
        trxQuery,
        ledgerQuery,
        finesQuery,
      ]);

      const fetchedStudents = Array.isArray(stdRes.data)
        ? stdRes.data.map((s) => this.mapStudentRow(s as Record<string, unknown>))
        : [];
      const fetchedCards = Array.isArray(cardRes.data)
        ? cardRes.data.map((c) => this.mapCardRow(c as Record<string, unknown>))
        : [];
      const incomingTrx = Array.isArray(trxRes.data)
        ? trxRes.data.map((t) => this.mapTransactionRow(t as Record<string, unknown>))
        : [];
      const incomingLedger = Array.isArray(ledgerRes.data)
        ? ledgerRes.data.map((l) => this.mapLedgerRow(l as Record<string, unknown>))
        : [];
      const incomingFines = Array.isArray(finesRes.data)
        ? finesRes.data.map((f) => this.mapFineRow(f as Record<string, unknown>))
        : [];

      if (fetchedStudents.length > 0) {
        const stdMap = new Map<string, Student>();
        for (const s of fetchedStudents) stdMap.set(String(s.id), s);
        for (const s of this.cachedPosData.students) {
          if (linkedIds.includes(String(s.id)) && !stdMap.has(String(s.id))) {
            stdMap.set(String(s.id), s);
          }
        }
        this.cachedPosData.students = Array.from(stdMap.values());
      }

      if (fetchedCards.length > 0) {
        const cardMap = new Map<string, Card>();
        for (const c of fetchedCards) cardMap.set(String(c.id), c);
        for (const c of this.cachedPosData.cards) {
          if (linkedIds.includes(String(c.student_id)) && !cardMap.has(String(c.id))) {
            cardMap.set(String(c.id), c);
          }
        }
        this.cachedPosData.cards = Array.from(cardMap.values());
      }

      const studentMap = new Map<string, Student>();
      this.cachedPosData.students.forEach((s) => studentMap.set(String(s.id), s));

      if (isInitialForAnyStudent) {
        // Memorize historical IDs without blasting old notifications
        incomingTrx.forEach((t) => this.knownTransactionIds.add(t.id));
        incomingLedger.forEach((l) => this.knownLedgerIds.add(l.id));
        incomingFines.forEach((f) => this.knownFineIds.add(f.id));
        linkedIds.forEach((id) => seededSet.add(id));
        this.syncCursors.seededStudentIds = Array.from(seededSet);
      } else {
        this.processAutoNotifications(studentMap, incomingTrx, incomingLedger, incomingFines);
      }

      if (incomingTrx.length > 0) {
        this.cachedPosData.transactions = this.mergeById(
          incomingTrx,
          this.cachedPosData.transactions
        );
        this.syncCursors.lastTrxAt = this.maxTimestamp(incomingTrx, this.syncCursors.lastTrxAt);
      }
      if (incomingLedger.length > 0) {
        this.cachedPosData.ledger = this.mergeById(incomingLedger, this.cachedPosData.ledger);
        this.syncCursors.lastLedgerAt = this.maxTimestamp(
          incomingLedger,
          this.syncCursors.lastLedgerAt
        );
      }
      if (incomingFines.length > 0) {
        this.cachedPosData.fines = this.mergeById(incomingFines, this.cachedPosData.fines);
        this.syncCursors.lastFineAt = this.maxTimestamp(
          incomingFines,
          this.syncCursors.lastFineAt
        );
      }

      // Ensure initial cursor is set even if a student has 0 historical rows yet
      if (isInitialForAnyStudent) {
        const nowIso = new Date().toISOString();
        if (!this.syncCursors.lastTrxAt) this.syncCursors.lastTrxAt = nowIso;
        if (!this.syncCursors.lastLedgerAt) this.syncCursors.lastLedgerAt = nowIso;
        if (!this.syncCursors.lastFineAt) this.syncCursors.lastFineAt = nowIso;
      }

      this.saveSeenIdsAndCursors();
      this.persistPosCache();
      this.syncBgConfigToIndexedDb(this.cachedPosData.students);
      this.notifyDataChanged();
    } catch (err) {
      console.warn('Error syncing delta from POS database:', err);
    }
  }

  private persistPosCache() {
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.cachedPosData.students));
      localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(this.cachedPosData.cards));
      localStorage.setItem(
        STORAGE_KEYS.TRANSACTIONS,
        JSON.stringify(this.cachedPosData.transactions.slice(0, 300))
      );
      localStorage.setItem(
        STORAGE_KEYS.LEDGER,
        JSON.stringify(this.cachedPosData.ledger.slice(0, 300))
      );
      localStorage.setItem(
        STORAGE_KEYS.FINES,
        JSON.stringify(this.cachedPosData.fines.slice(0, 300))
      );
    } catch {
      // Ignore quota overflow
    }
  }

  private processAutoNotifications(
    studentMap: Map<string, Student>,
    transactions: Transaction[],
    ledger: BalanceLedger[],
    fines: Fine[]
  ) {
    const currentUser = this.getCurrentUser();
    const linkedStudentIds = new Set(
      currentUser && Array.isArray(currentUser.linked_student_ids)
        ? currentUser.linked_student_ids.map(String)
        : []
    );

    // 1. Detect new canteen transactions
    for (const t of transactions) {
      if (!this.knownTransactionIds.has(t.id)) {
        this.knownTransactionIds.add(t.id);

        if (linkedStudentIds.has(String(t.student_id))) {
          const student = studentMap.get(String(t.student_id));
          const studentName = student?.full_name || t.student_name_snapshot || 'Santri';
          const itemsDesc =
            t.details && t.details.length > 0
              ? t.details.map((d) => d.name).slice(0, 2).join(', ') +
                (t.details.length > 2 ? ' dll' : '')
              : 'Jajanan Kantin';

          this.addNotification({
            student_id: String(t.student_id),
            student_name: studentName,
            type: 'TRANSACTION',
            title: 'Transaksi Kasir Kantin',
            message: `${studentName} bertransaksi di kasir kantin sebesar Rp ${t.total_amount.toLocaleString(
              'id-ID'
            )} (${itemsDesc}).`,
            amount: t.total_amount,
          });
        }
      }
    }

    // 2. Detect new balance ledger events (TOP_UP or WITHDRAWAL)
    for (const l of ledger) {
      if (!this.knownLedgerIds.has(l.id)) {
        this.knownLedgerIds.add(l.id);

        if (linkedStudentIds.has(String(l.student_id))) {
          const student = studentMap.get(String(l.student_id));
          const studentName = student?.full_name || 'Santri';

          if (l.type === 'TOP_UP') {
            this.addNotification({
              student_id: String(l.student_id),
              student_name: studentName,
              type: 'TOP_UP',
              title: 'Top-Up Saldo Uang Saku',
              message: `Top-up saldo ${studentName} berhasil sebesar Rp ${l.amount.toLocaleString(
                'id-ID'
              )}. Saldo saat ini: Rp ${l.balance_after.toLocaleString('id-ID')}.`,
              amount: l.amount,
            });
          } else if (l.type === 'WITHDRAWAL') {
            this.addNotification({
              student_id: String(l.student_id),
              student_name: studentName,
              type: 'WITHDRAWAL',
              title: 'Tarik Tunai Uang Saku',
              message: `${studentName} melakukan penarikan tunai sebesar Rp ${l.amount.toLocaleString(
                'id-ID'
              )}. Sisa saldo: Rp ${l.balance_after.toLocaleString('id-ID')}.`,
              amount: l.amount,
            });
          }
        }
      }
    }

    // 3. Detect new disciplinary fines
    for (const f of fines) {
      if (!this.knownFineIds.has(f.id)) {
        this.knownFineIds.add(f.id);

        if (linkedStudentIds.has(String(f.student_id))) {
          const student = studentMap.get(String(f.student_id));
          const studentName = student?.full_name || 'Santri';

          this.addNotification({
            student_id: String(f.student_id),
            student_name: studentName,
            type: 'FINE',
            title: 'Catatan Kedisiplinan / Denda',
            message: `${studentName} tercatat pelanggaran: ${
              f.violation_name_snapshot
            } (Denda Rp ${f.fine_amount.toLocaleString('id-ID')}).`,
            amount: f.fine_amount,
          });
        }
      }
    }
  }

  private saveSeenIdsAndCursors() {
    try {
      const recentTrx = Array.from(this.knownTransactionIds).slice(-500);
      const recentLedger = Array.from(this.knownLedgerIds).slice(-500);
      const recentFines = Array.from(this.knownFineIds).slice(-500);

      localStorage.setItem(STORAGE_KEYS.SEEN_TRX_IDS, JSON.stringify(recentTrx));
      localStorage.setItem(STORAGE_KEYS.SEEN_LEDGER_IDS, JSON.stringify(recentLedger));
      localStorage.setItem(STORAGE_KEYS.SEEN_FINE_IDS, JSON.stringify(recentFines));
      localStorage.setItem(STORAGE_KEYS.SYNC_CURSORS, JSON.stringify(this.syncCursors));

      saveBgSeenIds({
        trxIds: recentTrx,
        ledgerIds: recentLedger,
        fineIds: recentFines,
        lastTrxAt: this.syncCursors.lastTrxAt,
        lastLedgerAt: this.syncCursors.lastLedgerAt,
        lastFineAt: this.syncCursors.lastFineAt,
      });
    } catch (e) {
      console.debug('Error saving seen IDs:', e);
    }
  }

  // 5. Data Querying (Read-Only from Local Cache — Zero Redundant Network Calls)
  public async getStudents(): Promise<Student[]> {
    return this.cachedPosData.students;
  }

  public async getCards(): Promise<Card[]> {
    return this.cachedPosData.cards;
  }

  public async getTransactions(studentId?: string): Promise<Transaction[]> {
    const all = this.cachedPosData.transactions;
    if (studentId) {
      return all.filter((t) => String(t.student_id) === String(studentId));
    }
    return all;
  }

  public async getBalanceLedger(studentId?: string): Promise<BalanceLedger[]> {
    const all = this.cachedPosData.ledger;
    if (studentId) {
      return all.filter((l) => String(l.student_id) === String(studentId));
    }
    return all;
  }

  public async getFines(studentId?: string): Promise<Fine[]> {
    const all = this.cachedPosData.fines;
    if (studentId) {
      return all.filter((f) => String(f.student_id) === String(studentId));
    }
    return all;
  }

  // 6. User Authentication & Child Linking (Strictly Targeted Read-Only Queries)
  public getCurrentUser(): ParentUser | null {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  }

  public setCurrentUser(user: ParentUser | null) {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER);
      this.clearPosDataCaches();
    }
    this.syncBgConfigToIndexedDb();
    this.refreshRealtimeSubscriptions();
    this.notifyDataChanged();
  }

  /**
   * Targeted single-student verification for NIS + RFID Card against POS relational tables.
   * STRICTLY READ-ONLY: Only fetches 1 matching student + their card (~500 bytes total!).
   */
  private async verifyStudentAndCard(
    nis: string,
    rfidCode: string
  ): Promise<{ success: boolean; message: string; student?: Student; card?: Card }> {
    if (!this.supabase) {
      return { success: false, message: 'Koneksi database belum siap.' };
    }

    const trimmedNis = nis.trim();
    const rawRfid = rfidCode.trim();
    const cleanRfid = rawRfid.replace(/[\s:-]/g, '').toUpperCase();

    if (!trimmedNis || !cleanRfid) {
      return { success: false, message: 'Harap masukkan NIS dan Kode Kartu RFID santri.' };
    }

    try {
      // 1. Targeted query for matching NIS (case-insensitive)
      let { data: stdRows, error: stdErr } = await this.supabase
        .from('pos_students')
        .select('id,nis,full_name,class_room,dorm_room,balance,status')
        .ilike('nis', trimmedNis)
        .limit(5);

      if ((!stdRows || stdRows.length === 0) && !stdErr) {
        const retry = await this.supabase
          .from('pos_students')
          .select('id,nis,full_name,class_room,dorm_room,balance,status')
          .eq('nis', trimmedNis)
          .limit(5);
        stdRows = retry.data;
        stdErr = retry.error;
      }

      if (stdErr) {
        return {
          success: false,
          message: 'Gagal memeriksa data ke server POS: ' + stdErr.message,
        };
      }

      if (!stdRows || stdRows.length === 0) {
        return {
          success: false,
          message: `Santri dengan NIS "${trimmedNis}" tidak ditemukan di database POS Pondok. Pastikan santri sudah terdaftar di kasir pondok.`,
        };
      }

      const matchedStudent = this.mapStudentRow(stdRows[0] as Record<string, unknown>);
      const queryStudentId = /^\d+$/.test(matchedStudent.id)
        ? Number(matchedStudent.id)
        : matchedStudent.id;

      // 2. Targeted query for that student's RFID card(s)
      const { data: cardRows, error: cardErr } = await this.supabase
        .from('pos_cards')
        .select('id,card_uid,student_id,status,daily_spending_limit,updated_at')
        .eq('student_id', queryStudentId);

      if (cardErr) {
        return {
          success: false,
          message: 'Gagal memeriksa kartu RFID di server POS: ' + cardErr.message,
        };
      }

      if (!cardRows || cardRows.length === 0) {
        return {
          success: false,
          message: `Kartu RFID untuk santri ${matchedStudent.full_name} belum terdaftar di POS Kantin. Harap hubungi administrasi pondok.`,
        };
      }

      const studentCards = cardRows.map((c) => this.mapCardRow(c as Record<string, unknown>));

      const matchedCard = studentCards.find((studentCard) => {
        const fullUid = String(studentCard.card_uid).replace(/[\s:-]/g, '').toUpperCase();
        if (fullUid === cleanRfid || fullUid.endsWith(cleanRfid) || cleanRfid.endsWith(fullUid)) {
          return true;
        }
        if (/^\d+$/.test(cleanRfid)) {
          try {
            const hex = parseInt(cleanRfid, 10).toString(16).toUpperCase();
            if (fullUid === hex || fullUid.endsWith(hex) || hex.endsWith(fullUid)) {
              return true;
            }
          } catch {}
        }
        if (/^[0-9A-Fa-f]+$/.test(cleanRfid)) {
          try {
            const dec = parseInt(cleanRfid, 16).toString(10);
            if (fullUid === dec || fullUid.endsWith(dec) || dec.endsWith(fullUid)) {
              return true;
            }
          } catch {}
        }
        return false;
      });

      if (!matchedCard) {
        return {
          success: false,
          message: `Kode RFID "${rawRfid}" tidak cocok dengan data kartu santri di POS. Periksa kembali kode kartu fisik anak.`,
        };
      }

      return {
        success: true,
        message: 'Terverifikasi',
        student: matchedStudent,
        card: matchedCard,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, message: 'Gagal terhubung ke server POS: ' + msg };
    }
  }

  /**
   * Direct login using NIS & RFID Card Code without guardian account registration.
   * STRICTLY READ-ONLY against POS database.
   */
  public async loginWithStudentCard(
    nis: string,
    rfidCode: string
  ): Promise<{ success: boolean; message: string; student?: Student; user?: ParentUser }> {
    const verification = await this.verifyStudentAndCard(nis, rfidCode);
    if (!verification.success || !verification.student) {
      return { success: false, message: verification.message };
    }

    const matchedStudent = verification.student;
    this.clearPosDataCaches();

    // Seed verified student & card immediately in cache for instant dashboard render
    this.cachedPosData.students = [matchedStudent];
    if (verification.card) {
      this.cachedPosData.cards = [verification.card];
    }

    const sessionUser: ParentUser = {
      id: `wali-${matchedStudent.id}`,
      username: matchedStudent.nis,
      full_name: `Wali ${matchedStudent.full_name}`,
      phone_number: '-',
      linked_student_ids: [String(matchedStudent.id)],
    };

    this.setCurrentUser(sessionUser);
    // Fetch initial history for this student only (max 100 rows) without blasting notifications
    await this.fetchPosData(true);

    return {
      success: true,
      message: `Berhasil masuk! Menampilkan data ${matchedStudent.full_name}.`,
      student: matchedStudent,
      user: sessionUser,
    };
  }

  /**
   * Link additional child to session by verifying NIS & RFID code against POS database.
   * STRICTLY READ-ONLY: Never inserts, updates, or deletes any row in the POS database!
   */
  public async linkChild(
    nis: string,
    rfidCode: string
  ): Promise<{ success: boolean; message: string; student?: Student }> {
    const currentUser = this.getCurrentUser();
    if (!currentUser) {
      const loginRes = await this.loginWithStudentCard(nis, rfidCode);
      return {
        success: loginRes.success,
        message: loginRes.message,
        student: loginRes.student,
      };
    }

    const verification = await this.verifyStudentAndCard(nis, rfidCode);
    if (!verification.success || !verification.student) {
      return { success: false, message: verification.message };
    }

    const matchedStudent = verification.student;

    if (currentUser.linked_student_ids.map(String).includes(String(matchedStudent.id))) {
      return {
        success: false,
        message: `Santri ${matchedStudent.full_name} sudah terhubung.`,
      };
    }

    currentUser.linked_student_ids.push(String(matchedStudent.id));
    if (!this.cachedPosData.students.some((s) => String(s.id) === String(matchedStudent.id))) {
      this.cachedPosData.students.push(matchedStudent);
    }
    if (
      verification.card &&
      !this.cachedPosData.cards.some((c) => String(c.id) === String(verification.card!.id))
    ) {
      this.cachedPosData.cards.push(verification.card);
    }

    this.setCurrentUser(currentUser);
    await this.fetchPosData(true);

    this.addNotification({
      student_id: matchedStudent.id,
      student_name: matchedStudent.full_name,
      type: 'TOP_UP',
      title: 'Santri Berhasil Ditautkan',
      message: `Profil ${matchedStudent.full_name} (${matchedStudent.class_room}) berhasil dihubungkan dari POS Pondok.`,
    });

    this.notifyDataChanged();

    return {
      success: true,
      message: `Alhamdulillah! Berhasil menautkan ${matchedStudent.full_name}.`,
      student: matchedStudent,
    };
  }

  public unlinkChild(studentId: string): boolean {
    const user = this.getCurrentUser();
    if (!user) return false;

    const sid = String(studentId);
    user.linked_student_ids = user.linked_student_ids.filter((id) => String(id) !== sid);

    this.cachedPosData.students = this.cachedPosData.students.filter((s) => String(s.id) !== sid);
    this.cachedPosData.cards = this.cachedPosData.cards.filter((c) => String(c.student_id) !== sid);
    this.cachedPosData.transactions = this.cachedPosData.transactions.filter(
      (t) => String(t.student_id) !== sid
    );
    this.cachedPosData.ledger = this.cachedPosData.ledger.filter(
      (l) => String(l.student_id) !== sid
    );
    this.cachedPosData.fines = this.cachedPosData.fines.filter(
      (f) => String(f.student_id) !== sid
    );
    this.syncCursors.seededStudentIds = this.syncCursors.seededStudentIds.filter(
      (id) => id !== sid
    );

    if (user.linked_student_ids.length === 0) {
      this.setCurrentUser(null);
    } else {
      this.persistPosCache();
      this.saveSeenIdsAndCursors();
      this.setCurrentUser(user);
    }
    return true;
  }

  // 7. Notification System
  public getNotifications(): RealtimeNotification[] {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    return raw ? JSON.parse(raw) : [];
  }

  public addNotification(params: {
    student_id: string;
    student_name: string;
    type: 'TRANSACTION' | 'TOP_UP' | 'WITHDRAWAL' | 'FINE' | 'LOW_BALANCE';
    title: string;
    message: string;
    amount?: number;
  }) {
    const notif: RealtimeNotification = {
      id: 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      student_id: params.student_id,
      student_name: params.student_name,
      type: params.type,
      title: params.title,
      message: params.message,
      amount: params.amount,
      created_at: new Date().toISOString(),
      read: false,
    };

    const notifs = this.getNotifications();
    notifs.unshift(notif);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs.slice(0, 100)));

    playNotificationSound(params.type);
    this.notificationListeners.forEach((listener) => listener(notif));

    // Surface OS system notification when app is minimized / backgrounded
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      showOsSystemNotification({
        title: notif.title,
        body: notif.message,
        tag: `mysantri-${notif.id}`,
        notifId: notif.id,
      });
    }
  }

  public markNotificationAsRead(id: string): RealtimeNotification[] {
    const notifs = this.getNotifications();
    const updated = notifs.map((n) => (n.id === id ? { ...n, read: true } : n));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
    this.notifyDataChanged();
    return updated;
  }

  public markAllNotificationsAsRead(): RealtimeNotification[] {
    const notifs = this.getNotifications();
    const updated = notifs.map((n) => ({ ...n, read: true }));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
    this.notifyDataChanged();
    return updated;
  }

  public onNotification(callback: (notification: RealtimeNotification) => void) {
    this.notificationListeners.push(callback);
    return () => {
      this.notificationListeners = this.notificationListeners.filter((l) => l !== callback);
    };
  }

  public subscribeNotifications(callback: (notification: RealtimeNotification) => void) {
    return this.onNotification(callback);
  }

  public onDataChange(callback: () => void) {
    this.dataChangeListeners.push(callback);
    return () => {
      this.dataChangeListeners = this.dataChangeListeners.filter((l) => l !== callback);
    };
  }

  public subscribeDataChanges(callback: () => void) {
    return this.onDataChange(callback);
  }

  public clearAllNotifications() {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    this.notifyDataChanged();
  }

  public getCustomStudentPhoto(studentId: string): string | null {
    try {
      const stored = localStorage.getItem('santripay_custom_student_photos');
      if (!stored) return null;
      const map = JSON.parse(stored);
      return map[studentId] || null;
    } catch {
      return null;
    }
  }

  public setCustomStudentPhoto(studentId: string, photoDataUrl: string) {
    try {
      const stored = localStorage.getItem('santripay_custom_student_photos');
      const map = stored ? JSON.parse(stored) : {};
      map[studentId] = photoDataUrl;
      localStorage.setItem('santripay_custom_student_photos', JSON.stringify(map));
      this.notifyDataChanged();
    } catch (e) {
      console.warn('Failed to save student photo:', e);
    }
  }

  public removeCustomStudentPhoto(studentId: string) {
    try {
      const stored = localStorage.getItem('santripay_custom_student_photos');
      if (!stored) return;
      const map = JSON.parse(stored);
      delete map[studentId];
      localStorage.setItem('santripay_custom_student_photos', JSON.stringify(map));
      this.notifyDataChanged();
    } catch {}
  }

  private notifyDataChanged() {
    this.dataChangeListeners.forEach((listener) => listener());
  }

  public resetToDefaultSeed() {
    this.clearPosDataCaches();
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    this.syncBgConfigToIndexedDb([]);
    this.refreshRealtimeSubscriptions();
    this.notifyDataChanged();
  }
}

export const dataService = new DataService();
