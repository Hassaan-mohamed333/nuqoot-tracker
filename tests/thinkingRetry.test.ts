import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { afterEach, before, describe, test } from 'node:test';

/**
 * مسار إعادة المحاولة بلا حقل التفكير. gemini.ts يُكتب لـ Deno، فنزرع
 * `Deno.env` و`fetch` قبل استيراده، ونتحقّق من الطلبات الفعلية.
 */

type Call = { url: string; body: Record<string, unknown> };
type Reply = { status: number; text: string };

const calls: Call[] = [];
let replies: Reply[] = [];
const realFetch = globalThis.fetch;

const OK_BODY = JSON.stringify({
  candidates: [
    { finishReason: 'STOP', content: { parts: [{ text: '{"amount":5}' }] } },
  ],
});

function stubFetch() {
  globalThis.fetch = (async (url: string, init: { body: string }) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    const next = replies.shift() ?? { status: 200, text: OK_BODY };
    return new Response(next.text, { status: next.status });
  }) as unknown as typeof fetch;
}

type GenerateJson = <T>(
  parts: unknown[],
  schema: Record<string, unknown>,
  system: string,
  options?: { thinkingBudget?: number },
) => Promise<T>;
let generateJson: GenerateJson;

before(async () => {
  (globalThis as { Deno?: unknown }).Deno = {
    env: {
      get: (name: string) =>
        ({ GEMINI_API_KEY: 'test-key', GEMINI_MAX_ROUNDS: '1' })[name],
    },
  };
  // الملف يستعمل «parameter properties» التي لا يدعمها وضع الحذف فقط،
  // فنحوّله بالتحويل الكامل ثم نستورده من data: URL (لا استيرادات فيه).
  const source = readFileSync(
    path.join(import.meta.dirname, '..', 'supabase', 'functions', '_shared', 'gemini.ts'),
    'utf8',
  );
  const js = stripTypeScriptTypes(source, { mode: 'transform' });
  const mod = await import(
    `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`
  );
  generateJson = mod.generateJson as GenerateJson;
});

afterEach(() => {
  calls.length = 0;
  replies = [];
  globalThis.fetch = realFetch;
});

const PARTS = [{ text: 'دفعت 5' }];
const SCHEMA = { type: 'object' };

function genConfig(call: Call) {
  return call.body.generationConfig as Record<string, unknown>;
}

describe('رفض حقل التفكير لا يكسر النداء', () => {
  test('400 يسمّي thinkingBudget: إعادة واحدة بلا الحقل وكل ما عداه كما هو', async () => {
    stubFetch();
    replies = [
      {
        status: 400,
        text: 'Invalid JSON payload received. Unknown name "thinkingBudget" at generation_config.thinking_config',
      },
    ];
    const out = await generateJson<{ amount: number }>(PARTS, SCHEMA, 'sys', {
      thinkingBudget: 0,
    });
    assert.equal(out.amount, 5);
    assert.equal(calls.length, 2);
    assert.deepEqual(genConfig(calls[0]).thinkingConfig, { thinkingBudget: 0 });
    assert.equal('thinkingConfig' in genConfig(calls[1]), false);

    // كل ما عدا الحقل المحذوف متطابق حرفاً بحرف.
    const strip = (call: Call) => {
      const { thinkingConfig: _omit, ...rest } = genConfig(call);
      return { ...call.body, generationConfig: rest };
    };
    assert.deepEqual(strip(calls[1]), strip(calls[0]));
    assert.equal(calls[1].url, calls[0].url, 'الطراز نفسه');
  });

  test('thinkingLevel كذلك', async () => {
    stubFetch();
    replies = [{ status: 400, text: '"thinking_level" is not supported by this model' }];
    await generateJson(PARTS, SCHEMA, 'sys', { thinkingBudget: 0 });
    assert.equal(calls.length, 2);
    assert.equal('thinkingConfig' in genConfig(calls[1]), false);
  });

  test('400 لسبب آخر لا يُعاد', async () => {
    stubFetch();
    replies = [{ status: 400, text: 'responseSchema is invalid' }];
    await assert.rejects(
      generateJson(PARTS, SCHEMA, 'sys', { thinkingBudget: 0 }),
      /400/,
    );
    assert.equal(calls.length, 1);
  });

  test('رفض ثانٍ بعد الحذف لا يدور: الفشل يظهر', async () => {
    stubFetch();
    const reject = { status: 400, text: 'thinkingBudget not allowed' };
    replies = [reject, reject];
    await assert.rejects(generateJson(PARTS, SCHEMA, 'sys', { thinkingBudget: 0 }), /400/);
    assert.equal(calls.length, 2);
  });

  test('من لا يمرّر الخيار لا يُعاد له أصلاً', async () => {
    stubFetch();
    replies = [{ status: 400, text: 'thinkingBudget' }];
    await assert.rejects(generateJson(PARTS, SCHEMA, 'sys'), /400/);
    assert.equal(calls.length, 1);
    assert.equal('thinkingConfig' in genConfig(calls[0]), false);
  });
});
