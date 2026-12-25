import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const screen = readFileSync('src/screens/ScanReceiptScreen.tsx', 'utf8');

/** نص دالة بالاسم، من بدايتها إلى الدالة التالية على المستوى نفسه. */
function functionBody(name: string, next: string): string {
  const start = screen.indexOf(name);
  const end = screen.indexOf(next, start + name.length);
  assert.ok(start >= 0 && end > start, `تعذّر العثور على ${name}`);
  return screen.slice(start, end);
}

describe('قارئ الإيصالات على هاتف الويب (الكاميرا مباشرة)', () => {
  test('حقل الملف المخفي يُنشأ بـ capture="environment" وimage/*', () => {
    assert.match(screen, /document\.createElement\('input'\)/);
    assert.match(screen, /input\.type = 'file'/);
    assert.match(screen, /input\.accept = 'image\/\*'/);
    assert.match(screen, /input\.setAttribute\('capture', 'environment'\)/);
  });

  test('حقل الكاميرا يُنشأ داخل مفعّل الويب فقط، ويُزال عند الخروج', () => {
    const create = screen.indexOf("document.createElement('input')");
    const guard = screen.indexOf(
      "if (Platform.OS !== 'web' || typeof document === 'undefined') return;",
    );
    assert.ok(guard >= 0 && create > guard, 'الحارس لازم يسبق إنشاء الحقل');
    assert.match(screen, /input\.remove\(\);/);
    assert.match(screen, /input\.removeEventListener\('change', onChange\)/);
  });

  test('تحديد الجهاز اللمسي بـ pointer: coarse، لا بـ user-agent', () => {
    const body = functionBody('function isTouchWeb', 'export function ScanReceiptScreen');
    assert.match(body, /matchMedia\('\(pointer: coarse\)'\)\.matches/);
    assert.doesNotMatch(body, /userAgent/);
  });

  test('الإطار على الهاتف يفتح الكاميرا، وعلى سطح المكتب المنتقي', () => {
    const frame = functionBody('function openFromFrame', 'function continueToForm');
    assert.match(frame, /if \(Platform\.OS !== 'web'\) void capture\(\);/);
    assert.match(frame, /else if \(isTouchWeb\(\)\) void openWebCamera\(\);/);
    assert.match(frame, /else void pick\(\);/);
  });

  test('الموافقة تُطلب قبل فتح الكاميرا، وفتح الحقل من داخل النقرة', () => {
    const body = functionBody('async function openWebCamera', 'function openFromFrame');
    const consent = body.indexOf('await consentOrManual()');
    const click = body.indexOf('input.click()');
    assert.ok(consent >= 0, 'الموافقة غائبة من openWebCamera');
    assert.ok(click > consent, 'input.click() لازم يجي بعد الموافقة');
  });

  test('تغيير الحقل يمرّ على الموافقة قبل القراءة والإرسال', () => {
    const body = functionBody('async function handleWebFile', 'async function openWebCamera');
    const consent = body.indexOf('await consentOrManual()');
    const read = body.indexOf('readFileAsBase64(file)');
    const handle = body.indexOf('await handleImage(URL.createObjectURL(file), base64)');
    assert.ok(consent >= 0 && read > consent, 'القراءة قبل الموافقة');
    assert.ok(handle > read, 'handleImage لازم يجي بعد القراءة');
  });

  test('الملف من الحقل يُمرَّر إلى المعالج نفسه المستعمل للإفلات', () => {
    assert.match(screen, /const file = input\.files\?\.\[0\];/);
    assert.match(screen, /if \(file\) void dropHandlerRef\.current\(file\);/);
    assert.match(screen, /dropHandlerRef\.current = handleWebFile;/);
  });

  test('المنتقي على سطح المكتب باقٍ كما هو', () => {
    const body = functionBody('async function pick', 'async function handleWebFile');
    assert.match(body, /ImagePicker\.launchImageLibraryAsync/);
  });
});

describe('الإفلات خارج الإطار لا يفتح الملف (ويب)', () => {
  test('window يستمع لـ dragover و drop ويمنع الافتراضي', () => {
    assert.match(screen, /window\.addEventListener\('dragover', keepPage\)/);
    assert.match(screen, /window\.addEventListener\('drop', keepPage\)/);
    assert.match(screen, /const keepPage = \(event: Event\) => event\.preventDefault\(\);/);
  });

  test('المستمعون يُزالون عند الخروج من الشاشة', () => {
    assert.match(screen, /window\.removeEventListener\('dragover', keepPage\)/);
    assert.match(screen, /window\.removeEventListener\('drop', keepPage\)/);
  });

  test('مستمعو الإطار الداخليون باقون ولم يُحذفوا', () => {
    assert.match(screen, /node\.addEventListener\('drop', onDrop\)/);
    assert.match(screen, /node\.addEventListener\('dragover', onDragOver\)/);
    assert.match(screen, /event\.preventDefault\(\);\s*setDragOver\(false\);/);
  });
});
