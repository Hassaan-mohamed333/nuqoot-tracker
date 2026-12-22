import { palette } from '@/lib/palette';
import type {
  Contact,
  ContactSection,
  ContactWithSummary,
  LedgerStatus,
  LedgerSummary,
  Transaction,
} from '@/types';

export const DEFAULT_CURRENCY = 'EGP';

/**
 * قاعدة الألوان المطلوبة:
 *   net > 0  -> أخضر (دائن)
 *   net < 0  -> أحمر (مدين)
 *   net = 0  -> رمادي (متعادل)
 */
export function getLedgerStatus(net: number): LedgerStatus {
  if (net > 0) return 'credit';
  if (net < 0) return 'debit';
  return 'settled';
}

interface StatusTheme {
  /** التسمية العربية المعروضة للمستخدم. */
  label: string;
  /** لون سداسي للاستخدام مع الأيقونات ومكوّنات لا تقبل className. */
  color: string;
  /** أصناف NativeWind للنص. */
  textClass: string;
  /** أصناف NativeWind للخلفية الفاتحة. */
  bgClass: string;
  /** أصناف NativeWind للحدود. */
  borderClass: string;
  /** مفتاح اللون في اللوحة، ومنه يُشتقّ `color`. */
  colorKey: 'success' | 'danger' | 'muted';
}

/*
 * `color` مشتقّ لا مكتوب.
 *
 * كان ثابتاً مكتوباً بجوار `colorKey`، فصار مصدراً ثانياً للحقيقة: تبديل
 * اللوحة إلى الكهرماني حرّك `success` و`danger` وترك هذه الثوابت على
 * قيمها القديمة، فظهرت أيقونة الشريط بأخضرَ لا يشبه الأخضر من حوله.
 * والاشتقاق يمنع تكرار ذلك أصلاً.
 */
const STATUS_THEME: Record<LedgerStatus, StatusTheme> = {
  credit: {
    label: 'دائن',
    color: palette.credit,
    colorKey: 'success',
    textClass: 'text-credit',
    bgClass: 'bg-credit/10',
    borderClass: 'border-credit/25',
  },
  debit: {
    label: 'مدين',
    color: palette.debit,
    colorKey: 'danger',
    textClass: 'text-debit',
    bgClass: 'bg-debit/10',
    borderClass: 'border-debit/25',
  },
  settled: {
    label: 'متعادل',
    color: palette.inkSoft,
    colorKey: 'muted',
    textClass: 'text-ink-soft',
    bgClass: 'bg-rule/40',
    borderClass: 'border-rule-strong',
  },
};

export function getStatusTheme(status: LedgerStatus): StatusTheme {
  return STATUS_THEME[status];
}

/** اختصار: نظرية اللون مباشرة من الصافي. */
export function getNetTheme(net: number): StatusTheme {
  return getStatusTheme(getLedgerStatus(net));
}

/** ملخص فارغ يُستخدم كقيمة ابتدائية. */
export function emptySummary(currency: string = DEFAULT_CURRENCY): LedgerSummary {
  return {
    totalIn: 0,
    totalOut: 0,
    net: 0,
    status: 'settled',
    transactionCount: 0,
    currency,
  };
}

/**
 * يحسب الملخص المحاسبي لمجموعة حركات.
 * الصافي = ما دفعته (OUT) - ما استلمته (IN).
 */
export function summarize(
  transactions: Transaction[],
  currency: string = DEFAULT_CURRENCY,
): LedgerSummary {
  let totalIn = 0;
  let totalOut = 0;

  for (const transaction of transactions) {
    const amount = Math.abs(transaction.amount);
    if (transaction.direction === 'IN') {
      totalIn += amount;
    } else {
      totalOut += amount;
    }
  }

  const net = totalOut - totalIn;

  return {
    totalIn,
    totalOut,
    net,
    status: getLedgerStatus(net),
    transactionCount: transactions.length,
    currency: transactions[0]?.currency ?? currency,
  };
}

