/** Pedaço quadrado da foto, em pixels dela. É o formato em que a foto aparece no feed (.photo no styles.css). */
export type Crop = { x: number; y: number; side: number };
export type Size = { width: number; height: number };

export const MAX_ZOOM = 5;

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** O maior quadrado que cabe na foto, no centro. */
export function fullCrop({ width, height }: Size): Crop {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

export const zoomOf = (crop: Crop, { width, height }: Size) => Math.min(width, height) / crop.side;

/** Arrasta a foto; dx e dy são frações do quadro (1 = um quadro inteiro). Nunca sai da foto. */
export function pan(crop: Crop, dx: number, dy: number, { width, height }: Size): Crop {
  return {
    x: between(crop.x - dx * crop.side, 0, width - crop.side),
    y: between(crop.y - dy * crop.side, 0, height - crop.side),
    side: crop.side,
  };
}

/** Muda o zoom mantendo parado o ponto (ax, ay) do quadro, em frações dele. */
export function zoomTo(crop: Crop, zoom: number, size: Size, ax = 0.5, ay = 0.5): Crop {
  const side = Math.min(size.width, size.height) / between(zoom, 1, MAX_ZOOM);
  return pan({ x: crop.x + ax * (crop.side - side), y: crop.y + ay * (crop.side - side), side }, 0, 0, size);
}
