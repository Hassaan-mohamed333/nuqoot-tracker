import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import { userMessage } from '@/lib/supabaseError';

const ROOT = path.join(import.meta.dirname, '..');
const read = (file: string) =>
  readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

describe('T41: لا دخول كضيف', () => {
  test('لا مسار للدخول كضيف في الواجهة ولا في مزوّد الدخول', () => {
    for (const file of ['src/screens/AuthScreen.tsx', 'src/store/AuthProvider.tsx']) {
      const source = read(file);
      assert.doesNotMatch(source, /signInAnonymously/, file);
      assert.doesNotMatch(source, /متابعة كضيف/, file);
    }
  });
});

describe('T41: الحدّ اليومي لرفع الإيصالات في قاعدة البيانات', () => {
  const schema = read('supabase/schema.sql');

  test('سياسة الرفع النهائية تستدعي دالّة الحصة', () => {
    const policies = [
      ...schema.matchAll(
        /create policy "receipts_insert_own" on storage\.objects[\s\S]*?;\n/g,
      ),
    ];
    assert.ok(policies.length >= 1);
    assert.match(policies[policies.length - 1][0], /public\.consume_receipt_quota\(\)/);
  });

  test('الدالّة security definer بمسار بحث فارغ وترفع P0429', () => {
    const fn = schema.match(
      /create or replace function public\.consume_receipt_quota\(\)[\s\S]*?\n\$\$;/,
    );
    assert.ok(fn);
    assert.match(fn[0], /security definer/);
    assert.match(fn[0], /set search_path = ''/);
    assert.match(fn[0], /receipt_daily_limit_exceeded/);
    assert.match(fn[0], /P0429/);
  });

  test('جدول العدّاد بـRLS ولا يُمنح للعميل', () => {
    assert.match(
      schema,
      /alter table public\.receipt_upload_counters enable row level security/,
    );
    assert.doesNotMatch(schema, /policy "[^"]*" on public\.receipt_upload_counters/);
    assert.match(
      schema,
      /revoke all on function public\.consume_receipt_quota\(\) from anon/,
    );
  });
});

describe('T41: رسالة تجاوز الحدّ', () => {
  test('بالرمز', () => {
    assert.match(userMessage({ code: 'P0429', message: 'x' }), /اليومي لرفع الإيصالات/);
  });

  test('باسم الخطأ في الرسالة لو ضاع الرمز', () => {
    assert.match(
      userMessage({ statusCode: '500', message: 'receipt_daily_limit_exceeded' }),
      /اليومي لرفع الإيصالات/,
    );
  });
});
