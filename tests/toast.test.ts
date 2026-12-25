import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import { TOAST_MS, TOAST_UNDO_MS, toastDuration } from '../src/utils/toast.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (...p: string[]) => readFileSync(path.join(ROOT, ...p), 'utf8');

describe('مدة الرسالة', () => {
  test('مع التراجع أطول', () => {
    assert.equal(toastDuration(false), TOAST_MS);
    assert.equal(toastDuration(true), TOAST_UNDO_MS);
    assert.ok(TOAST_UNDO_MS > TOAST_MS);
  });
});

describe('المزوّد', () => {
  const src = read('src', 'store', 'ToastProvider.tsx');
  test('يُعلن لقارئ الشاشة ولا يستعمل لوناً خاماً', () => {
    assert.match(src, /accessibilityLiveRegion="polite"/);
    assert.ok(!/#[0-9a-fA-F]{3,8}/.test(src));
  });
  test('التراجع يُبلَّغ فشله ويُؤكَّد نجاحه', () => {
    assert.match(src, /reportError\('تعذّر التراجع'/);
    assert.match(src, /message: 'تم التراجع'/);
  });
  test('مركّب فوق التطبيق كلّه في App.tsx', () => {
    assert.match(read('App.tsx'), /<ToastProvider>[\s\S]*<AppGate \/>[\s\S]*<\/ToastProvider>/);
  });
});

describe('كل عملية ناجحة تُظهر رسالة، والعكوس منها بتراجع', () => {
  const cases: [string, string, RegExp][] = [
    ['screens/HomeScreen.tsx', 'أرشفة حركة', /setTransactionArchivedState\(transaction\.id, true\);\s*toast\.show\(\{[^}]*undo: \(\) => setTransactionArchivedState\(transaction\.id, false\)/],
    ['screens/ContactProfileScreen.tsx', 'أرشفة جهة', /undo: \(\) => setArchived\(archivedId, false\)/],
    ['screens/ContactProfileScreen.tsx', 'أرشفة حركة', /undo: async \(\) => \{\s*await setTransactionArchivedState\(transaction\.id, false\)/],
    ['screens/AddEventScreen.tsx', 'أرشفة مناسبة', /undo: \(\) => restoreEvent\(eventId\)/],
    ['screens/ArchiveScreen.tsx', 'استعادة حركة', /undo: \(\) => setTransactionArchivedState\(row\.id, true\)/],
    ['screens/ArchiveScreen.tsx', 'استعادة جهة', /undo: \(\) => setArchived\(contact\.id, true\)/],
    ['screens/AddContactScreen.tsx', 'إضافة جهة', /toast\.show\(\{ message: 'أُضيفت جهة الاتصال' \}\)/],
    ['screens/AddTransactionScreen.tsx', 'إضافة حركة', /سُجّلت الحركة/],
    ['screens/AddEventScreen.tsx', 'إضافة مناسبة', /أُضيفت المناسبة/],
    ['screens/ContactProfileScreen.tsx', 'تسوية', /سُجّلت التسوية/],
    ['screens/ContactProfileScreen.tsx', 'دمج', /تم دمج الجهتين/],
    ['screens/ArchiveScreen.tsx', 'حذف نهائي (بلا تراجع)', /حُذفت الحركة نهائياً/],
    ['screens/ProfileScreen.tsx', 'حفظ الملف', /حُفظت بيانات ملفك الشخصي/],
    ['screens/ProfileScreen.tsx', 'تصدير', /جُهّز ملف بياناتك/],
  ];
  for (const [file, label, pattern] of cases) {
    test(`${label} (${file})`, () => assert.match(read('src', ...file.split('/')), pattern));
  }
  test('الحذف النهائي لا يعرض تراجعاً', () => {
    const src = read('src', 'screens', 'ArchiveScreen.tsx');
    assert.ok(!/حُذفت[^\n]*\n[^\n]*undo/.test(src));
  });
});
