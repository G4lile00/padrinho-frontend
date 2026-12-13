/**
 * Foto do devedor no navegador: reduz a imagem escolhida (câmera ou galeria)
 * para no máximo 640px e comprime em JPEG até caber no limite aceito pela
 * API. O resultado é um data URL "data:image/jpeg;base64,..." — o backend
 * grava isso CRIPTOGRAFADO (photo_enc), nunca em claro.
 */

export const PHOTO_MAX_CHARS = 600_000; // mesmo limite do backend
const MAX_DIM = 640; // px — tamanho suficiente para avatar/ficha

/** Valida um data URL de foto antes de enviar (mesma regra do backend). */
export function validatePhotoDataUrl(d: string | null): boolean {
  if (d === null) return true;
  return d.length <= PHOTO_MAX_CHARS && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d);
}

/** Lê e comprime a imagem escolhida; devolve data URL JPEG pronto para a API. */
export async function fileToPhotoDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Não consegui abrir essa imagem'));
      i.src = url;
    });
    const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > PHOTO_MAX_CHARS && quality > 0.4) {
      quality -= 0.15;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > PHOTO_MAX_CHARS) {
      throw new Error('Imagem grande demais; tente uma menor');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}
