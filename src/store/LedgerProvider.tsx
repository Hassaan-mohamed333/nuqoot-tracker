import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  archiveEvent as archiveEventRow,
  createContact,
  createEvent,
  createSplitBill,
  createTransaction,
  deleteContact,
  deleteEvent,
  deleteTransaction,
  fetchLedgerData,
  fetchSharedTotalsByEvent,
  restoreEvent as restoreEventRow,
  setContactArchived,
  setTransactionArchived,
  updateContact,
  updateEvent,
  updateTransaction,
} from '@/lib/repository';
import type {
  ContactPatch,
  EventPatch,
  TransactionPatch,
} from '@/lib/validateEntities';
import { runLegacySeedCleanup } from '@/lib/storage';
import { useAuth } from '@/store/AuthProvider';
import type { LedgerEvent, SplitBillInput } from '@/lib/repository';
import type {
  Contact,
  ContactSection,
  ContactWithSummary,
  Event,
  LedgerSummary,
  NewContactInput,
  NewEventInput,
  NewTransactionInput,
  Transaction,
} from '@/types';
import {
  attachSummaries,
  buildContactSections,
  roundMoney,
  summarize,
} from '@/utils/ledger';

interface LedgerContextValue {
  contacts: Contact[];
  /** المناسبات النشطة وحدها: منها قوائم «قادمة/سابقة» والمنتقيات. */
  events: Event[];
  /** المناسبات المؤرشفة، لشاشة الأرشيف. */
  archivedEvents: LedgerEvent[];
  /** يحذف مناسبة بلا مصاريف نهائياً. */
  removeEvent: (eventId: string) => Promise<void>;
  archiveEvent: (eventId: string) => Promise<void>;
  restoreEvent: (eventId: string) => Promise<void>;
  /**
   * الحركات النشطة وحدها.
   *
   * المؤرشفة مستبعدة هنا عمداً لا في كل مستدعٍ: القوائم والإجماليات
   * تقرأ هذه المصفوفة، فاستبعادُها مرّةً في المصدر يضمن ألّا تتسرّب
   * حركةٌ مؤرشفة إلى رصيدٍ لأن شاشةً نسيت أن ترشّح.
   */
  transactions: Transaction[];
  /** الحركات المؤرشفة، لشاشة الأرشيف. */
  archivedTransactions: Transaction[];
  /**
   * كل حركات الحسابات المؤرشفة (النشطة قبل أرشفة صاحبها والمؤرشفة منها):
   * هي ما يُحذف مع الحساب في الحذف النهائي، فمنها يُعدّ التحذير.
   */
  archivedContactTransactions: Transaction[];
  /** جهات الاتصال النشطة مع ملخص كل واحدة (بدون المؤرشفة). */
  contactsWithSummary: ContactWithSummary[];
  /** جهات الاتصال المؤرشفة مع ملخصاتها. */
  archivedContacts: ContactWithSummary[];
  /** مجموع المصاريف الجماعية لكل مناسبة (event_id → المجموع). */
  sharedTotalsByEvent: Record<string, number>;
  /** أقسام مرتبة أبجدياً لعرضها في SectionList (النشطة فقط). */
  sections: ContactSection[];
  /** الملخص الإجمالي لكل الحركات. */
  totals: LedgerSummary;
  loading: boolean;
  /** true عندما تكون البيانات محلية (Supabase غير مُعدّ أو غير متاح). */
  offline: boolean;
  refresh: () => Promise<void>;
  addContact: (input: NewContactInput) => Promise<Contact>;
  addEvent: (input: NewEventInput) => Promise<Event>;
  addTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  /** يسجّل حركة عكسية بقيمة الرصيد المتبقي (net = الصادر − الوارد). */
  settleContact: (
    contactId: string,
    net: number,
    currency?: string,
  ) => Promise<Transaction>;
  /** يسجّل فاتورة مقسومة: حركة لكل مشارك. */
  addSplitBill: (input: SplitBillInput) => Promise<Transaction[]>;
  /** يعدّل حركة قائمة؛ الحقول الغائبة تبقى كما هي. */
  editTransaction: (
    transactionId: string,
    updates: TransactionPatch,
  ) => Promise<Transaction>;
  /** يحذف حركة نهائياً — من شاشة الأرشيف وحدها. */
  removeTransaction: (transactionId: string) => Promise<void>;
  /** ينقل حركة إلى الأرشيف أو يستعيدها منه. */
  setTransactionArchivedState: (
    transactionId: string,
    archived: boolean,
  ) => Promise<Transaction>;
  /** يعدّل بيانات جهة اتصال؛ الحقول الغائبة تبقى كما هي. */
  editContact: (contactId: string, updates: ContactPatch) => Promise<Contact>;
  /** يعدّل مناسبة (صاحبها وحده)؛ الحقول الغائبة تبقى كما هي. */
  editEvent: (eventId: string, updates: EventPatch) => Promise<Event>;
  /** يحذف جهة اتصال ومعها حركاتها. يعيد عدد الحركات المحذوفة. */
  removeContact: (contactId: string) => Promise<number>;
  /** يؤرشف جهة اتصال أو يستعيدها. */
  setArchived: (contactId: string, archived: boolean) => Promise<void>;
  getContactById: (contactId: string) => ContactWithSummary | undefined;
  getContactTransactions: (contactId: string) => Transaction[];
  getContactEvents: (contactId: string) => Event[];
  getEventById: (eventId: string) => Event | undefined;
}

