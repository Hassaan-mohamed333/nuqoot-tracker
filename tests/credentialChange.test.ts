import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  canChangeCredentials,
  validateEmailChange,
  validatePasswordChange,
} from '../src/utils/credentialChange.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (...p: string[]) => readFileSync(path.join(ROOT, ...p), 'utf8');

describe('من يرى تغيير البريد وكلمة المرور', () => {
  test('حساب بريد وكلمة مرور نعم', () => {
    assert.equal(
      canChangeCredentials({ email: 'a@b.co', app_metadata: { provider: 'email', providers: ['email'] } }),
      true,
    );
  });
  test('Google وحده، الضيف، بلا بريد: لا', () => {
    assert.equal(canChangeCredentials({ email: 'a@b.co', app_metadata: { provider: 'google', providers: ['google'] } }), false);
    assert.equal(canChangeCredentials({ email: 'a@b.co', is_anonymous: true, app_metadata: { providers: ['email'] } }), false);
    assert.equal(canChangeCredentials({ email: null, app_metadata: { providers: ['email'] } }), false);
    assert.equal(canChangeCredentials(null), false);
  });
  test('Google مع بريد وكلمة مرور معاً نعم', () => {
    assert.equal(canChangeCredentials({ email: 'a@b.co', app_metadata: { providers: ['google', 'email'] } }), true);
  });
});

describe('تحقّق محلي قبل الشبكة', () => {
  test('بريد جديد سليم يُطبَّع', () => {
    assert.equal(validateEmailChange('pw', ' New@Example.COM ', 'old@example.com'), 'new@example.com');
  });
  test('نفس البريد، بريد خاطئ، بلا كلمة حالية: يُرفض', () => {
    assert.throws(() => validateEmailChange('pw', 'OLD@example.com', 'old@example.com'), /الحالي/);
    assert.throws(() => validateEmailChange('pw', 'not-an-email', 'old@example.com'));
    assert.throws(() => validateEmailChange('', 'new@example.com', 'old@example.com'), /الحالية/);
  });
  test('كلمة جديدة ضعيفة أو مطابقة للحالية أو بلا حالية: تُرفض', () => {
    assert.throws(() => validatePasswordChange('OldPass#12345', 'OldPass#12345', 'a@b.co'), /مطابقة/);
    assert.throws(() => validatePasswordChange('OldPass#12345', '123', 'a@b.co'));
    assert.throws(() => validatePasswordChange('', 'Str0ng#Passw0rd!', 'a@b.co'), /الحالية/);
  });
  test('كلمة قوية مختلفة تمرّ', () => {
    assert.doesNotThrow(() => validatePasswordChange('OldPass#12345', 'Str0ng#Passw0rd!', 'a@b.co'));
  });
});

describe('التنفيذ', () => {
  const auth = read('src', 'store', 'AuthProvider.tsx');
  test('التحقق من الكلمة الحالية يسبق updateUser في المسارين', () => {
    for (const name of ['changePassword', 'changeEmail']) {
      const body = auth.slice(auth.indexOf(`const ${name} = useCallback`));
      const confirm = body.indexOf('await confirmCurrentPassword(');
      const update = body.indexOf('auth.updateUser(');
      assert.ok(confirm > 0 && update > confirm, `${name}: لا تحقّق قبل التحديث`);
    }
  });
  test('إعادة التحقّق تمرّ بحارس المحاولات', () => {
    const body = auth.slice(auth.indexOf('const confirmCurrentPassword'));
    assert.match(body.slice(0, 600), /guarded\('signIn'/);
  });
  test('رسالة تغيير البريد تذكر العنوانين (Secure email change مفعّل)', () => {
    const src = read('src', 'components', 'CredentialForms.tsx');
    assert.match(src, /بريدك الحالي وأخرى إلى \$\{address\}/);
    assert.match(src, /من العنوانين/);
  });
  test('الشاشة تعرض النماذج لمن يصلح حسابه فقط', () => {
    assert.match(read('src', 'screens', 'ProfileScreen.tsx'), /canChangeCredentials\(user\) \? \(/);
  });
});
