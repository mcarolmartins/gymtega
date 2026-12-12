import { fullCrop, type Crop } from './crop.ts';

/** Recorta o quadrado escolhido (ou o do centro), reduz e vira JPEG. */
export function toJpeg(source: ImageBitmap, max = 1440, crop: Crop = fullCrop(source)): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.max(1, Math.round(Math.min(crop.side, max)));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, crop.x, crop.y, crop.side, crop.side, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Não deu para gerar a foto.'))), 'image/jpeg', 0.85),
  );
}

// uma foto de 50 MP aberta ocupa uns 200 MB; assim fica em 50 e ainda sobra detalhe para o zoom
const MAX_OPEN = 4096;

/** Abre o arquivo da foto, reduzindo as gigantes para não pesar na memória do celular. */
export async function openPhoto(file: Blob): Promise<ImageBitmap> {
  const full = await createImageBitmap(file);
  const scale = MAX_OPEN / Math.max(full.width, full.height);
  if (scale >= 1) return full;
  const small = await createImageBitmap(full, {
    resizeWidth: Math.round(full.width * scale),
    resizeHeight: Math.round(full.height * scale),
    resizeQuality: 'high',
  });
  full.close();
  return small;
}

// 3 MP mantém legível até print comprido; o bucket aceita no máximo 2 MB por arquivo
const MAX_PIXELS = 3_000_000;
const MAX_BYTES = 1_900_000;

/** A imagem inteira, sem recorte e na proporção original, só reduzida e em JPEG. */
export async function toWholeJpeg(file: Blob): Promise<Blob> {
  const source = await openPhoto(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (source.width * source.height)));
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff'; // JPEG não tem transparência; sem isto o fundo sairia preto
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close();
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error('Não deu para preparar essa imagem.');
}
