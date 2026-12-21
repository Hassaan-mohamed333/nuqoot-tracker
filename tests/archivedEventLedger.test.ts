import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import type { ParticipantBalance } from '../src/types/index.ts';
import { settleBalances, splitArchivedBalances } from '../src/utils/split.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');

function bal(id: string, contactId: string | null, net: number): ParticipantBalance {
  return {
    participantId: id,
    contactId,
    name: id,
    paid: Math.max(net, 0),
    owed: Math.max(-net, 0),
    net,
  };
}

describe('دفتر المناسبة: المشارك المؤرشف', () => {
  const balances = [
    bal('me', null, 100),
    bal('live', 'c-live', -40),
    bal('gone', 'c-archived', -60),
  ];
  const archivedIds = new Set(['c-archived']);

  test('يُفصل المؤرشف عن النشطين، والعضو بلا جهة اتصال نشط', () => {
    const { active, archived } = splitArchivedBalances(balances, archivedIds);
    assert.deepEqual(active.map((b) => b.participantId), ['me', 'live']);
    assert.deepEqual(archived.map((b) => b.participantId), ['gone']);
  });

  test('خطة التسوية بلا المؤرشف', () => {
    const { active } = splitArchivedBalances(balances, archivedIds);
    const plan = settleBalances(active);
    assert.equal(plan.length, 1);
    assert.equal(plan[0].fromParticipantId, 'live');
    assert.equal(plan[0].amount, 40);
    assert.ok(!plan.some((s) => s.fromParticipantId === 'gone' || s.toParticipantId === 'gone'));
  });

  test('بلا مؤرشفين لا يتغيّر شيء', () => {
    const { active, archived } = splitArchivedBalances(balances, new Set());
    assert.equal(active.length, 3);
    assert.equal(archived.length, 0);
  });

  test('الشاشة تسوّي من النشطين وتعلّم المؤرشف', () => {
    const src = read('src/screens/EventLedgerScreen.tsx');
    assert.match(src, /settleBalances\(activeBalances\)/);
    assert.ok(src.includes('splitArchivedBalances'));
    assert.ok(src.includes('label="مؤرشف"'));
  });
});

describe('T21: المزوّد والأرشيف وصف الشخص', () => {
  test('المزوّد يصدّر archivedContactTransactions من allTransactions', () => {
    const src = read('src/store/LedgerProvider.tsx');
    assert.match(
      src,
      /archivedContactTransactions = useMemo\(\s*\(\) =>\s*allTransactions\.filter\(\(row\) => archivedContactIds\.has\(row\.contact_id\)\)/,
    );
    assert.ok(src.includes('archivedContactTransactions: Transaction[]'));
  });

  test('ContactRow يعرض «مؤرشف» بدل المبلغ ولا يقول «0 حركة»', () => {
    const src = read('src/components/ContactRow.tsx');
    assert.match(src, /archived \? \(\s*<Stamp label="مؤرشف"/);
    assert.match(src, /archived \? 'مؤرشف' : `\$\{count\} حركة`/);
  });
});
