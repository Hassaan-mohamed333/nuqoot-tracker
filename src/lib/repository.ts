import * as Crypto from 'expo-crypto';

import { recordAiReport, type AiReportSurface } from '@/lib/aiReports';
import { extensionForMime, readLocalFile } from '@/lib/files';
import { logStepFailure, logSupabaseFailure } from '@/lib/supabaseError';
import {
  validateContactInput,
  validateContactPatch,
  validateEventInput,
  validateEventPatch,
  type EventPatch,
  validateEventMembers,
  validateProfilePatch,
  validateSharedExpenseInput,
  validateTransactionInput,
  validateTransactionPatch,
  type ContactPatch,
  type TransactionPatch,
} from '@/lib/validateEntities';
import { isServerRowId, ValidationError } from '@/lib/validation';
import {
  dropStaleServerCache,
  markServerSync,
  readJson,
  STORAGE_KEYS,
  writeJson,
} from '@/lib/storage';
import {
  isSupabaseKeyError,
  isSupabaseReady,
  markSupabaseKeyRejected,
  requireSupabase,
  TABLES,
  usesServerData,
} from '@/lib/supabase';
import type {
  Contact,
  ContactInsert,
  EventParticipant,
  ExpenseShare,
  NewEventMember,
  NewSharedExpenseInput,
  SharedExpense,
  SharedExpenseInsert,
  SharedExpenseWithShares,
  Event,
  EventInsert,
  NewContactInput,
  NewEventInput,
  NewTransactionInput,
  Transaction,
  TransactionDirection,
  TransactionInsert,
  UserProfile,
  UserProfileInput,
} from '@/types';
import { DEFAULT_CURRENCY, sumSharedByEvent } from '@/utils/ledger';
import { normalizePhone } from '@/utils/phoneFormat';

export interface LedgerData {
  contacts: Contact[];
  events: Event[];
  transactions: Transaction[];
  /** true عندما تكون البيانات من التخزين المحلي وليس من Supabase. */
  offline: boolean;
}

/**
 * يسجّل فشل طلب خادم، ويُسقط الاتصال إن كان سببه رفض المفتاح.
 *
 * بدون الإسقاط يعيد كل استدعاء لاحق المحاولة نفسها فيردّ 401 نفسه؛
 * وبتسجيله مرّة تتحوّل بقية الجلسة إلى الوضع المحلي من تلقائها.
 */
function noteServerFailure(step: string, error: unknown): void {
  logStepFailure(step, error);
  if (isSupabaseKeyError(error)) markSupabaseKeyRejected();
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/**
 * العملة الافتراضية للحركات الجديدة.
 *
 * تُقرأ من الملف الشخصي المخزَّن لا من ثابتٍ في الشيفرة: من ضبط حسابه
 * بالريال لا يريد كتابة كل حركة بالجنيه ثم تصحيحها. وموضعها هنا لا في
 * الشاشات: للحركة أبواب عدّة — النموذج، والمساعد، والإدخال الذكي،
 * وقارئ الإيصالات — وضبطُها في أحدها يترك البقيّة على الثابت القديم،
 * وهو ما وقع فعلاً.
 */
async function preferredCurrency(): Promise<string> {
  const profile = await readJson<UserProfile | null>(STORAGE_KEYS.profile, null);
  return profile?.currency ?? DEFAULT_CURRENCY;
}

/**
 * يحمّل النسخة المحلية.
 *
 * دفترٌ فارغ لا دفترٌ موهوم: التخزين الخالي يعني «لم يُسجَّل شيء بعد»،
 * وهو ما تعرضه الشاشات ببطاقة «لنبدأ من الصفر» وزرّيها.
 *
 * وكانت هنا بيانات تجريبية تُزرع عند أوّل فتح بلا حساب — ثمانُ جهات
 * اتصال وعشرُ حركات. وثمنها أكبر من فائدتها: من يفتح دفتراً مالياً
 * يريد دفتره هو، وأرصدةٌ ليست له في أوّل شاشة تُربك لا تُعرّف. وكانت
 * تتسرّب كذلك إلى الحسابات الحقيقية حين يفشل طلب الخادم فتُعرض النسخة
 * المحلية بما فيها.
 */
async function loadLocal(): Promise<LedgerData> {
  const [contacts, events, transactions] = await Promise.all([
    readJson<Contact[]>(STORAGE_KEYS.contacts, []),
    readJson<Event[]>(STORAGE_KEYS.events, []),
    readJson<Transaction[]>(STORAGE_KEYS.transactions, []),
  ]);

  return { contacts, events, transactions, offline: true };
}

/**
 * يجلب كل البيانات: من Supabase عند توفر الإعداد، ومن التخزين المحلي
 * في غير ذلك (أو عند فشل الطلب) حتى يظل التطبيق قابلاً للاستخدام.
 */
export async function fetchLedgerData(): Promise<LedgerData> {
  if (!usesServerData()) {
    return loadLocal();
  }

  // نسخة مرّ عليها أكثر من ٧ أيام لا تبقى نصّاً على الجهاز.
  await dropStaleServerCache();

  try {
    const client = requireSupabase();
    const [contacts, events, transactions] = await Promise.all([
      client.from(TABLES.contacts).select('*').order('full_name'),
      client.from(TABLES.events).select('*').order('event_date', { ascending: false }),
      client
        .from(TABLES.transactions)
        .select('*')
        .order('occurred_at', { ascending: false }),
    ]);

    const error = contacts.error ?? events.error ?? transactions.error;
    if (error) throw error;

    const data: LedgerData = {
      contacts: (contacts.data ?? []) as Contact[],
      events: (events.data ?? []) as Event[],
      transactions: (transactions.data ?? []) as Transaction[],
      offline: false,
    };

    // نسخة محلية للعمل بدون شبكة لاحقاً.
    await Promise.all([
      writeJson(STORAGE_KEYS.contacts, data.contacts),
      writeJson(STORAGE_KEYS.events, data.events),
      writeJson(STORAGE_KEYS.transactions, data.transactions),
      markServerSync(),
    ]);

    return data;
  } catch (error) {
    // تعذّر الوصول للخادم: نعرض آخر نسخة محفوظة لهذا الحساب بلا زرع بيانات.
    // نسجّل السبب أولاً، وإلا صار الرجوع الصامت يخفي أخطاء حقيقية.
    noteServerFailure('تحميل الدفتر', error);
    return loadLocal();
  }
}

/**
 * إجمالي المصاريف الجماعية لكل مناسبة في استدعاء واحد (event_id → المجموع).
 * عند التعذّر يرجع إلى النسخة المحلية، ولا يُسقط تحميل الدفتر.
 */
export async function fetchSharedTotalsByEvent(): Promise<Record<string, number>> {
  const loadLocalTotals = async () =>
    sumSharedByEvent(await readJson<SharedExpense[]>(STORAGE_KEYS.sharedExpenses, []));

  if (!usesServerData()) return loadLocalTotals();

  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from(TABLES.sharedExpenses)
      .select('event_id, amount');
    if (error) throw error;
    return sumSharedByEvent(
      (data ?? []) as Pick<SharedExpense, 'event_id' | 'amount'>[],
    );
  } catch (error) {
    noteServerFailure('تحميل إجمالي مصاريف المناسبات', error);
    return loadLocalTotals();
  }
}

/** اسم دلو التخزين الذي تُرفع إليه صور الإيصالات. */
export const RECEIPTS_BUCKET = 'receipts';

/**
 * يرفع صورة إيصال ويعيد مسارها داخل الدلو.
 *
 * الدلو خاص، فنخزّن المسار لا رابطاً عاماً، ونولّد رابطاً موقّعاً عند
 * العرض. رابط عام يعني أن أي شخص يخمّن المسار يقرأ إيصالات غيره.
 */
export async function uploadReceipt(localUri: string): Promise<string> {
  const client = requireSupabase();

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) {
    logStepFailure('قراءة المستخدم الحالي', userError);
    throw userError;
  }
  const user = userData?.user;
  if (!user) throw new Error('يلزم تسجيل الدخول لرفع الإيصالات.');

  let file;
  try {
    file = await readLocalFile(localUri);
  } catch (error) {
    logStepFailure('قراءة ملف الإيصال', error);
    throw error;
  }

  /**
   * الامتداد من نوع المحتوى لا من العنوان: على الويب يكون العنوان
   * "blob:http://localhost:8081/..." فينتج عن اشتقاقه من العنوان مفتاحٌ
   * يحوي ':' و'/' ترفضه خدمة التخزين.
   */
  const extension = extensionForMime(file.mimeType);
  const path = `${user.id}/${Date.now()}.${extension}`;

  const { error } = await client.storage
    .from(RECEIPTS_BUCKET)
    .upload(path, file.bytes, {
      contentType: file.mimeType,
      upsert: false,
    });

  if (error) {
    logStepFailure(`رفع الإيصال إلى ${RECEIPTS_BUCKET}/${path}`, error);
    throw error;
  }

  return path;
}

