import { describe, it, expect } from 'vitest';
import { validatePhotoDataUrl, PHOTO_MAX_CHARS } from '../src/lib/photo';

const JPG = 'data:image/jpeg;base64,' + 'A'.repeat(100);

describe('validatePhotoDataUrl — mesma regra do backend para photo_enc', () => {
  it('aceita data URL de imagem válida e null', () => {
    expect(validatePhotoDataUrl(JPG)).toBe(true);
    expect(validatePhotoDataUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(validatePhotoDataUrl('data:image/webp;base64,AAAA')).toBe(true);
    expect(validatePhotoDataUrl(null)).toBe(true);
  });

  it('rejeita tipo inválido e conteúdo que não é base64', () => {
    expect(validatePhotoDataUrl('data:text/html;base64,AAAA')).toBe(false);
    expect(validatePhotoDataUrl('data:image/jpeg,AAAA')).toBe(false); // sem base64,
    expect(validatePhotoDataUrl('data:image/jpeg;base64,###')).toBe(false);
    expect(validatePhotoDataUrl('qualquer coisa')).toBe(false);
  });

  it('rejeita acima do limite de tamanho', () => {
    const grande = 'data:image/jpeg;base64,' + 'A'.repeat(PHOTO_MAX_CHARS + 1);
    expect(validatePhotoDataUrl(grande)).toBe(false);
  });
});
