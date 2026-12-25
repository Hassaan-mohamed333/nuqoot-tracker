/**
 * سياسة الاستخدام: نصّها، ومفتاح قبولها، ومنطق «هل وصل المستخدم للنهاية».
 *
 * نقيّة عمداً (بلا react-native) كي تُختبر بمشغّل node. التخزين يُمرَّر
 * من الخارج: AsyncStorage في التطبيق، وهو على الويب `localStorage` نفسه،
 * فالمفتاح والقيمة هناك كما في المواصفة حرفياً.
 */

/** رفع الرقم يعيد عرض الشاشة لمن قبل نسخةً أقدم. */
export const POLICY_STORAGE_KEY = 'nuqoot:policy_accepted_v1';

export interface PolicyStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface PolicySection {
  title: string;
  body: string;
}

/** البند الصريح عن جهات الاتصال: يُعرض كما هو ولا يُعاد صياغته. */
export const CONTACTS_CLAUSE =
  'قد يطلب منك التطبيق إذن الوصول لجهات اتصال هاتفك عند استخدام ميزة الاستيراد، ولن تتم مشاركة أي بيانات مع أطراف خارجية.';

export const POLICY_TITLE = 'سياسة الاستخدام';

export const POLICY_INTRO =
  'قبل أن تبدأ، هذا ما يستخدمه «نقوط» من بياناتك وكيف يتعامل معها.';

export const POLICY_SECTIONS: readonly PolicySection[] = [
  {
    title: 'البيانات التي نستخدمها',
    body: 'جهات الاتصال التي تضيفها (الاسم ورقم الهاتف والصلة)، والحركات المالية (نقوط وديون وأرصدة)، والمناسبات، وصور الإيصالات التي تلتقطها أو تختارها لتسجيل الحركة.',
  },
  {
    title: 'أين تُخزَّن',
    body: 'تُحفظ بياناتك محلياً على جهازك. وإن سجّلت الدخول بحساب فقد تُزامَن مع حسابك وحده ليظهر لك على أجهزتك، ولا يطّلع عليها غيرك.',
  },
  {
    title: 'جهات الاتصال',
    body: CONTACTS_CLAUSE,
  },
  {
    title: 'استيراد جهة اتصال',
    body: 'الميزة اختيارية. يعرض نظام هاتفك قائمة جهاتك وتختار أنت جهةً واحدة، فيأخذ التطبيق اسمها ورقمها وحدهما لتعبئة النموذج، ويمكنك تعديلهما قبل الحفظ. موافقتك هنا توضيحٌ مسبق ولا تغني عن إذن المتصفح أو النظام الذي يظهر عند الاستيراد.',
  },
  {
    title: 'الإيصالات',
    body: 'تُقرأ صورة الإيصال لاستخراج المبلغ والتفاصيل، ولا تُستعمل لغير ذلك.',
  },
  {
    title: 'التحكّم بك',
    body: 'تستطيع تعديل بياناتك أو أرشفتها أو حذفها في أي وقت، ومراجعة هذه السياسة من الإعدادات.',
  },
];

export const POLICY_ACCEPT_LABEL = 'قرأت ووافقت على السياسة';
export const POLICY_CTA = 'موافق وبدء الاستخدام';

/** يقرأ الموافقة. أي خلل في التخزين أو شكلٍ غير متوقَّع = لم يوافق. */
export async function hasAcceptedPolicy(store: PolicyStore): Promise<boolean> {
  try {
    const raw = await store.get(POLICY_STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as { accepted?: unknown }).accepted === true
    );
  } catch {
    return false;
  }
}

/** نسخة نصّ السياسة الحالية؛ تُرفع مع POLICY_STORAGE_KEY. */
export const POLICY_VERSION = 'v1';

export interface PolicyAcceptanceRecord {
  version: string;
  accepted_at: string;
}

/**
 * يضيف نسخةً لسجلّ الموافقات دون مسح ما سبق. من وافق على النسخة من
 * قبل يبقى تاريخه الأول: إعادة المزامنة لا تُحرّك دليل الموافقة.
 */
