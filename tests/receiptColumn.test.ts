import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const schema = readFileSync('supabase/schema.sql', 'utf8');
const addScreen = readFileSync('src/screens/AddTransactionScreen.tsx', 'utf8');

describe('عمود receipt_url في جدول الحركات (T65)', () => {
  test('التطبيق بيكتب receipt_url', () => {
    assert.match(addScreen, /receipt_url:/);
  });

  test('schema.sql بيعرّف العمود على public.transactions', () => {
    assert.match(
      schema,
      /alter table public\.transactions\s+add column if not exists receipt_url text;/,
    );
  });
});
