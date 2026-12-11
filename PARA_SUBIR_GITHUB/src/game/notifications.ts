export type BrowserNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface DailyPushStatus {
  supported: boolean;
  isIos: boolean;
  isStandalone: boolean;
  needsIosInstall: boolean;
  backendConfigured: boolean;
  subscribed: boolean;
  permission: BrowserNotifPermission;
  scheduleLabel: string;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOSUa = /iPad|iPhone|iPod/.test(ua);
  const iPadOs =
    navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSUa || iPadOs;
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return matchStandalone || iosStandalone;
}

export function getBrowserNotificationPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || 'denied';
  }
}

export function sendBrowserHungerNotification(
  title: string,
  body: string,
  iconDataUrl?: string
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    const notif = new Notification(title, {
      body,
      icon: iconDataUrl || '/icons/icon-192.png',
      tag: 'entrenagochy-hunger-alert',
      silent: false,
    });
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_TITLE = 'Entrenagochy — Mascota Virtual de Entrenamiento';

export function syncDocumentTitleAlert(hunger: number, isPlaying: boolean): void {
  if (typeof document === 'undefined') return;
  if (!isPlaying) {
    document.title = DEFAULT_TITLE;
    return;
  }
  if (hunger <= 0) {
    document.title = '(Sin energía) Entrenagochy';
  } else if (hunger < 25) {
    document.title = '¡ENERGÍA CRÍTICA! · Entrenagochy';
  } else if (hunger < 45) {
    document.title = '¡Baja energía! · Entrenagochy';
  } else {
    document.title = DEFAULT_TITLE;
  }
}

// ---------------------------------------------------------------------------
// PWA Service Worker + Web Push (Recordatorios diarios 10:00 y 22:00)
// ---------------------------------------------------------------------------

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerPwaServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

interface PushConfigApiResponse {
  configured: boolean;
  publicKey: string | null;
  scheduleHours?: string[];
  timezone?: string;
}

async function fetchPushConfig(): Promise<PushConfigApiResponse> {
  try {
    const res = await fetch('/.netlify/functions/push-config', {
      cache: 'no-store',
    });
    if (!res.ok) {
      return { configured: false, publicKey: null };
    }
    return (await res.json()) as PushConfigApiResponse;
  } catch {
    return { configured: false, publicKey: null };
  }
}

export async function getDailyPushStatus(): Promise<DailyPushStatus> {
  const isIos = isIosDevice();
  const isStandalone = isRunningStandalone();
  const needsIosInstall = isIos && !isStandalone;
  const swSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window;
  const permission = getBrowserNotificationPermission();
  const cfg = await fetchPushConfig();

  let subscribed = false;
  if (swSupported) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration('/')) ??
        (await registerPwaServiceWorker());
      if (reg) {
        const sub = await reg.pushManager.getSubscription();
        subscribed = Boolean(sub);
      }
    } catch {
      subscribed = false;
    }
  }

  return {
    supported: swSupported && 'Notification' in window,
    isIos,
    isStandalone,
    needsIosInstall,
    backendConfigured: Boolean(cfg.configured && cfg.publicKey),
    subscribed,
    permission,
    scheduleLabel: '1 vez al día (22 h tras tu última visita)',
  };
}

export async function subscribeToDailyPushReminders(): Promise<{
  ok: boolean;
  error?: string;
  permission?: BrowserNotifPermission;
}> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      ok: false,
      error: isIosDevice() && !isRunningStandalone()
        ? 'En iPhone primero añade la web a la pantalla de inicio (Compartir → Añadir a pantalla de inicio).'
        : 'Este navegador no soporta notificaciones Push.',
    };
  }

  const perm = await requestBrowserNotificationPermission();
  if (perm !== 'granted') {
    return {
      ok: false,
      permission: perm,
      error: 'Necesitas permitir las notificaciones en el aviso del navegador.',
    };
  }

  const cfg = await fetchPushConfig();
  if (!cfg.configured || !cfg.publicKey) {
    return {
      ok: false,
      permission: perm,
      error: 'Falta configurar las claves VAPID en Cloudflare (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).',
    };
  }

  const reg =
    (await navigator.serviceWorker.getRegistration('/')) ??
    (await registerPwaServiceWorker());
  if (!reg) {
    return { ok: false, permission: perm, error: 'No se pudo registrar el Service Worker.' };
  }

  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
    });
  }

  const res = await fetch('/.netlify/functions/push-subscribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      subscription: sub.toJSON(),
      lastActiveAt: Date.now(),
      userAgent: navigator.userAgent,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return {
      ok: false,
      permission: perm,
      error: detail || 'Error guardando la suscripción en el servidor.',
    };
  }

  return { ok: true, permission: perm };
}

export async function unsubscribeFromDailyPushReminders(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return true;
    await fetch('/.netlify/functions/push-unsubscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe();
    return true;
  } catch {
    return false;
  }
}

let lastHeartbeatSentAt = 0;

export async function pingPushHeartbeat(force = false): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  const now = Date.now();
  if (!force && now - lastHeartbeatSentAt < 2 * 60 * 1000) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    lastHeartbeatSentAt = now;
    const payload = JSON.stringify({
      endpoint: sub.endpoint,
      lastActiveAt: now,
    });
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/.netlify/functions/push-heartbeat', blob);
    } else {
      await fetch('/.netlify/functions/push-heartbeat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // Ignore network/offline errors
  }
}

export async function sendTestDailyPush(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { ok: false, error: 'Sin soporte Service Worker' };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) {
      return { ok: false, error: 'Primero activa los avisos diarios en este dispositivo.' };
    }
    const res = await fetch('/.netlify/functions/push-test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });
    if (!res.ok) {
      return { ok: false, error: 'No se pudo enviar la notificación Push de prueba.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Error de red enviando la prueba Push.' };
  }
}
