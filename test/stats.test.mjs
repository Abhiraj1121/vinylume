import test from 'node:test';
import assert from 'node:assert/strict';
import { addSecond, countPlays, dayKey, weekOf } from '../src/core/stats.mjs';

test('seconds add up and a play counts only when flagged', () => {
  let s = addSecond({}, 'd', 'a', false);
  s = addSecond(s, 'd', 'a', true);
  assert.deepEqual(s.d, { sec: 2, plays: { a: 1 } });
});
test('old data is not changed in place', () => {
  const old = { d: { sec: 1, plays: { a: 1 } } };
  addSecond(old, 'd', 'a', true);
  assert.deepEqual(old, { d: { sec: 1, plays: { a: 1 } } });
});
test('plays are totalled across days', () => {
  assert.deepEqual(countPlays([{ plays: { a: 1 } }, { plays: { a: 2, b: 1 } }]), { a: 3, b: 1 });
});
test('the week runs Monday to Sunday, including when today is Sunday', () => {
  const sunday = new Date(2027, 0, 3);
  const week = weekOf({ [dayKey(new Date(2026, 11, 28))]: { sec: 9, plays: {} } }, sunday);
  assert.equal(week.length, 7);
  assert.equal(week[0].name, 'Mon');
  assert.equal(week[0].sec, 9);
  assert.equal(week[6].name, 'Sun');
});
