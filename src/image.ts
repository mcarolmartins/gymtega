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
