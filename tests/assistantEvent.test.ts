import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import type { Transaction } from '../src/types/index.ts';
import { eventDateToLocalNoon, eventSpendBreakdown, sumSharedByEvent } from '../src/utils/ledger.ts';

function tx(over: Partial<Transaction>): Transaction {
  return {
    id: 't',
    user_id: null,
    contact_id: 'c1',
    event_id: 'e1',
    direction: 'OUT',
    amount: 100,
    currency: 'EGP',
    occurred_at: '2026-01-01T00:00:00.000Z',
    note: null,
    receipt_url: null,
    is_archived: false,
    archived_at: null,
    split_group_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    ...over,
  };
}

function assertLocalNoon(iso: string): Date {
  const d = new Date(iso);
  assert.ok(!Number.isNaN(d.getTime()), 'ناتج ISO صالح');
  assert.equal(d.getHours(), 12);
  assert.equal(d.getMinutes(), 0);
  assert.equal(d.getSeconds(), 0);
  assert.equal(d.getMilliseconds(), 0);
  return d;
}

describe('eventDateToLocalNoon', () => {
  test('تاريخ YYYY-MM-DD يطلع الساعة 12:00 محلي لنفس اليوم المحلي للمدخل', () => {
    const input = '2026-03-15';
    const parsed = new Date(input);
    const out = assertLocalNoon(eventDateToLocalNoon(input));
    assert.equal(out.getFullYear(), parsed.getFullYear());
    assert.equal(out.getMonth(), parsed.getMonth());
    assert.equal(out.getDate(), parsed.getDate());
  });

  test('نص ISO بلحظة مختلفة في نفس اليوم المحلي يثبّت على نفس الظهر', () => {
    const a = eventDateToLocalNoon('2026-03-15T08:00:00');
    const b = eventDateToLocalNoon('2026-03-15T23:30:00');
    assert.equal(a, b);
    assertLocalNoon(a);
  });

  test('فاضي أو undefined أو null يرجّع ظهر اليوم المحلي بدون رمي خطأ', () => {
    const today = new Date();
    for (const value of ['', undefined, null]) {
      const out = assertLocalNoon(eventDateToLocalNoon(value));
      assert.ok(Math.abs(out.getTime() - today.getTime()) <= 36 * 60 * 60 * 1000);
    }
  });

  test('مدخل غير صالح يرجّع ظهر اليوم المحلي بدل Invalid Date', () => {
    for (const value of ['not-a-date', '2026-13-45', 'abc']) {
      assertLocalNoon(eventDateToLocalNoon(value));
    }
  });
});

describe('إجمالي المساعد بيستخدم eventSpendBreakdown زي كارت المناسبة', () => {
  const hook = readFileSync(new URL('../src/hooks/useAppAssistant.ts', import.meta.url), 'utf8');
  const card = readFileSync(new URL('../src/screens/EventsScreen.tsx', import.meta.url), 'utf8');

  test('useAppAssistant يحسب الإجمالي بـ eventSpendBreakdown(...).total', () => {
    assert.match(hook, /eventSpendBreakdown\(\s*event\.id,\s*totalEventSpend\(ledger\.expenses\),\s*transactions,?\s*\)\.total/);
  });

  test('useAppAssistant يستخدم eventDateToLocalNoon لـ event_date', () => {
    assert.match(hook, /event_date:\s*eventDateToLocalNoon\(action\.date\)/);
  });

  test('كارت المناسبة بيستخدم نفس الدالة', () => {
    assert.match(card, /eventSpendBreakdown\(/);
  });

  test('حالة مختلطة: مشترك + شخصي لنفس المناسبة = إجمالي الكارت', () => {
    const shared = sumSharedByEvent([
      { event_id: 'e1', amount: 250.5 },
      { event_id: 'e1', amount: 149.5 },
      { event_id: 'e2', amount: 80 },
    ]);
    const transactions = [
      tx({ id: 'p1', amount: 300 }),
      tx({ id: 'p2', amount: 125.25 }),
      tx({ id: 'in', direction: 'IN', amount: 999 }),
      tx({ id: 'other', event_id: 'e2', amount: 40 }),
      tx({ id: 'arch', is_archived: true, amount: 60 }),
    ];
    const b = eventSpendBreakdown('e1', shared.e1, transactions);
    assert.equal(b.shared, 400);
    assert.equal(b.personal, 425.25);
    assert.equal(b.total, 825.25);
    assert.equal(b.total, shared.e1 + 300 + 125.25);
  });
});
