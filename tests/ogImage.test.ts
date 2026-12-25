import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '..');
// appLinks يستورد وحدات الجهاز؛ نقرأ الثابت من نصّه.
const PUBLIC_WEB_URL = readFileSync(path.join(ROOT, 'src', 'lib', 'appLinks.ts'), 'utf8').match(
  /PUBLIC_WEB_URL\s*=\s*'([^']+)'/,
)?.[1] as string;
const html = readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');

describe('بطاقة المشاركة (واتساب)', () => {
  test('og:image رابط مطلق تحت PUBLIC_WEB_URL', () => {
    const match = html.match(/property="og:image"\s+content="([^"]+)"/);
    assert.ok(match, 'لا og:image');
    assert.equal(match[1], `${PUBLIC_WEB_URL}og-image.png`);
    assert.match(html, new RegExp(`property="og:url"\\s+content="${PUBLIC_WEB_URL}"`));
    assert.match(html, /twitter:card" content="summary_large_image"/);
  });

  test('الصورة موجودة PNG بأبعاد 1200×630', () => {
    const png = readFileSync(path.join(ROOT, 'public', 'og-image.png'));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
    assert.ok(png.length < 600 * 1024, 'أكبر من حدّ واتساب العملي');
  });
});