/** يولّد رابطاً موقّعاً مؤقتاً لعرض إيصال مخزَّن. */
export async function getReceiptUrl(
  path: string,
  expiresInSeconds = 3600,
): Promise<string | null> {
  if (!isSupabaseReady()) return null;
  const client = requireSupabase();
  const { data, error } = await client.storage
    .from(RECEIPTS_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) return null;
  return data?.signedUrl ?? null;
}

/** كل ما تحتاجه صفحة الدفتر الجماعي لمناسبة واحدة. */
export interface EventLedger {
  event: Event | null;
  participants: EventParticipant[];
  expenses: SharedExpenseWithShares[];
  offline: boolean;
}

/** يدمج المصاريف مع حصصها في بنية واحدة. */
function attachShares(
  expenses: SharedExpense[],
  shares: ExpenseShare[],
): SharedExpenseWithShares[] {
  const byExpense = new Map<string, ExpenseShare[]>();
  for (const share of shares) {
    const list = byExpense.get(share.expense_id) ?? [];
    list.push(share);
    byExpense.set(share.expense_id, list);
  }
  return expenses.map((expense) => ({
    ...expense,
    shares: byExpense.get(expense.id) ?? [],
  }));
}

/** النسخة المحلية من دفتر المناسبة. */
async function loadLocalEventLedger(eventId: string): Promise<EventLedger> {
  const [events, participants, expenses, shares] = await Promise.all([
    readJson<Event[]>(STORAGE_KEYS.events, []),
    readJson<EventParticipant[]>(STORAGE_KEYS.participants, []),
    readJson<SharedExpense[]>(STORAGE_KEYS.sharedExpenses, []),
    readJson<ExpenseShare[]>(STORAGE_KEYS.expenseShares, []),
  ]);

  const eventExpenses = expenses
    .filter((expense) => expense.event_id === eventId)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const expenseIds = new Set(eventExpenses.map((expense) => expense.id));

  return {
    event: events.find((event) => event.id === eventId) ?? null,
    participants: participants.filter((row) => row.event_id === eventId),
    expenses: attachShares(
      eventExpenses,
      shares.filter((share) => expenseIds.has(share.expense_id)),
    ),
    offline: true,
  };
}

/** يجلب دفتر المناسبة من Supabase، مع رجوع إلى النسخة المحلية عند التعذّر. */
export async function fetchEventLedger(eventId: string): Promise<EventLedger> {
  // القراءة كالكتابة: معرّفٌ ليس UUID يُسقط الاستعلام بـ 22P02.
  if (!rowLivesOnServer(eventId)) return loadLocalEventLedger(eventId);

  try {
    const client = requireSupabase();

    const [eventResult, participantsResult, expensesResult] = await Promise.all([
      client.from(TABLES.events).select('*').eq('id', eventId).maybeSingle(),
      client
        .from(TABLES.eventParticipants)
        .select('*')
        .eq('event_id', eventId),
      client
        .from(TABLES.sharedExpenses)
        .select('*')
        .eq('event_id', eventId)
        .order('occurred_at', { ascending: false }),
    ]);

    if (eventResult.error) throw eventResult.error;
    if (participantsResult.error) throw participantsResult.error;
    if (expensesResult.error) throw expensesResult.error;

    const expenses = (expensesResult.data ?? []) as SharedExpense[];
    const expenseIds = expenses.map((expense) => expense.id);

    const sharesResult =
      expenseIds.length > 0
        ? await client
            .from(TABLES.expenseShares)
            .select('*')
            .in('expense_id', expenseIds)
        : { data: [] as ExpenseShare[], error: null };

    if (sharesResult.error) throw sharesResult.error;

    return {
      event: (eventResult.data as Event | null) ?? null,
      participants: (participantsResult.data ?? []) as EventParticipant[],
      expenses: attachShares(expenses, (sharesResult.data ?? []) as ExpenseShare[]),
      offline: false,
    };
  } catch (error) {
    noteServerFailure('تحميل دفتر المناسبة', error);
    return loadLocalEventLedger(eventId);
  }
}

/**
 * يضبط قائمة المشاركين في المناسبة (استبدال كامل).
 * contactIds لا تتضمن المستخدم؛ includeMe يضيف صف contact_id = null.
 */
export async function setEventParticipants(
  eventId: string,
  members: NewEventMember[],
): Promise<EventParticipant[]> {
  const nowIso = new Date().toISOString();

  /** يحوّل الاختيار إلى شكل الصف في قاعدة البيانات. */
  const toRow = (member: NewEventMember) => ({
    event_id: eventId,
    contact_id: member.kind === 'contact' ? member.contactId : null,
    display_name: member.kind === 'guest' ? member.displayName.trim() : null,
  });

  const rows = validateEventMembers(members).map(toRow);

  if (rowLivesOnServer(eventId)) {
    const client = requireSupabase();

    /*
     * مقارنة فروق لا استبدال كامل.
     *
     * الاستبدال الكامل كان يمسح كل صفوف المناسبة ثم يعيد إدراجها، وحذف مشارك
     * يحذف معه حصصه (ON DELETE CASCADE). في مناسبة مشتركة هذا يمسح صفوف الأعضاء
     * الحقيقيين الذين انضمّوا بدعوة وحصصهم، ولا يملك محرّرٌ صلاحية حذفها أصلاً.
     * فنحذف ما استُبعد فقط، ونضيف ما استجدّ فقط، ونترك صفوف الأعضاء كما هي.
     */
    const { data: existingData, error: existingError } = await client
      .from(TABLES.eventParticipants)
      .select('*')
      .eq('event_id', eventId);
    if (existingError) {
      logStepFailure('قراءة مشاركي المناسبة', existingError);
      throw existingError;
    }
    const existing = (existingData ?? []) as EventParticipant[];

    const isMemberRow = (row: EventParticipant) =>
      Boolean(row.member_user_id) && Boolean(row.display_name);
    const isSelfRow = (row: EventParticipant) =>
      !row.contact_id && !row.display_name;

    const wantsSelf = rows.some((row) => !row.contact_id && !row.display_name);
    const wantedContacts = new Set(
      rows.map((row) => row.contact_id).filter((id): id is string => id !== null),
    );
    const wantedGuests = new Set(
      rows.map((row) => row.display_name).filter((name): name is string => name !== null),
    );

    const toDelete = existing.filter((row) => {
      if (isMemberRow(row)) return false;
      if (isSelfRow(row)) return !wantsSelf;
      if (row.contact_id) return !wantedContacts.has(row.contact_id);
      return !wantedGuests.has(row.display_name ?? '');
    });

    if (toDelete.length > 0) {
      const { error: deleteError } = await client
        .from(TABLES.eventParticipants)
        .delete()
        .in('id', toDelete.map((row) => row.id));
      if (deleteError) {
        logStepFailure('حذف مشاركي المناسبة', deleteError);
        throw deleteError;
      }
    }

    const kept = existing.filter((row) => !toDelete.includes(row));
    const toInsert = rows.filter((row) => {
      if (!row.contact_id && !row.display_name) {
        return !kept.some(isSelfRow);
      }
      if (row.contact_id) {
        return !kept.some((existingRow) => existingRow.contact_id === row.contact_id);
      }
      return !kept.some(
        (existingRow) => existingRow.display_name === row.display_name,
      );
    });

    if (toInsert.length > 0) {
      const { error } = await client.from(TABLES.eventParticipants).insert(toInsert);
      if (error) {
        logStepFailure('إضافة مشاركي المناسبة', error);
        throw error;
      }
    }

    const { data: savedData, error: savedError } = await client
      .from(TABLES.eventParticipants)
      .select('*')
      .eq('event_id', eventId);
    if (savedError) {
      logStepFailure('قراءة مشاركي المناسبة بعد الحفظ', savedError);
      throw savedError;
    }

    const saved = (savedData ?? []) as EventParticipant[];
    await replaceLocalParticipants(eventId, saved);
    return saved;
  }

  const local: EventParticipant[] = rows.map((row) => ({
    ...row,
    id: createId('p'),
    created_at: nowIso,
  }));
  await replaceLocalParticipants(eventId, local);
  return local;
}

