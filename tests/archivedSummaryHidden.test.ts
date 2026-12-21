import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const screen = readFileSync('src/screens/ContactProfileScreen.tsx', 'utf8');

describe('ملف الجهة المؤرشفة: بلا بطاقتي الإجمالي (T72)', () => {
  test('بطاقتا إجمالي دائن/مدين داخل شرط isArchived ? null', () => {
    const start = screen.indexOf('{isArchived ? null : (');
    assert.ok(start > -1, 'شرط إخفاء الملخّص غير موجود');
    const block = screen.slice(start, screen.indexOf('contact.notes ? (', start));
    assert.match(block, /إجمالي دائن/);
    assert.match(block, /إجمالي مدين/);
  });

  test('البطاقتان لا تظهران خارج شرط الإخفاء', () => {
    const start = screen.indexOf('{isArchived ? null : (');
    const before = screen.slice(0, start);
    const after = screen.slice(screen.indexOf('contact.notes ? ('));
    assert.doesNotMatch(before, /إجمالي دائن/);
    assert.doesNotMatch(after, /إجمالي مدين/);
  });
});
