import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '..');
const read = (...p: string[]) => readFileSync(path.join(ROOT, ...p), 'utf8');

describe('حشوة شريط التبويب العائم', () => {
  const TAB_BAR = read('src', 'lib', 'tabBar.ts');
  const NAV = read('src', 'navigation', 'RootNavigator.tsx');

  test('الشريط وحشوة القوائم من مصدر واحد', () => {
    assert.match(NAV, /height: TAB_BAR_HEIGHT/);
    assert.match(NAV, /marginBottom: tabBarMarginBottom\(/);
    assert.match(TAB_BAR, /TAB_BAR_HEIGHT \+ tabBarMarginBottom\(safeBottom\)/);
  });

  test('الشريط مفصول عن الصفحة بحدّ rule-strong بلا ظلّ ولا لون خام', () => {
    const block = NAV.slice(NAV.indexOf('tabBarStyle: {'), NAV.indexOf('tabBarItemStyle'));
    assert.match(block, /borderWidth: 1/);
    assert.match(block, /borderColor: palette\.ruleStrong/);
    assert.match(block, /shadowOpacity: 0/);
    assert.ok(!/#[0-9a-fA-F]{3,8}/.test(block), 'لون خام في tabBarStyle');
  });

  test('كل شاشة تبويب تستعمل useTabBarInset لا رقماً ثابتاً', () => {
    for (const file of ['HomeScreen', 'ContactsListScreen', 'EventsScreen']) {
      const src = read('src', 'screens', `${file}.tsx`);
      assert.match(src, /useTabBarInset\(\)/, `${file} لا تستعمل المصدر المشترك`);
      assert.match(src, /paddingBottom: tabBarInset/, `${file} بلا حشوة سفلية`);
      assert.ok(!/\bpb-(28|32|36|40)\b|paddingBottom: 1\d\d/.test(src), `${file} فيها رقم ثابت`);
    }
  });

  test('الفهرس الأبجدي لا يحمل 76 ثابتة', () => {
    const src = read('src', 'components', 'AlphabetIndex.tsx');
    assert.match(src, /useTabBarInset\(\)/);
    assert.ok(!/\+ 76/.test(src));
  });
});
