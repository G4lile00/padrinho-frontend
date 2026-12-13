import { describe, it, expect } from 'vitest';
import { chargeOpenCents, CHARGE_STATUS_LABEL, INTEREST_KIND_LABEL } from '@/lib/format';

describe('chargeOpenCents — valor mostrado como "a receber"', () => {
  it('cobra só o que falta numa cobrança normal', () => {
    expect(chargeOpenCents({ totalCents: 35000, paidCents: 10000 })).toBe(25000);
  });

  it('cobrança capitalizada fica com 0, mesmo tendo pagamentos no histórico', () => {
    expect(chargeOpenCents({ totalCents: 0, paidCents: 20000, capitalized: true })).toBe(0);
  });

  it('nunca fica negativa', () => {
    expect(chargeOpenCents({ totalCents: 1000, paidCents: 2000 })).toBe(0);
  });
});

describe('CHARGE_STATUS_LABEL', () => {
  it('tem rótulo em português para CAPITALIZADA', () => {
    expect(CHARGE_STATUS_LABEL.CAPITALIZADA).toBe('Capitalizada');
  });
});

describe('INTEREST_KIND_LABEL', () => {
  it('tem a opção de juros sobre juros após atraso', () => {
    expect(INTEREST_KIND_LABEL.COMPOSTO_APOS_ATRASO).toBe('Juros sobre juros após atraso');
  });
});
