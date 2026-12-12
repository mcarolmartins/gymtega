import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullCrop, MAX_ZOOM, pan, zoomOf, zoomTo } from '../src/crop.ts';

const portrait = { width: 3000, height: 4000 };

test('começa no maior quadrado possível, no centro', () => {
  assert.deepEqual(fullCrop(portrait), { x: 0, y: 500, side: 3000 });
  assert.deepEqual(fullCrop({ width: 1600, height: 900 }), { x: 350, y: 0, side: 900 });
});

test('arrastar move a foto com o dedo e para na borda', () => {
  const start = fullCrop(portrait);
  // puxar para baixo mostra o que está em cima
  assert.deepEqual(pan(start, 0, 0.1, portrait), { x: 0, y: 200, side: 3000 });
  assert.deepEqual(pan(start, 1, 1, portrait), { x: 0, y: 0, side: 3000 });
  assert.deepEqual(pan(start, -1, -1, portrait), { x: 0, y: 1000, side: 3000 });
});

test('zoom mantém o ponto tocado no lugar e respeita os limites', () => {
  const start = fullCrop(portrait);
  assert.deepEqual(zoomTo(start, 2, portrait), { x: 750, y: 1250, side: 1500 });
  const corner = zoomTo(start, 2, portrait, 0, 0);
  assert.deepEqual(corner, { x: 0, y: 500, side: 1500 });
  assert.equal(zoomOf(zoomTo(start, 99, portrait), portrait), MAX_ZOOM);
  // reduzir demais volta ao maior quadrado, sem sair da foto
  assert.deepEqual(zoomTo(pan(corner, 0, -9, portrait), 0.1, portrait), { x: 0, y: 1000, side: 3000 });
});
