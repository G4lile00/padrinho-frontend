const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatMoney(cents: number): string {
  return brl.format((cents ?? 0) / 100);
}

export function formatMoneyCompact(cents: number): string {
  return brlCompact.format((cents ?? 0) / 100);
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatDateLong(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function todayISO(): string {
  const now = new Date();
  const tz = now.getTimezoneOffset();
  return new Date(now.getTime() - tz * 60_000).toISOString().slice(0, 10);
}

export const PERIODICITY_LABEL: Record<string, string> = {
  DIARIA: 'por dia',
  SEMANAL: 'por semana',
  QUINZENAL: 'por quinzena',
  MENSAL: 'por mês',
};

/** Palavra solta para montar frases: "a cada mês", "por quinzena"... */
export const PERIOD_WORD: Record<string, string> = {
  DIARIA: 'dia',
  SEMANAL: 'semana',
  QUINZENAL: 'quinzena',
  MENSAL: 'mês',
};

export const INTEREST_KIND_LABEL: Record<string, string> = {
  SIMPLES: 'Juros só sobre o valor emprestado',
  COMPOSTO: 'Juros sobre juros',
  COMPOSTO_APOS_CARENCIA: 'Juros sobre juros depois de um tempo',
  COMPOSTO_APOS_ATRASO: 'Juros sobre juros após atraso',
};

export const REPAYMENT_KIND_LABEL: Record<string, string> = {
  JUROS_FIM: 'Juros a cada cobrança + valor no final',
  TUDO_FIM: 'Tudo junto no final',
  PRICE: 'Parcelas fixas (iguais)',
  SAC: 'Parcelas que diminuem',
};

export const CHARGE_STATUS_LABEL: Record<string, string> = {
  PAGO: 'Pago',
  PARCIAL: 'Parcial',
  ATRASADO: 'Atrasado',
  PENDENTE: 'Pendente',
  CAPITALIZADA: 'Capitalizada',
};

/**
 * Valor que a linha do cronograma mostra como "a receber".
 * Cobranças capitalizadas ficam com 0 (o valor virou capital do empréstimo).
 */
export function chargeOpenCents(c: {
  totalCents: number;
  paidCents: number;
  capitalized?: boolean;
}): number {
  if (c.capitalized) return 0;
  return Math.max(0, c.totalCents - c.paidCents);
}

/** Exibe o telefone salvo no formato atual "(xx) 9 XXXX-XXXX", mesmo que tenha sido gravado de outro jeito. */
export function formatPhone(raw: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  return raw; // formato legado/estranho: mostra como está
}
