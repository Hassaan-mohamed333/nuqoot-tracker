import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import type { Contact, Transaction } from '../src/types/index.ts';
import { attachSummaries, summarize } from '../src/utils/ledger.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');

function contact(id: string, archived: boolean): Contact {
  return { id, full_name: id, is_archived: archived } as unknown as Contact;
}

function tx(id: string, contactId: string, amount: number, direction: 'IN' | 'OUT'): Transaction {
  return {
    id,
    contact_id: contactId,
    amount,
    direction,
    currency: 'EGP',
    is_archived: false,
    occurred_at: '2026-01-01T00:00:00Z',
  } as unknown as Transaction;
}

/** نفس قاعدة المزوّد: حركات المؤرشف خارج المجموعة النشطة. */
function active(contacts: Contact[], all: Transaction[]) {
  const archivedIds = new Set(contacts.filter((c) => c.is_archived).map((c) => c.id));
  return all.filter((t) => !t.is_archived && !archivedIds.has(t.contact_id));
}

describe('الحساب المؤرشف خارج الحساب', () => {
  const all = [
    tx('a', 'old', 700, 'OUT'),
    tx('b', 'old', 300, 'OUT'),
    tx('c', 'live', 50, 'OUT'),
  ];

  test('حركتا 700 و300 على مؤرشف: الصافي والدفع صفر، ولا حركات ظاهرة', () => {
    const contacts = [contact('old', true), contact('live', false)];
    const set = active(contacts, all);
    const row = attachSummaries(contacts, set).find((c) => c.id === 'old')!;

    assert.equal(row.summary.net, 0);
    assert.equal(row.summary.totalOut, 0);
    assert.equal(row.summary.transactionCount, 0);
    assert.deepEqual(set.map((t) => t.id), ['c']);
    // الإجمالي والعدّاد من المجموعة نفسها.
    const totals = summarize(set);
    assert.equal(totals.totalOut, 50);
    assert.equal(totals.transactionCount, set.length);
  });

  test('الاستعادة تُرجع الأرقام فوراً', () => {
    const contacts = [contact('old', false), contact('live', false)];
    const set = active(contacts, all);
    const row = attachSummaries(contacts, set).find((c) => c.id === 'old')!;
    assert.equal(row.summary.totalOut, 1000);
    assert.equal(row.summary.net, 1000);
    assert.equal(summarize(set).totalOut, 1050);
  });

  test('المزوّد يشتق transactions وtotals من المجموعة النشطة نفسها', () => {
    const src = read('src/store/LedgerProvider.tsx');
    assert.match(src, /!archivedContactIds\.has\(row\.contact_id\)/);
    assert.match(src, /summarize\(transactions\)/);
  });

  test('ملف الجهة يصفّر المؤرشف ويعطّل الأزرار ويكتب «مؤرشف»', () => {
    const src = read('src/screens/ContactProfileScreen.tsx');
    assert.match(src, /isArchived \? emptySummary\(\)/);
    assert.doesNotMatch(src, /مؤرشف — الحساب مسوّى/);
    assert.equal((src.match(/disabled=\{isArchived\}/g) ?? []).length >= 2, true);
  });

  test('قائمة الجهات: الختم في ContactRow يكفي، بلا سطر «خارج الحساب» تحته', () => {
    assert.doesNotMatch(read('src/screens/ContactsListScreen.tsx'), /مؤرشف — خارج الحساب/);
  });

  test('المساعد: خطة تسوية المناسبة من النشطين فقط عبر splitArchivedBalances', () => {
    const src = read('src/hooks/useAppAssistant.ts');
    assert.match(src, /splitArchivedBalances\(balances, archivedContactIds\)/);
    assert.match(src, /settleBalances\(activeBalances\)/);
    assert.doesNotMatch(src, /settleBalances\(balances\)/);
  });
});
