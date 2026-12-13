import { formatMoney } from '@/lib/format';

/**
 * Notificações do navegador (smartphone) para dívidas a receber.
 *
 * O app é mobile-first e roda no navegador; a Web Notification API avisa no
 * celular quando há cobranças em atraso. A permissão é pedida uma vez, nos
 * Ajustes, e o aviso é disparado no dashboard — no máximo uma vez por dia,
 * para não incomodar.
 */

export interface OverdueItem {
  debtorName: string;
  openCents: number;
  dueDate: string;
}

export type NotifyPermission = NotificationPermission | 'unsupported';

const LAST_NOTIFY_KEY = 'gestao:lastOverdueNotification';
export const NOTIFY_TAG = 'dividas-a-receber';

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationPermission(): NotifyPermission {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotifications(): Promise<NotifyPermission> {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** Texto do aviso: uma dívida mostra o devedor e o valor; várias mostram o total. */
export function buildOverdueNotification(items: OverdueItem[]): { title: string; body: string } {
  if (items.length === 0) return { title: '', body: '' };
  const total = items.reduce((s, i) => s + i.openCents, 0);
  if (items.length === 1) {
    const d = items[0];
    return {
      title: 'Dívida a receber',
      body: `${d.debtorName} — ${formatMoney(d.openCents)} (vence ${d.dueDate})`,
    };
  }
  return {
    title: `${items.length} dívidas a receber`,
    body: `Total em atraso: ${formatMoney(total)}. Abra o app de cobrança.`,
  };
}

/** Mostra a notificação (se o usuário já deu permissão). */
export async function notifyOverdue(items: OverdueItem[]): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== 'granted' || items.length === 0) {
    return false;
  }
  const n = buildOverdueNotification(items);
  try {
    new Notification(n.title, {
      body: n.body,
      tag: NOTIFY_TAG,
      renotify: true,
    });
    return true;
  } catch {
    return false;
  }
}

/** Já avisou hoje? Usa localStorage para avisar no máximo 1× por dia. */
export function shouldNotifyToday(today: string, storage?: Storage): boolean {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    return !s || s.getItem(LAST_NOTIFY_KEY) !== today;
  } catch {
    return true;
  }
}

export function markNotifiedToday(today: string, storage?: Storage): void {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    s?.setItem(LAST_NOTIFY_KEY, today);
  } catch {
    /* localStorage indisponível: apenas ignora */
  }
}

/** Avisa uma vez por dia, se houver dívidas em atraso e permissão. */
export async function notifyOverdueOnce(items: OverdueItem[], today: string): Promise<boolean> {
  if (!shouldNotifyToday(today)) return false;
  const sent = await notifyOverdue(items);
  if (sent) markNotifiedToday(today);
  return sent;
}