async function replaceLocalParticipants(
  eventId: string,
  rows: EventParticipant[],
): Promise<void> {
  const cached = await readJson<EventParticipant[]>(STORAGE_KEYS.participants, []);
  await writeJson(STORAGE_KEYS.participants, [
    ...cached.filter((row) => row.event_id !== eventId),
    ...rows,
  ]);
}

/** يضيف مصروفاً جماعياً مع حصصه. */
export async function createSharedExpense(
  input: NewSharedExpenseInput,
): Promise<SharedExpenseWithShares> {
  const nowIso = new Date().toISOString();

  // المصروف الجماعي يتبع التفضيل نفسه: عملتان في دفتر واحد إرباك.
  const clean = validateSharedExpenseInput({
    ...input,
    currency: input.currency ?? (await preferredCurrency()),
  });
  const payload: SharedExpenseInsert = {
    event_id: clean.event_id,
    payer_participant_id: clean.payer_participant_id,
    // العمود القديم يبقى فارغاً؛ الهوية صارت معرّف العضو.
    payer_contact_id: null,
    description: clean.description,
    amount: clean.amount,
    currency: clean.currency ?? DEFAULT_CURRENCY,
    occurred_at: clean.occurred_at ?? nowIso,
    receipt_url: clean.receipt_url ?? null,
  };

  let expense: SharedExpense = {
    ...payload,
    id: createId('x'),
    user_id: null,
    created_at: nowIso,
  };

  let shares: ExpenseShare[] = clean.shares.map((share) => ({
    id: createId('s'),
    expense_id: expense.id,
    participant_id: share.participant_id,
    contact_id: null,
    share_amount: share.share_amount,
  }));

  if (refsLiveOnServer([clean.event_id, clean.payer_participant_id])) {
    const client = requireSupabase();

    const { data, error } = await client
      .from(TABLES.sharedExpenses)
      .insert(payload)
      .select()
      .single();
    if (error) {
      logStepFailure(`الإدراج في ${TABLES.sharedExpenses}`, error);
      throw error;
    }
    expense = data as SharedExpense;

    const { data: shareData, error: shareError } = await client
      .from(TABLES.expenseShares)
      .insert(
        clean.shares.map((share) => ({
          expense_id: expense.id,
          participant_id: share.participant_id,
          share_amount: share.share_amount,
        })),
      )
      .select();

    if (shareError) {
      logStepFailure(`الإدراج في ${TABLES.expenseShares}`, shareError);
      // الحصص هي ما يجعل المصروف قابلاً للقسمة؛ مصروف بلا حصص يفسد
      // الحساب، فنتراجع عن الإدراج بدل ترك صف نصف مكتمل.
      await client.from(TABLES.sharedExpenses).delete().eq('id', expense.id);
      throw shareError;
    }
    shares = (shareData ?? []) as ExpenseShare[];
  }

  const [cachedExpenses, cachedShares] = await Promise.all([
    readJson<SharedExpense[]>(STORAGE_KEYS.sharedExpenses, []),
    readJson<ExpenseShare[]>(STORAGE_KEYS.expenseShares, []),
  ]);
  await Promise.all([
    writeJson(STORAGE_KEYS.sharedExpenses, [expense, ...cachedExpenses]),
    writeJson(STORAGE_KEYS.expenseShares, [...shares, ...cachedShares]),
  ]);

  return { ...expense, shares };
}

/** بيانات صفحة شخص واحد: الشخص وحركاته ومناسباته. */
export interface ContactLedger {
  contact: Contact | null;
  transactions: Transaction[];
  events: Event[];
  /** true عندما تكون البيانات من النسخة المحلية لا من الخادم. */
  offline: boolean;
}

/** يبني سجل الشخص من النسخة المحلية (وضع بلا Supabase أو عند فشل الطلب). */
async function loadLocalContactLedger(
  contactId: string,
): Promise<ContactLedger> {
  const [contacts, events, transactions] = await Promise.all([
    readJson<Contact[]>(STORAGE_KEYS.contacts, []),
    readJson<Event[]>(STORAGE_KEYS.events, []),
    readJson<Transaction[]>(STORAGE_KEYS.transactions, []),
  ]);

  // المؤرشفة مستبعدة هنا أيضاً: هذه الشاشة تقرأ من استعلامها الخاص لا
  // من مصفوفة المزوّد، فترشيحُها هناك وحده كان يترك حركةً مؤرشفة تظهر
  // في دفتر الشخص وتُحسب في رصيده.
  const contactTransactions = transactions
    .filter(
      (transaction) =>
        transaction.contact_id === contactId && !transaction.is_archived,
    )
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  const linkedEventIds = new Set(
    contactTransactions
      .map((transaction) => transaction.event_id)
      .filter((eventId): eventId is string => eventId !== null),
  );

  return {
    contact: contacts.find((contact) => contact.id === contactId) ?? null,
    transactions: contactTransactions,
    events: events.filter(
      (event) =>
        event.host_contact_id === contactId || linkedEventIds.has(event.id),
    ),
    offline: true,
  };
}

/**
 * يجلب سجل شخص واحد من Supabase مباشرةً، مُرشَّحاً على مستوى الخادم
 * (contact_id = ...) بدل ترشيح نسخة عامة في الذاكرة. سياسات RLS تضمن
 * أن الصفوف العائدة تخص المستخدم الحالي وحده.
 *
 * عند غياب الإعداد أو فشل الطلب نرجع إلى النسخة المحلية حتى تظل الصفحة
 * قابلة للعرض بلا شبكة.
 */
export async function fetchContactLedger(
  contactId: string,
): Promise<ContactLedger> {
  if (!rowLivesOnServer(contactId)) {
    return loadLocalContactLedger(contactId);
  }

  try {
    const client = requireSupabase();

    const [contactResult, transactionsResult] = await Promise.all([
      client.from(TABLES.contacts).select('*').eq('id', contactId).maybeSingle(),
      client
        .from(TABLES.transactions)
        .select('*')
        .eq('contact_id', contactId)
        .eq('is_archived', false)
        .order('occurred_at', { ascending: false }),
    ]);

    if (contactResult.error) throw contactResult.error;
    if (transactionsResult.error) throw transactionsResult.error;

    const transactions = (transactionsResult.data ?? []) as Transaction[];
    const linkedEventIds = [
      ...new Set(
        transactions
          .map((transaction) => transaction.event_id)
          .filter((eventId): eventId is string => eventId !== null),
      ),
    ];

    // المناسبات المرتبطة: ما يستضيفه الشخص، وما أشارت إليه حركاته.
    const [hostedResult, linkedResult] = await Promise.all([
      client.from(TABLES.events).select('*').eq('host_contact_id', contactId),
      linkedEventIds.length > 0
        ? client.from(TABLES.events).select('*').in('id', linkedEventIds)
        : Promise.resolve({ data: [] as Event[], error: null }),
    ]);

    if (hostedResult.error) throw hostedResult.error;
    if (linkedResult.error) throw linkedResult.error;

    const eventsById = new Map<string, Event>();
    for (const event of [
      ...((hostedResult.data ?? []) as Event[]),
      ...((linkedResult.data ?? []) as Event[]),
    ]) {
      eventsById.set(event.id, event);
    }

    return {
      contact: (contactResult.data as Contact | null) ?? null,
      transactions,
      events: [...eventsById.values()].sort((a, b) =>
        b.event_date.localeCompare(a.event_date),
      ),
      offline: false,
    };
  } catch (error) {
    noteServerFailure('تحميل دفتر جهة الاتصال', error);
    return loadLocalContactLedger(contactId);
  }
}

/**
 * يحفظ صفاً جديداً: في Supabase عند توفره، ثم يضيفه إلى النسخة المحلية.
 *
 * الحمولة لا تحمل id أو created_at أو user_id إطلاقاً؛ تملؤها قاعدة
 * البيانات، و user_id تحديداً من `default auth.uid()` الذي تقوم عليه RLS.
 * أخطاء الخادم تصعد إلى الواجهة بدل أن تُدفن في نسخة محلية.
 */
async function persist<TRow extends { id: string }, TInsert>(
  table: string,
  storageKey: string,
  draft: TRow,
  payload: TInsert,
  /** ما يشير إليه الصفّ؛ صفٌّ محلّي بينها يُبقي الإدراج محليّاً. */
  refs: ReadonlyArray<string | null | undefined> = [],
): Promise<TRow> {
  let saved = draft;

  if (refsLiveOnServer(refs)) {
    const client = requireSupabase();
    const { data, error } = await client
      .from(table)
      .insert(payload as Record<string, unknown>)
      .select()
      .single();

    if (error) {
      logStepFailure(`الإدراج في جدول ${table}`, error);
      throw error;
    }
    if (data) saved = data as TRow;
  }

  const cached = await readJson<TRow[]>(storageKey, []);
  await writeJson(storageKey, [saved, ...cached]);

  return saved;
}

