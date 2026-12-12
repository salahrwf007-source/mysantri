import { registerSW } from 'virtual:pwa-register';

interface PeriodicSyncManagerLike {
  register(tag: string, options?: { minInterval?: number }): Promise<void>;
  getTags?(): Promise<string[]>;
}

interface SyncManagerLike {
  register(tag: string): Promise<void>;
}

interface ExtendedSWRegistration extends ServiceWorkerRegistration {
  periodicSync?: PeriodicSyncManagerLike;
  sync?: SyncManagerLike;
}

let swRegistration: ExtendedSWRegistration | null = null;
let swInitialized = false;

export async function registerBackgroundSyncTasks(
  reg: ExtendedSWRegistration | null
): Promise<boolean> {
  if (!reg) return false;
  let periodicOk = false;

  try {
    if (reg.periodicSync) {
      let granted = true;
      if ('permissions' in navigator && navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({
            name: 'periodic-background-sync' as PermissionName,
          });
          granted = status.state === 'granted';
        } catch {
          // Some browsers support periodicSync without permission query
        }
      }
      if (granted) {
        await reg.periodicSync.register('pos-background-sync', {
          minInterval: 15 * 60 * 1000, // 15 minutes minimum interval allowed by browsers
        });
        periodicOk = true;
      }
    }
  } catch {
    // Periodic Background Sync is optional (supported on installed Android Chrome PWAs)
  }

  try {
    if (reg.sync) {
      await reg.sync.register('pos-sync-once');
    }
  } catch {
    // Background Sync optional fallback
  }

  return periodicOk;
}

export function initServiceWorker(options?: {
  onBgNotifications?: () => void;
  onOpenNotifications?: () => void;
}) {
  if (swInitialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  swInitialized = true;

  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          swRegistration = registration as ExtendedSWRegistration;
          registerBackgroundSyncTasks(swRegistration);
        }
      },
      onRegisterError(error) {
        console.debug('SW register info:', error);
      },
    });

    navigator.serviceWorker.ready
      .then((reg) => {
        swRegistration = reg as ExtendedSWRegistration;
        registerBackgroundSyncTasks(swRegistration);
      })
      .catch(() => undefined);

    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data as { type?: string } | undefined;
      if (!data) return;
      if (data.type === 'BG_NOTIFICATIONS_ADDED') {
        options?.onBgNotifications?.();
      } else if (data.type === 'OPEN_NOTIFICATIONS_DRAWER') {
        options?.onBgNotifications?.();
        options?.onOpenNotifications?.();
      }
    });
  } catch (err) {
    console.debug('Service worker init skipped:', err);
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestOsNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      const reg =
        swRegistration ||
        (('serviceWorker' in navigator
          ? ((await navigator.serviceWorker.ready.catch(() => null)) as ExtendedSWRegistration | null)
          : null));
      if (reg) {
        swRegistration = reg;
        await registerBackgroundSyncTasks(reg);
      }
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function showOsSystemNotification(params: {
  title: string;
  body: string;
  tag?: string;
  notifId?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    const reg =
      swRegistration ||
      ('serviceWorker' in navigator
        ? ((await navigator.serviceWorker.ready.catch(() => null)) as ExtendedSWRegistration | null)
        : null);

    if (reg && 'showNotification' in reg) {
      await reg.showNotification(params.title, {
        body: params.body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: params.tag || `mysantri-${Date.now()}`,
        renotify: true,
        vibrate: [120, 60, 120],
        data: { url: '/', notifId: params.notifId },
      } as NotificationOptions);
      return true;
    }

    // Fallback to Notification constructor when SW not active (e.g. desktop dev)
    new Notification(params.title, {
      body: params.body,
      icon: '/pwa-192x192.png',
      tag: params.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function triggerBackgroundSyncCheck(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg =
      swRegistration ||
      ((await navigator.serviceWorker.ready.catch(() => null)) as ExtendedSWRegistration | null);
    if (!reg) return;
    swRegistration = reg;
    await registerBackgroundSyncTasks(reg);
    reg.active?.postMessage({ type: 'CHECK_POS_NOW' });
  } catch {
    // ignore
  }
}
