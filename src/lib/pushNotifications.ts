import type { MemberFilter } from '../types/finance';

export interface PushStatus {
  supported: boolean;
  needsIosPwa: boolean;
  configured: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  remindIfLogged: boolean;
  budgetAlerts: boolean;
  aiDigest: boolean;
  weatherAlerts: boolean;
  endpoint: string | null;
}

export interface PushPrefs {
  remindIfLogged: boolean;
  budgetAlerts: boolean;
  aiDigest: boolean;
  weatherAlerts: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export function isIosBrowserNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const navStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return !navStandalone && !mediaStandalone;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getPushStatus(token: string | undefined): Promise<PushStatus> {
  const needsIosPwa = isIosBrowserNotStandalone();
  if (!isWebPushSupported()) {
    return {
      supported: false,
      needsIosPwa,
      configured: false,
      permission: 'unsupported',
      subscribed: false,
      remindIfLogged: false,
      budgetAlerts: true,
      aiDigest: true,
      weatherAlerts: true,
      endpoint: null,
    };
  }

  let currentEndpoint: string | null = null;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    currentEndpoint = sub?.endpoint ?? null;
  } catch {
    currentEndpoint = null;
  }

  try {
    const qs = currentEndpoint ? `?endpoint=${encodeURIComponent(currentEndpoint)}` : '';
    const res = await fetch(`/api/push${qs}`, {
      headers: token ? { 'x-family-token': token } : undefined,
      cache: 'no-store',
    });
    const data = (await res.json()) as {
      configured?: boolean;
      subscribed?: boolean;
      remind_if_logged?: boolean;
      budget_alerts?: boolean;
      ai_digest?: boolean;
      weather_alerts?: boolean;
    };
    return {
      supported: true,
      needsIosPwa,
      configured: Boolean(data.configured),
      permission: Notification.permission,
      subscribed: Boolean(currentEndpoint && data.subscribed),
      remindIfLogged: Boolean(data.remind_if_logged),
      budgetAlerts: data.budget_alerts !== false,
      aiDigest: data.ai_digest !== false,
      weatherAlerts: data.weather_alerts !== false,
      endpoint: currentEndpoint,
    };
  } catch {
    return {
      supported: true,
      needsIosPwa,
      configured: false,
      permission: Notification.permission,
      subscribed: false,
      remindIfLogged: false,
      budgetAlerts: true,
      aiDigest: true,
      weatherAlerts: true,
      endpoint: currentEndpoint,
    };
  }
}

export async function subscribeDailyReminder(
  token: string,
  memberId: MemberFilter,
  prefs: PushPrefs
): Promise<{ endpoint: string }> {
  if (!isWebPushSupported()) {
    throw new Error('Trình duyệt không hỗ trợ Push Notification.');
  }

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    throw new Error('Bạn đã chặn quyền thông báo. Hãy bật lại trong Cài đặt trình duyệt/iPhone.');
  }

  const cfgRes = await fetch('/api/push', { cache: 'no-store' });
  const cfg = (await cfgRes.json()) as { configured?: boolean; publicKey?: string | null };
  if (!cfg.configured || !cfg.publicKey) {
    throw new Error('Máy chủ chưa cấu hình VAPID key cho thông báo.');
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
    });
  }

  const subJson = sub.toJSON();
  const saveRes = await fetch('/api/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-family-token': token,
    },
    body: JSON.stringify({
      action: 'subscribe',
      member_id: memberId,
      remind_if_logged: prefs.remindIfLogged,
      budget_alerts: prefs.budgetAlerts,
      ai_digest: prefs.aiDigest,
      weather_alerts: prefs.weatherAlerts,
      subscription: {
        endpoint: sub.endpoint,
        keys: subJson.keys,
      },
    }),
  });

  if (!saveRes.ok) {
    const err = (await saveRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Không lưu được đăng ký thông báo.');
  }

  return { endpoint: sub.endpoint };
}

export async function unsubscribeDailyReminder(token: string): Promise<void> {
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  const endpoint = sub?.endpoint;

  if (sub) {
    await sub.unsubscribe().catch(() => {});
  }

  if (endpoint) {
    await fetch('/api/push', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-family-token': token,
      },
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
  }
}

export async function sendTestReminder(
  token: string,
  endpoint?: string | null,
  action: 'test' | 'test_ai' | 'test_weather' = 'test',
  weatherTarget?: { city?: string; lat?: number; lon?: number; name?: string }
): Promise<void> {
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-family-token': token,
    },
    body: JSON.stringify({
      action,
      endpoint: endpoint || undefined,
      ...(weatherTarget?.lat !== undefined && weatherTarget?.lon !== undefined
        ? { lat: weatherTarget.lat, lon: weatherTarget.lon, name: weatherTarget.name }
        : weatherTarget?.city
          ? { city: weatherTarget.city }
          : {}),
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Gửi thông báo thử thất bại.');
  }
}
