import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inferMealType } from '../src/services/mealTime.ts';

test('按北京时间推断餐次覆盖早餐/午餐/晚餐/加餐与边界', () => {
  const at = (iso) => inferMealType(new Date(iso));
  assert.equal(at('2026-12-21T20:59:00Z'), 'snack');     // 04:59 CST
  assert.equal(at('2026-12-21T21:00:00Z'), 'breakfast'); // 05:00 CST
  assert.equal(at('2026-12-22T01:59:00Z'), 'breakfast'); // 09:59 CST
  assert.equal(at('2026-12-22T02:00:00Z'), 'lunch');     // 10:00 CST
  assert.equal(at('2026-12-22T06:59:00Z'), 'lunch');     // 14:59 CST
  assert.equal(at('2026-12-22T07:00:00Z'), 'dinner');    // 15:00 CST
  assert.equal(at('2026-12-22T12:59:00Z'), 'dinner');    // 20:59 CST
  assert.equal(at('2026-12-22T13:00:00Z'), 'snack');     // 21:00 CST
  assert.equal(at('2026-12-21T16:00:00Z'), 'snack');     // 00:00 CST
});
