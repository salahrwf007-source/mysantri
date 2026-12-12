import type { RealtimeNotification } from '../types/database';

const DB_NAME = 'mysantri_bg_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

export interface BgSyncConfig {
  supabaseUrl: string;
  supabaseKey: string;
  linkedStudentIds: string[];
  studentNames: Record<string, string>;
}

export interface BgSeenIds {
  trxIds: string[];
  ledgerIds: string[];
  fineIds: string[];
  lastTrxAt?: string;
  lastLedgerAt?: string;
  lastFineAt?: string;
}

export const BG_KEYS = {
  CONFIG: 'config',
  SEEN_IDS: 'seenIds',
  PENDING_NOTIFS: 'pendingNotifs',
  LAST_CHECK: 'lastCheck',
} as const;

function openBgDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB'));
  });
}

export async function getBgValue<T>(key: string): Promise<T | null> {
  try {
    const db = await openBgDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function setBgValue<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openBgDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore IDB errors on restricted private browsers
  }
}

export async function saveBgSyncConfig(config: BgSyncConfig): Promise<void> {
  await setBgValue(BG_KEYS.CONFIG, config);
}

export async function saveBgSeenIds(seen: BgSeenIds): Promise<void> {
  await setBgValue(BG_KEYS.SEEN_IDS, {
    trxIds: seen.trxIds.slice(-500),
    ledgerIds: seen.ledgerIds.slice(-500),
    fineIds: seen.fineIds.slice(-500),
    lastTrxAt: seen.lastTrxAt,
    lastLedgerAt: seen.lastLedgerAt,
    lastFineAt: seen.lastFineAt,
  });
}

export async function appendPendingBgNotifications(
  newNotifs: RealtimeNotification[]
): Promise<void> {
  if (newNotifs.length === 0) return;
  const existing = (await getBgValue<RealtimeNotification[]>(BG_KEYS.PENDING_NOTIFS)) || [];
  const merged = [...newNotifs, ...existing].slice(0, 100);
  await setBgValue(BG_KEYS.PENDING_NOTIFS, merged);
}

export async function consumePendingBgNotifications(): Promise<RealtimeNotification[]> {
  const existing = (await getBgValue<RealtimeNotification[]>(BG_KEYS.PENDING_NOTIFS)) || [];
  if (existing.length > 0) {
    await setBgValue<RealtimeNotification[]>(BG_KEYS.PENDING_NOTIFS, []);
  }
  return existing;
}
