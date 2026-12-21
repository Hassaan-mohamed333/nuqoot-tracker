import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import { summarize } from '../src/utils/ledger.ts';
import type { Transaction } from '../src/types/index.ts';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

function tx(direction: 'IN' | 'OUT', amount: number): Transaction {
  return {
    id: `${direction}${amount}`,
    contact_id: 'c1',
    direction,
    amount,
    currency: 'EGP',
  } as Transaction;
}

/** نفس قاعدة settleContact في المزوّد: الاتجاه العكسي بقيمة الرصيد. */
function reversal(net: number): Transaction {
  return tx(net > 0 ? 'IN' : 'OUT', Math.abs(net));
}

describe('التسوية: الحركة العكسية تصفّر الرصيد', () => {
  test('دائن 1000 يصفّر بحركة IN', () => {
    const rows = [tx('OUT', 1000)];
    const { net } = summarize(rows);
    assert.equal(net, 1000);
    assert.equal(summarize([...rows, reversal(net)]).net, 0);
  });

  test('مدين 400 يصفّر بحركة OUT', () => {
    const rows = [tx('IN', 400)];
    const { net } = summarize(rows);
    assert.equal(net, -400);
    assert.equal(summarize([...rows, reversal(net)]).net, 0);
  });
});

describe('التسوية: ربط الشاشة والمزوّد', () => {
  const provider = read('src/store/LedgerProvider.tsx');
  const screen = read('src/screens/ContactProfileScreen.tsx');

  test('المزوّد يرفض حركة على حساب مؤرشف ويصدّر settleContact', () => {
    assert.match(provider, /c\.is_archived/);
    assert.match(provider, /direction: net > 0 \? 'IN' : 'OUT'/);
    assert.match(provider, /SETTLEMENT_NOTE = 'تسوية وإغلاق الحساب'/);
  });

  test('التسوية لرصيد غير صفري فقط والأرشفة المباشرة اسمها «أرشفة الحساب»', () => {
    assert.match(screen, /canSettle = !isArchived && net !== 0/);
    assert.match(screen, /label="أرشفة الحساب"/);
    assert.doesNotMatch(screen, /summary\.net === 0/);
  });

  test('التسوية منفصلة عن الأرشفة: «تسوية فقط» لا تستدعي setArchived', () => {
    assert.match(screen, /label="تسوية فقط \(مقترح\)"/);
    const start = screen.indexOf('async function confirmSettle()');
    const end = screen.indexOf('async function', start + 10);
    const body = screen.slice(start, end);
    assert.ok(start > 0 && body.includes('settleContact('));
    assert.ok(!body.includes('setArchived('), 'التسوية يجب ألا تؤرشف');
    assert.ok(!body.includes('goBack'), 'الحساب يبقى نشطاً والشاشة مفتوحة');
  });

  test('لا يوجد إجراء يدمج الاثنين ولا اسم «تسوية وأرشفة»', () => {
    assert.doesNotMatch(screen, /تسوية وأرشفة/);
    assert.doesNotMatch(provider, /تسوية وأرشفة/);
    assert.doesNotMatch(screen, /confirmSettleAndArchive/);
  });

  test('تأكيد الأرشفة يوضّح أن الرصيد سيبقى معلّقاً ويقترح التسوية أولاً', () => {
    assert.match(screen, /سيبقى معلّقاً/);
    assert.match(screen, /«تسوية فقط» أولاً/);
  });
});