/**
 * يُحدّث صفّاً ويتأكّد أن التحديث وقع فعلاً.
 *
 * ---------------------------------------------------------------------
 * الفخّ الذي تعالجه: `update(...).eq('id', …)` على صفٍّ لا تسمح RLS
 * بتعديله **لا يُعدّ خطأً**. الطلب ينجح ويعود بصفر صفوف — لا `error`
 * ولا تحديث. ومن يفحص `error` وحده يظنّ أنه نجح، فيُحدّث الواجهة على
 * تغييرٍ لم يحدث في قاعدة البيانات، ويكتشفه المستخدم عند أوّل إعادة
 * تحميل.
 *
 * لذلك `maybeSingle` لا `single`: الأولى تميّز «صفر صفوف» بوصفها حالةً
 * نفحصها بأنفسنا، والثانية تحوّلها إلى خطأ PGRST116 غامض النصّ.
 * ---------------------------------------------------------------------
 */
/**
 * هل يُسأل الخادم عن هذا الصفّ أصلاً؟
 *
 * شرطان لا واحد: أن تكون هناك جلسة وخادم (`usesServerData`)، وأن يكون
 * المعرّف من النوع الذي يصدره الخادم (`isServerRowId`).
 *
 * الشرط الثاني هو ما كان ناقصاً. أعمدة المعرّفات `uuid`، فصفٌّ تجريبي
 * معرّفه `t9` يُسقط الاستعلام بـ `22P02` قبل أن يُنفَّذ — لا «غير
 * موجود» يُعالَج، بل خطأ صيغة يصعد إلى المستخدم نصّاً من PostgreSQL:
 * «تعذرت الأرشفة — invalid input syntax for type uuid: "t9"».
 *
 * ومتى يجتمع الشرطان على النقيض؟ حين يُجرَّب التطبيق بلا حساب فتُزرع
 * البيانات التجريبية في التخزين، ثم يسجّل المستخدم دخوله ويفشل طلب
 * الخادم مرّةً واحدة — فتُعرض النسخة المحلية، وفيها `t1..t10`، وهي
 * معروضةٌ قابلةٌ للضغط.
 *
 * والصفّ الذي لا يوجد على الخادم يُعدَّل محليّاً وكفى: هذا هو مكانه
 * الوحيد، لا حيلةٌ يُتحايل بها على فشل.
 */
function rowLivesOnServer(rowId: string): boolean {
  return usesServerData() && isServerRowId(rowId);
}

/**
 * هل يُدرَج هذا الصفّ الجديد على الخادم؟
 *
 * الصفّ الجديد لا معرّف له بعد — الخادم يصدره. لكنه قد يشير إلى غيره:
 * حركةٌ لها `contact_id`، ومصروفٌ له `event_id`. وإشارةٌ إلى صفٍّ
 * تجريبي (`c3`) تُسقط الإدراج بـ 22P02 على عمود المفتاح الأجنبي، تماماً
 * كما يُسقطه معرّفٌ تجريبي في `where`.
 *
 * فما يشير إلى ما ليس على الخادم يبقى حيث يشير: محليّاً.
 */
function refsLiveOnServer(refs: ReadonlyArray<string | null | undefined>): boolean {
  if (!usesServerData()) return false;
  return refs.every((ref) => ref == null || isServerRowId(ref));
}

async function updateRow<T>(
  table: string,
  rowId: string,
  patch: Record<string, unknown>,
  step: string,
  missingMessage: string,
): Promise<T> {
  const client = requireSupabase();
  const { data, error } = await client
    .from(table)
    .update(patch)
    .eq('id', rowId)
    .select()
    .maybeSingle();

  if (error) {
    noteServerFailure(step, error);
    throw error;
  }

  if (!data) {
    const silent = new Error(missingMessage);
    noteServerFailure(`${step} (لم يتأثّر أي صفّ)`, silent);
    throw silent;
  }

  return data as T;
}

/**
 * يؤرشف صفّاً أو يعيده، على الخادم وفي النسخة المحلية.
 *
 * مشترك بين الحركات وجهات الاتصال: الدلالة واحدة، وتكرارها مرّتين كان
 * يعني إصلاح كل عطب مرّتين — وقد حدث.
 */
async function archiveRow<T extends { id: string }>(
  table: string,
  storageKey: string,
  rowId: string,
  archived: boolean,
  labels: { step: string; missing: string },
): Promise<T> {
  const patch = {
    is_archived: archived,
    archived_at: archived ? new Date().toISOString() : null,
  };

  let updated: T | null = null;
  if (rowLivesOnServer(rowId)) {
    updated = await updateRow<T>(table, rowId, patch, labels.step, labels.missing);
  }

  const cached = await readJson<T[]>(storageKey, []);
  const next = cached.map((row) =>
    row.id === rowId ? { ...row, ...patch } : row,
  );
  await writeJson(storageKey, next);

  const result = updated ?? next.find((row) => row.id === rowId);
  if (!result) throw new Error(labels.missing);
  return result;
}

/**
 * الجهة النشطة التي تحمل الرقم نفسه، أو `null`.
 *
 * الرقم يُوحَّد من الطرفين فيتطابق `01012345678` مع `+201012345678`. ورقمٌ
 * مطابق يكفي، فيغطّي ذلك «اسم + رقم» أيضاً. والاسم وحده لا يُعدّ تكراراً:
 * الأسماء تتشابه بين أشخاص مختلفين.
 */
export function findDuplicateContact(
  contacts: readonly Contact[],
  phone: string | null | undefined,
): Contact | null {
  const wanted = normalizePhone(phone ?? '');
  if (!wanted) return null;
  return (
    contacts.find(
      (contact) =>
        !contact.is_archived && normalizePhone(contact.phone ?? '') === wanted,
    ) ?? null
  );
}

export type CreateContactInput = NewContactInput & {
  /** المستخدم رأى التنبيه واختار «أضيف نسخة». */
  allowDuplicate?: boolean;
};

/** يضيف جهة اتصال جديدة. */
export async function createContact(
  input: CreateContactInput,
): Promise<Contact> {
  const nowIso = new Date().toISOString();

  const clean = validateContactInput(input);

  if (!input.allowDuplicate) {
    const cached = await readJson<Contact[]>(STORAGE_KEYS.contacts, []);
    if (findDuplicateContact(cached, clean.phone)) {
      throw new ValidationError([
        { field: 'phone', code: 'duplicate', message: 'الاسم ده موجود بالفعل' },
      ]);
    }
  }

  const payload: ContactInsert = {
    full_name: clean.full_name,
    phone: clean.phone ?? null,
    relation: clean.relation ?? null,
    notes: clean.notes ?? null,
  };

  const draft: Contact = {
    ...payload,
    id: createId('c'),
    user_id: null,
    is_archived: false,
    archived_at: null,
    created_at: nowIso,
  };

  return persist<Contact, ContactInsert>(
    TABLES.contacts,
    STORAGE_KEYS.contacts,
    draft,
    payload,
  );
}

/**
 * يؤرشف جهة اتصال أو يعيدها إلى القائمة النشطة.
 *
 * الأرشفة إخفاء لا حذف: الحركات تبقى كما هي، ويمكن الاستعادة في أي وقت.
 */
export async function setContactArchived(
  contactId: string,
  archived: boolean,
): Promise<Contact> {
  return archiveRow<Contact>(
    TABLES.contacts,
    STORAGE_KEYS.contacts,
    contactId,
    archived,
    {
      step: 'أرشفة جهة الاتصال',
      missing:
        'تعذّر تعديل جهة الاتصال: غير موجودة على الخادم أو ليست ضمن حسابك.',
    },
  );
}

/**
 * يدمج جهة مكرّرة في جهة أخرى: ينقل حركاتها (المؤرشفة منها أيضاً)
 * ومناسباتها إلى الهدف، ثم يؤرشف المصدر. لا حذف.
 *
 * النقل على الخادم خطوات متتالية لا معاملة واحدة، لذلك الأرشفة آخرها: لو
 * فشلت خطوة بقي المصدر نشطاً، وإعادة الدمج تُكمل ما تبقّى.
 *
 * مناسبةٌ يشارك فيها الاثنان يبقى صفّ المصدر فيها كما هو: الفهرس يمنع صفّين
 * لجهة واحدة، وحذفه يحذف حصصه معه.
 */
