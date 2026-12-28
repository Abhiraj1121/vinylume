import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { nextIndex } from '../src/core/queue.mjs';

const { isInside, clamp, shape } = createRequire(import.meta.url)('../island-geometry.cjs');
const area = { x: 0, y: 0, width: 1920, height: 1040 };

test('next song: order, wrap and shuffle', () => {
  assert.equal(nextIndex(0, 3, false), 1);
  assert.equal(nextIndex(2, 3, false), 0);
  assert.equal(nextIndex(0, 0, false), -1);
  for (const r of [0, 0.5, 0.999]) assert.notEqual(nextIndex(1, 3, true, () => r), 1);
});
test('a dragged island stays on screen', () => {
  assert.deepEqual(clamp({ x: -50, y: 5000 }, 440, 220, area), { x: 0, y: 820 });
  assert.deepEqual(clamp({ x: 5000, y: -9 }, 440, 220, area), { x: 1480, y: 0 });
});
test('hover area follows the island size and zoom', () => {
  const b = { x: 100, y: 0, width: 440 };
  assert.ok(isInside({ x: 320, y: shape.open[1] }, b, 1));
  assert.ok(!isInside({ x: 90, y: 20 }, b, 1));
  assert.ok(!isInside({ x: 320, y: 260 }, b, 1));
});
test('the expanded island fits its window', () => {
  assert.ok(shape.open[1] + shape.top <= shape.window[1]);
});