/** يجمّع الحركات حسب جهة الاتصال. */
export function groupTransactionsByContact(
  transactions: Transaction[],
): Record<string, Transaction[]> {
  return transactions.reduce<Record<string, Transaction[]>>((acc, transaction) => {
    (acc[transaction.contact_id] ??= []).push(transaction);
    return acc;
  }, {});
}

/** يربط كل جهة اتصال بملخصها المالي. */
export function attachSummaries(
  contacts: Contact[],
  transactions: Transaction[],
  currency: string = DEFAULT_CURRENCY,
): ContactWithSummary[] {
  const grouped = groupTransactionsByContact(transactions);
  return contacts.map((contact) => ({
    ...contact,
    summary: summarize(grouped[contact.id] ?? [], currency),
  }));
}

const ARABIC_LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');
const LATIN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** الأبجدية الكاملة المدعومة في الفهرس الجانبي (عربي ثم A-Z ثم #). */
export const INDEX_ALPHABET: string[] = [...ARABIC_LETTERS, ...LATIN_LETTERS, '#'];

/** يوحّد أشكال الهمزة والألف والتاء المربوطة حتى لا تتفرق الأسماء في الفهرس. */
function normalizeArabicLetter(letter: string): string {
  if ('أإآا'.includes(letter)) return 'ا';
  if (letter === 'ة') return 'ه';
  if ('ىي'.includes(letter)) return 'ي';
  if (letter === 'ؤ') return 'و';
  if (letter === 'ئ') return 'ي';
  return letter;
}

/** يستخرج حرف الفهرسة لاسم ما (عربي أو لاتيني)، و«#» لأي شيء آخر. */
export function getIndexLetter(name: string): string {
  const first = name.trim().charAt(0);
  if (!first) return '#';

  const normalized = normalizeArabicLetter(first);
  if (ARABIC_LETTERS.includes(normalized)) return normalized;

  const upper = first.toUpperCase();
  if (LATIN_LETTERS.includes(upper)) return upper;

  return '#';
}

/** ترتيب أبجدي يحترم الترتيب العربي ثم اللاتيني. */
export function compareContacts(a: Contact, b: Contact): number {
  const letterA = getIndexLetter(a.full_name);
  const letterB = getIndexLetter(b.full_name);
  const rankA = INDEX_ALPHABET.indexOf(letterA);
  const rankB = INDEX_ALPHABET.indexOf(letterB);

  if (rankA !== rankB) return rankA - rankB;
  return a.full_name.localeCompare(b.full_name, 'ar');
}

/**
 * يبني أقسام قائمة جهات الاتصال مرتبة أبجدياً (A-Z / ا-ي).
 * تُعاد الأقسام غير الفارغة فقط، بنفس ترتيب INDEX_ALPHABET.
 */
export function buildContactSections(
  contacts: ContactWithSummary[],
): ContactSection[] {
  const sorted = [...contacts].sort(compareContacts);
  const sections: ContactSection[] = [];

  for (const contact of sorted) {
    const letter = getIndexLetter(contact.full_name);
    const last = sections[sections.length - 1];
    if (last && last.letter === letter) {
      last.data.push(contact);
    } else {
      sections.push({ letter, data: [contact] });
    }
  }

  return sections;
}

/** المُنسِّق الوحيد للأرقام: أرقام غربية 0-9 وفاصلة عشرية نقطة، في كل الشاشات. */
const NUMBER_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** رقم بأرقام غربية (مبلغ بكسور أو عدّاد). */
export function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(value);
}

/** تنسيق المبلغ بالأرقام الغربية مع رمز العملة. */
export function formatAmount(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
): string {
  const formatted = formatNumber(Math.abs(amount));
  return `${formatted} ${currency}`;
}

/** تنسيق الصافي مع إشارة صريحة (+/-) لتوضيح الاتجاه. */
export function formatNet(
  net: number,
  currency: string = DEFAULT_CURRENCY,
): string {
  const sign = net > 0 ? '+' : net < 0 ? '−' : '';
  return `${sign}${formatAmount(net, currency)}`;
}