export async function mergeContacts(
  sourceId: string,
  targetId: string,
): Promise<Contact> {
  if (sourceId === targetId) {
    throw new Error('لا يمكن دمج الجهة في نفسها.');
  }

  const [contacts, events, transactions, participants] = await Promise.all([
    readJson<Contact[]>(STORAGE_KEYS.contacts, []),
    readJson<Event[]>(STORAGE_KEYS.events, []),
    readJson<Transaction[]>(STORAGE_KEYS.transactions, []),
    readJson<EventParticipant[]>(STORAGE_KEYS.participants, []),
  ]);

  // المؤرشف خارج الحساب: دمجه يُدخل حركاته فيه، ودمج غيره فيه يُخرجها.
  if (contacts.some((c) => (c.id === sourceId || c.id === targetId) && c.is_archived)) {
    throw new Error('الحساب مؤرشف. استعده أولاً ثم ادمج.');
  }

  if (rowLivesOnServer(sourceId) !== rowLivesOnServer(targetId)) {
    throw new Error('إحدى الجهتين محفوظة على الجهاز فقط، فلا يمكن دمجهما.');
  }

  if (rowLivesOnServer(sourceId)) {
    await moveContactRowsOnServer(sourceId, targetId);
  }

  const targetEventIds = new Set(
    participants
      .filter((row) => row.contact_id === targetId)
      .map((row) => row.event_id),
  );

  await Promise.all([
    writeJson(
      STORAGE_KEYS.transactions,
      transactions.map((row) =>
        row.contact_id === sourceId ? { ...row, contact_id: targetId } : row,
      ),
    ),
    writeJson(
      STORAGE_KEYS.events,
      events.map((row) =>
        row.host_contact_id === sourceId
          ? { ...row, host_contact_id: targetId }
          : row,
      ),
    ),
    writeJson(
      STORAGE_KEYS.participants,
      participants.map((row) =>
        row.contact_id === sourceId && !targetEventIds.has(row.event_id)
          ? { ...row, contact_id: targetId }
          : row,
      ),
    ),
  ]);

  return setContactArchived(sourceId, true);
}

/** نصيب الخادم من `mergeContacts`. */
async function moveContactRowsOnServer(
  sourceId: string,
  targetId: string,
): Promise<void> {
  const client = requireSupabase();
  const fail = (error: unknown): never => {
    noteServerFailure('دمج جهتي الاتصال', error);
    throw error;
  };

  const moves = [
    [TABLES.transactions, 'contact_id'],
    [TABLES.events, 'host_contact_id'],
  ] as const;

  for (const [table, column] of moves) {
    const { error } = await client
      .from(table)
      .update({ [column]: targetId })
      .eq(column, sourceId);
    if (error) fail(error);

    // تحديثٌ تمنعه RLS ينجح بصفر صفوف، فنتأكّد أن لا شيء بقي على المصدر.
    const left = await client.from(table).select('id').eq(column, sourceId);
    if (left.error) fail(left.error);
    if ((left.data ?? []).length > 0) {
      fail(new Error('تعذّر الدمج: بعض البيانات لم تنتقل.'));
    }
  }

  const { data, error } = await client
    .from(TABLES.eventParticipants)
    .select('*')
    .in('contact_id', [sourceId, targetId]);
  if (error) fail(error);

  const rows = (data ?? []) as EventParticipant[];
  const targetEventIds = new Set(
    rows.filter((row) => row.contact_id === targetId).map((row) => row.event_id),
  );
  const movable = rows
    .filter(
      (row) => row.contact_id === sourceId && !targetEventIds.has(row.event_id),
    )
    .map((row) => row.id);

  if (movable.length > 0) {
    const updated = await client
      .from(TABLES.eventParticipants)
      .update({ contact_id: targetId })
      .in('id', movable)
      .select('id');
    if (updated.error) fail(updated.error);
    if ((updated.data ?? []).length !== movable.length) {
      fail(new Error('تعذّر الدمج: بعض المشاركات لم تنتقل.'));
    }
  }
}

/** يضيف مناسبة جديدة. */
/**
 * يعدّل مناسبة قائمة؛ الحقول الغائبة تبقى كما هي.
 *
 * على الخادم يمرّ التعديل على RLS: صاحب المناسبة وحده يعدّلها. من ليس صاحبها
 * لا يتأثّر أي صفّ عنده، فيصله خطأ واضح لا نجاحٌ كاذب.
 */
export async function updateEvent(
  eventId: string,
  updates: EventPatch,
): Promise<Event> {
  const patch = validateEventPatch(updates);

  const updated = rowLivesOnServer(eventId)
    ? await updateRow<Event>(
        TABLES.events,
        eventId,
        patch,
        'تعديل المناسبة',
        'تعذّر تعديل المناسبة: ليست من مناسباتك. صاحبها وحده يعدّلها.',
      )
    : null;

  const cached = await readJson<Event[]>(STORAGE_KEYS.events, []);
  const next = cached.map((event) =>
    event.id === eventId ? { ...event, ...patch } : event,
  );
  await writeJson(STORAGE_KEYS.events, next);

  const result = updated ?? next.find((event) => event.id === eventId);
  if (!result) throw new Error('المناسبة غير موجودة.');
  return result;
}

export async function createEvent(input: NewEventInput): Promise<Event> {
  const nowIso = new Date().toISOString();

  const clean = validateEventInput(input);
  const payload: EventInsert = {
    title: clean.title,
    event_type: clean.event_type,
    host_contact_id: clean.host_contact_id ?? null,
    event_date: clean.event_date,
    location: clean.location ?? null,
    notes: clean.notes ?? null,
  };

  const draft: Event = {
    ...payload,
    id: createId('e'),
    user_id: null,
    created_at: nowIso,
  };

  return persist<Event, EventInsert>(
    TABLES.events,
    STORAGE_KEYS.events,
    draft,
    payload,
    [clean.host_contact_id],
  );
}

/**
 * مناسبة قد تكون مؤرشفة (`archived_at` غير فارغ).
 *
 * العمود يلزم إضافته إلى جدول `events` على الخادم قبل أن تعمل الأرشفة هناك.
 */
export type LedgerEvent = Event & { archived_at?: string | null };

/** ما يرتبط بالمناسبة ويُذكر في تأكيد الحذف. */
export interface EventLinks {
  expenses: number;
  participants: number;
}

/**
 * يعدّ مصاريف المناسبة ومشاركيها.
 *
 * يرمي عند فشل الخادم ولا يرجع إلى النسخة المحلية: على هذا العدد يُبنى
 * قرار الحذف، ونسخةٌ قديمة تقول «لا مصاريف» تمحو مصاريف الأعضاء.
 */
export async function getEventLinks(eventId: string): Promise<EventLinks> {
  const [expenses, participants] = await Promise.all([
    readJson<SharedExpense[]>(STORAGE_KEYS.sharedExpenses, []),
    readJson<EventParticipant[]>(STORAGE_KEYS.participants, []),
  ]);
  const localExpenses = expenses.filter((row) => row.event_id === eventId);

  if (!rowLivesOnServer(eventId)) {
    return {
      expenses: localExpenses.length,
      participants: participants.filter((row) => row.event_id === eventId).length,
    };
  }

  const client = requireSupabase();
  const [expenseResult, participantResult] = await Promise.all([
    client.from(TABLES.sharedExpenses).select('id').eq('event_id', eventId),
    client.from(TABLES.eventParticipants).select('id').eq('event_id', eventId),
  ]);
  const error = expenseResult.error ?? participantResult.error;
  if (error) {
    noteServerFailure('قراءة مرتبطات المناسبة', error);
    throw error;
  }

  // مصروفٌ محلي لم يصل الخادم (دافعه صفّ محلي) يمنع الحذف أيضاً.
  const localOnly = localExpenses.filter((row) => !isServerRowId(row.id));
  return {
    expenses: (expenseResult.data ?? []).length + localOnly.length,
    participants: (participantResult.data ?? []).length,
  };
}

/**
 * يحذف مناسبة نهائياً، ويمتنع إن كانت عليها مصاريف (الأرشفة بديلها).
 *
 * المشاركون يُحذفون معها، والنقوط المسجّلة عليها تبقى بلا مناسبة: الدلالة
 * نفسها التي يعلنها المخطّط (cascade و set null)، نكرّرها في النسخة المحلية.
 */
