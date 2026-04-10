export function supportsPushNotifications(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getPushPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function subscribeToPushNotifications(vapidPublicKey: string): Promise<PushSubscription> {
  if (!supportsPushNotifications()) {
    throw new Error('当前设备不支持网页推送提醒。');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('你还没有允许通知权限。');
  }

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    return existing;
  }

  return await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });
}

export async function unsubscribeFromPushNotifications(): Promise<string | null> {
  if (!supportsPushNotifications()) {
    return null;
  }

  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (!existing) {
    return null;
  }

  const endpoint = existing.endpoint;
  await existing.unsubscribe();
  return endpoint;
}

function urlBase64ToUint8Array(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from(Array.from({ length: rawData.length }, (_, index) => rawData.charCodeAt(index)));
}
