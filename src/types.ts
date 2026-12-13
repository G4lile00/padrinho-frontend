export interface ChargeStatus {
  index: number;
  dueDate: string;
  interestCents: number;
  principalCents: number;
  totalCents: number;
  paidCents: number;
  status: 'PAGO' | 'PARCIAL' | 'ATRASADO' | 'PENDENTE' | 'CAPITALIZADA';
  /** Cobrança transformada em capital: fica no histórico com valor 0. */
  capitalized?: boolean;
  capitalizedAt?: string | null;
  /** Quanto desta cobrança virou capital composto (em centavos). */
  capitalizedCents?: number;
}

export interface DebtorSummary {
  id: number;
  name: string;
  phone: string | null;
  document: string | null;
  note: string | null;
  activeLoans: number;
  outstandingCents: number;
  overdueCents: number;
}

export interface LoanListItem {
  id: number;
  debtorId: number;
  label: string;
  debtorName: string;
  description: string | null;
  principalCents: number;
  ratePercent: number;
  periodicity: string;
  interestKind: string;
  repaymentKind: string;
  installments: number;
  startDate: string;
  status: 'ATIVO' | 'QUITADO' | 'CONGELADO';
  frozenAt?: string | null;
  totalInterestCents: number;
  totalCents: number;
  outstandingCents: number;
  overdueCents: number;
  nextDueDate: string | null;
  paidOff: boolean;
}

export interface LoanResumo {
  principalCents: number;
  periodicity: string;
  interestKind: string;
  repaymentKind: string;
  installments: number;
  gracePeriods: number;
  delayCount?: number | null;
  delayUnit?: string | null;
  startDate: string;
  firstDueDate: string | null;
  lastDueDate: string | null;
  perPeriodInterestCents: number;
  firstChargeCents: number;
  lastChargeCents: number;
  totalInterestCents: number;
  totalCents: number;
}

export interface LoanTotals {
  totalChargedCents: number;
  totalPaidCents: number;
  outstandingCents: number;
  overdueCents: number;
  dueTodayCents: number;
  futureCents: number;
  nextDueDate: string | null;
  paidOff: boolean;
}

export interface PaymentItem {
  id: number;
  paidAt: string;
  amountCents: number;
  note: string | null;
}

export interface LoanDetail {
  id: number;
  debtorId: number;
  label: string;
  debtorName: string;
  description: string | null;
  principalCents: number;
  ratePercent: number;
  periodicity: string;
  interestKind: string;
  repaymentKind: string;
  gracePeriods: number;
  installments: number;
  startDate: string;
  status: 'ATIVO' | 'QUITADO' | 'CONGELADO';
  frozenAt: string | null;
  createdAt: string;
  capitalCompoundCents?: number;
  delayCount?: number | null;
  delayUnit?: string | null;
  resumo: LoanResumo;
  schedule: ChargeStatus[];
  totals: LoanTotals;
  payments: PaymentItem[];
}

export interface DashboardData {
  outstandingCents: number;
  overdueCents: number;
  dueTodayCents: number;
  principalActiveCents: number;
  activeLoans: number;
  receivedTotalCents: number;
  receivedByMonth: { month: string; totalCents: number }[];
  upcoming: {
    loanId: number;
    debtorName: string;
    description: string | null;
    dueDate: string;
    openCents: number;
    status: string;
  }[];
}

export interface CalendarData {
  dates: {
    date: string;
    items: {
      loanId: number;
      debtorName: string;
      description: string | null;
      dueDate: string;
      openCents: number;
      status: string;
    }[];
  }[];
}