export async function deleteEvent(eventId: string): Promise<void> {
  const links = await getEventLinks(eventId);
  if (links.expenses > 0) {
    throw new Error('لا يمكن حذف مناسبة عليها مصاريف. أرشفها بدلاً من حذفها.');
  }

  if (rowLivesOnServer(eventId)) {
    const client = requireSupabase();
    const { data, error } = await client
      .from(TABLES.events)
      .delete()
      .eq('id', eventId)
      .select('id');
    if (error) {
      noteServerFailure('حذف المناسبة', error);
      throw error;
    }
    // صفر صفوف ليس خطأً عند RLS، فنفحصه كما في `updateRow`.
    if (!data || data.length === 0) {
      throw new Error('تعذّر حذف المناسبة: ليست من مناسباتك. صاحبها وحده يحذفها.');
    }
  }

  const [events, participants, transactions] = await Promise.all([
    readJson<Event[]>(STORAGE_KEYS.events, []),
    readJson<EventParticipant[]>(STORAGE_KEYS.participants, []),
    readJson<Transaction[]>(STORAGE_KEYS.transactions, []),
  ]);
  await Promise.all([
    writeJson(STORAGE_KEYS.events, events.filter((row) => row.id !== eventId)),
    writeJson(
      STORAGE_KEYS.participants,
      participants.filter((row) => row.event_id !== eventId),
    ),
    writeJson(
      STORAGE_KEYS.transactions,
      transactions.map((row) =>
        row.event_id === eventId ? { ...row, event_id: null } : row,
      ),
    ),
  ]);
}

/** الأرشفة اللينة والاستعادة: لا يتغيّر إلا `archived_at`. */
async function setEventArchivedAt(
  eventId: string,
  archivedAt: string | null,
): Promise<LedgerEvent> {
  const patch = { archived_at: archivedAt };

  const updated = rowLivesOnServer(eventId)
    ? await updateRow<LedgerEvent>(
        TABLES.events,
        eventId,
        patch,
        'أرشفة المناسبة',
        'تعذّر تعديل المناسبة: ليست من مناسباتك. صاحبها وحده يؤرشفها.',
      )
    : null;

  const cached = await readJson<LedgerEvent[]>(STORAGE_KEYS.events, []);
  const next = cached.map((event) =>
    event.id === eventId ? { ...event, ...patch } : event,
  );
  await writeJson(STORAGE_KEYS.events, next);

  const result = updated ?? next.find((event) => event.id === eventId);
  if (!result) throw new Error('المناسبة غير موجودة.');
  return result;
}

export function archiveEvent(eventId: string): Promise<LedgerEvent> {
  return setEventArchivedAt(eventId, new Date().toISOString());
}

export function restoreEvent(eventId: string): Promise<LedgerEvent> {
  return setEventArchivedAt(eventId, null);
}

/** يضيف حركة جديدة (نقوط واردة أو صادرة). */
export async function createTransaction(
  input: NewTransactionInput,
): Promise<Transaction> {
  const nowIso = new Date().toISOString();

  /*
   * تفضيل العملة يُحلّ **قبل** التحقّق لا بعده.
   *
   * `validateTransactionInput` يضع 'EGP' حين لا تُذكر عملة، فلا تصل
   * قيمةٌ فارغة إلى ما بعده — وكان احتياطُنا بعده شيفرةً ميّتة: يُحفظ
   * ملفٌ بالريال ثم تُكتب كل حركة بالجنيه.
   */
  const currency = input.currency ?? (await preferredCurrency());
  const clean = validateTransactionInput({ ...input, currency });

  const payload: TransactionInsert = {
    contact_id: clean.contact_id,
    event_id: clean.event_id,
    direction: clean.direction,
    // المبلغ موجب دائماً؛ الاتجاه وحده يحدد الإشارة. checkAmount ضمِن
    // أنه رقم صالح ضمن مدى numeric(12,2) قبل الوصول إلى هنا.
    amount: clean.amount,
    // المتحقّق يضمنها؛ النوع اختياري فنُثبّته بالقيمة التي دخلت به.
    currency: clean.currency ?? currency,
    occurred_at: clean.occurred_at ?? nowIso,
    note: clean.note ?? null,
    receipt_url: clean.receipt_url ?? null,
    split_group_id: input.split_group_id ?? null,
  };

  const draft: Transaction = {
    ...payload,
    id: createId('t'),
    user_id: null,
    is_archived: false,
    archived_at: null,
    created_at: nowIso,
  };

  return persist<Transaction, TransactionInsert>(
    TABLES.transactions,
    STORAGE_KEYS.transactions,
    draft,
    payload,
    [clean.contact_id, clean.event_id],
  );
}

/**
 * يعدّل حركة قائمة.
 *
 * التحقّق يمرّ على `validateTransactionPatch` لا على مُتحقّق الإنشاء:
 * الحقل الغائب هنا يعني «لا تمسّه» لا «ناقص»، والخلط بينهما كان سيجبر
 * الواجهة على إرسال الصف كاملاً في كل تعديل.
 */
export async function updateTransaction(
  transactionId: string,
  updates: TransactionPatch,
): Promise<Transaction> {
  const patch = validateTransactionPatch(updates);

  // صفّ خادم لا يشير إلى صفّ محلي: الخادم يردّه بخطأ صيغة 22P02.
  if (
    rowLivesOnServer(transactionId) &&
    !refsLiveOnServer([patch.contact_id, patch.event_id])
  ) {
    throw new Error('الاختيار محفوظ على الجهاز فقط، فلا يمكن ربط الحركة به.');
  }

  // نفس الحارس: تحديثٌ لا يطابق صفّاً ينجح بصفر صفوف، فيبدو ناجحاً.
  const updated = rowLivesOnServer(transactionId)
    ? await updateRow<Transaction>(
        TABLES.transactions,
        transactionId,
        patch,
        'تعديل الحركة',
        'تعذّر تعديل الحركة: غير موجودة على الخادم أو ليست ضمن حسابك.',
      )
    : null;

  const cached = await readJson<Transaction[]>(STORAGE_KEYS.transactions, []);
  const next = cached.map((row) =>
    row.id === transactionId ? { ...row, ...patch } : row,
  );
  await writeJson(STORAGE_KEYS.transactions, next);

  const result = updated ?? next.find((row) => row.id === transactionId);
  if (!result) throw new Error('الحركة غير موجودة.');
  return result;
}

/** يحذف حركة واحدة من الخادم ومن النسخة المحلية. */
export async function deleteTransaction(transactionId: string): Promise<void> {
  if (rowLivesOnServer(transactionId)) {
    try {
      const client = requireSupabase();
      const { error } = await client
        .from(TABLES.transactions)
        .delete()
        .eq('id', transactionId);

      if (error) throw error;
    } catch (error) {
      noteServerFailure('حذف الحركة', error);
      throw error;
    }
  }

  const cached = await readJson<Transaction[]>(STORAGE_KEYS.transactions, []);
  await writeJson(
    STORAGE_KEYS.transactions,
    cached.filter((row) => row.id !== transactionId),
  );
}

/** يعدّل بيانات جهة اتصال (الاسم، الهاتف، الصلة، الملاحظات). */
export async function updateContact(
  contactId: string,
  updates: ContactPatch,
): Promise<Contact> {
  const patch = validateContactPatch(updates);

  const updated = rowLivesOnServer(contactId)
    ? await updateRow<Contact>(
        TABLES.contacts,
        contactId,
        patch,
        'تعديل جهة الاتصال',
        'تعذّر تعديل جهة الاتصال: غير موجودة على الخادم أو ليست ضمن حسابك.',
      )
    : null;

  const cached = await readJson<Contact[]>(STORAGE_KEYS.contacts, []);
  const next = cached.map((contact) =>
    contact.id === contactId ? { ...contact, ...patch } : contact,
  );
  await writeJson(STORAGE_KEYS.contacts, next);

  const result = updated ?? next.find((contact) => contact.id === contactId);
  if (!result) throw new Error('جهة الاتصال غير موجودة.');
  return result;
}

/** ما أزاله حذف جهة الاتصال، ليصف للمستخدم أثر ما فعله. */
export interface ContactDeletionResult {
  /** عدد الحركات التي رحلت مع جهة الاتصال. */
  removedTransactions: number;
}

/**
 * يحذف جهة اتصال ومعها كل ما يتفرّع عنها.
 *
 * على الخادم يكفي حذف الصف: المخطّط يعلن `on delete cascade` على
 * `transactions.contact_id` و`event_participants.contact_id`
 * و`expense_shares.contact_id`، و`on delete set null` على
 * `events.host_contact_id` و`shared_expenses.payer_contact_id`.
 *
 * أمّا التخزين المحلي فلا يعرف مفاتيح أجنبية، فنكرّر الدلالة نفسها هنا
 * يدوياً. لولا ذلك لبقيت في الوضع المحلي حركاتٌ تشير إلى جهة اتصال
 * محذوفة: تُحسب في الإجماليات ولا يظهر لها صاحب.
 */
