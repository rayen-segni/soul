import type { BrowserPushSubscription } from "@/types/api";

export function supportsBrowserPush(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export async function hasBrowserPushSubscription(): Promise<boolean> {
  if (!supportsBrowserPush()) return false;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return Boolean(await registration?.pushManager.getSubscription());
}

export async function requestBrowserPushPermission(): Promise<boolean> {
  if (!supportsBrowserPush()) {
    throw new Error("Browser notifications are not supported in this browser.");
  }

  return (await Notification.requestPermission()) === "granted";
}

export async function createBrowserPushSubscription(
  publicKey: string,
): Promise<BrowserPushSubscription> {
  if (!supportsBrowserPush() || Notification.permission !== "granted") {
    throw new Error("Browser notification permission has not been granted.");
  }

  const registration = await navigator.serviceWorker.register("/sw.js");
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));
  const serialized = subscription.toJSON();
  const keys = serialized.keys;

  if (!serialized.endpoint || !keys?.p256dh || !keys.auth) {
    throw new Error("The browser returned an incomplete push subscription.");
  }

  return {
    endpoint: serialized.endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
  };
}

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes;
}
