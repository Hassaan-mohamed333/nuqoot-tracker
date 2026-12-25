import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  AI_CONSENT_BODY,
  AI_CONSENT_DECLINE_NOTE,
  AI_CONSENT_STORAGE_KEY,
  AI_CONSENT_VERSION,
  hasAcceptedAiConsent,
} from '../src/lib/policy.ts';

const SCREEN = readFileSync(
  path.join(import.meta.dirname, '..', 'src', 'screens', 'SmartInputScreen.tsx'),
  'utf8',
);

describe('موافقة الذكاء الاصطناعي في الإدخال الذكي', () => {
  test('النص يغطّي ما يغادر الجهاز فعلاً', () => {
    assert.match(AI_CONSENT_BODY, /الصورة|صورة الإيصال/);
    assert.match(AI_CONSENT_BODY, /النصّ/);
    assert.match(AI_CONSENT_BODY, /تسجيلك الصوتي/);
    assert.match(AI_CONSENT_BODY, /أسماء جهات الاتصال/);
    assert.match(AI_CONSENT_BODY, /لا تُرسَل قائمة جهاتك كاملةً/);
  });

  test('النسخة رُفعت: من وافق على v1 يُسأل مجدداً', async () => {
    assert.equal(AI_CONSENT_VERSION, 'ai-consent-v2');
    const old = {
      get: async (key: string) =>
        key === AI_CONSENT_STORAGE_KEY
          ? JSON.stringify({ accepted: true, version: 'ai-consent-v1', at: 'x' })
          : null,
      set: async () => undefined,
    };
    assert.equal(await hasAcceptedAiConsent(old), false);
    const current = {
      get: async () =>
        JSON.stringify({ accepted: true, version: AI_CONSENT_VERSION, at: 'x' }),
      set: async () => undefined,
    };
    assert.equal(await hasAcceptedAiConsent(current), true);
  });

  test('الشاشة تطلب الموافقة قبل التسجيل وقبل أي إرسال', () => {
    assert.match(SCREEN, /useAiConsent\(\)/);
    assert.match(SCREEN, /\{gate\}/);
    const run = SCREEN.slice(SCREEN.indexOf('async function runParse'));
    assert.ok(
      run.indexOf('ensureConsent()') < run.indexOf('await smartParse('),
      'الموافقة يجب أن تسبق smartParse',
    );
    const rec = SCREEN.slice(
      SCREEN.indexOf('async function startRecording'),
      SCREEN.indexOf('async function stopRecordingAndParse'),
    );
    assert.ok(rec.indexOf('ensureConsent()') < rec.indexOf('recorder.record()'));
  });

  test('الرفض يترك مساراً يدوياً: تحليل محلي للنص بلا إرسال', () => {
    const run = SCREEN.slice(SCREEN.indexOf('async function runParse'));
    const declined = run.slice(0, run.indexOf('await smartParse('));
    assert.match(declined, /parseTransactionText\(input\.text, knownNames\)/);
    assert.match(AI_CONSENT_DECLINE_NOTE, /يدوياً/);
  });
});
