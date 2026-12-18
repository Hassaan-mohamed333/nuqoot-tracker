import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  recordAiReport,
  type AiReportDeps,
  type AiReportRow,
} from '../src/lib/aiReports.ts';

const sha256 = async (text: string) =>
  createHash('sha256').update(text).digest('hex');

function deps(canWrite: boolean) {
  const rows: AiReportRow[] = [];
  const value: AiReportDeps = {
    canWrite,
    hash: sha256,
    insert: async (row) => {
      rows.push(row);
    },
  };
  return { rows, value };
}

describe('بلاغ عن ردّ الذكاء الاصطناعي', () => {
  test('يسجّل الموضع وبصمة النصّ فقط', async () => {
    const { rows, value } = deps(true);
    await recordAiReport('assistant', 'ردّ فيه اسم سامي و500', value);
    assert.deepEqual(rows, [
      {
        surface: 'assistant',
        text_hash: await sha256('ردّ فيه اسم سامي و500'),
      },
    ]);
  });

  test('بلا جلسة يرفض ولا يدرج', async () => {
    const { rows, value } = deps(false);
    await assert.rejects(
      recordAiReport('receipt_scan', 'x', value),
      /يلزم تسجيل الدخول/,
    );
    assert.equal(rows.length, 0);
  });

  test('فشل الإدراج يصل إلى المستدعي', async () => {
    const { value } = deps(true);
    value.insert = async () => {
      throw new Error('insert failed');
    };
    await assert.rejects(recordAiReport('assistant', 'x', value), /insert failed/);
  });

  test('الزرّ موصول في المساعد وفي نتيجة الإيصال', () => {
    const read = (file: string) =>
      readFileSync(path.join(import.meta.dirname, '..', file), 'utf8');
    assert.match(
      read('src/components/Assistant/AssistantModal.tsx'),
      /<ReportAiButton surface="assistant"/,
    );
    assert.match(
      read('src/screens/ScanReceiptScreen.tsx'),
      /<ReportAiButton surface="receipt_scan"/,
    );
  });
});
