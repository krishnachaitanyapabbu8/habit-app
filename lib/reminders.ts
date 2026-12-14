const KEY = "habit-reminder";

export interface ReminderPrefs { on: boolean; time: string; lastSent: string }

export function loadPrefs(): ReminderPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { on: false, time: "20:00", lastSent: "", ...JSON.parse(raw) };
  } catch { /* storage blocked */ }
  return { on: false, time: "20:00", lastSent: "" };
}

export function savePrefs(p: ReminderPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
}

export const canNotify = (): boolean => typeof window !== "undefined" && "Notification" in window;

/** Asks the browser for permission. Resolves true only when granted. */
export async function enableNotifications(): Promise<boolean> {
  if (!canNotify()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

export async function notify(title: string, body: string): Promise<void> {
  if (!canNotify() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, { body, icon: "/pwa-icon/192", tag: "habit-reminder" }); return; }
  } catch { /* fall through */ }
  new Notification(title, { body, icon: "/pwa-icon/192" });
}
