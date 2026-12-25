import { normalizeArabic } from '@/utils/contactMatch';

/**
 * هل يصلح ما أنتجه النموذج اسماً لجهة اتصال؟
 *
 * النموذج مأمور بأن يضع الاسم «كما نطقه المستخدم» حين لا يطابق أحداً، فقد
 * يعيد الجملة كلّها («ابراهيم سجل اني دفعت 30 ج»). إنشاء جهة بهذا الاسم
 * يلوّث القائمة ويظهر في كل صفّ حركة، فيُرفض قبل الإنشاء.
 */

/** أكثر من هذا ليس اسم شخص: «عبد الرحمن بن محمد الفلاني» خمس كلمات. */
export const MAX_NAME_WORDS = 5;
export const MAX_NAME_CHARS = 40;

/** أفعال وكلمات مبلغ لا تكون جزءاً من اسم (بعد التوحيد: همزات، ة→ه). */
const NON_NAME_WORDS = new Set(
  [
    'سجل', 'سجلي', 'اسجل', 'دفعت', 'دفع', 'ادفع', 'اخدت', 'اخذت', 'خدت',
    'استلمت', 'قبضت', 'اعطيت', 'عطيت', 'نقطت', 'نقطه', 'حولت', 'سلفت',
    'اني', 'انني', 'اللي', 'جنيه', 'جنية', 'جنيها', 'ج', 'ريال', 'درهم',
    'دولار', 'egp', 'sar', 'usd', 'paid', 'gave', 'received', 'took',
  ].map(normalizeArabic),
);

export type NameVerdict =
  | { ok: true; name: string }
  | { ok: false; reason: 'empty' | 'too_long' | 'has_amount' | 'has_verb' };

export function assessContactName(raw: string | null | undefined): NameVerdict {
  const name = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return { ok: false, reason: 'empty' };

  const tokens = normalizeArabic(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

  if (name.length > MAX_NAME_CHARS || tokens.length > MAX_NAME_WORDS) {
    return { ok: false, reason: 'too_long' };
  }
  // أي رقم (لاتيني أو هندي): الأسماء لا تحمل مبالغ.
  if (/[\p{N}]/u.test(name)) return { ok: false, reason: 'has_amount' };
  if (tokens.some((token) => NON_NAME_WORDS.has(token))) {
    return { ok: false, reason: 'has_verb' };
  }
  return { ok: true, name };
}

/**
 * رسالة رفض إن كانت الأداة ستُنشئ جهة اتصال باسم لا يُوثق به، وإلا null.
 * الاسم المطابق لجهة قائمة (`isKnown`) لا يُفحص: هي من المستخدم لا من النموذج.
 */
export function untrustedNewName(
  action: { tool: string; contactName?: string | null; name?: string | null },
  isKnown: (name: string) => boolean,
): string | null {
  let raw: string | null | undefined;
  if (action.tool === 'createTransaction') {
    raw = action.contactName;
    if (raw && isKnown(raw)) return null;
  } else if (action.tool === 'createContact') {
    raw = action.name;
  } else {
    return null;
  }
  return assessContactName(raw).ok ? null : untrustedNameMessage(raw ?? '');
}

/** رسالة للمستخدم تطلب اسماً واضحاً بدل إنشاء جهة بما لا يُوثق به. */
export function untrustedNameMessage(raw: string): string {
  const shown = raw.trim().length > 30 ? `${raw.trim().slice(0, 30)}…` : raw.trim();
  return `مش متأكد إن «${shown}» اسم شخص، فمعملتش جهة اتصال. اكتب الاسم لوحده وأعد المحاولة.`;
}