export async function deleteContact(
  contactId: string,
): Promise<ContactDeletionResult> {
  if (rowLivesOnServer(contactId)) {
    try {
      const client = requireSupabase();
      const { error } = await client
        .from(TABLES.contacts)
        .delete()
        .eq('id', contactId);

      if (error) throw error;
    } catch (error) {
      noteServerFailure('حذف جهة الاتصال', error);
      throw error;
    }
  }

  const [contacts, transactions, events, participants, expenses, shares] =
    await Promise.all([
      readJson<Contact[]>(STORAGE_KEYS.contacts, []),
      readJson<Transaction[]>(STORAGE_KEYS.transactions, []),
      readJson<Event[]>(STORAGE_KEYS.events, []),
      readJson<EventParticipant[]>(STORAGE_KEYS.participants, []),
      readJson<SharedExpense[]>(STORAGE_KEYS.sharedExpenses, []),
      readJson<ExpenseShare[]>(STORAGE_KEYS.expenseShares, []),
    ]);

  const keptTransactions = transactions.filter(
    (row) => row.contact_id !== contactId,
  );
  const removedTransactions = transactions.length - keptTransactions.length;

  // الحصص تتبع عضويّة المناسبة أيضاً: العضو يُحذف، فحصصه تُحذف معه حتى
  // لو كان الصف يحمل participant_id لا contact_id.
  const droppedParticipants = new Set(
    participants
      .filter((row) => row.contact_id === contactId)
      .map((row) => row.id),
  );

  await Promise.all([
    writeJson(
      STORAGE_KEYS.contacts,
      contacts.filter((contact) => contact.id !== contactId),
    ),
    writeJson(STORAGE_KEYS.transactions, keptTransactions),
    writeJson(
      STORAGE_KEYS.events,
      events.map((event) =>
        event.host_contact_id === contactId
          ? { ...event, host_contact_id: null }
          : event,
      ),
    ),
    writeJson(
      STORAGE_KEYS.participants,
      participants.filter((row) => row.contact_id !== contactId),
    ),
    writeJson(
      STORAGE_KEYS.sharedExpenses,
      expenses.map((expense) => {
        const byContact = expense.payer_contact_id === contactId;
        const byParticipant =
          expense.payer_participant_id !== null &&
          droppedParticipants.has(expense.payer_participant_id);
        if (!byContact && !byParticipant) return expense;
        return {
          ...expense,
          payer_contact_id: byContact ? null : expense.payer_contact_id,
          payer_participant_id: byParticipant
            ? null
            : expense.payer_participant_id,
        };
      }),
    ),
    writeJson(
      STORAGE_KEYS.expenseShares,
      shares.filter(
        (share) =>
          share.contact_id !== contactId &&
          !(share.participant_id && droppedParticipants.has(share.participant_id)),
      ),
    ),
  ]);

  return { removedTransactions };
}

/** اسم دلو التخزين الذي تُرفع إليه الصور الرمزية. */
export const AVATARS_BUCKET = 'avatars';

/**
 * يرفع صورة رمزية ويعيد رابطها العام.
 *
 * بخلاف الإيصالات نعيد رابطاً عامّاً لا مساراً: الصورة تُعرض في كل
 * تصيير للشاشة، والرابط الموقّت ينتهي فيتحوّل إلى مربّع مكسور بعد ساعة.
 * والمقايضة مقبولة هنا وحدها — من يعرف الرابط يرى صورةً وضعها صاحبها
 * ليراها الناس، لا إيصالاً يكشف ما اشترى ومتى.
 *
 * اسم الملف يحمل طابعاً زمنياً لا اسماً ثابتاً: الكتابة فوق مسارٍ واحد
 * تُبقي الصورة القديمة في ذاكرة المتصفّح والـ CDN، فيرى المستخدم صورته
 * السابقة بعد تغييرها ويظنّ أن الحفظ فشل.
 */
export async function uploadAvatar(
  localUri: string,
  /** البايتات إن كانت مقروءة سلفاً (بعد الضغط عند الاختيار). */
  prepared?: { bytes: ArrayBuffer; mimeType: string },
): Promise<string> {
  const client = requireSupabase();

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) {
    logSupabaseFailure('قراءة المستخدم الحالي', userError);
    throw userError;
  }
  const user = userData?.user;
  if (!user) throw new Error('يلزم تسجيل الدخول لرفع الصورة.');

  let file = prepared;
  if (!file) {
    try {
      file = await readLocalFile(localUri);
    } catch (error) {
      logSupabaseFailure('قراءة ملف الصورة', error);
      throw error;
    }
  }

  // الامتداد من نوع المحتوى لا من العنوان: على الويب يكون العنوان
  // "blob:http://..." فينتج عن اشتقاقه مفتاحٌ يحوي ':' و'/' ترفضه الخدمة.
  const extension = extensionForMime(file.mimeType);
  const path = `${user.id}/${Date.now()}.${extension}`;

  const { error } = await client.storage
    .from(AVATARS_BUCKET)
    .upload(path, file.bytes, { contentType: file.mimeType, upsert: true });

  if (error) {
    /*
     * تشخيص الرفع يُطبع كاملاً: خطأ التخزين يحمل `statusCode` و`error`
     * لا `code`، فالسطر العام لا يميّز «الدلو غير موجود» (404) من
     * «سياسة تمنع الكتابة» (403) من «أكبر من الحدّ» (413) — وعلاج كلٍّ
     * منها مختلف تماماً.
     */
    logSupabaseFailure(
      `رفع الصورة إلى ${AVATARS_BUCKET}/${path} (${file.bytes.byteLength} بايت)`,
      error,
    );
    throw error;
  }

  const { data } = client.storage.from(AVATARS_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error('تعذّر الحصول على رابط الصورة بعد الرفع.');
  }
  return data.publicUrl;
}

/**
 * هوية الملف الشخصي في الوضع المحلي.
 *
 * التطبيق كلّه يعمل بلا خادم — جهات الاتصال والحركات والمناسبات — وكان
 * الملف الشخصي وحده يطلب تسجيل دخول لا وجود له أصلاً في ذلك الوضع.
 * فهوية ثابتة على الجهاز تجعل الشاشة تعمل كبقيّتها.
 */
export const LOCAL_PROFILE_ID = 'local';

/**
 * أيّ ملفّ نقرأ ونكتب؟
 *
 * `null` تعني «لا شيء بعد»: خادمٌ مُعدّ وجلسة لم تبدأ، وهي الحالة
 * الوحيدة التي يصحّ فيها طلب تسجيل الدخول.
 */
export function resolveProfileId(
  userId: string | null,
  authDisabled: boolean,
): string | null {
  if (userId) return userId;
  return authDisabled ? LOCAL_PROFILE_ID : null;
}

/** ملفّ فارغ، لمستخدم لم يفتح الشاشة بعد. */
function emptyProfile(userId: string): UserProfile {
  const nowIso = new Date().toISOString();
  return {
    id: userId,
    full_name: null,
    birth_date: null,
    avatar_url: null,
    phone: null,
    currency: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
}

/**
 * يقرأ الملف الشخصي.
 *
 * لا يرمي عند غياب الصفّ: المستخدم الجديد لا صفَّ له حتى أوّل حفظ،
 * وهي الحالة الطبيعية لا خطأ. `maybeSingle` تميّز «غير موجود» عن «فشل».
 */
export async function fetchUserProfile(userId: string): Promise<UserProfile> {
  if (usesServerData()) {
    try {
      const client = requireSupabase();
      const { data, error } = await client
        .from(TABLES.profiles)
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        const profile = data as UserProfile;
        await writeJson(STORAGE_KEYS.profile, profile);
        return profile;
      }
      return emptyProfile(userId);
    } catch (error) {
      noteServerFailure('تحميل الملف الشخصي', error);
      // نسقط إلى النسخة المحلية بدل شاشة فارغة.
    }
  }

  const cached = await readJson<UserProfile | null>(STORAGE_KEYS.profile, null);
  return cached?.id === userId ? cached : emptyProfile(userId);
}

/**
 * أعمدة `profiles` التي يجوز إرسالها، بأسمائها في قاعدة البيانات.
 *
 * قائمة صريحة لا نشرٌ للكائن: `{ id, ...patch }` يرسل كل مفتاح يصل
 * إليه، وأيّ مفتاح لا يقابله عمود يردّ عليه PostgREST بـ PGRST204
 * ويُفشل الطلب كلّه. والقائمة هنا تجعل انحراف الاسم خطأَ ترجمة يظهر في
 * `tsc` لا عطباً يظهر عند المستخدم.
 */
