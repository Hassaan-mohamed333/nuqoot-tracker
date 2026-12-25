import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  assessContactName,
  untrustedNameMessage,
  untrustedNewName,
} from '../src/utils/contactNameGuard.ts';

describe('اسم جهة الاتصال القادم من النموذج', () => {
  test('أسماء عادية تُقبل', () => {
    for (const name of ['ابراهيم', 'أحمد حسّان', 'منى إبراهيم', 'عبد الرحمن بن محمد علي']) {
      assert.equal(assessContactName(name).ok, true, name);
    }
  });

  test('جملة كاملة تُرفض (مثال العطل الفعلي)', () => {
    const verdict = assessContactName('ابراهيمسجل اني دفعت 30 ج ل ابراهيم');
    assert.equal(verdict.ok, false);
  });

  test('أكثر من خمس كلمات يُرفض', () => {
    const verdict = assessContactName('واحد اتنين تلاتة اربعة خمسة ستة');
    assert.deepEqual(verdict, { ok: false, reason: 'too_long' });
  });

  test('اسم فيه مبلغ يُرفض، بالأرقام الهندية أيضاً', () => {
    assert.deepEqual(assessContactName('سامي 30'), { ok: false, reason: 'has_amount' });
    assert.deepEqual(assessContactName('سامي ٣٠'), { ok: false, reason: 'has_amount' });
  });

  test('اسم فيه فعل أو عملة يُرفض', () => {
    assert.deepEqual(assessContactName('دفعت سامي'), { ok: false, reason: 'has_verb' });
    assert.deepEqual(assessContactName('سامي جنيه'), { ok: false, reason: 'has_verb' });
    assert.deepEqual(assessContactName('سجّل سامي'), { ok: false, reason: 'has_verb' });
  });

  test('فارغ يُرفض', () => {
    assert.deepEqual(assessContactName('   '), { ok: false, reason: 'empty' });
    assert.deepEqual(assessContactName(null), { ok: false, reason: 'empty' });
  });
});

describe('متى يُمنع إنشاء الجهة', () => {
  const known = (name: string) => name === 'سامي';

  test('معاملة باسم موجود لا تُفحص', () => {
    assert.equal(untrustedNewName({ tool: 'createTransaction', contactName: 'سامي' }, known), null);
  });

  test('معاملة باسم جديد سليم تمرّ إلى بطاقة الموافقة', () => {
    assert.equal(untrustedNewName({ tool: 'createTransaction', contactName: 'ياسر' }, known), null);
  });

  test('معاملة باسم جملة تُرفض برسالة تطلب الاسم', () => {
    const message = untrustedNewName(
      { tool: 'createTransaction', contactName: 'ابراهيمسجل اني دفعت 30 ج ل ابراهيم' },
      known,
    );
    assert.ok(message && message.includes('اكتب الاسم'));
  });

  test('إنشاء جهة صريح يُفحص أيضاً، وأدوات أخرى لا', () => {
    assert.ok(untrustedNewName({ tool: 'createContact', name: 'دفعت 30 لسامي' }, known));
    assert.equal(untrustedNewName({ tool: 'archiveItem' }, known), null);
  });

  test('الرسالة تقصّ الاسم الطويل', () => {
    assert.ok(untrustedNameMessage('ا'.repeat(100)).includes('…'));
  });

  test('المساعد يستعمل الفحص قبل بطاقة الموافقة', () => {
    const src = readFileSync(
      path.join(import.meta.dirname, '..', 'src', 'hooks', 'useAppAssistant.ts'),
      'utf8',
    );
    const guard = src.indexOf('untrustedNewName(action');
    const confirm = src.indexOf('if (requiresConfirmation(action))');
    assert.ok(guard > 0 && confirm > guard, 'الفحص يجب أن يسبق بوّابة الموافقة');
  });
});