export function mergePolicyVersions(
  existing: unknown,
  version: string,
  at: string,
): PolicyAcceptanceRecord[] {
  const list: PolicyAcceptanceRecord[] = Array.isArray(existing)
    ? existing.filter(
        (r): r is PolicyAcceptanceRecord =>
          typeof r === 'object' &&
          r !== null &&
          typeof (r as PolicyAcceptanceRecord).version === 'string' &&
          typeof (r as PolicyAcceptanceRecord).accepted_at === 'string',
      )
    : [];
  if (list.some((r) => r.version === version)) return list;
  return [...list, { version, accepted_at: at }];
}

/** يكتب الموافقة في صفّ profiles. يرمي عند الفشل، والمنادي يقرّر. */
export type PolicyRecorder = (version: string, at: string) => Promise<void>;

/**
 * المسجِّل الافتراضي: يحتاج جلسة. بلا خادم أو بلا جلسة لا يفعل شيئاً
 * (الموافقة المحلية تبقى، وتُرفع لاحقاً عبر syncPolicyAcceptance).
 * الاستيراد مؤجَّل كي تبقى هذه الوحدة نقيّة في اختبارات node.
 */
export const recordPolicyAcceptance: PolicyRecorder = async (version, at) => {
  const { supabase, usesServerData } = await import('@/lib/supabase');
  if (!supabase || !usesServerData()) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const uid = sessionData.session?.user.id;
  if (!uid) return;

  const { data: row, error: readError } = await supabase
    .from('profiles')
    .select('policy_versions')
    .eq('id', uid)
    .maybeSingle();
  if (readError) throw readError;

  const merged = mergePolicyVersions(row?.policy_versions, version, at);
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: uid, policy_versions: merged }, { onConflict: 'id' });
  if (error) throw error;
};

/** يسجّل الموافقة بالشكل المطلوب: `{accepted:true, at:<ISO>}`، ثم على السيرفر. */
export async function acceptPolicy(
  store: PolicyStore,
  now: Date = new Date(),
  record: PolicyRecorder = recordPolicyAcceptance,
): Promise<void> {
  const at = now.toISOString();
  await store.set(POLICY_STORAGE_KEY, JSON.stringify({ accepted: true, at }));
  try {
    await record(POLICY_VERSION, at);
  } catch {
    // فشل السيرفر لا يُسقط الموافقة المحلية، ويُعاد عبر syncPolicyAcceptance.
    // لا نسجّل الخطأ هنا: لا PII، لكن لا لزوم لصوتٍ في مسار الموافقة.
  }
}

/** يرفع موافقةً محلية سبقت وجود الجلسة. يُنادى بعد الدخول. */
export async function syncPolicyAcceptance(
  store: PolicyStore,
  record: PolicyRecorder = recordPolicyAcceptance,
): Promise<void> {
  try {
    const raw = await store.get(POLICY_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { accepted?: unknown; at?: unknown };
    if (parsed.accepted !== true || typeof parsed.at !== 'string') return;
    await record(POLICY_VERSION, parsed.at);
  } catch {
    // مزامنةٌ على أفضل جهد.
  }
}

// ---------------------------------------------------------------------
// موافقة الذكاء الاصطناعي الخارجي (Gemini): منفصلة عن سياسة الاستخدام
// ---------------------------------------------------------------------

/** رفع الرقم يعيد طلب الموافقة لمن وافق على نسخةٍ أقدم. */
export const AI_CONSENT_STORAGE_KEY = 'nuqoot:ai_consent_v1';

/** النسخة المسجَّلة في policy_versions، متمايزة عن POLICY_VERSION. */
export const AI_CONSENT_VERSION = 'ai-consent-v2';

export const AI_CONSENT_TITLE = 'إرسال إلى خدمة ذكاء اصطناعي خارجية';
export const AI_CONSENT_BODY =
  'لتحليل الإيصال أو فهم طلبك، ستُرسَل إلى خدمة ذكاء اصطناعي خارجية (Gemini من Google): صورة الإيصال، أو النصّ الذي تكتبه، أو تسجيلك الصوتي، وأسماء جهات الاتصال التي يذكرها نصّك فقط. لا تُرسَل قائمة جهاتك كاملةً.';
export const AI_CONSENT_DECLINE_NOTE =
  'يمكنك الرفض وإكمال العمل يدوياً دون أن يُرسَل أي شيء.';
export const AI_CONSENT_ACCEPT = 'أوافق على الإرسال';
export const AI_CONSENT_DECLINE = 'لا، سأُكمل يدوياً';

/** يقرأ موافقة الذكاء الاصطناعي. أي خلل أو شكل غير متوقَّع = لم يوافق. */
export async function hasAcceptedAiConsent(store: PolicyStore): Promise<boolean> {
  try {
    const raw = await store.get(AI_CONSENT_STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as { accepted?: unknown }).accepted === true &&
      (parsed as { version?: unknown }).version === AI_CONSENT_VERSION
    );
  } catch {
    return false;
  }
}

