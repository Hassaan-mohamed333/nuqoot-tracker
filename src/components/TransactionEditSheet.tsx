import React, { useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import {
  Button,
  Card,
  DateField,
  Field,
  RadioRow,
  Sheet,
  SegmentedControl,
} from '@/components/ui';
import { notify, reportError } from '@/lib/alerts';
import { getReceiptUrl } from '@/lib/repository';
import {
  eventLinkBlockReason,
  type TransactionPatch,
} from '@/lib/validateEntities';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { Transaction, TransactionDirection } from '@/types';
import { formatDate } from '@/utils/ledger';

interface TransactionEditSheetProps {
  /** الحركة المطلوب تعديلها؛ `null` يُبقي الورقة مغلقة. */
  transaction: Transaction | null;
  onClose: () => void;
  onSave: (
    transactionId: string,
    updates: TransactionPatch,
  ) => Promise<unknown>;
}

const DIRECTION_OPTIONS: ReadonlyArray<{
  value: TransactionDirection;
  label: string;
}> = [
  { value: 'OUT', label: 'دفعت' },
  { value: 'IN', label: 'استلمت' },
];

/** حقل المبلغ من اليسار لليمين. `dir` يفهمه الويب، وليس ضمن أنواع TextInput. */
const LTR_INPUT = { dir: 'ltr' };

/**
 * ورقة تعديل حركة: المبلغ، الاتجاه، التاريخ، الوصف، جهة الاتصال، والمناسبة.
 *
 * تُرسل الحقول المتغيّرة وحدها لا الصف كاملاً. الفرق ليس تجميلاً: إرسال
 * الصف كاملاً يعني أن تعديل المبلغ يكتب فوق ملاحظةٍ عدّلها جهاز آخر في
 * الأثناء، بينما الحمولة الجزئية تترك ما لم يُمَسّ كما هو.
 */
export function TransactionEditSheet({
  transaction,
  onClose,
  onSave,
}: TransactionEditSheetProps) {
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<TransactionDirection>('OUT');
  const [note, setNote] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date());
  const [saving, setSaving] = useState(false);
  const [contactId, setContactId] = useState('');
  const [eventId, setEventId] = useState<string | null>(null);
  const [openingReceipt, setOpeningReceipt] = useState(false);

  const { userId } = useAuth();
  const { contactsWithSummary, archivedContacts, events, getEventById } =
    useLedger();

  const sortedContacts = useMemo(
    () =>
      [...contactsWithSummary].sort((a, b) =>
        a.full_name.localeCompare(b.full_name, 'ar'),
      ),
    [contactsWithSummary],
  );
  const archivedIds = new Set(archivedContacts.map((c) => c.id));

  // مناسبة الحركة الحالية تبقى في القائمة ولو أُرشفت أو لم تعد متاحة.
  const linkedId = transaction?.event_id ?? null;
  const linkedEvent = linkedId ? getEventById(linkedId) : undefined;
  const eventOptions =
    linkedEvent && !events.some((e) => e.id === linkedEvent.id)
      ? [linkedEvent, ...events]
      : events;

  // الحقول تُملأ من الحركة عند كل فتح: الورقة تبقى مركّبة بين الفتحات،
  // فبلا هذا يرى المستخدم بيانات الحركة السابقة في المرّة التالية.
  useEffect(() => {
    if (!transaction) return;
    setAmount(String(transaction.amount));
    setDirection(transaction.direction);
    setNote(transaction.note ?? '');
    setOccurredAt(new Date(transaction.occurred_at));
    setContactId(transaction.contact_id);
    setEventId(transaction.event_id);
  }, [transaction]);

  const parsedAmount = Number(amount.replace(',', '.'));
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;

  // الرابط الموقّع مؤقت، فيُولَّد عند الضغط لا عند فتح الورقة.
  async function handleOpenReceipt() {
    const path = transaction?.receipt_url;
    if (!path || openingReceipt) return;
    setOpeningReceipt(true);
    try {
      const url = await getReceiptUrl(path);
      if (!url) {
        notify('الإيصال', 'الإيصال غير متاح حاليًا');
        return;
      }
      await Linking.openURL(url);
    } catch (error) {
      reportError('الإيصال غير متاح حاليًا', error);
    } finally {
      setOpeningReceipt(false);
    }
  }

  async function handleSave() {
    if (!transaction || !amountValid || saving) return;

    // لا نرسل إلا ما تغيّر فعلاً. حمولة فارغة يرفضها المتحقّق، فنغلق
    // الورقة بلا نداء بدل أن نُظهر خطأً على «حفظ» بلا تعديل.
    const updates: TransactionPatch = {};
    if (parsedAmount !== transaction.amount) updates.amount = parsedAmount;
    if (direction !== transaction.direction) updates.direction = direction;

    const nextNote = note.trim() || null;
    if (nextNote !== (transaction.note ?? null)) updates.note = nextNote;

    const nextDate = occurredAt.toISOString();
    if (nextDate !== transaction.occurred_at) updates.occurred_at = nextDate;

    if (contactId !== transaction.contact_id) updates.contact_id = contactId;
    if (eventId !== transaction.event_id) updates.event_id = eventId;

    if (Object.keys(updates).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await onSave(transaction.id, updates);
      onClose();
    } catch (error) {
      reportError('تعذّر حفظ التعديل', error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      visible={transaction !== null}
      onClose={onClose}
      title="تعديل الحركة"
      dismissable={!saving}>
      <Text className="mb-4 text-right text-caption text-ink-faint">
        ستُحدَّث هذه الحركة بما تغيّره فقط.
      </Text>
      {/* الورقة لا تمرّر محتواها، والقوائم تتجاوز الشاشة؛ الأزرار تبقى خارجها. */}
      <ScrollView className="max-h-96" keyboardShouldPersistTaps="handled">
      <SegmentedControl
        options={DIRECTION_OPTIONS}
        value={direction}
        onChange={setDirection}
      />

      <Field
        {...LTR_INPUT}
        label="المبلغ"
        className="mt-4"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        inputClassName="!text-left font-mono !text-amount-lg text-ink"
        error={amount.length > 0 && !amountValid ? 'أدخل مبلغاً أكبر من صفر.' : null}
      />

      <DateField
        label="التاريخ"
        className="mt-4"
        value={occurredAt}
        onChange={setOccurredAt}
        accessibilityLabel="تغيير تاريخ الحركة"
      />

      <Field
        label="الوصف"
        className="mt-4"
        value={note}
        onChangeText={setNote}
        placeholder="ملاحظة اختيارية"
        multiline
      />

      <Text className="mb-2 mt-4 text-right font-sans-medium text-label text-ink-soft">
        جهة الاتصال
      </Text>
      <Card variant="recess" padded={false} animate={false} className="p-2">
        <View className="gap-2 flex-row flex-wrap p-1">
          {sortedContacts.map((contact) => {
            const selected = contactId === contact.id;
            return (
              <PressableScale
                key={contact.id}
                onPress={() => setContactId(contact.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={contact.full_name}
                activeScale={0.95}
                className={`h-11 max-w-full flex-row items-center gap-2 rounded-[8px] border px-4 ${
                  selected
                    ? 'border-cover-deep bg-cover/40'
                    : 'border-rule-strong bg-card'
                }`}>
                <Text
                  numberOfLines={1}
                  className={`text-sm font-sans-semibold ${
                    selected ? 'text-cover-fg' : 'text-ink'
                  }`}>
                  {contact.full_name}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </Card>

      <Text className="mb-2 mt-4 text-right font-sans-medium text-label text-ink-soft">
        المناسبة (اختياري)
      </Text>
      <Card variant="recess" padded={false} animate={false} className="p-2">
        <RadioRow
          label="بدون مناسبة"
          selected={eventId === null}
          onSelect={() => setEventId(null)}
        />
        {linkedId && !linkedEvent ? (
          <RadioRow
            label="المناسبة الحالية"
            caption="غير متاحة لحسابك، فلا يمكن عرض تفاصيلها."
            selected={eventId === linkedId}
            onSelect={() => setEventId(linkedId)}
          />
        ) : null}
        {eventOptions.map((event) => {
          const reason = eventLinkBlockReason(event, userId, archivedIds);
          return (
            <RadioRow
              key={event.id}
              label={event.title}
              caption={reason ?? formatDate(event.event_date)}
              selected={eventId === event.id}
              // الممنوعة تبقى ظاهرة بسببها، ولا تُختار إلا إن كانت الحالية.
              onSelect={() => {
                if (!reason || event.id === linkedId) setEventId(event.id);
              }}
            />
          );
        })}
      </Card>

      {transaction?.receipt_url ? (
        <Button
          title="عرض الإيصال"
          variant="ghost"
          size="sm"
          onPress={() => void handleOpenReceipt()}
          loading={openingReceipt}
          block={false}
          className="mt-4 self-start"
          accessibilityLabel="عرض الإيصال المرفق بالحركة"
        />
      ) : null}
      </ScrollView>

      <View className="gap-3 mt-5 flex-row items-start border-t border-rule-strong pt-3">
        <Button
          title="حفظ"
          onPress={() => void handleSave()}
          disabled={!amountValid}
          disabledReason="أدخل مبلغاً أكبر من صفر لإكمال الحفظ"
          loading={saving}
          block={false}
          className="flex-1"
        />
        <Button
          title="إلغاء"
          variant="outline"
          onPress={onClose}
          disabled={saving}
          block={false}
          className="flex-1"
        />
      </View>
    </Sheet>
  );
}
