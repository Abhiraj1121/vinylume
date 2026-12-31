import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/core/lyrics.mjs';

test('timed lines are read and sorted', () => {
  assert.deepEqual(parse('[00:12.50]second\n[00:01]first'), [{ t: 1, words: 'first' }, { t: 12.5, words: 'second' }]);
});
test('a repeated line gets every timestamp', () => {
  assert.deepEqual(parse('[00:05.00][01:05.00]chorus').map((l) => l.t), [5, 65]);
});
test('header tags and Windows line endings are handled', () => {
  assert.deepEqual(parse('[ar:Someone]\r\n[00:02.00]line\r\n'), [{ t: 2, words: 'line' }]);
});
test('plain lyrics have no times', () => {
  assert.deepEqual(parse('one\ntwo'), [{ words: 'one' }, { words: 'two' }]);
});
