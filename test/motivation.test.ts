import assert from 'node:assert/strict';
import test from 'node:test';
import { captions, nextMotivation } from '../src/motivation.ts';
import type { BannerHistory } from '../src/motivation.ts';

test('rotation uses every caption before starting a new cycle', () => {
  let history: BannerHistory = { seen: [] };
  const shown = new Set<string>();
  for (let index = 0; index < captions.length; index++) {
    const next = nextMotivation(['one.webp'], history, () => 0)!;
    assert.ok(!shown.has(next.caption));
    shown.add(next.caption);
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
