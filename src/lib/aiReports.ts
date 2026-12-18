/**
 * تسجيل بلاغ عن محتوى ولّده الذكاء الاصطناعي (شرط Google Play).
 *
 * النصّ نفسه لا يُخزَّن: قد يحمل أسماء ومبالغ من دفتر المستخدم، فلا يخرج
 * من هنا إلا بصمته.
 *
 * وحدة نقيّة: التجزئة والإدراج يُمرَّران من المستودع، فتُختبر تحت node.
 */

import { ValidationError } from '@/lib/validation';

/** الموضع الذي ظهر فيه الردّ. القيم مطابقة لقيد `surface` في schema.sql. */
export type AiReportSurface = 'assistant' | 'receipt_scan';

/** الصفّ المُرسَل. بلا user_id: تملؤه قاعدة البيانات من `auth.uid()`. */
export interface AiReportRow {
  surface: AiReportSurface;
  text_hash: string;
}

export interface AiReportDeps {
  /** هل توجد جلسة تقبلها RLS الآن؟ */
  canWrite: boolean;
  /** SHA-256 بصيغة hex. */
  hash: (text: string) => Promise<string>;
  insert: (row: AiReportRow) => Promise<void>;
}

/** يرمي عند أي تعذّر، فلا يُقال للمستخدم «اتسجّل» والبلاغ لم يصل. */
export async function recordAiReport(
  surface: AiReportSurface,
  text: string,
  deps: AiReportDeps,
): Promise<void> {
  if (!deps.canWrite) {
    throw new ValidationError([
      {
        field: 'session',
        code: 'no_session',
        message: 'يلزم تسجيل الدخول لإرسال البلاغ.',
      },
    ]);
  }
  await deps.insert({ surface, text_hash: await deps.hash(text) });
}
