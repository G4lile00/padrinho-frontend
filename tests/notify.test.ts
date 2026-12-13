import { describe, it, expect } from 'vitest';
import { formatMoney } from '@/lib/format';
import {
  buildOverdueNotification,
  markNotifiedToday,
  notificationPermission,
  notifyOverdue,
  shouldNotifyToday,
} from '@/lib/notify';

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('buildOverdueNotification', () => {
  it('uma dívida mostra devedor, valor e vencimento', () => {
    const n = buildOverdueNotification([
      { debtorName: 'Ana', openCents: 15000, dueDate: '2026-12-01' },
    ]);
    expect(n.title).toBe('Dívida a receber');
    expect(n.body).toContain('Ana');
    expect(n.body).toContain(formatMoney(15000));
    expect(n.body).toContain('2026-12-01');
  });

  it('várias dívidas mostram a quantidade e o total', () => {
    const n = buildOverdueNotification([
      { debtorName: 'Ana', openCents: 15000, dueDate: '2026-12-01' },
      { debtorName: 'Bruno', openCents: 25000, dueDate: '2026-12-03' },
    ]);
    expect(n.title).toBe('2 dívidas a receber');
    expect(n.body).toContain(formatMoney(40000));
  });

  it('sem dívidas devolve vazio', () => {
    expect(buildOverdueNotification([])).toEqual({ title: '', body: '' });
  });
});

describe('shouldNotifyToday / markNotifiedToday — no máximo 1 aviso por dia', () => {
  it('marca o dia e não repete', () => {
    const storage = fakeStorage();
    expect(shouldNotifyToday('2026-12-13', storage)).toBe(true);
    markNotifiedToday('2026-12-13', storage);
    expect(shouldNotifyToday('2026-12-13', storage)).toBe(false);
    expect(shouldNotifyToday('2026-12-14', storage)).toBe(true);
  });
});

describe('ambiente sem Web Notifications', () => {
  it('reporta como não suportado e não tenta notificar', async () => {
    expect(notificationPermission()).toBe('unsupported');
    expect(await notifyOverdue([{ debtorName: 'Ana', openCents: 100, dueDate: '2026-12-01' }])).toBe(false);
  });
});
