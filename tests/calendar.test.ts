import { describe, it, expect } from 'vitest';
import { formatMoney } from '@/lib/format';
import {
  addDays,
  buildDebtsICS,
  googleCalendarUrl,
  groupDebtsByDate,
  nextMonday,
  nextSunday,
  SYNC_SUMMARY,
} from '@/lib/calendar';

const dividas = [
  {
    loanId: 7,
    debtorName: 'Ana Cobrança',
    description: 'empréstimo de giro',
    dueDate: '2026-12-01',
    openCents: 15000,
  },
  {
    loanId: 8,
    debtorName: 'Bruno Dívida',
    description: null,
    dueDate: '2026-12-03',
    openCents: 25000,
  },
];

describe('nextMonday — próxima segunda-feira', () => {
  it('de um domingo vai para a segunda seguinte', () => {
    expect(nextMonday(new Date(2026, 11, 13))).toBe('2026-12-14'); // domingo
  });

  it('de uma segunda vai para a semana seguinte', () => {
    expect(nextMonday(new Date(2026, 11, 14))).toBe('2026-12-21'); // segunda
  });

  it('de uma sexta vai para a segunda da semana que vem', () => {
    expect(nextMonday(new Date(2026, 11, 18))).toBe('2026-12-21'); // sexta
  });
});

describe('nextSunday — próximo domingo', () => {
  it('de um sábado vai para o domingo seguinte', () => {
    expect(nextSunday(new Date(2026, 11, 12))).toBe('2026-12-13'); // sábado
  });

  it('de um domingo vai para o da semana seguinte', () => {
    expect(nextSunday(new Date(2026, 11, 13))).toBe('2026-12-20'); // domingo
  });

  it('de uma segunda vai para o domingo da mesma semana', () => {
    expect(nextSunday(new Date(2026, 11, 14))).toBe('2026-12-20'); // segunda
  });
});

describe('addDays', () => {
  it('soma dias no calendário puro', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
});

describe('buildDebtsICS — eventos de dia inteiro', () => {
  const hoje = '2026-12-12';

  it('vencidas caem na segunda informada e futuras no próprio vencimento', () => {
    const vencida = { ...dividas[0], dueDate: '2026-12-01' };
    const futura = { ...dividas[1], dueDate: '2026-12-20' };

    const ics = buildDebtsICS([vencida, futura], {
      today: hoje,
      fallbackDate: '2026-12-14',
      summary: SYNC_SUMMARY,
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    // vencida → próxima segunda, com lembrete às 09:00 da segunda
    expect(ics).toContain('DTSTART;VALUE=DATE:20261214');
    expect(ics).toContain('DTEND;VALUE=DATE:20261215');
    expect(ics).toContain('TRIGGER;VALUE=DATE-TIME:20261214T090000Z');
    // futura → própria data de vencimento, com lembrete às 09:00 do dia
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
    expect(ics).toContain('DTEND;VALUE=DATE:20261221');
    expect(ics).toContain('TRIGGER;VALUE=DATE-TIME:20261220T090000Z');
    // vencendo hoje conta como futura (não vai para a segunda)
    const hojeMesmo = buildDebtsICS([{ ...dividas[0], dueDate: hoje }], {
      today: hoje,
      fallbackDate: '2026-12-14',
      summary: SYNC_SUMMARY,
    });
    expect(hojeMesmo).toContain('DTSTART;VALUE=DATE:20261212');
    expect(hojeMesmo).not.toContain('DTSTART;VALUE=DATE:20261214');
    expect(ics).toContain('Divida a receber\\, olhe o aplicativo de cobranca');
    expect(ics).toContain('Ana Cobrança');
    expect(ics).toContain('Bruno Dívida');
    expect(ics).toContain(formatMoney(15000).replace(/,/g, '\\,'));
    expect(ics).toContain(formatMoney(25000).replace(/,/g, '\\,'));
  });

  it('escapa ponto e vírgula do iCalendar', () => {
    const ics = buildDebtsICS(
      [{ ...dividas[0], description: 'observação; com vírgula, e ponto' }],
      { today: '2026-12-12', fallbackDate: '2026-12-14', summary: SYNC_SUMMARY }
    );
    expect(ics).toContain('observação\\; com vírgula\\, e ponto');
  });
});

describe('groupDebtsByDate — agrupamento por dia', () => {
  it('agrupa pelo vencimento e ordena cronologicamente', () => {
    const groups = groupDebtsByDate([
      { ...dividas[1], dueDate: '2026-12-20' },
      { ...dividas[0], dueDate: '2026-12-14' },
      { ...dividas[0], loanId: 9, dueDate: '2026-12-14' },
    ]);
    expect(groups.map((g) => g.date)).toEqual(['2026-12-14', '2026-12-20']);
    expect(groups[0].debts).toHaveLength(2);
    expect(groups[1].debts).toHaveLength(1);
  });
});

describe('googleCalendarUrl', () => {
  it('gera um link de evento de dia inteiro com o texto fixo e as dívidas na descrição', () => {
    const url = new URL(
      googleCalendarUrl(dividas, { date: '2026-12-14', summary: SYNC_SUMMARY })
    );
    expect(url.origin).toBe('https://calendar.google.com');
    expect(url.pathname).toBe('/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe(SYNC_SUMMARY);
    expect(url.searchParams.get('dates')).toBe('20261214/20261215');
    expect(url.searchParams.get('details')).toContain('Ana Cobrança');
    expect(url.searchParams.get('details')).toContain('Bruno Dívida');
  });
});