/** يخزّن الموافقة مع نسختها وتاريخها محلياً، ثم في policy_versions. */
export async function acceptAiConsent(
  store: PolicyStore,
  now: Date = new Date(),
  record: PolicyRecorder = recordPolicyAcceptance,
): Promise<void> {
  const at = now.toISOString();
  await store.set(
    AI_CONSENT_STORAGE_KEY,
    JSON.stringify({ accepted: true, version: AI_CONSENT_VERSION, at }),
  );
  try {
    await record(AI_CONSENT_VERSION, at);
  } catch {
    // فشل السيرفر لا يُسقط الموافقة المحلية.
  }
}

// ---------------------------------------------------------------------
// شروط المناسبات المشتركة (T55): تُقبل مرة واحدة قبل أول مشاركة
// ---------------------------------------------------------------------

/** رفع الرقم يعيد طلب الموافقة لمن وافق على نسخةٍ أقدم. */
export const SHARED_EVENT_TERMS_STORAGE_KEY = 'nuqoot:shared_event_terms_v1';

/** النسخة المسجَّلة في policy_versions، متمايزة عن POLICY_VERSION. */
export const SHARED_EVENT_TERMS_VERSION = 'shared-event-terms-v1';

export const SHARED_EVENT_TERMS_TITLE = 'شروط المناسبات المشتركة';
export const SHARED_EVENT_TERMS_BODY =
  'المناسبة المشتركة خاصة بالمدعوين إليها وحدهم، ولا تظهر لغيرهم. ' +
  'الأعضاء يرون أسماء بعضهم ومصاريف المناسبة، فمن يضيف فاتورة أو مصروفاً يشاركه معهم. ' +
  'لا تضف محتوى مسيئاً أو بيانات لا تخصّ المناسبة. ' +
  'يستطيع صاحب المناسبة إزالة أي عضو، وتستطيع حجب عضو أو الإبلاغ عن محتوى من داخل المناسبة.';
export const SHARED_EVENT_TERMS_ACCEPT = 'أوافق';

/** يقرأ موافقة شروط المناسبات. أي خلل أو شكل غير متوقَّع = لم يوافق. */
export async function hasAcceptedSharedEventTerms(
  store: PolicyStore,
): Promise<boolean> {
  try {
    const raw = await store.get(SHARED_EVENT_TERMS_STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as { accepted?: unknown }).accepted === true &&
      (parsed as { version?: unknown }).version === SHARED_EVENT_TERMS_VERSION
    );
  } catch {
    return false;
  }
}

/** يخزّن الموافقة مع نسختها وتاريخها محلياً، ثم في policy_versions. */
export async function acceptSharedEventTerms(
  store: PolicyStore,
  now: Date = new Date(),
  record: PolicyRecorder = recordPolicyAcceptance,
): Promise<void> {
  const at = now.toISOString();
  await store.set(
    SHARED_EVENT_TERMS_STORAGE_KEY,
    JSON.stringify({ accepted: true, version: SHARED_EVENT_TERMS_VERSION, at }),
  );
  try {
    await record(SHARED_EVENT_TERMS_VERSION, at);
  } catch {
    // فشل السيرفر لا يُسقط الموافقة المحلية.
  }
}

// ---------------------------------------------------------------------
// الإبلاغ عن محتوى أو عضو في مناسبة مشتركة
// ---------------------------------------------------------------------

/** بريد الدعم. المكان الوحيد له في الكود: كل رابط mailto يُبنى من هنا. */
export const SUPPORT_EMAIL = 'Hassaanmohamed333@gmail.com';

