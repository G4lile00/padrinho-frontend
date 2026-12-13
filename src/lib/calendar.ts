import { formatMoney } from '@/lib/format';

/**
 * Sincronização da agenda com calendários externos (Google/Apple).
 *
 * O texto do evento é fixo, pedido pelo usuário:
 *   "Divida a receber, olhe o aplicativo de cobranca"
 *
 * Os eventos são de dia inteiro: dívidas vencidas caem na próxima
 * segunda-feira e as futuras no próprio vencimento, cada uma com um lembrete
 * (VALARM) às 09:00 da data do evento. Assim o cobrador vê no calendário do
 * celular o que cobrar e quando.
 */

export interface CalendarDebt {
  loanId: number;
  debtorName: string;
  description: string | null;
  dueDate: string;
  openCents: number;
}

export const SYNC_SUMMARY = 'Divida a receber, olhe o aplicativo de cobranca';

/** Formata uma Date local como YYYY-MM-DD. */
function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Próxima segunda-feira (estritamente depois de `from`), no fuso local. */
export function nextMonday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const weekday = d.getDay(); // 0 = domingo … 1 = segunda … 6 = sábado
  const add = ((1 - weekday + 7) % 7) || 7;
  d.setDate(d.getDate() + add);
  return toYMD(d);
}

/** Próximo domingo (estritamente depois de `from`), no fuso local. */
export function nextSunday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const weekday = d.getDay(); // 0 = domingo … 6 = sábado
  const add = ((0 - weekday + 7) % 7) || 7;
  d.setDate(d.getDate() + add);
  return toYMD(d);
}

/** Soma N dias a uma data YYYY-MM-DD (sem fuso, puro calendário). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** Data YYYY-MM-DD → YYYYMMDD (formato DATE do iCalendar). */
function icsDate(date: string): string {
  return date.replace(/-/g, '');
}

/** Escapa um texto para o iCalendar (RFC 5545). */
function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Data/hora UTC no formato DTSTAMP do iCalendar. */
function icsStamp(date: Date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Data do evento no calendário: vencidas vão para a segunda; futuras ficam no vencimento. */
function eventDate(debt: CalendarDebt, today: string, fallbackDate: string): string {
  return debt.dueDate < today ? fallbackDate : debt.dueDate;
}

/**
 * Monta um arquivo .ics com UM evento de dia inteiro por dívida: vencidas na
 * data `fallbackDate` (próxima segunda) e futuras no próprio vencimento, cada
 * uma com lembrete às 09:00 da data do evento.
 */
export function buildDebtsICS(
  debts: CalendarDebt[],
  opts: { today: string; fallbackDate: string; summary: string }
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gestao de Emprestimos//Agenda de Cobranca//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  const stamp = icsStamp();

  for (const debt of debts) {
    const ev = eventDate(debt, opts.today, opts.fallbackDate);
    const end = addDays(ev, 1);
    const detalhe = [
      `${opts.summary}.`,
      `Devedor: ${debt.debtorName}`,
      `Valor em aberto: ${formatMoney(debt.openCents)}`,
      `Vencimento: ${debt.dueDate}`,
      debt.description ? `Observação: ${debt.description}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    lines.push(
      'BEGIN:VEVENT',
      `UID:emprestimo-${debt.loanId}-${debt.dueDate}@gestao`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(ev)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${icsEscape(opts.summary)}`,
      `DESCRIPTION:${icsEscape(detalhe)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape(opts.summary)}`,
      `TRIGGER;VALUE=DATE-TIME:${icsDate(ev)}T090000Z`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/**
 * Agrupa dívidas pela data de vencimento, em ordem cronológica — base para
 * criar um evento do Google Agenda por dia.
 */
export function groupDebtsByDate(
  debts: CalendarDebt[]
): Array<{ date: string; debts: CalendarDebt[] }> {
  const byDate = new Map<string, CalendarDebt[]>();
  for (const debt of debts) {
    const list = byDate.get(debt.dueDate);
    if (list) list.push(debt);
    else byDate.set(debt.dueDate, [debt]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, ds]) => ({ date, debts: ds }));
}

/**
 * Link do Google Agenda: um evento de dia inteiro na data escolhida, com o
 * texto fixo e a lista completa das dívidas do período na descrição.
 */
export function googleCalendarUrl(
  debts: CalendarDebt[],
  opts: { date: string; summary: string }
): string {
  const details = debts
    .map(
      (d) =>
        `${d.debtorName}: ${formatMoney(d.openCents)} (vencimento ${d.dueDate})`
    )
    .join('\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: opts.summary,
    dates: `${icsDate(opts.date)}/${icsDate(addDays(opts.date, 1))}`,
    details,
    ctz: 'America/Sao_Paulo',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Dispara o download de um .ics (Apple Calendar / Outlook). */
export function downloadICS(ics: string, filename = 'dividas-a-receber.ics'): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
