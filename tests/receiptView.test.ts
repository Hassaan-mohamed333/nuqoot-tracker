import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const sheet = readFileSync('src/components/TransactionEditSheet.tsx', 'utf8');

describe('عرض الإيصال في ورقة تعديل الحركة (T66)', () => {
  test('الورقة بتستورد getReceiptUrl من المستودع', () => {
    assert.match(
      sheet,
      /import\s*\{[^}]*\bgetReceiptUrl\b[^}]*\}\s*from\s*'@\/lib\/repository'/,
    );
  });

  test('الضغط بينادي getReceiptUrl ويفتح الرابط بـ Linking.openURL', () => {
    assert.match(sheet, /getReceiptUrl\(path\)/);
    assert.match(sheet, /Linking\.openURL\(url\)/);
  });

  test('زرار «عرض الإيصال» مشروط على receipt_url', () => {
    assert.match(
      sheet,
      /\{transaction\?\.receipt_url \? \(\s*<Button\s+title="عرض الإيصال"/,
    );
  });

  test('رابط فاضي بيعرض «الإيصال غير متاح حاليًا»', () => {
    assert.match(sheet, /if \(!url\)\s*\{\s*notify\([^)]*'الإيصال غير متاح حاليًا'\)/);
  });
});