const PROFILE_COLUMNS = [
  'full_name',
  'birth_date',
  'avatar_url',
  'phone',
  'currency',
] as const satisfies readonly (keyof UserProfileInput)[];

function buildProfilePayload(
  userId: string,
  patch: UserProfileInput,
): Record<string, unknown> {
  // `updated_at` من المُشغِّل في قاعدة البيانات لا من العميل: قيمةٌ
  // يرسلها العميل يستطيع العميل تزويرها.
  const payload: Record<string, unknown> = { id: userId };
  for (const column of PROFILE_COLUMNS) {
    if (patch[column] !== undefined) payload[column] = patch[column];
  }
  return payload;
}

/**
 * يحفظ تعديلات الملف الشخصي.
 *
 * `upsert` لا `update`: الصفّ لا يوجد قبل أوّل حفظ، و`update` على صفّ
 * غير موجود تنجح بصمت وتعيد لا شيء — فيرى المستخدم «تم الحفظ» ولا يُحفظ
 * شيء. ومفتاح الصفّ هو معرّف المستخدم نفسه، و RLS تمنع كتابته لغيره.
 */
export async function updateUserProfile(
  userId: string,
  data: UserProfileInput,
): Promise<UserProfile> {
  const patch = validateProfilePatch(data);

  let saved: UserProfile | null = null;

  if (usesServerData()) {
    const client = requireSupabase();

    /*
     * `upsert` لا `update`: الصفّ لا يوجد قبل أوّل حفظ. و`maybeSingle`
     * لا `single`: صفر صفوف حالةٌ نفحصها بأنفسنا لا خطأ غامض — وهي ما
     * تردّه RLS حين لا يطابق `id` صاحبَ الجلسة.
     */
    const { data: row, error } = await client
      .from(TABLES.profiles)
      .upsert(buildProfilePayload(userId, patch), { onConflict: 'id' })
      .select()
      .maybeSingle();

    if (error) {
      // الرمز والرسالة والتفصيل في الطرفية: بدونها لا يُشخَّص هذا
      // العطب أصلاً، والرسالة وحدها لا تكفي صاحب التطبيق.
      logSupabaseFailure('حفظ الملف الشخصي', error);
      noteServerFailure('حفظ الملف الشخصي', error);
      throw error;
    }

    if (!row) {
      const silent = new Error(
        'تعذّر حفظ الملف الشخصي: الصفّ ليس ضمن حسابك، أو منعت RLS الكتابة.',
      );
      logSupabaseFailure('حفظ الملف الشخصي (لم يتأثّر أي صفّ)', silent);
      throw silent;
    }

    saved = row as UserProfile;
  }

  const cached = await readJson<UserProfile | null>(STORAGE_KEYS.profile, null);
  const base = cached?.id === userId ? cached : emptyProfile(userId);
  const next: UserProfile =
    saved ?? { ...base, ...patch, updated_at: new Date().toISOString() };

  await writeJson(STORAGE_KEYS.profile, next);
  return next;
}

/**
 * يؤرشف حركة أو يعيدها إلى الدفتر النشط.
 *
 * مرآةٌ لـ `setContactArchived`: الأرشفة إخفاء لا حذف. الصفّ يبقى،
 * ويخرج من القوائم والإجماليات، ويعود منها بنقرة من شاشة الأرشيف.
 *
 * وهي ما يُنفَّذ عند طلب «احذف» — الحذف في دفتر مالي فعلٌ لا رجعة فيه،
 * وأكثر ما يُحذف يُحذف بالخطأ. أمّا `deleteTransaction` فتبقى للحذف
 * النهائي من شاشة الأرشيف بتأكيد صريح.
 */
export async function setTransactionArchived(
  transactionId: string,
  archived: boolean,
): Promise<Transaction> {
  return archiveRow<Transaction>(
    TABLES.transactions,
    STORAGE_KEYS.transactions,
    transactionId,
    archived,
    {
      step: 'أرشفة الحركة',
      missing: 'تعذّر تعديل الحركة: غير موجودة على الخادم أو ليست ضمن حسابك.',
    },
  );
}

/** مشارك واحد في فاتورة مقسومة، كما تصل من الواجهة. */
export interface SplitEntry {
  /** جهة اتصال قائمة، أو `null` لاسم جديد يُنشأ. */
  contactId: string | null;
  /** يُستعمل عند الإنشاء، وللرسائل. */
  name: string;
  amount: number;
}

export interface SplitBillInput {
  entries: SplitEntry[];
  direction: TransactionDirection;
  note: string | null;
  occurred_at?: string;
  currency?: string;
  event_id?: string | null;
  receipt_url?: string | null;
}

/**
 * يسجّل فاتورة مقسومة: حركةٌ لكل مشارك، بمعرّف مجموعة واحد.
 *
 * ---------------------------------------------------------------------
 * **لماذا حركات لا كيان «دَين» جديد**: الأرصدة في هذا التطبيق تُحسب
 * بجمع حركات كل شخص. فحصّةُ المشارك حركةٌ في اتجاه الفاتورة نفسه —
 * دفعتُ عنه فصار له عليّ حقّ... لا: دفعتُ عنه فصار لي عنده. وهي
 * بالضبط دلالة `OUT` في هذا الدفتر. فتظهر في دفتره وفي «لك عند
 * الآخرين» فوراً، بلا طبقةٍ موازية تحتاج مزامنة.
 *
 * **والأسماء الجديدة تُنشأ جهاتِ اتصال**: الحصّة تحتاج صاحباً في
 * الدفتر لتُحسب في رصيد. ورفضُ الاسم غير المسجَّل كان سيعني أن يفتح
 * المستخدم شاشةً أخرى ويعود.
 *
 * **وحصّتك أنت ليست هنا**: الواجهة تحسبها ولا ترسلها — لا تَدين لنفسك.
 * ---------------------------------------------------------------------
 */
export async function createSplitBill(
  input: SplitBillInput,
): Promise<Transaction[]> {
  if (input.entries.length === 0) {
    throw new Error('لا مشاركين في القسمة.');
  }

  // المؤرشف للقراءة فقط: يُفحص قبل أي كتابة كي لا تُنشأ حركات جزئية.
  const cachedContacts = await readJson<Contact[]>(STORAGE_KEYS.contacts, []);
  const archivedIds = new Set(
    cachedContacts.filter((c) => c.is_archived).map((c) => c.id),
  );
  if (input.entries.some((entry) => entry.contactId && archivedIds.has(entry.contactId))) {
    throw new Error('الحساب مؤرشف، فلا يمكن تسجيل حركات عليه.');
  }
  if (input.event_id) {
    const cachedEvents = await readJson<Event[]>(STORAGE_KEYS.events, []);
    const host = cachedEvents.find((e) => e.id === input.event_id)?.host_contact_id;
    if (host && archivedIds.has(host)) {
      throw new Error('مضيف المناسبة مؤرشف، فلا يمكن تسجيل حركات عليها.');
    }
  }

  // معرّف المجموعة يُولَّد مرّة: بدونه تبدو حركاتٍ متفرّقة وقع أن لها
  // التاريخ والوصف نفسه.
  // معرّف حقيقي بصيغة UUID: العمود في قاعدة البيانات من نوع uuid،
  // ومعرّفُنا المحلي `createId` ليس كذلك فيرفضه الخادم.
  const groupId = Crypto.randomUUID();
  const occurredAt = input.occurred_at ?? new Date().toISOString();
  const created: Transaction[] = [];

  for (const entry of input.entries) {
    const contactId =
      entry.contactId ??
      (await createContact({ full_name: entry.name })).id;

    created.push(
      await createTransaction({
        contact_id: contactId,
        event_id: input.event_id ?? null,
        direction: input.direction,
        amount: entry.amount,
        currency: input.currency,
        occurred_at: occurredAt,
        note: input.note,
        receipt_url: input.receipt_url ?? null,
        split_group_id: groupId,
      }),
    );
  }

  return created;
}

/** بلاغ عن ردّ ذكاء اصطناعي غير مناسب. يُخزَّن بصمة النصّ لا النصّ. */
export async function reportAiResponse(
  surface: AiReportSurface,
  text: string,
): Promise<void> {
  await recordAiReport(surface, text, {
    canWrite: usesServerData(),
    hash: (value) =>
      Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
    insert: async (row) => {
      // بلا `.select()`: سياسة الجدول تسمح بالإضافة وحدها لا بالقراءة.
      const { error } = await requireSupabase().from('ai_reports').insert(row);
      if (error) {
        logSupabaseFailure('تسجيل البلاغ', error);
        throw error;
      }
    },
  });
}
