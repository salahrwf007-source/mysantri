import {
  BG_KEYS,
  BgSeenIds,
  BgSyncConfig,
  appendPendingBgNotifications,
  getBgValue,
  saveBgSeenIds,
  setBgValue,
} from './utils/bgStorage';
import type { RealtimeNotification } from './types/database';

declare global {
  interface Window {
    __WB_MANIFEST?: Array<{ url: string; revision?: string | null } | string>;
  }
}

interface SWNotificationAction {
  action: string;
  title: string;
}

interface SWShowNotificationOptions {
  body?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  renotify?: boolean;
  vibrate?: number[];
  data?: Record<string, unknown>;
  actions?: SWNotificationAction[];
}

interface SWExtendableEvent extends Event {
  waitUntil(f: Promise<unknown>): void;
}

interface SWFetchEvent extends SWExtendableEvent {
  request: Request;
  respondWith(r: Promise<Response> | Response): void;
}

interface SWNotificationEvent extends SWExtendableEvent {
  notification: Notification & { data?: { url?: string; notifId?: string } };
}

interface SWPeriodicSyncEvent extends SWExtendableEvent {
  tag: string;
}

interface SWSyncEvent extends SWExtendableEvent {
  tag: string;
}

interface SWPushEvent extends SWExtendableEvent {
  data?: { json?: () => unknown; text?: () => string };
}

interface SWMessageEvent extends SWExtendableEvent {
  data?: {
    type?: string;
    title?: string;
    options?: SWShowNotificationOptions;
  };
}

interface SWClient {
  url: string;
  focused?: boolean;
  focus(): Promise<SWClient>;
  postMessage(message: unknown): void;
}

interface SWGlobal {
  addEventListener(type: 'install', listener: (event: SWExtendableEvent) => void): void;
  addEventListener(type: 'activate', listener: (event: SWExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: SWFetchEvent) => void): void;
  addEventListener(type: 'periodicsync', listener: (event: SWPeriodicSyncEvent) => void): void;
  addEventListener(type: 'sync', listener: (event: SWSyncEvent) => void): void;
  addEventListener(type: 'push', listener: (event: SWPushEvent) => void): void;
  addEventListener(type: 'message', listener: (event: SWMessageEvent) => void): void;
  addEventListener(type: 'notificationclick', listener: (event: SWNotificationEvent) => void): void;
  skipWaiting(): Promise<void>;
  clients: {
    claim(): Promise<void>;
    matchAll(options?: { type?: string; includeUncontrolled?: boolean }): Promise<SWClient[]>;
    openWindow(url: string): Promise<SWClient | null>;
  };
  registration: ServiceWorkerRegistration & {
    showNotification(title: string, options?: SWShowNotificationOptions): Promise<void>;
  };
  location: Location;
}

const sw = self as unknown as SWGlobal;
const CACHE_NAME = 'mysantri-shell-v2';

// Inject manifest URLs for offline caching
const precacheEntries = (self.__WB_MANIFEST || []).map((entry) =>
  typeof entry === 'string' ? entry : entry.url
);

sw.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (precacheEntries.length > 0) {
        const cache = await caches.open(CACHE_NAME);
        await Promise.allSettled(
          precacheEntries.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        );
      }
      await sw.skipWaiting();
    })()
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
      await sw.clients.claim();
    })()
  );
});

sw.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never cache external POS Supabase REST/Realtime calls
  if (url.origin !== sw.location.origin) {
    return;
  }

  // Network-first for navigation requests so updates arrive quickly, fallback to cache offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          const indexCached = await caches.match('/index.html');
          return indexCached || new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  // Cache-first with network update for static local assets
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.webmanifest')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        });
      })
    );
  }
});

let isBgChecking = false;

