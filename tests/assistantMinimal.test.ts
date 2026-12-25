import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  MAX_ASSISTANT_NAMES,
  MAX_HISTORY_TURNS,
  buildAssistantContext,
  trimHistory,
} from '../src/utils/assistantContext.ts';

const ROOT = path.join(import.meta.dirname, '..');
const read = (...p: string[]) => readFileSync(path.join(ROOT, ...p), 'utf8');

const CONTACTS = ['أحمد حسّان', 'سارة محمود', 'محمد علي', 'منى إبراهيم', 'ياسر'];

describe('ما يغادر الجهاز مع المساعد', () => {
  test('الأسماء: ما ذكرته الرسالة الحالية فقط', () => {
    const ctx = buildAssistantContext({
      message: 'سجل 50 لسارة',
      contactNames: CONTACTS,
    });
    assert.deepEqual(ctx.contactNames, ['سارة محمود']);
  });

  test('رسالة بلا أسماء: لا اسم يخرج، ولا قائمة كاملة', () => {
    const ctx = buildAssistantContext({ message: 'كام رصيدي', contactNames: CONTACTS });
    assert.deepEqual(ctx.contactNames, []);
  });

  test('سقف الأسماء عشرة', () => {
    const many = Array.from({ length: 40 }, (_, i) => (i === 0 ? 'سامي' : `سامي ${i}`));
    const ctx = buildAssistantContext({ message: 'سجل لسامي', contactNames: many });
    assert.equal(ctx.contactNames.length, MAX_ASSISTANT_NAMES);
    assert.equal(MAX_ASSISTANT_NAMES, 10);
  });

  test('المناسبة: المعرّف والعنوان فقط، ولا حقول أخرى', () => {
    const ctx = buildAssistantContext({
      message: 'ملخص',
      contactNames: [],
      openEvent: { id: 'e1', title: 'فرح أحمد', extra: 'x' } as {
        id: string;
        title: string;
      },
    });
    assert.deepEqual(ctx.openEvent, { id: 'e1', title: 'فرح أحمد' });
    assert.deepEqual(Object.keys(ctx).sort(), ['contactNames', 'openEvent']);
  });

  test('لا مناسبة مفتوحة: لا مفتاح للمناسبة', () => {
    const ctx = buildAssistantContext({ message: 'مرحبا', contactNames: [] });
    assert.equal('openEvent' in ctx, false);
  });

  test('السجلّ: آخر ست دورات، يبدأ بسؤال مستخدم', () => {
    const turns = Array.from({ length: 20 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'model') as 'user' | 'model',
      text: `t${i}`,
    }));
    const out = trimHistory(turns);
    assert.equal(MAX_HISTORY_TURNS, 6);
    assert.ok(out.length <= 6);
    assert.equal(out[0].role, 'user');
    assert.equal(out[out.length - 1].text, 't19');
  });

  test('القصّ لا يترك ردّ أداة في أول السجلّ', () => {
    const turns = [
      { role: 'user' as const, text: 'q1' },
      { role: 'model' as const, functionCall: { name: 'a' } },
      { role: 'user' as const, functionResponse: { name: 'a', response: {} } },
      { role: 'model' as const, text: 'r' },
      { role: 'user' as const, text: 'q2' },
      { role: 'model' as const, text: 'r2' },
    ];
    // آخر 4 تبدأ بردّ أداة ثم نموذج: تُسقَط حتى أول سؤال مستخدم.
    const out = trimHistory(turns, 4);
    assert.equal(out[0].text, 'q2');
  });

  test('الخادم يطبّق الحدود نفسها ولا يقبل قوائم المناسبات', () => {
    const fn = read('supabase', 'functions', 'assistant', 'index.ts');
    assert.match(fn, /const MAX_TURNS = 6;/);
    assert.match(fn, /const MAX_CONTEXT_NAMES = 10;/);
    assert.doesNotMatch(fn, /eventTitles/);
    assert.match(fn, /parseOpenEvent\(context\?\.openEvent\)/);
  });

  test('العميل لا يرسل قوائم كاملة', () => {
    const hook = read('src', 'hooks', 'useAppAssistant.ts');
    assert.doesNotMatch(hook, /eventTitles/);
    // السياق يمرّ حصراً عبر buildAssistantContext، لا كائن حرفي بقوائم كاملة.
    assert.match(hook, /processUserCommand\(\s*history\.current,\s*buildAssistantContext\(/);
    assert.match(hook, /buildAssistantContext\(/);
    assert.match(hook, /trimHistory\(/);
  });
});
