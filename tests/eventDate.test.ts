import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { isUpcoming, startOfLocalDay, toLocalNoon } from '../src/utils/ledger.ts';

// كل التواريخ تُبنى بالتوقيت المحلي، فالاختبار مستقل عن منطقة الجهاز.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min);
const now = local(2026, 5, 15, 14, 30).getTime();

describe('isUpcoming: المقارنة باليوم المحلي', () => {
  test('النهاردة 00:01 قادمة', () => {
    assert.equal(isUpcoming(local(2026, 5, 15, 0, 1).toISOString(), now), true);
  });
  test('النهاردة 23:59 قادمة', () => {
    assert.equal(isUpcoming(local(2026, 5, 15, 23, 59).toISOString(), now), true);
  });
  test('أمس 23:59 سابقة', () => {
    assert.equal(isUpcoming(local(2026, 5, 14, 23, 59).toISOString(), now), false);
  });
  test('بكرة 00:01 قادمة', () => {
    assert.equal(isUpcoming(local(2026, 5, 16, 0, 1).toISOString(), now), true);
  });
  test('تاريخ غير صالح سابقة بلا انفجار', () => {
    assert.equal(isUpcoming('not-a-date', now), false);
    assert.equal(isUpcoming('', now), false);
  });
  test('مناسبة قديمة بلحظة زمنية قبل الآن بساعات لنفس اليوم قادمة', () => {
    assert.equal(isUpcoming(local(2026, 5, 15, 8, 0).toISOString(), now), true);
  });
});

describe('startOfLocalDay و toLocalNoon', () => {
  test('بداية اليوم المحلي', () => {
    assert.equal(
      startOfLocalDay(local(2026, 5, 15, 23, 59).toISOString()),
      local(2026, 5, 15).getTime(),
    );
    assert.ok(Number.isNaN(startOfLocalDay('x')));
  });
  test('toLocalNoon يخزّن 12:00 محلي لليوم المختار', () => {
    const stored = new Date(toLocalNoon(local(2026, 5, 15, 23, 59)));
    assert.equal(stored.getFullYear(), 2026);
    assert.equal(stored.getMonth(), 5);
    assert.equal(stored.getDate(), 15);
    assert.equal(stored.getHours(), 12);
    assert.equal(stored.getMinutes(), 0);
  });
});
