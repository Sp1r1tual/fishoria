import { isIOS } from '@/common/utils/device.util';

/**
 * A browser notification when a fish bites while the game is hidden (the
 * game is silent then, see audio-engine.ts). Local notifications from the
 * page: the bite is simulated in this tab, no push server is involved.
 *
 * iOS freezes a hidden page, so the bite does not happen until the player
 * comes back: there is nothing to notify about.
 */

const SW_URL = '/notification-sw.js';
const BITE_TAG = 'fishoria-bite';
const ICON_URL = '/favicon/android-chrome-192x192.png';
/** One notification per this many ms, however often fish bite. */
const MIN_INTERVAL_MS = 5000;

let lastShownAt = 0;
let pageNotification: Notification | null = null;

export type BiteNotificationSupportType = 'supported' | 'unsupported' | 'ios';

export function getBiteNotificationSupport(): BiteNotificationSupportType {
  if (isIOS) return 'ios';
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return 'supported';
}

export function getNotificationPermission(): NotificationPermission {
  if (getBiteNotificationSupport() !== 'supported') return 'denied';
  return Notification.permission;
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    await navigator.serviceWorker.register(SW_URL);
    return await navigator.serviceWorker.ready;
  } catch (error) {
    console.warn('Notification service worker failed:', error);
    return null;
  }
}

/**
 * Call from the settings toggle (a user gesture): asks for permission and
 * gets the service worker ready. Resolves whether notifications may show.
 */
export async function enableBiteNotifications(): Promise<boolean> {
  if (getBiteNotificationSupport() !== 'supported') return false;

  const permission =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  if (permission !== 'granted') return false;

  await getRegistration();
  return true;
}

async function closeBiteNotifications() {
  if (!lastShownAt) return;
  pageNotification?.close();
  pageNotification = null;
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const shown = await registration?.getNotifications({ tag: BITE_TAG });
  shown?.forEach((notification) => notification.close());
}

/** Shows the bite notification if the page is hidden and it is allowed. */
export async function showBiteNotification(title: string, body: string) {
  if (!document.hidden) return;
  if (getNotificationPermission() !== 'granted') return;

  const now = Date.now();
  if (now - lastShownAt < MIN_INTERVAL_MS) return;
  lastShownAt = now;

  // `renotify`: a new bite alerts again even though it replaces the last one.
  const options = {
    body,
    icon: ICON_URL,
    tag: BITE_TAG,
    renotify: true,
  } as NotificationOptions;

  try {
    const registration = await getRegistration();
    if (registration) {
      await registration.showNotification(title, options);
      return;
    }
    pageNotification?.close();
    pageNotification = new Notification(title, options);
    pageNotification.onclick = () => {
      window.focus();
      pageNotification?.close();
    };
  } catch (error) {
    console.warn('Failed to show bite notification:', error);
  }
}

// Back in the game: the notification has done its job.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) closeBiteNotifications().catch(() => {});
  });
}
