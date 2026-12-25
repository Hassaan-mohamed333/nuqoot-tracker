/**
 * أيّ أسماء جهات الاتصال وردت في النص المكتوب.
 *
 * يُستعمل قبل إرسال شيء إلى الذكاء الاصطناعي: لا تغادر الجهاز إلا الأسماء
 * التي ذكرها المستخدم فعلاً، لا قائمة جهاته كلّها.
 */

/** أقصى عدد أسماء يُرسَل: جملة واحدة لا تذكر أكثر من هذا فعلاً. */
export const MAX_SENT_NAMES = 5;

/** أقصر كلمة من الاسم تكفي وحدها للمطابقة (يمنع «بن» و«أبو» وأخواتها). */
const MIN_TOKEN_CHARS = 3;

/** حروف تلتصق بأول الاسم: لأحمد، بأحمد، وأحمد، فأحمد، كأحمد. */
const PREFIX_CHARS = new Set(['ل', 'ب', 'و', 'ف', 'ك']);

/** يوحّد الشكل: بلا تشكيل ولا تطويل، وهمزات الألف والياء والتاء المربوطة. */
export function normalizeArabic(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}

function words(value: string): string[] {
  return normalizeArabic(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** كلمة النص هي الاسم نفسه، أو الاسم بحرف جرّ أو عطف ملتصق به (حرفان كحدّ أقصى). */
function wordMatchesToken(word: string, token: string): boolean {
  if (word === token) return true;
  if (word.length > token.length + 2 || !word.endsWith(token)) return false;
  const prefix = word.slice(0, word.length - token.length);
  return [...prefix].every((char) => PREFIX_CHARS.has(char));
}

export function namesMentionedIn(
  text: string,
  names: readonly string[],
  limit: number = MAX_SENT_NAMES,
): string[] {
  const textWords = words(text);
  if (textWords.length === 0) return [];
  const haystack = ` ${textWords.join(' ')} `;
  const found: string[] = [];

  for (const name of names) {
    if (found.length >= limit) break;
    const tokens = words(name);
    if (tokens.length === 0) continue;

    // الاسم كاملاً كما كُتب، أو إحدى كلماته الطويلة كفاية.
    const whole = ` ${tokens.join(' ')} `;
    const hit =
      haystack.includes(whole) ||
      tokens.some(
        (token) =>
          token.length >= MIN_TOKEN_CHARS &&
          textWords.some((word) => wordMatchesToken(word, token)),
      );
    if (hit) found.push(name);
  }
  return found;
}
