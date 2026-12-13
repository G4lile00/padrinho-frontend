/** Máscaras de digitação para dinheiro, porcentagem, telefone, CPF/CNPJ e números. */

/** Agrupa a parte inteira em blocos de 3 com ponto: 1234567 -> 1.234.567 */
function groupInt(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Máscara de dinheiro em padrão brasileiro: 1234,5 -> 1.234,5 (aceita vírgula decimal). */
export function maskMoney(v: string): string {
  let s = v.replace(/[^\d,]/g, '');
  const ci = s.indexOf(',');
  if (ci >= 0) {
    const int = s.slice(0, ci).replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
    const dec = s.slice(ci + 1).replace(/[^\d]/g, '').slice(0, 2);
    return (int ? groupInt(int) : '0') + ',' + dec;
  }
  const int = s.replace(/^0+(?=\d)/, '');
  return groupInt(int);
}

/** Converte texto mascarado ("1.234,56", "1.234", "12,5") em número. */
export function parseMoney(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Máscara de porcentagem: até 3 dígitos + até 2 decimais, vírgula decimal. */
export function maskPercent(v: string): string {
  const s = v.replace(/[^\d,.]/g, '');
  const sep = s.includes(',') ? ',' : '.';
  const ci = s.indexOf(sep);
  if (ci >= 0) {
    const int = s.slice(0, ci).replace(/[^\d]/g, '').slice(0, 3);
    const dec = s.slice(ci + 1).replace(/[^\d]/g, '').slice(0, 2);
    return int + ',' + dec;
  }
  return s.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);
}

/**
 * Máscara de celular (celular brasileiro com 9º dígito): (11) 9 8765-4321 —
 * ou seja, "(xx) 9 XXXX-XXXX": DDD, espaço, o 9 destacado e blocos 4+4.
 */
export function maskPhone(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length === 3) return `(${d.slice(0, 2)}) ${d.slice(2)}`; // (11) 9
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3)}`; // (11) 9 8765
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7, 11)}`; // (11) 9 8765-4321
}

/** Máscara de CPF (11 dígitos) ou CNPJ (14 dígitos), escolhe pelo tamanho. */
export function maskDoc(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

/** Só dígitos, com limite de tamanho. */
export function maskInt(v: string, maxLen = 3): string {
  return v.replace(/\D/g, '').slice(0, maxLen);
}
