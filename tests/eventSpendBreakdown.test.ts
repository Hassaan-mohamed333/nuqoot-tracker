import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { Transaction } from '../src/types/index.ts';
import { eventSpendBreakdown, sumSharedByEvent } from '../src/utils/ledger.ts';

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

describe('إجمالي المناسبة: جماعي + شخصي', () => {
  const shared = sumSharedByEvent([
    { event_id: 'e1', amount: 400 },
    { event_id: 'e2', amount: 50 },
  ]);

  test('مصروف جماعي 400 + حركة شخصية 700 = بطاقة 1100 والدفتر 400 و700', () => {
    const b = eventSpendBreakdown('e1', shared.e1, [tx({ amount: 700 })]);
    assert.equal(b.shared, 400);
    assert.equal(b.personal, 700);
    assert.equal(b.total, 1100);
    assert.equal(b.total, b.shared + b.personal);
  });

  test('الوارد (IN) والمناسبات الأخرى والمؤرشف لا تدخل الرقم الشخصي', () => {
    const b = eventSpendBreakdown('e1', shared.e1, [
      tx({ amount: 700 }),
      tx({ id: 'in', direction: 'IN', amount: 90 }),
      tx({ id: 'other', event_id: 'e2', amount: 30 }),
      tx({ id: 'arch', is_archived: true, amount: 20 }),
    ]);
    assert.equal(b.personal, 700);
    assert.equal(b.total, 1100);
  });

  test('بلا مصاريف جماعية أو بلا حركات', () => {
    assert.equal(eventSpendBreakdown('e3', shared.e3 ?? 0, []).total, 0);
    assert.equal(eventSpendBreakdown('e2', shared.e2, []).total, 50);
  });

  test('التقريب يمنع اختلاف الرقمين بفروق الفاصلة العائمة', () => {
    const s = sumSharedByEvent([
      { event_id: 'x', amount: 0.1 },
      { event_id: 'x', amount: 0.2 },
    ]);
    assert.equal(s.x, 0.3);
    assert.equal(eventSpendBreakdown('x', s.x, [tx({ event_id: 'x', amount: 0.1 })]).total, 0.4);
  });
});