async function checkPosUpdatesInBackground(): Promise<void> {
  if (isBgChecking) return;
  isBgChecking = true;

  try {
    const config = await getBgValue<BgSyncConfig>(BG_KEYS.CONFIG);
    if (!config || !config.supabaseUrl || !config.supabaseKey) return;
    if (config.supabaseUrl.includes('odmlezxxeatoodqhaqcx')) return;
    if (!Array.isArray(config.linkedStudentIds) || config.linkedStudentIds.length === 0) {
      return;
    }

    const linkedIds = [...new Set(config.linkedStudentIds.map(String))];
    const idsParam = linkedIds.join(',');
    const seen = (await getBgValue<BgSeenIds>(BG_KEYS.SEEN_IDS)) || {
      trxIds: [],
      ledgerIds: [],
      fineIds: [],
    };
    const seenTrx = new Set(seen.trxIds || []);
    const seenLedger = new Set(seen.ledgerIds || []);
    const seenFines = new Set(seen.fineIds || []);

    const isInitialSeed =
      seenTrx.size === 0 && seenLedger.size === 0 && seenFines.size === 0;

    const headers = {
      apikey: config.supabaseKey,
      Authorization: `Bearer ${config.supabaseKey}`,
      Accept: 'application/json',
    };

    const trxUrl =
      `${config.supabaseUrl}/rest/v1/pos_transactions` +
      `?select=id,uuid,student_id,student_name_snapshot,total_amount,details,created_at` +
      `&student_id=in.(${encodeURIComponent(idsParam)})` +
      (seen.lastTrxAt ? `&created_at=gt.${encodeURIComponent(seen.lastTrxAt)}` : '') +
      `&order=created_at.desc&limit=30`;

    const ledgerUrl =
      `${config.supabaseUrl}/rest/v1/pos_balance_ledger` +
      `?select=id,uuid,student_id,type,amount,balance_before,balance_after,note,created_at` +
      `&student_id=in.(${encodeURIComponent(idsParam)})` +
      (seen.lastLedgerAt ? `&created_at=gt.${encodeURIComponent(seen.lastLedgerAt)}` : '') +
      `&order=created_at.desc&limit=30`;

    const finesUrl =
      `${config.supabaseUrl}/rest/v1/pos_fines` +
      `?select=id,uuid,student_id,fine_amount,details,created_at` +
      `&student_id=in.(${encodeURIComponent(idsParam)})` +
      (seen.lastFineAt ? `&created_at=gt.${encodeURIComponent(seen.lastFineAt)}` : '') +
      `&order=created_at.desc&limit=30`;

    const [trxRes, ledgerRes, finesRes] = await Promise.all([
      fetch(trxUrl, { method: 'GET', cache: 'no-store', headers }).catch(() => null),
      fetch(ledgerUrl, { method: 'GET', cache: 'no-store', headers }).catch(() => null),
      fetch(finesUrl, { method: 'GET', cache: 'no-store', headers }).catch(() => null),
    ]);

    const trxRows =
      trxRes && trxRes.ok
        ? ((await trxRes.json()) as Array<Record<string, unknown>>)
        : [];
    const ledgerRows =
      ledgerRes && ledgerRes.ok
        ? ((await ledgerRes.json()) as Array<Record<string, unknown>>)
        : [];
    const fineRows =
      finesRes && finesRes.ok
        ? ((await finesRes.json()) as Array<Record<string, unknown>>)
        : [];

    const studentNames: Record<string, string> = { ...(config.studentNames || {}) };
    const newNotifs: RealtimeNotification[] = [];
    let seenChanged = false;
    let maxTrxAt = seen.lastTrxAt;
    let maxLedgerAt = seen.lastLedgerAt;
    let maxFineAt = seen.lastFineAt;

    if (Array.isArray(trxRows)) {
      for (const t of trxRows) {
        const id = String(t.uuid || t.id);
        const createdAt = t.created_at
          ? new Date(String(t.created_at)).toISOString()
          : new Date().toISOString();
        if (!maxTrxAt || createdAt > maxTrxAt) maxTrxAt = createdAt;

        if (!seenTrx.has(id)) {
          seenTrx.add(id);
          seenChanged = true;

          const studentId = String(t.student_id || '');
          if (!isInitialSeed && studentId) {
            const studentName =
              studentNames[studentId] ||
              String(t.student_name_snapshot || 'Santri');
            const amount = Number(t.total_amount) || 0;
            const details = Array.isArray(t.details)
              ? (t.details as Array<Record<string, unknown>>)
              : [];
            const itemsDesc =
              details.length > 0
                ? details
                    .map((dt) => String(dt.productNameSnapshot || dt.name || 'Produk'))
                    .slice(0, 2)
                    .join(', ') + (details.length > 2 ? ' dll' : '')
                : 'Jajanan Kantin';

            newNotifs.push({
              id: 'bg-trx-' + id,
              student_id: studentId,
              student_name: studentName,
              type: 'TRANSACTION',
              title: 'Transaksi Kasir Kantin',
              message: `${studentName} bertransaksi di kasir kantin sebesar Rp ${amount.toLocaleString('id-ID')} (${itemsDesc}).`,
              amount,
              created_at: createdAt,
              read: false,
            });
          }
        }
      }
    }

    if (Array.isArray(ledgerRows)) {
      for (const bt of ledgerRows) {
        const id = String(bt.uuid || bt.id);
        const createdAt = bt.created_at
          ? new Date(String(bt.created_at)).toISOString()
          : new Date().toISOString();
        if (!maxLedgerAt || createdAt > maxLedgerAt) maxLedgerAt = createdAt;

        if (!seenLedger.has(id)) {
          seenLedger.add(id);
          seenChanged = true;

          const studentId = String(bt.student_id || '');
          if (!isInitialSeed && studentId) {
            const studentName = studentNames[studentId] || 'Santri';
            const rawType = String(bt.type || '').trim().toUpperCase();
            const note = String(bt.note || '').toLowerCase();
            const amount = Number(bt.amount) || 0;
            const balBefore = Number(bt.balance_before) || 0;
            const balAfter = Number(bt.balance_after) || 0;

            const isFine =
              rawType === 'FINE_PENALTY' ||
              rawType.includes('FINE') ||
              rawType.includes('PENALTY') ||
              note.includes('denda');
            const isWithdrawal =
              rawType === 'WITHDRAWAL' ||
              rawType.includes('WITHDRAW') ||
              rawType === 'TARIK_TUNAI' ||
              (!isFine &&
                rawType !== 'PURCHASE' &&
                rawType !== 'TOP_UP' &&
                rawType !== 'TOPUP' &&
                balAfter < balBefore);
            const isTopUp = rawType === 'TOP_UP' || rawType === 'TOPUP';

            if (isTopUp) {
              newNotifs.push({
                id: 'bg-ldg-' + id,
                student_id: studentId,
                student_name: studentName,
                type: 'TOP_UP',
                title: 'Top-Up Saldo Uang Saku',
                message: `Top-up saldo ${studentName} berhasil sebesar Rp ${amount.toLocaleString('id-ID')}. Saldo saat ini: Rp ${balAfter.toLocaleString('id-ID')}.`,
                amount,
                created_at: createdAt,
                read: false,
              });
            } else if (isWithdrawal) {
              newNotifs.push({
                id: 'bg-ldg-' + id,
                student_id: studentId,
                student_name: studentName,
                type: 'WITHDRAWAL',
                title: 'Tarik Tunai Uang Saku',
                message: `${studentName} melakukan penarikan tunai sebesar Rp ${amount.toLocaleString('id-ID')}. Sisa saldo: Rp ${balAfter.toLocaleString('id-ID')}.`,
                amount,
                created_at: createdAt,
                read: false,
              });
            }
          }
        }
      }
    }

    if (Array.isArray(fineRows)) {
      for (const f of fineRows) {
        const id = String(f.uuid || f.id);
        const createdAt = f.created_at
          ? new Date(String(f.created_at)).toISOString()
          : new Date().toISOString();
        if (!maxFineAt || createdAt > maxFineAt) maxFineAt = createdAt;

        if (!seenFines.has(id)) {
          seenFines.add(id);
          seenChanged = true;

          const studentId = String(f.student_id || '');
          if (!isInitialSeed && studentId) {
            const studentName = studentNames[studentId] || 'Santri';
            const details =
              f.details && typeof f.details === 'object'
                ? (f.details as Record<string, unknown>)
                : {};
            const violation = String(
              details.violationNameSnapshot ||
                details.violationName ||
                'Pelanggaran Kedisiplinan'
            );
            const amount = Number(f.fine_amount) || 0;

            newNotifs.push({
              id: 'bg-fine-' + id,
              student_id: studentId,
              student_name: studentName,
              type: 'FINE',
              title: 'Catatan Kedisiplinan / Denda',
              message: `${studentName} tercatat pelanggaran: ${violation} (Denda Rp ${amount.toLocaleString('id-ID')}).`,
              amount,
              created_at: createdAt,
              read: false,
            });
          }
        }
      }
    }

    if (
      seenChanged ||
      maxTrxAt !== seen.lastTrxAt ||
      maxLedgerAt !== seen.lastLedgerAt ||
      maxFineAt !== seen.lastFineAt
    ) {
      await saveBgSeenIds({
        trxIds: Array.from(seenTrx),
        ledgerIds: Array.from(seenLedger),
        fineIds: Array.from(seenFines),
        lastTrxAt: maxTrxAt,
        lastLedgerAt: maxLedgerAt,
        lastFineAt: maxFineAt,
      });
    }

    await setBgValue(BG_KEYS.LAST_CHECK, new Date().toISOString());

    if (newNotifs.length > 0) {
      await appendPendingBgNotifications(newNotifs);

      for (const notif of newNotifs) {
        await sw.registration
          .showNotification(notif.title, {
            body: notif.message,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: `mysantri-${notif.id}`,
            renotify: true,
            vibrate: [120, 60, 120],
            data: { url: '/', notifId: notif.id },
          })
          .catch(() => undefined);
      }

      const clients = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clients) {
        client.postMessage({ type: 'BG_NOTIFICATIONS_ADDED', count: newNotifs.length });
      }
    }
  } catch {
    // Silent retry on next background wake
  } finally {
    isBgChecking = false;
  }
}

