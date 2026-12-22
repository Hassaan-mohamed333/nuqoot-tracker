import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import type { ParticipantBalance } from '../src/types/index.ts';
import { settleBalances, splitArchivedBalances, archivedOutstanding } from '../src/utils/split.ts';

function bal(id: string, contactId: string | null, net: number): ParticipantBalance {
  return { participantId: id, contactId, name: id, paid: Math.max(net, 0), owed: Math.max(-net, 0), net };
}

describe('T69: مستحق المؤرشفين خارج التسوية', () => {
  test('لا مؤرشفين = صفر', () => {
    assert.equal(archivedOutstanding([]), 0);
  });
  test('مؤرشف واحد', () => {
    assert.equal(archivedOutstanding([bal('a', 'c', -260)]), 260);
  });
  test('اثنان بإشارتين مختلفتين: مجموع المطلق لا الصافي', () => {
    assert.equal(archivedOutstanding([bal('a', 'c1', 100), bal('b', 'c2', -60.5)]), 160.5);
  });
  test('الرصيد الصفري يُتجاهل', () => {
    assert.equal(archivedOutstanding([bal('a', 'c1', 0), bal('b', 'c2', -40)]), 40);
    assert.equal(archivedOutstanding([bal('a', 'c1', 0)]), 0);
  });
  test('يظهر حتى لو خطة التسوية فارغة', () => {
    const balances = [bal('me', null, 0), bal('gone', 'x', -260)];
    const { active, archived } = splitArchivedBalances(balances, new Set(['x']));
    assert.equal(settleBalances(active).length, 0);
    assert.equal(archivedOutstanding(archived), 260);
  });
  test('الشاشة تعرض الجملة خارج شرط قائمة التسوية، بأرقام غربية', () => {
    const src = readFileSync(
      path.join(import.meta.dirname, '..', 'src/screens/EventLedgerScreen.tsx'),
      'utf8',
    );
    assert.ok(src.includes('مستحقة على حساب مؤرشف — خارج التسوية'));
    assert.match(src, /archivedTotal > 0 \? \(\s*<Text[^>]*text-ink-faint[^>]*>\s*<Amount value=\{archivedTotal\} currency=\{currency\}/);
    assert.ok(src.indexOf('archivedTotal > 0') < src.indexOf('settlements.length === 0'));
  });
});
