import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE } from '../src/lib/brand.ts';
import { BRAND, palette } from '../src/lib/palette.ts';

const ROOT = path.join(import.meta.dirname, '..');

function read(relative: string): string {
  return readFileSync(path.join(ROOT, relative), 'utf8');
}

/* ------------------------------------------------------------------ */
/* حساب التباين — WCAG 2.1، بلا اعتماد على النظر.                      */
/* ------------------------------------------------------------------ */

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  assert.equal(clean.length, 6, `لون غير سداسي: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) =>
    channel(Number.parseInt(clean.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** نسبة التباين بين لونين، من ‎1:1‎ إلى ‎21:1‎. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/** الحدّ الأدنى للنصّ العادي في WCAG AA. */
const AA_TEXT = 4.5;
/** الحدّ الأدنى لحدود عناصر الواجهة ومؤشّراتها (WCAG 1.4.11). */
const AA_UI = 3;

/**
 * لوحة «الكراسة الصفرا»: غلاف أصفر، ورق كريمي، حبر داكن.
 *
 * الخطر الذي تحرسه هذه الاختبارات: الأصفر يبدو جميلاً ولا يُقرأ. فلا يُكتب
 * به نصّ، ولا يُكتب فوقه إلا الحبر الداكن. وكل زوج نصّ/خلفية يُقاس ويفشل
 * الاختبار لو نزل تحت ‎4.5:1‎.
 */
describe('تباين اللوحة', () => {
  test('الحساب نفسه صحيح على قيم معروفة', () => {
    assert.equal(contrast('#FFFFFF', '#000000'), 21);
    assert.equal(contrast('#FFFFFF', '#FFFFFF'), 1);
  });

  const SURFACES = [
    ['paper', palette.paper],
    ['card', palette.card],
    ['recess', palette.recess],
  ] as const;

  const PAIRS: ReadonlyArray<readonly [string, string, string]> = [
    ...SURFACES.map(([n, c]) => [`ink على ${n}`, palette.ink, c] as const),
    ...SURFACES.map(([n, c]) => [`ink-soft على ${n}`, palette.inkSoft, c] as const),
    ...SURFACES.map(([n, c]) => [`ink-faint على ${n}`, palette.inkFaint, c] as const),
    ...SURFACES.map(([n, c]) => [`credit على ${n}`, palette.credit, c] as const),
    ...SURFACES.map(([n, c]) => [`debit على ${n}`, palette.debit, c] as const),
    ...SURFACES.map(([n, c]) => [`warn على ${n}`, palette.warn, c] as const),
    ['on-cover على cover', palette.onCover, palette.cover],
    ['on-cover على cover-deep', palette.onCover, palette.coverDeep],
  ];

  for (const [name, fg, bg] of PAIRS) {
    test(`${name} ≥ ${AA_TEXT}:1`, () => {
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= AA_TEXT, `${name} = ${ratio}:1 — دون ${AA_TEXT}:1`);
    });
  }

  test('الأصفر لا يصلح نصّاً على الورق — ولهذا يعلوه الحبر دائماً', () => {
    for (const [, c] of SURFACES) {
      assert.ok(
        contrast(palette.cover, c) < AA_TEXT,
        'لو صار الأصفر مقروءاً نصّاً فراجع قاعدة «لا نصّ أصفر»',
      );
    }
  });

  test('الورق #FAF4E6: لون السبلاش والأيقونة في app.json', () => {
    assert.equal(palette.paper.toUpperCase(), '#FAF4E6');
    assert.ok(read('app.json').toUpperCase().includes('#FAF4E6'), 'app.json لا يحمل لون الورق');
  });

  test('المسطرة والهامش يُميَّزان عن الورق', () => {
    assert.ok(contrast(palette.ruleStrong, palette.paper) >= 1.4);
    assert.ok(contrast(palette.margin, palette.paper) >= AA_UI);
  });

  test('رسم الشارة يُرى فوق لوحها الكهرماني', () => {
    for (const plate of [BRAND.badgeFrom, BRAND.badgeTo]) {
      const ratio = contrast(BRAND.badgeMark, plate);
      assert.ok(ratio >= AA_UI, `رسم الشارة فوق ${plate} = ${ratio}:1`);
    }
  });
});

/**
 * اللوحتان مصدران لنفس الألوان: `global.css` للأصناف، و`palette.ts`
 * لما لا يقبل صنفاً (أيقونات lucide، مؤشّر التحميل، سمة التنقّل).
 * انحرافُ أحدهما يظهر أيقونةً بلونٍ لا يشبه ما حولها.
 */
describe('تطابق اللوحتين', () => {
  const css = read('global.css');

  /** قيمة رمز CSS بصيغة `#RRGGBB`. */
  function cssToken(name: string): string {
    const match = css.match(new RegExp(`--color-${name}:\\s*([\\d ]+);`));
    assert.ok(match, `رمز مفقود في global.css: --color-${name}`);
    const parts = match[1].trim().split(/\s+/).map(Number);
    assert.equal(parts.length, 3, `--color-${name} ليس ثلاثة مكوّنات`);
    return `#${parts.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  }

  const TOKENS: ReadonlyArray<readonly [string, string]> = [
    ['cover', palette.cover],
    ['cover-deep', palette.coverDeep],
    ['on-cover', palette.onCover],
    ['paper', palette.paper],
    ['card', palette.card],
    ['recess', palette.recess],
    ['rule', palette.rule],
    ['rule-strong', palette.ruleStrong],
    ['ink', palette.ink],
    ['ink-soft', palette.inkSoft],
    ['ink-faint', palette.inkFaint],
    ['margin', palette.margin],
    ['credit', palette.credit],
    ['debit', palette.debit],
    ['warn', palette.warn],
  ];

  for (const [token, value] of TOKENS) {
    test(`--color-${token} يطابق اللوحة`, () => {
      assert.equal(cssToken(token), value.toUpperCase());
    });
  }

  test('الرموز القديمة محذوفة من global.css', () => {
    for (const old of [
      'primary', 'secondary', 'accent', 'success', 'danger', 'warning',
      'hero', 'base', 'surface', 'glass', 'overlay',
    ]) {
      assert.ok(
        !new RegExp(`--color-${old}\\b`).test(css),
        `رمز قديم باقٍ: --color-${old}`,
      );
    }
  });
});

describe('استعمال اللوحة في المكوّنات', () => {
  test('الزرّ الرئيسي أصفر بنصّ داكن', () => {
    const button = read('src/components/ui/Button.tsx');
    assert.match(button, /primary: '[^']*\bbg-cover'/);
    assert.match(button, /text-cover-fg/);
  });

  test('تعبئة الاختيار تبقى ساطعة بعلامةٍ داكنة', () => {
    const selection = read('src/components/ui/Selection.tsx');
    assert.match(selection, /activeColor=\{palette\.cover\}/);
    assert.match(selection, /markColor=\{palette\.onCover\}/);
  });

  test('ألوان الشريط مشتقّة من اللوحة لا مكتوبة', () => {
    const ledger = read('src/utils/ledger.ts');
    assert.match(ledger, /color: palette\.credit/);
    assert.match(ledger, /color: palette\.debit/);
    assert.ok(
      !/color: '#[0-9A-Fa-f]{6}'/.test(ledger),
      'لونٌ مكتوب يدوياً عاد إلى ledger.ts — سينحرف عن اللوحة',
    );
  });
});

/**
 * الاسم: «الكراسة الصفرا».
 *
 * مصدره `src/lib/brand.ts`. وما لا يستطيع استيراده — app.json والصفحة
 * وملف الويب — يُقارَن به هنا، فانحرافُ أحدها يُسقط الاختبار.
 */
describe('اسم التطبيق', () => {
  test('الاسم معرَّف في موضع واحد', () => {
    assert.equal(APP_NAME, 'الكراسة الصفرا');
    assert.ok(APP_TAGLINE.length > 0);
    assert.ok(APP_DESCRIPTION.length > 0);
  });

  test('app.json يحمل الاسم', () => {
    const app = JSON.parse(read('app.json'));
    assert.equal(app.expo.name, APP_NAME);
  });

  test('عنوان الصفحة ووسوم المشاركة تحمل الاسم', () => {
    const html = read('public/index.html');
    assert.match(html, new RegExp(`<title>${APP_NAME}</title>`));
    for (const tag of [
      `property="og:title" content="${APP_NAME}"`,
      `property="og:site_name" content="${APP_NAME}"`,
      `name="twitter:title" content="${APP_NAME}"`,
      `name="application-name" content="${APP_NAME}"`,
    ]) {
      assert.ok(html.includes(tag), `وسم مفقود: ${tag}`);
    }
    assert.ok(html.includes(APP_DESCRIPTION), 'الوصف لا يطابق brand.ts');
  });

  test('ملف الويب يحمل الاسم واللون ومسارات نسبية', () => {
    const manifest = JSON.parse(read('public/manifest.json'));

    assert.equal(manifest.name, APP_NAME);
    assert.equal(manifest.description, APP_DESCRIPTION);
    assert.equal(manifest.theme_color, palette.cover);
    assert.equal(manifest.background_color, palette.paper);
    assert.equal(manifest.dir, 'rtl');
    assert.equal(manifest.lang, 'ar');
    // نسبية إلى ملف الويب نفسه، فتعمل من أي مسار استضافة.
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
  });

  test('أيقونات ملف الويب نسبية، 192 و512، بغرض any وحده', () => {
    // لا maskable حتى توجد أيقونة بهامش أمان مناسب.
    const { icons } = JSON.parse(read('public/manifest.json'));
    assert.deepEqual(
      icons.map((icon: { src: string; sizes: string; purpose: string }) => [
        icon.src,
        icon.sizes,
        icon.purpose,
      ]),
      [
        ['icon-192.png', '192x192', 'any'],
        ['icon-512-web.png', '512x512', 'any'],
      ],
    );
  });

  test('الصفحة تربط ملف الويب بمسارٍ نسبي', () => {
    const html = read('public/index.html');
    assert.ok(
      html.includes('<link rel="manifest" href="manifest.json" />'),
      'رابط ملف الويب مفقود أو غير نسبي',
    );
  });

  test('القالب بلا CSP، ومشغّل البناء يحقنها بعد التصدير', () => {
    const html = read('public/index.html');
    const script = read('scripts/expo.js');

    // خادم التطوير يقرأ القالب نفسه، فلا سياسة فيه.
    assert.ok(
      !/http-equiv=["']Content-Security-Policy["']/i.test(html),
      'وسم CSP عاد إلى القالب',
    );
    // موضع الحقن موجود في القالب، وإلا فشل كل تصدير.
    assert.ok(html.includes('<meta charset="utf-8" />'));
    assert.match(script, /const CSP_META = `<meta\s+http-equiv="Content-Security-Policy"/);
    assert.match(script, /html\.replace\(anchor, \(\) => `\$\{anchor\}\\n    \$\{CSP_META\}`\)/);
    // بعد نجاح تصدير الويب وحده، وفشل الحقن يُفشل البناء.
    assert.match(
      script,
      /if \(code === 0 && webExport && !injectCsp\(outputDir\(args\)\)\) \{\s*process\.exit\(1\);/,
    );
  });

  test('الصفحة تثبّت darkMode على class قبل وصول أنماط NativeWind', () => {
    // بدونها يرمي وضع التطوير "Cannot manually set color scheme".
    assert.match(
      read('public/index.html'),
      /html:root \{\s*--css-interop-darkMode: class dark;\s*\}/,
    );
  });

  test('لا اسم قديم باقياً في الواجهة', () => {
    // «نقوط» تبقى اسماً للهدايا في النصوص، لكن لا تبقى اسماً للتطبيق.
    for (const [file, pattern] of [
      ['src/screens/AuthScreen.tsx', /text-display text-ink">نقوط</],
      ['src/components/BiometricGate.tsx', /نقوط مقفل/],
      ['src/lib/biometrics.ts', /افتح نقوط ببصمتك/],
      ['src/components/brand/AppLogo.tsx', /accessibilityLabel="نقوط"/],
    ] as const) {
      assert.ok(!pattern.test(read(file)), `${file}: الاسم القديم باقٍ`);
    }
  });

  test('الاسم يُقرأ من brand.ts لا يُكتب في المكوّنات', () => {
    for (const file of [
      'src/components/brand/AppLogo.tsx',
      'src/components/BiometricGate.tsx',
      'src/screens/AuthScreen.tsx',
      'src/lib/biometrics.ts',
    ]) {
      assert.match(
        read(file),
        /from '@\/lib\/brand'/,
        `${file} لا يستورد الاسم`,
      );
    }
  });
});