/** جملة توضح معنى الصافي للمستخدم. */
export function describeNet(summary: LedgerSummary): string {
  switch (summary.status) {
    case 'credit':
      return `لك عند الآخرين ${formatAmount(summary.net, summary.currency)}`;
    case 'debit':
      return `عليك واجبات بقيمة ${formatAmount(summary.net, summary.currency)}`;
    default:
      return 'لا توجد واجبات معلّقة';
  }
}

/** أسماء الشهور بالعربية؛ تُكوَّن يدوياً لأن Intl على Hermes لا يضمن أرقاماً غربية. */
const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

/** «21 ديسمبر 2026»: اسم الشهر عربي والأرقام غربية. */
export function formatDateParts(date: Date): string {
  return `${date.getDate()} ${MONTHS_AR[date.getMonth()]} ${date.getFullYear()}`;
}

/** تنسيق التاريخ بصيغة عربية قصيرة بأرقام غربية. */
export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return formatDateParts(date);
}

/** بداية اليوم المحلي (00:00) للحظة أو تاريخ ISO. NaN لو التاريخ غير صالح. */
export function startOfLocalDay(value: string | number | Date): number {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return Number.NaN;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** هل المناسبة قادمة؟ المقارنة باليوم المحلي لا باللحظة، فمناسبة اليوم قادمة. */
export function isUpcoming(iso: string, now: number = Date.now()): boolean {
  return startOfLocalDay(iso) >= startOfLocalDay(now);
}

/** الساعة 12:00 ظهرًا بالتوقيت المحلي لليوم المختار، كنص ISO للتخزين. */
export function toLocalNoon(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0).toISOString();
}

/**
 * تاريخ مناسبة من نص ISO (أو اليوم لو غاب/غير صالح) مثبّتًا على 12:00 محلي،
 * فلا تتحرك المناسبة بين قادم/منتهي بسبب اللحظة أو فرق التوقيت.
 */
export function eventDateToLocalNoon(value?: string | null): string {
  const parsed = value ? new Date(value) : new Date();
  return toLocalNoon(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
}

/** تفصيل إجمالي مناسبة: مصاريف جماعية + نقوط مسجّلة على المستخدم. */
export interface EventSpendBreakdown {
  /** مجموع المصاريف الجماعية (shared_expenses). */
  shared: number;
  /** مجموع الحركات الشخصية الصادرة (OUT) المسجّلة على المناسبة. */
  personal: number;
  /** shared + personal: الرقم الوحيد المعروض كإجمالي في البطاقة والدفتر. */
  total: number;
}

/** يقرّب مبلغاً لخانتين كما يُخزَّن، فلا يخدعنا فتات الفاصلة العائمة. */
export const roundMoney = (value: number): number => Math.round(value * 100) / 100;

/** يجمّع مصاريف جماعية حسب المناسبة (لاستدعاء واحد يخدم كل البطاقات). */
export function sumSharedByEvent(
  rows: ReadonlyArray<{ event_id: string; amount: number }>,
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const row of rows) {
    totals[row.event_id] = (totals[row.event_id] ?? 0) + Math.abs(row.amount);
  }
  for (const id of Object.keys(totals)) totals[id] = roundMoney(totals[id]);
  return totals;
}

/**
 * المكان الوحيد الذي يُحسب فيه إجمالي المناسبة.
 *
 * `transactions` هي الحركات النشطة من المزوّد (المؤرشف خارجها أصلاً)،
 * فلا يدخل المؤرشف في الرقم الشخصي في أي شاشة.
 */
export function eventSpendBreakdown(
  eventId: string,
  sharedTotal: number,
  transactions: ReadonlyArray<Transaction>,
): EventSpendBreakdown {
  let personal = 0;
  for (const transaction of transactions) {
    if (transaction.event_id !== eventId || transaction.direction !== 'OUT') continue;
    if (transaction.is_archived) continue;
    personal += Math.abs(transaction.amount);
  }
  const shared = roundMoney(Math.abs(sharedTotal));
  const personalRounded = roundMoney(personal);
  return {
    shared,
    personal: personalRounded,
    total: roundMoney(shared + personalRounded),
  };
}
