import { describe, it, expect } from 'vitest';
import { maskPhone } from '../src/lib/masks';
import { formatPhone } from '../src/lib/format';

describe('maskPhone — formato (xx) 9 XXXX-XXXX', () => {
  it('formata progressivamente durante a digitação', () => {
    expect(maskPhone('')).toBe('');
    expect(maskPhone('1')).toBe('(1');
    expect(maskPhone('11')).toBe('(11');
    expect(maskPhone('119')).toBe('(11) 9');
    expect(maskPhone('1198')).toBe('(11) 9 8');
    expect(maskPhone('119876')).toBe('(11) 9 876');
    expect(maskPhone('1198765')).toBe('(11) 9 8765');
    expect(maskPhone('11987654')).toBe('(11) 9 8765-4');
    expect(maskPhone('119876543')).toBe('(11) 9 8765-43');
    expect(maskPhone('1198765432')).toBe('(11) 9 8765-432');
    expect(maskPhone('11987654321')).toBe('(11) 9 8765-4321');
  });

  it('ignora caracteres não numéricos e limita em 11 dígitos', () => {
    expect(maskPhone('(11) 9 8765-4321')).toBe('(11) 9 8765-4321');
    expect(maskPhone('11 9 8765 4321 9999')).toBe('(11) 9 8765-4321');
    expect(maskPhone('abc11987654321')).toBe('(11) 9 8765-4321');
  });
});

describe('formatPhone — exibição de telefones já salvos', () => {
  it('normaliza 11 dígitos para (xx) 9 XXXX-XXXX', () => {
    expect(formatPhone('11987654321')).toBe('(11) 9 8765-4321');
    expect(formatPhone('(11) 98765-4321')).toBe('(11) 9 8765-4321'); // gravado no formato antigo
  });

  it('devolve vazio para null e mantém formato legado desconhecido', () => {
    expect(formatPhone(null)).toBe('');
    expect(formatPhone('')).toBe('');
    expect(formatPhone('1198765432')).toBe('1198765432'); // 10 dígitos: mostra como está
  });
});
