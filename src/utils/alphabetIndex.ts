/** أقل عدد حروف موجودة فعلاً ليستحق الفهرس الأبجدي أن يظهر. */
export const MIN_INDEX_LETTERS = 5;

/** هل يُعرض الفهرس الأبجدي؟ أقل من الحدّ = لا يُعرض ولا يُحجز له مكان. */
export function shouldShowAlphabetIndex(letters: readonly string[]): boolean {
  return new Set(letters).size >= MIN_INDEX_LETTERS;
}