/** وصف حركة التسوية العكسية. */
export const SETTLEMENT_NOTE = 'تسوية الحساب';

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [allEvents, setEvents] = useState<LedgerEvent[]>([]);
  const [allTransactions, setTransactions] = useState<Transaction[]>([]);
  const [sharedTotalsByEvent, setSharedTotalsByEvent] = useState<
    Record<string, number>
  >({});
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      /*
       * تنظيف ما بقي من البيانات التجريبية قبل أوّل قراءة.
       *
       * موضعه هنا لا في `fetchLedgerData`: القراءة تُستدعى من مواضع
       * كثيرة، وهذه نقطة دخول الدفتر الوحيدة. والانتظار قبل القراءة لا
       * بعدها، وإلا عُرض الدفتر القديم لحظةً ثم اختفى نصفه أمام العين.
       */
      await runLegacySeedCleanup();

      const data = await fetchLedgerData();
      setContacts(data.contacts);
      setEvents(data.events);
      setTransactions(data.transactions);
      setOffline(data.offline);
      setSharedTotalsByEvent(await fetchSharedTotalsByEvent());
    } finally {
      setLoading(false);
    }
    // userId ضمن الاعتماديات حتى تُعاد القراءة عند تبديل الحساب.
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addContact = useCallback(async (input: NewContactInput) => {
    const saved = await createContact(input);
    setContacts((current) => [saved, ...current]);
    return saved;
  }, []);

  const addEvent = useCallback(async (input: NewEventInput) => {
    const saved = await createEvent(input);
    setEvents((current) => [saved, ...current]);
    return saved;
  }, []);

  /**
   * حارس المؤرشف: للقراءة فقط، لا كتابة جديدة من أي مسار.
   * يرمي لو أي جهة في `contactIds` مؤرشفة، أو لو المناسبة مضيفها مؤرشف
   * (تعديل المناسبة نفسها مسموح من شاشتها، أما حركة جديدة عليها فلا).
   */
  const assertNotArchived = useCallback(
    (contactIds: readonly (string | null | undefined)[], eventId?: string | null) => {
      if (
        contactIds.some(
          (id) => id && contacts.some((c) => c.id === id && c.is_archived),
        )
      ) {
        throw new Error('الحساب مؤرشف، فلا يمكن تسجيل حركات عليه.');
      }
      const event = eventId ? allEvents.find((e) => e.id === eventId) : undefined;
      if (
        event?.host_contact_id &&
        contacts.some((c) => c.id === event.host_contact_id && c.is_archived)
      ) {
        throw new Error('مضيف المناسبة مؤرشف، فلا يمكن تسجيل حركات عليها.');
      }
    },
    [contacts, allEvents],
  );

  const addTransaction = useCallback(
    async (input: NewTransactionInput) => {
      assertNotArchived([input.contact_id], input.event_id);
      const saved = await createTransaction(input);
      setTransactions((current) => [saved, ...current]);
      return saved;
    },
    [assertNotArchived],
  );

  /**
   * يسجّل حركة عكسية بقيمة الرصيد المتبقي فيصير صفراً، والحساب نشط.
   * net = الصادر − الوارد؛ موجب (دائن) يُصفَّر بحركة IN «استلمت»،
   * وسالب (مدين) بحركة OUT «دفعت».
   */
  const settleContact = useCallback(
    async (contactId: string, net: number, currency?: string) => {
      const amount = roundMoney(Math.abs(net));
      if (amount === 0) {
        throw new Error('الرصيد صفر، لا شيء لتسويته.');
      }
      return addTransaction({
        contact_id: contactId,
        event_id: null,
        direction: net > 0 ? 'IN' : 'OUT',
        amount,
        currency,
        note: SETTLEMENT_NOTE,
      });
    },
    [addTransaction],
  );

  const addSplitBill = useCallback(async (input: SplitBillInput) => {
    assertNotArchived(
      input.entries.map((entry) => entry.contactId),
      input.event_id,
    );
    const saved = await createSplitBill(input);
    setTransactions((current) => [...saved, ...current]);
    // الأسماء الجديدة أُنشئت جهاتِ اتصال داخل المستودع، فنعيد القراءة
    // لتظهر في القوائم — إعادةٌ واحدة أرخص من تتبّع ما أُنشئ منها.
    if (input.entries.some((entry) => entry.contactId === null)) {
      await refresh();
    }
    return saved;
  }, [assertNotArchived, refresh]);

  const editTransaction = useCallback(
    async (transactionId: string, updates: TransactionPatch) => {
      // حركة شخص مؤرشف للقراءة فقط، ولا تُنقل حركة إلى شخص مؤرشف ولا إلى
      // مناسبة مضيفها مؤرشف.
      const target = allTransactions.find((row) => row.id === transactionId);
      if (
        target &&
        contacts.some((c) => c.id === target.contact_id && c.is_archived)
      ) {
        throw new Error('الحساب مؤرشف، فلا يمكن تعديل حركاته.');
      }
      if (updates.contact_id && updates.contact_id !== target?.contact_id) {
        assertNotArchived([updates.contact_id]);
      }
      if (updates.event_id && updates.event_id !== target?.event_id) {
        assertNotArchived([], updates.event_id);
      }
      const saved = await updateTransaction(transactionId, updates);
      // استبدال الصف في المصفوفة يكفي: `allWithSummary` و`totals` مشتقّان
      // منها عبر useMemo، فالأرصدة تُحسب من جديد في نفس التصيير بلا تحديث
      // يدوي ولا إعادة جلب.
      setTransactions((current) =>
        current.map((row) => (row.id === transactionId ? saved : row)),
      );
      return saved;
    },
    [allTransactions, contacts, assertNotArchived],
  );

  const removeTransaction = useCallback(async (transactionId: string) => {
    await deleteTransaction(transactionId);
    setTransactions((current) =>
      current.filter((row) => row.id !== transactionId),
    );
  }, []);

  const editContact = useCallback(
    async (contactId: string, updates: ContactPatch) => {
      const saved = await updateContact(contactId, updates);
      setContacts((current) =>
        current.map((contact) => (contact.id === contactId ? saved : contact)),
      );
      return saved;
    },
    [],
  );

  const editEvent = useCallback(async (eventId: string, updates: EventPatch) => {
    const saved = await updateEvent(eventId, updates);
    setEvents((current) =>
      current.map((event) => (event.id === eventId ? saved : event)),
    );
    return saved;
  }, []);

  const removeEvent = useCallback(async (eventId: string) => {
    await deleteEvent(eventId);
    setEvents((current) => current.filter((event) => event.id !== eventId));
    // حركاتها تبقى بلا مناسبة، كما يفعل `on delete set null` في المخطّط.
    setTransactions((current) =>
      current.map((row) =>
        row.event_id === eventId ? { ...row, event_id: null } : row,
      ),
    );
  }, []);

  const archiveEvent = useCallback(async (eventId: string) => {
    const saved = await archiveEventRow(eventId);
    setEvents((current) =>
      current.map((event) => (event.id === eventId ? saved : event)),
    );
  }, []);

  const restoreEvent = useCallback(async (eventId: string) => {
    const saved = await restoreEventRow(eventId);
    setEvents((current) =>
      current.map((event) => (event.id === eventId ? saved : event)),
    );
  }, []);

  const removeContact = useCallback(async (contactId: string) => {
    const { removedTransactions } = await deleteContact(contactId);

    // نُسقط الحركات والمناسبات محلياً بنفس دلالة المفاتيح الأجنبية في
    // المخطّط: cascade على الحركات، set null على مضيف المناسبة. بدونها
    // تبقى في الذاكرة حركةٌ بلا صاحب حتى أول إعادة جلب.
    setContacts((current) =>
      current.filter((contact) => contact.id !== contactId),
    );
    setTransactions((current) =>
      current.filter((row) => row.contact_id !== contactId),
    );
    setEvents((current) =>
      current.map((event) =>
        event.host_contact_id === contactId
          ? { ...event, host_contact_id: null }
          : event,
      ),
    );

    return removedTransactions;
  }, []);

  const setTransactionArchivedState = useCallback(
    async (transactionId: string, archived: boolean) => {
      const saved = await setTransactionArchived(transactionId, archived);
      setTransactions((current) =>
        current.map((row) => (row.id === transactionId ? saved : row)),
      );
      return saved;
    },
    [],
  );

  const setArchived = useCallback(
    async (contactId: string, archived: boolean) => {
      const updated = await setContactArchived(contactId, archived);
      setContacts((current) =>
        current.map((contact) =>
          contact.id === contactId ? updated : contact,
        ),
      );
    },
    [],
  );

  /*
   * الفصل مرّة واحدة، وكل ما بعده مشتقّ منه. القاعدة: الحساب المؤرشف خارج
   * الحساب بالكامل، فحركاته لا تدخل `transactions` ولا `totals` ولا ملخّص
   * صفّه ولا «آخر الحركات» ولا عدّادها. الاستعادة تعيد حركاته فوراً لأن كل
   * شيء مشتقّ من `allTransactions` و`contacts`.
   */
  const archivedContactIds = useMemo(
    () =>
      new Set(
        contacts.filter((contact) => contact.is_archived).map((c) => c.id),
      ),
    [contacts],
  );

  const transactions = useMemo(
    () =>
      allTransactions.filter(
        (row) => !row.is_archived && !archivedContactIds.has(row.contact_id),
      ),
    [allTransactions, archivedContactIds],
  );

  const archivedTransactions = useMemo(
    () => allTransactions.filter((row) => row.is_archived),
    [allTransactions],
  );

  const archivedContactTransactions = useMemo(
    () =>
      allTransactions.filter((row) => archivedContactIds.has(row.contact_id)),
    [allTransactions, archivedContactIds],
  );

  const events = useMemo(
    () => allEvents.filter((event) => !event.archived_at),
    [allEvents],
  );

  const archivedEvents = useMemo(
    () => allEvents.filter((event) => event.archived_at),
    [allEvents],
  );

  const allWithSummary = useMemo(
    () => attachSummaries(contacts, transactions),
    [contacts, transactions],
  );

  const contactsWithSummary = useMemo(
    () => allWithSummary.filter((contact) => !contact.is_archived),
    [allWithSummary],
  );

  const archivedContacts = useMemo(
    () => allWithSummary.filter((contact) => contact.is_archived),
    [allWithSummary],
  );

  const sections = useMemo(
    () => buildContactSections(contactsWithSummary),
    [contactsWithSummary],
  );

  // `transactions` هي المجموعة النشطة أصلاً، فالإجماليات منها مباشرة.
  const totals = useMemo(() => summarize(transactions), [transactions]);

  const value = useMemo<LedgerContextValue>(
    () => ({
      contacts,
      events,
      archivedEvents,
      removeEvent,
      archiveEvent,
      restoreEvent,
      transactions,
      archivedTransactions,
      archivedContactTransactions,
      contactsWithSummary,
      archivedContacts,
      sharedTotalsByEvent,
      sections,
      totals,
      loading,
      offline,
      refresh,
      addContact,
      addEvent,
      addTransaction,
      settleContact,
      addSplitBill,
      editTransaction,
      removeTransaction,
      setTransactionArchivedState,
      editContact,
      editEvent,
      removeContact,
      setArchived,
      getContactById: (contactId) =>
        allWithSummary.find((contact) => contact.id === contactId),
      getContactTransactions: (contactId) =>
        transactions
          .filter((transaction) => transaction.contact_id === contactId)
          .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
      getContactEvents: (contactId) => {
        const eventIds = new Set(
          transactions
            .filter((t) => t.contact_id === contactId && t.event_id)
            .map((t) => t.event_id as string),
        );
        return events.filter(
          (event) =>
            event.host_contact_id === contactId || eventIds.has(event.id),
        );
      },
      getEventById: (eventId) => allEvents.find((event) => event.id === eventId),
    }),
    [
      contacts,
      events,
      allEvents,
      archivedEvents,
      removeEvent,
      archiveEvent,
      restoreEvent,
      transactions,
      archivedTransactions,
      archivedContactTransactions,
      allWithSummary,
      contactsWithSummary,
      archivedContacts,
      sharedTotalsByEvent,
      sections,
      totals,
      loading,
      offline,
      refresh,
      addContact,
      addEvent,
      addTransaction,
      settleContact,
      addSplitBill,
      editTransaction,
      removeTransaction,
      setTransactionArchivedState,
      editContact,
      editEvent,
      removeContact,
      setArchived,
    ],
  );

  return (
    <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
  );
}

export function useLedger(): LedgerContextValue {
  const context = useContext(LedgerContext);
  if (!context) {
    throw new Error('useLedger يجب أن يُستخدم داخل LedgerProvider');
  }
  return context;
}
