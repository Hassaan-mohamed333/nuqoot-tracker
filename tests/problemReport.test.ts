import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import { buildProblemMailto } from '../src/lib/problemReport.ts';

const ROOT = path.join(import.meta.dirname, '..');

function parts(url: string) {
  const [head, query] = url.split('?');
  const params = new URLSearchParams(query);
  return { to: head.replace('mailto:', ''), subject: params.get('subject')!, body: params.get('body')! };
}

describe('بلّغ عن مشكلة', () => {
  const url = buildProblemMailto({ appVersion: '1.0.0', platform: 'android', osVersion: 14 });
  const { to, subject, body } = parts(url);

  test('إلى بريد الدعم الوحيد في الكود', () => {
    const policy = readFileSync(path.join(ROOT, 'src', 'lib', 'policy.ts'), 'utf8');
    const email = policy.match(/SUPPORT_EMAIL = '([^']+)'/)![1];
    assert.equal(to, email);
  });

  test('العنوان عربي ويسمّي التطبيق', () => {
    assert.match(subject, /بلاغ مشكلة/);
    assert.match(subject, /الكراسة الصفرا/);
  });

  test('المتن يحمل الإصدار والمنصة ونظامها', () => {
    assert.match(body, /إصدار التطبيق: 1\.0\.0/);
    assert.match(body, /المنصة: android 14/);
  });

  test('لا معرّف مستخدم ولا بريد في المتن', () => {
    assert.ok(!/@|user[_ ]?id|معرّف/i.test(body));
  });

  test('بلا إصدار نظام لا يبقى فراغ زائد', () => {
    const web = parts(buildProblemMailto({ appVersion: '1.0.0', platform: 'web' }));
    assert.match(web.body, /المنصة: web$/);
  });

  test('الشاشة تفتح الرابط بإصدار app.json والمنصة', () => {
    const src = readFileSync(path.join(ROOT, 'src', 'screens', 'ProfileScreen.tsx'), 'utf8');
    assert.match(src, /buildProblemMailto\(\{\s*appVersion: appConfig\.expo\.version,\s*platform: Platform\.OS,\s*osVersion: Platform\.Version/);
  });
});
