const PUSH_PREF_KEY = 'chesseon_push_enabled_v1';

export type PushPermissionState = NotificationPermission | 'unsupported';

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): PushPermissionState {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function loadPushEnabled(): boolean {
  try {
    const raw = localStorage.getItem(PUSH_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function savePushEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PUSH_PREF_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'granted') {
    savePushEnabled(true);
    return 'granted';
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      savePushEnabled(true);
    }
    return perm;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchAppNotification(payload: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  if (!isPushSupported() || !loadPushEnabled()) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, {
          body: payload.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: payload.tag ?? 'chesseon-alert',
        });
        return true;
      }
    }
    new Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      tag: payload.tag ?? 'chesseon-alert',
    });
    return true;
  } catch {
    // Browser/iframe blocked direct Notification construction; caller also shows top bar toast
    return false;
  }
}
