import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, loadSettings } from '../src/core/settings.mjs';

test('first launch gives the defaults', () => assert.deepEqual(loadSettings(null), defaults));
test('damaged data gives the defaults', () => assert.deepEqual(loadSettings('{oops'), defaults));
test('settings saved by an older version keep their values and gain new ones', () => {
  const s = loadSettings('{"theme":"light"}');
  assert.equal(s.theme, 'light');
  assert.equal(s.islandPos, defaults.islandPos);
});
