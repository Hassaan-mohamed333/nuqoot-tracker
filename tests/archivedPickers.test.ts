import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('الجهات المؤرشفة خارج قوائم الاختيار', () => {
  const tx = read('src/screens/AddTransactionScreen.tsx');
  const ev = read('src/screens/AddEventScreen.tsx');

  test('نموذج الحركة يقرأ النشطين فقط', () => {
    assert.match(tx, /\[\.\.\.contactsWithSummary\]/);
    assert.doesNotMatch(tx, /\[\.\.\.contacts\]/);
  });

  test('اختيار صاحب المناسبة يقرأ النشطين فقط', () => {
    assert.match(ev, /\[\.\.\.contactsWithSummary\]/);
    assert.doesNotMatch(ev, /\[\.\.\.contacts\]/);
  });

  test('جهة مؤرشفة قادمة من المعاملات تمنع الحفظ برسالة واضحة', () => {
    const message = 'الحساب مؤرشف، استعيده الأول عشان تسجّل عليه';
    assert.ok(tx.includes(message));
    assert.ok(ev.includes(message));
    assert.match(tx, /archivedContacts\.some\(\(c\) => c\.id === contactId\)/);
    assert.match(ev, /archivedContacts\.some\(\(c\) => c\.id === hostContactId\)/);
  });
});

describe('المؤرشف للقراءة فقط: حراس الكتابة', () => {
  const provider = read('src/store/LedgerProvider.tsx');
  const repo = read('src/lib/repository.ts');
  const assistant = read('src/hooks/useAppAssistant.ts');
  const tx = read('src/screens/AddTransactionScreen.tsx');

  const body = (src: string, marker: string, length = 1200) =>
    src.slice(src.indexOf(marker), src.indexOf(marker) + length);

  test('addTransaction وaddSplitBill وeditTransaction يمرّون على الحارس', () => {
    assert.match(body(provider, 'const addTransaction = useCallback'), /assertNotArchived\(\[input\.contact_id\], input\.event_id\)/);
    assert.match(
      body(provider, 'const addSplitBill = useCallback', 400),
      /assertNotArchived\(\s*input\.entries\.map\(\(entry\) => entry\.contactId\),\s*input\.event_id/,
    );
    const edit = body(provider, 'const editTransaction = useCallback');
    assert.match(edit, /c\.is_archived/);
    assert.match(edit, /فلا يمكن تعديل حركاته/);
  });

  test('الحارس يمنع الجهة المؤرشفة ومناسبة مضيفها مؤرشف', () => {
    const guard = body(provider, 'const assertNotArchived = useCallback', 1100);
    assert.match(guard, /c\.is_archived/);
    assert.match(guard, /host_contact_id/);
    assert.ok(guard.includes('مضيف المناسبة مؤرشف'));
  });

  test('الحارس يسبق الكتابة في الموفّر', () => {
    const split = body(provider, 'const addSplitBill = useCallback', 400);
    assert.ok(split.indexOf('assertNotArchived') < split.indexOf('createSplitBill('));
  });

  test('createSplitBill في المستودع يرفض المؤرشف قبل أي إنشاء', () => {
    const fn = body(repo, 'export async function createSplitBill', 2200);
    const guard = fn.indexOf('is_archived');
    assert.ok(guard > 0);
    assert.ok(guard < fn.indexOf('createContact('));
    assert.ok(guard < fn.indexOf('createTransaction('));
    assert.ok(fn.includes('الحساب مؤرشف، فلا يمكن تسجيل حركات عليه.'));
    assert.ok(fn.includes('مضيف المناسبة مؤرشف'));
  });

  test('المساعد يفلتر المؤرشفين عند التسجيل ويردّ برسالة واضحة', () => {
    const fn = body(assistant, "case 'createTransaction'", 1800);
    assert.match(fn, /contacts\.filter\(\(item\) => !item\.is_archived\)/);
    assert.match(fn, /matchByName\(\s*archivedContacts/);
    assert.ok(fn.includes('الحساب مؤرشف، استعيده الأول عشان تسجّل عليه'));
  });

  test('نموذج الحركة يعطّل الحفظ لمناسبة مضيفها مؤرشف', () => {
    assert.match(tx, /eventHostArchived =/);
    assert.match(tx, /!eventHostArchived/);
    assert.ok(tx.includes('مضيف المناسبة مؤرشف'));
  });
});
