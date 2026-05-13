// Notificaciones del agente: sonido + badge en favicon/título + Notification API.
// Para push reales con app cerrada se requiere VAPID + service worker (pendiente).

let audioCtx: AudioContext | null = null;
function getCtx() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

/** Pitido corto y discreto tipo "ding". */
export function playDing() {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch {
    /* ignore */
  }
}

const BASE_TITLE = typeof document !== "undefined" ? document.title : "";
let badgeCount = 0;

export function setBadge(n: number) {
  badgeCount = Math.max(0, n);
  if (typeof document === "undefined") return;
  document.title = badgeCount > 0 ? `(${badgeCount}) Soporte · Libra` : BASE_TITLE || "Soporte · Libra";
  // App badge API (Chrome/Edge/PWA en Android).
  try {
    const nav = navigator as any;
    if (badgeCount > 0) nav.setAppBadge?.(badgeCount);
    else nav.clearAppBadge?.();
  } catch {
    /* ignore */
  }
}

export function bumpBadge() {
  setBadge(badgeCount + 1);
}

export function clearBadge() {
  setBadge(0);
}

export async function ensureNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) return "denied";
  if (Notification.permission === "default") {
    try {
      return await Notification.requestPermission();
    } catch {
      return "denied";
    }
  }
  return Notification.permission;
}

export function notifyAgent(title: string, body: string, tag = "support") {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  // No mostrar si la pestaña está activa.
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    new Notification(title, {
      body,
      tag,
      icon: "/favicon.ico",
      badge: "/favicon.ico",
    });
  } catch {
    /* ignore */
  }
}