sw.addEventListener('periodicsync', (event) => {
  if (event.tag === 'pos-background-sync') {
    event.waitUntil(checkPosUpdatesInBackground());
  }
});

sw.addEventListener('sync', (event) => {
  if (event.tag === 'pos-sync-once') {
    event.waitUntil(checkPosUpdatesInBackground());
  }
});

sw.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const payload = event.data?.json?.() as
          | { title?: string; body?: string; tag?: string }
          | undefined;
        if (payload && payload.title) {
          await sw.registration.showNotification(payload.title, {
            body: payload.body || 'Ada aktivitas terbaru pada kartu santri.',
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: payload.tag || 'mysantri-push',
            renotify: true,
            vibrate: [120, 60, 120],
            data: { url: '/' },
          });
          return;
        }
      } catch {
        // Fallback to POS check
      }
      await checkPosUpdatesInBackground();
    })()
  );
});

sw.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'CHECK_POS_NOW') {
    event.waitUntil(checkPosUpdatesInBackground());
  } else if (data.type === 'SHOW_NOTIFICATION' && data.title) {
    event.waitUntil(
      sw.registration.showNotification(data.title, {
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        vibrate: [120, 60, 120],
        ...(data.options || {}),
      })
    );
  }
});

sw.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    (async () => {
      const clients = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({ type: 'OPEN_NOTIFICATIONS_DRAWER' });
          return;
        }
      }
      await sw.clients.openWindow(targetUrl);
    })()
  );
});