/** صفحات القانون المنشورة (Render Static Site: karrasa-legal). */
export const PRIVACY_POLICY_URL = 'https://karrasa-legal.onrender.com/privacy.html';
export const DELETE_ACCOUNT_URL = 'https://karrasa-legal.onrender.com/delete-account.html';

export const REPORT_LABEL = 'أبلغ عن محتوى أو عضو';

export interface ReportTarget {
  eventId: string;
  eventTitle: string;
  /** الاسم المعروض للعضو عند الإبلاغ عن صفّه؛ بلا قيمة = بلاغ عن المناسبة. */
  memberName?: string | null;
}

/**
 * رابط mailto لبلاغ. العنوان: اسم المناسبة (واسم العضو إن وُجد)، والمتن
 * معرّف المناسبة لتجده الدعم. لا مبالغ ولا تفاصيل مالية عمداً.
 */
export function buildReportMailto(target: ReportTarget): string {
  const title = target.eventTitle.trim() || 'مناسبة';
  const member = target.memberName?.trim();
  const subject = member
    ? `بلاغ عن عضو «${member}» في مناسبة «${title}»`
    : `بلاغ عن محتوى في مناسبة «${title}»`;
  const body = [
    `معرّف المناسبة: ${target.eventId}`,
    '',
    'سبب البلاغ:',
    '',
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
}

// ---------------------------------------------------------------------
// تصدير بيانات المستخدم
// ---------------------------------------------------------------------

type Row = Record<string, unknown> & { user_id?: string | null };

export interface ExportInput {
  userId: string | null;
  contacts: Row[];
  events: Row[];
  transactions: Row[];
}

/**
 * صفوف المستخدم وحده. قراءة RLS تُرجع أيضاً مناسبات الآخرين التي هو
 * عضو فيها، فالتصفية هنا حزام ثانٍ: صفّ `user_id` فيه لغيره يُستبعد.
 * الصفوف المحلية بلا `user_id` تُبقى (هي من جهازه).
 */
function ownRows(rows: Row[], userId: string | null): Row[] {
  return rows.filter(
    (r) => r.user_id == null || userId == null || r.user_id === userId,
  );
}

export function buildExportJson(input: ExportInput, now: Date = new Date()): string {
  return JSON.stringify(
    {
      exported_at: now.toISOString(),
      contacts: ownRows(input.contacts, input.userId),
      events: ownRows(input.events, input.userId),
      transactions: ownRows(input.transactions, input.userId),
    },
    null,
    2,
  );
}

/** خلية CSV: اقتباس، ومنع تنفيذ المعادلات عند فتحه في جدول بيانات. */
export function csvCell(value: unknown): string {
  if (value == null) return '';
  let s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s))) {
    s = `'${s}`;
  }
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvSection(name: string, rows: Row[]): string {
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const lines = [`# ${name}`, cols.map(csvCell).join(',')];
  for (const r of rows) lines.push(cols.map((c) => csvCell(r[c])).join(','));
  return lines.join('\n');
}

/** ملف CSV واحد بثلاثة أقسام (# transactions / # contacts / # events). */
export function buildExportCsv(input: ExportInput): string {
  return [
    csvSection('transactions', ownRows(input.transactions, input.userId)),
    csvSection('contacts', ownRows(input.contacts, input.userId)),
    csvSection('events', ownRows(input.events, input.userId)),
  ].join('\n\n');
}

export interface ScrollMetrics {
  contentOffsetY: number;
  viewportHeight: number;
  contentHeight: number;
}

/**
 * هل بلغ التمرير نهاية النص؟ فيه هامشٌ صغير لأن الأجهزة تُرجع كسوراً.
 * ونصٌّ أقصر من الإطار لا يُمرَّر أصلاً، فيُعدّ مقروءاً.
 */
export function isScrolledToEnd(m: ScrollMetrics, threshold = 24): boolean {
  if (m.viewportHeight <= 0) return false;
  return m.contentOffsetY + m.viewportHeight >= m.contentHeight - threshold;
}

/** الزرّ يُفعَّل بالتمرير للنهاية **أو** بالمربّع، لا بالدخول وحده. */
export function canAcceptPolicy(
  scrolledToEnd: boolean,
  checked: boolean,
): boolean {
  return scrolledToEnd || checked;
}
