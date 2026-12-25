import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '..');
const read = (...parts: string[]) =>
  readFileSync(path.join(ROOT, ...parts), 'utf8');

describe('ميزانية التفكير لكل نداء', () => {
  const shared = read('supabase', 'functions', '_shared', 'gemini.ts');
  const parse = read('supabase', 'functions', 'parse-transaction', 'index.ts');
  const scan = read('supabase', 'functions', 'scan-receipt', 'index.ts');

  test('الافتراضي في generateJson لا يضيف thinkingConfig', () => {
    // الإضافة مشروطة بوجود الخيار، فمن لا يمرّره يبقى على افتراض الطراز.
    assert.match(shared, /options\.thinkingBudget === undefined \|\| omitThinking\s*\?\s*\{\}/);
    assert.match(shared, /thinkingConfig: \{ thinkingBudget: options\.thinkingBudget \}/);
  });

  test('parse-transaction وحده يعطّل التفكير', () => {
    assert.match(parse, /\{ thinkingBudget: 0 \}/);
    assert.ok(!/thinkingBudget/.test(scan), 'scan-receipt يجب ألّا يمرّر الخيار');
  });
});
