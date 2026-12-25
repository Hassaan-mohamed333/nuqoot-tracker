import { normalizeArabic } from '@/utils/contactMatch';

interface Searchable {
  full_name: string;
  phone?: string | null;
  relation?: string | null;
}

/**
 * بحث جهات الاتصال: الاسم والصلة بعد توحيد الهمزات والتاء المربوطة والتشكيل
 * («احمد» تجد «أحمد»، «فاطمه» تجد «فاطمة»)، والهاتف كما كُتب.
 */
export function searchContacts<T extends Searchable>(rows: T[], query: string): T[] {
  const term = query.trim();
  if (!term) return rows;
  const folded = normalizeArabic(term);
  return rows.filter(
    (contact) =>
      normalizeArabic(contact.full_name).includes(folded) ||
      (contact.phone ?? '').includes(term) ||
      normalizeArabic(contact.relation ?? '').includes(folded),
  );
}
