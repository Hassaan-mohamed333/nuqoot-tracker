import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  formatAmount,
  formatDate,
  formatDateParts,
  formatNet,
  formatNumber,
} from '../src/utils/ledger.ts';

// U+0660–0669 (أرقام عربية-هندية) و U+066B (الفاصلة العشرية العربية).
const ARABIC_DIGITS = /[\u0660-\u0669\u066B]/;

describe('الأرقام الغربية فقط في مخرجات المُنسِّقات', () => {
  test('المبالغ بكسور وبدون', () => {
    for (const v of [0, 100, 1234567.5, 0.25, -860, 1099.999]) {
      assert.doesNotMatch(formatAmount(v), ARABIC_DIGITS);
      assert.doesNotMatch(formatNet(v), ARABIC_DIGITS);
    }
    assert.equal(formatAmount(100), '100 EGP');
    assert.equal(formatAmount(1234.5), '1,234.5 EGP');
  });

  test('العدّادات', () => {
    assert.equal(formatNumber(12), '12');
    assert.doesNotMatch(formatNumber(1234567.89), ARABIC_DIGITS);
  });

  test('التواريخ: الشهر عربي والأرقام غربية', () => {
    const out = formatDateParts(new Date(2026, 11, 21));
    assert.equal(out, '21 ديسمبر 2026');
    assert.doesNotMatch(formatDate('2026-03-05T12:00:00'), ARABIC_DIGITS);
    assert.equal(formatDate('غير صالح'), '—');
  });
});

describe('حرّاس الكود', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name)) files.push(p);
    }
  };
  walk(path.join(root, 'src'));
  const srcFiles = files.filter((f) => f.startsWith(path.join(root, 'src')));

  // محوّلات الإدخال: تقرأ أرقام لوحة المفاتيح العربية وتحوّلها إلى غربية، فهي
  // تحتاج النطاق الهندي حرفيًا. هذا هو الاستثناء الوحيد، والمخرجات تبقى غربية.
  const INPUT_NORMALIZERS = ['lib/validation.ts', 'utils/eventInvite.ts', 'utils/parseTransactionText.ts'];
  const stripComments = (text: string) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

  test('لا أرقام عربية-هندية مكتوبة حرفيًا في نصوص src (غير التعليقات)', () => {
    const bad = srcFiles
      .filter((f) => !INPUT_NORMALIZERS.some((n) => f.split(path.sep).join('/').endsWith(`src/${n}`)))
      .filter((f) => ARABIC_DIGITS.test(stripComments(fs.readFileSync(f, 'utf8'))));
    assert.deepEqual(bad.map((f) => path.relative(root, f)), []);
  });

  test('لا لوكال عربي في Intl/toLocale من غير -u-nu-latn', () => {
    const offenders: string[] = [];
    const re = /(Intl\.(?:NumberFormat|DateTimeFormat)|toLocale\w*String)\(\s*(['"`])(ar[^'"`]*)\2/g;
    for (const f of srcFiles) {
      const text = fs.readFileSync(f, 'utf8');
      for (const m of text.matchAll(re)) {
        if (!m[3].includes('-u-nu-latn')) offenders.push(`${path.relative(root, f)}: ${m[0]}`);
      }
    }
    assert.deepEqual(offenders, []);
  });
});
