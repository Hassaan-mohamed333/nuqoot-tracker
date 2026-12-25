import { SUPPORT_EMAIL } from '@/lib/policy';

export interface ProblemReportContext {
  /** من app.json: رقم إصدار التطبيق. */
  appVersion: string;
  /** `Platform.OS`: android أو ios أو web. */
  platform: string;
  /** `Platform.Version`: إصدار النظام (رقم على أندرويد، نصّ على iOS). */
  osVersion?: string | number | null;
}

/**
 * رابط mailto لبلاغ مشكلة عامّة، معبّأ مسبقاً.
 *
 * يحمل الإصدار والمنصة وحدهما: لا معرّف مستخدم ولا بريد ولا بيانات مالية.
 * المستخدم يكتب وصف المشكلة في الفراغ الذي نتركه له في أعلى المتن.
 */
export function buildProblemMailto(context: ProblemReportContext): string {
  const os = context.osVersion != null && context.osVersion !== '' ? ` ${context.osVersion}` : '';
  const body = [
    'اكتب هنا ما حدث وما كنت تحاول فعله:',
    '',
    '',
    '— — —',
    `إصدار التطبيق: ${context.appVersion}`,
    `المنصة: ${context.platform}${os}`,
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    'بلاغ مشكلة — الكراسة الصفرا',
  )}&body=${encodeURIComponent(body)}`;
}
