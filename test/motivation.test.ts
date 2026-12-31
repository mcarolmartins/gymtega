import assert from 'node:assert/strict';
import test from 'node:test';
import { captions, captionText, nextMotivation } from '../src/motivation.ts';
import type { BannerHistory } from '../src/motivation.ts';

test('every original line has a unique parody title', () => {
  assert.equal(captions.length, 50);
  assert.equal(new Set(captions.map(([line]) => line)).size, 50);
  assert.equal(new Set(captions.map(([, title]) => title)).size, 50);
  assert.ok(captions.every(([line, title]) => line.trim() && title.trim()));
});

test('personalization uses the current nickname and handles missing or long names', () => {
  const caption = captions.find(([, , personalized]) => personalized)!;
  assert.ok(captionText(caption, '  Pessoa   A  ').startsWith('Pessoa A, '));
  assert.ok(captionText(caption, 'Pessoa B').startsWith('Pessoa B, '));
  assert.equal(captionText(caption, '  '), caption[0]);
  assert.equal(captionText(caption), caption[0]);
  assert.ok(captionText(caption, 'Z'.repeat(100)).startsWith('Z'.repeat(21) + '…, '));
  assert.equal(captionText(captions[0], 'Pessoa A'), captions[0][0]);
});

test('rotation uses every caption before starting a new cycle', () => {
  let history: BannerHistory = { seen: [] };
  const shown = new Set<string>();
  for (let index = 0; index < captions.length; index++) {
    const next = nextMotivation(['one.webp'], history, () => 0)!;
    assert.ok(!shown.has(next.caption[0]));
    shown.add(next.caption[0]);
    history = next.history;
  }

  const next = nextMotivation(['one.webp'], history, () => 0.999)!;
  assert.notEqual(next.caption, captions[history.lastCaption!]);
  assert.equal(next.history.seen.length, 1);
});

test('rotation excludes the previous image when another is available', () => {
  const history = { seen: [0], lastCaption: 0, lastImage: 'one.webp' };
  assert.equal(nextMotivation(['one.webp', 'two.webp'], history, () => 0)?.image, 'two.webp');
  assert.equal(nextMotivation(['one.webp'], history, () => 0)?.image, 'one.webp');
  assert.equal(nextMotivation([], history), null);
});
