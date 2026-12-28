import test from 'node:test';
import assert from 'node:assert/strict';
import { pickTarget } from '../src/core/throw.mjs';

const targets = [{ id: 'a', x: 400, y: 100 }, { id: 'b', x: 700, y: 100 }];
const still = { x: 0, y: 0 };

test('letting go on a device picks it', () => assert.equal(pickTarget({ x: 690, y: 120 }, still, targets).id, 'b'));
test('letting go far away sends nothing', () => assert.equal(pickTarget({ x: 100, y: 600 }, still, targets), null));
test('a flick towards a device reaches it, even from a distance', () => {
  assert.equal(pickTarget({ x: 400, y: 400 }, { x: 0, y: -2000 }, targets).id, 'a');
  assert.equal(pickTarget({ x: 400, y: 400 }, { x: 0, y: 2000 }, targets), null);
});
