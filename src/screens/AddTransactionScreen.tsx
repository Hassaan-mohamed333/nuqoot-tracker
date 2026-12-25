import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { BillSplitSheet } from '@/components/BillSplitSheet';
import { FadeSlideIn, PressableScale } from '@/components/motion';
import {
  Amount,
  Button,
  Card,
  DateField,
  Field,
  RadioRow,
  Screen,
} from '@/components/ui';
import { reportError } from '@/lib/alerts';
import type { SplitEntry } from '@/lib/repository';
import { uploadReceipt } from '@/lib/repository';
import { isSupabaseReady } from '@/lib/supabase';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import { useToast } from '@/store/ToastProvider';
import type { TransactionDirection } from '@/types';
import { formatDate, getNetTheme, toLocalNoon } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type AddRoute = RouteProp<RootStackParamList, 'AddTransaction'>;

const ARCHIVED_MESSAGE = 'الحساب مؤرشف، استعيده الأول عشان تسجّل عليه';

/** حقل المبلغ من اليسار لليمين. `dir` يفهمه الويب، وليس ضمن أنواع TextInput. */
const LTR_INPUT = { dir: 'ltr' };

const DIRECTION_OPTIONS = [
  { value: 'OUT' as const, label: 'دفعت نقوط' },
  { value: 'IN' as const, label: 'استلمت نقوط' },
];

/** شاشة إضافة حركة: تحديد الاتجاه، جهة الاتصال، المناسبة، والمبلغ. */
export function AddTransactionScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<AddRoute>();
  const {
    contactsWithSummary,
    archivedContacts,
    events,
    totals,
    addTransaction,
    addSplitBill,
  } = useLedger();
  const toast = useToast();

  const [direction, setDirection] = useState<TransactionDirection>('OUT');
  const [contactId, setContactId] = useState<string | null>(
    params?.contactId ?? null,
  );
  const [eventId, setEventId] = useState<string | null>(params?.eventId ?? null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date());
  const [saving, setSaving] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(
    params?.prefill?.receiptUri ?? null,
  );
  const [splitOpen, setSplitOpen] = useState(false);
  // القسمة تُحفظ مع المبلغ الذي حُسبت عليه: تعديل المبلغ بعدها يُبطلها،
  // وإلا حُفظت حصصٌ لا تجمع الفاتورة الجديدة.
  const [split, setSplit] = useState<{
    amount: number;
    entries: SplitEntry[];
  } | null>(null);

  // العودة من شاشة الإنشاء تمرّ عبر تحديث المعاملات، لا عبر إعادة التركيب،
  // لذا نزامن الاختيار يدوياً. نتجاهل القيم الفارغة حتى لا يُمسح اختيار قائم.
  const paramContactId = params?.contactId;
  const paramEventId = params?.eventId;

  useEffect(() => {
    if (paramContactId) setContactId(paramContactId);
  }, [paramContactId]);

  useEffect(() => {
    if (paramEventId) setEventId(paramEventId);
  }, [paramEventId]);

  // قيم مقترحة من الإدخال الذكي أو قارئ الإيصالات: تُملأ للمراجعة فقط.
  const prefill = params?.prefill;
  useEffect(() => {
    if (!prefill) return;
    if (prefill.amount !== undefined) setAmount(String(prefill.amount));
    if (prefill.direction) setDirection(prefill.direction);
    if (prefill.note) setNote(prefill.note);
    if (prefill.receiptUri) setReceiptUri(prefill.receiptUri);
    // قادمٌ من الإيصال بنيّة القسمة: الورقة تُفتح على المبلغ المقروء.
    if (prefill.split && prefill.amount !== undefined && prefill.amount > 0) {
      setSplitOpen(true);
    }
  }, [prefill]);

  const sortedContacts = useMemo(
    () =>
      [...contactsWithSummary].sort((a, b) =>
        a.full_name.localeCompare(b.full_name, 'ar'),
      ),
    [contactsWithSummary],
  );

  // الوصول لجهة مؤرشفة ممكن عبر معاملات التنقل (contactId)، لا عبر القائمة.
  const selectedArchived =
    contactId !== null && archivedContacts.some((c) => c.id === contactId);

  // مناسبة مضيفها مؤرشف: تعديلها مسموح من شاشتها، أما حركة جديدة عليها فلا.
  const eventHostId = eventId
    ? (events.find((e) => e.id === eventId)?.host_contact_id ?? null)
    : null;
  const eventHostArchived =
    eventHostId !== null && archivedContacts.some((c) => c.id === eventHostId);
  const EVENT_HOST_ARCHIVED_MESSAGE =
    'مضيف المناسبة مؤرشف، استعيده الأول عشان تسجّل عليها';

  const parsedAmount = Number(amount.replace(',', '.'));
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;
  // القسمة سارية ما دام المبلغ لم يتغيّر عمّا حُسبت عليه.
  const activeSplit =
    split && amountValid && Math.abs(split.amount - parsedAmount) < 0.005
      ? split
      : null;
  // القسمة تختار مشاركيها بنفسها، فلا تُطلب جهة اتصال واحدة معها.
  const isValid =
    amountValid &&
    !eventHostArchived &&
    (activeSplit !== null || (contactId !== null && !selectedArchived));

  /** معاينة أثر الحركة على الصافي: OUT يزيده، IN ينقصه. */
  const previewTheme = getNetTheme(direction === 'OUT' ? 1 : -1);

  /**
   * مصروف المناسبة يُقسَّم على أعضائها، وهو مسار مختلف عن حركة شخصية
   * واحدة: ننقل ما كُتب إلى شاشة المصروف الجماعي بدل تكرار منطق القسمة
   * هنا. رفع الإيصال يبقى كما هو في كلا المسارين.
   */
  function continueAsSharedExpense() {
    if (!eventId) return;
    navigation.navigate('AddSharedExpense', {
      eventId,
      prefill: {
        description: note.trim() || undefined,
        amount: amountValid ? parsedAmount : undefined,
        receiptUri: receiptUri ?? undefined,
      },
    });
  }

  async function handleSave() {
    if (selectedArchived && !activeSplit) {
      reportError('تعذّر الحفظ', new Error(ARCHIVED_MESSAGE));
      return;
    }
    if (!isValid) return;
    setSaving(true);
    try {
      // الرفع قبل الإدراج: حركة تشير إلى إيصال غير موجود أسوأ من حركة
      // بلا إيصال، لذا يفشل الحفظ كله إن فشل الرفع.
      let receiptPath: string | null = null;
      if (receiptUri && isSupabaseReady()) {
        receiptPath = await uploadReceipt(receiptUri);
      }

      if (activeSplit) {
        // فاتورة مقسومة: حركةٌ لكل مشارك بنفس الاتجاه والمناسبة، يجمعها
        // معرّف قسمة واحد. الإيصال نفسه يُربط بها جميعاً.
        await addSplitBill({
          entries: activeSplit.entries,
          direction,
          event_id: eventId,
          occurred_at: toLocalNoon(occurredAt),
          note: note.trim() || null,
          receipt_url: receiptPath,
        });
      } else if (contactId) {
        await addTransaction({
          contact_id: contactId,
          event_id: eventId,
          direction,
          amount: parsedAmount,
          occurred_at: toLocalNoon(occurredAt),
          // العملة تُترك للمستودع: هو من يقرأ تفضيل الملف الشخصي، وضبطها
          // هنا أيضاً كان سيعني مصدرين للحقيقة يتباعدان.
          note: note.trim() || null,
          receipt_url: receiptPath,
        });
      }
      toast.show({ message: activeSplit ? 'سُجّلت الفاتورة' : 'سُجّلت الحركة' });
      navigation.goBack();
    } catch (error) {
      reportError('تعذّر الحفظ', error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      footer={
        <Button
          title={
            activeSplit
              ? `حفظ ${activeSplit.entries.length} حركة`
              : 'حفظ الحركة'
          }
          onPress={() => void handleSave()}
          disabled={!isValid}
          disabledReason={
            !amountValid
              ? 'أدخل مبلغاً أكبر من صفر لإكمال الحفظ'
              : eventHostArchived
                ? EVENT_HOST_ARCHIVED_MESSAGE
                : selectedArchived
                  ? ARCHIVED_MESSAGE
                  : 'اختر جهة اتصال لإكمال الحفظ'
          }
          loading={saving}
          size="lg"
        />
      }>
      <FadeSlideIn index={0}>
        <Text className="mb-4 text-right text-caption text-ink-faint">
          {activeSplit
            ? 'ستُسجَّل حركة لكل مشارك في القسمة.'
            : 'ستُسجَّل حركة نقوط واحدة مع جهة اتصال.'}
        </Text>
        <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
          نوع الحركة
        </Text>
        <View className="flex-row gap-2">
          {DIRECTION_OPTIONS.map((option) => {
            const active = option.value === direction;
            return (
              <PressableScale
                key={option.value}
                onPress={() => setDirection(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={option.label}
                activeScale={0.97}
                className={`h-11 flex-1 items-center justify-center rounded-[8px] border ${
                  active
                    ? 'border-cover-deep bg-cover/20'
                    : 'border-rule-strong bg-card'
                }`}>
                <Text
                  className={`text-xs font-sans-semibold ${
                    active ? 'text-ink' : 'text-ink-soft'
                  }`}>
                  {option.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={1} className="mt-6">
        <Field
          {...LTR_INPUT}
          label="المبلغ"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          inputClassName={`!text-left font-mono !text-amount-lg ${previewTheme.textClass}`}
          hint={
            direction === 'OUT'
              ? 'يزيد ما لك عند هذا الشخص.'
              : 'يزيد ما عليك لهذا الشخص.'
          }
        />
        <DateField
          label="التاريخ"
          className="mt-6"
          value={occurredAt}
          onChange={setOccurredAt}
          accessibilityLabel="اختيار تاريخ الحركة"
        />
      </FadeSlideIn>

      <FadeSlideIn index={2} className="mt-6">
        {/* تقسيم الفاتورة: الفاتورة الواحدة تصير حركةً لكل مشارك، فتظهر
            حصّة كلٍّ في دفتره ورصيده مباشرة. */}
        <Card variant="recess" animate={false}>
          <Text className="text-right text-body font-sans-semibold text-ink">
            تقسيم الفاتورة مع أفراد
          </Text>

          {activeSplit ? (
            <>
              <Text className="mt-2 text-right text-caption text-ink-soft">
                مقسومة على {activeSplit.entries.length}:
              </Text>
              {activeSplit.entries.map((entry, index) => (
                <View
                  key={index}
                  className="flex-row items-center justify-between gap-2">
                  <Text
                    numberOfLines={1}
                    className="min-w-0 flex-1 text-right text-caption text-ink-soft">
                    {entry.name}
                  </Text>
                  <Amount
                    value={direction === 'OUT' ? entry.amount : -entry.amount}
                    currency={totals.currency}
                    tone={direction === 'OUT' ? 'credit' : 'debit'}
                    showSign
                  />
                </View>
              ))}
              <View className="mt-3 flex-row gap-3">
                <Button
                  title="تعديل القسمة"
                  variant="outline"
                  size="sm"
                  block={false}
                  className="flex-1"
                  onPress={() => setSplitOpen(true)}
                />
                <Button
                  title="إلغاء القسمة"
                  variant="outline"
                  size="sm"
                  block={false}
                  className="flex-1"
                  onPress={() => setSplit(null)}
                />
              </View>
            </>
          ) : (
            <>
              <Text className="mt-1 text-right text-caption text-ink-soft">
                {amountValid
                  ? 'اقسم المبلغ على عدة أشخاص — بالتساوي أو بنسبة أو بمبلغ محدّد — وتُسجَّل حركة لكل منهم.'
                  : 'أدخل المبلغ أولاً لتتمكن من قسمته.'}
              </Text>
              <Button
                title="اختر المشاركين"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={!amountValid}
                onPress={() => setSplitOpen(true)}
              />
            </>
          )}
        </Card>
      </FadeSlideIn>

      {activeSplit ? null : (
      <FadeSlideIn index={3} className="mt-6">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-right font-sans-medium text-label text-ink-soft">
            جهة الاتصال
          </Text>
          <Button
            title="جديدة"
            variant="outline"
            size="sm"
            block={false}
            accessibilityLabel="جهة اتصال جديدة"
            onPress={() =>
              navigation.navigate('AddContact', { returnTo: 'AddTransaction' })
            }
          />
        </View>

        {selectedArchived ? (
          <Text className="mb-2 text-right text-caption text-ink-soft">
            {ARCHIVED_MESSAGE}
          </Text>
        ) : null}

        <Card variant="recess" padded={false} animate={false} className="p-2">
          {sortedContacts.length === 0 ? (
            <View className="items-center p-4">
              <Text className="text-center text-body text-ink">
                لا توجد جهات اتصال بعد.
              </Text>
              <Text className="mt-1 text-center text-caption text-ink-soft">
                أضف جهة اتصال أولاً لتتمكن من تسجيل حركة.
              </Text>
              <Button
                title="إضافة جهة اتصال"
                variant="outline"
                size="sm"
                block={false}
                className="mt-3"
                onPress={() =>
                  navigation.navigate('AddContact', {
                    returnTo: 'AddTransaction',
                  })
                }
              />
            </View>
          ) : (
            // شرائح تلتفّ على أكثر من سطر بدل قايمة طويلة بأزرار اختيار:
            // الاسم الطويل يُقطع بسطر، والمحدّد بتظليل خفيف وحدّ غامق.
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
                        ? 'border-cover-deep bg-cover/20'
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
          )}
        </Card>
      </FadeSlideIn>
      )}

      <FadeSlideIn index={4} className="mt-6">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-right font-sans-medium text-label text-ink-soft">
            المناسبة (اختياري)
          </Text>
          <Button
            title="جديدة"
            variant="outline"
            size="sm"
            block={false}
            accessibilityLabel="مناسبة جديدة"
            onPress={() =>
              navigation.navigate('AddEvent', {
                returnTo: 'AddTransaction',
                hostContactId: contactId ?? undefined,
              })
            }
          />
        </View>

        <Card variant="recess" padded={false} animate={false} className="p-2">
          <RadioRow
            label="بدون مناسبة"
            selected={eventId === null}
            onSelect={() => setEventId(null)}
          />
          {events.map((event) => (
            <RadioRow
              key={event.id}
              label={event.title}
              caption={formatDate(event.event_date)}
              selected={eventId === event.id}
              onSelect={() => setEventId(event.id)}
            />
          ))}
        </Card>
      </FadeSlideIn>

      <FadeSlideIn index={5} className="mt-6">
        <Field
          label="ملاحظة (اختياري)"
          value={note}
          onChangeText={setNote}
          placeholder="مثال: نقوط فرح أخيه"
        />
      </FadeSlideIn>

      {eventId && !activeSplit ? (
        <FadeSlideIn index={6} className="mt-4">
          {/* مسار المصروف المشترك: بنفسجي، هوية المناسبات في التطبيق. */}
          <Card variant="recess" animate={false}>
            <Text className="text-right text-body font-sans-semibold text-ink">
              مصروف مشترك؟
            </Text>
            <Text className="mt-1 text-right text-caption text-ink-soft">
              اختر من يشارك في هذا المصروف تحديداً، ويُقسَّم المبلغ على
              المحدّدين وحدهم. المستبعدون لا يتحمّلون شيئاً منه.
            </Text>
            <Button
              title="متابعة كمصروف مشترك"
              variant="outline"
              size="sm"
              className="mt-3"
              onPress={continueAsSharedExpense}
            />
            <Text className="mt-2 text-center text-caption text-ink-soft">
              أو تابع بالأسفل لتسجيلها حركة شخصية عادية.
            </Text>
          </Card>
        </FadeSlideIn>
      ) : null}

      {receiptUri ? (
        <FadeSlideIn index={7} className="mt-6">
          <Card variant="recess" animate={false} padded={false}>
            <View className="gap-2 flex-row items-center p-3">
              <Text className="flex-1 text-right text-caption text-ink">
                {isSupabaseReady()
                  ? 'إيصال مرفق — يُرفع عند الحفظ.'
                  : 'إيصال مرفق — يحتاج Supabase ليُرفع.'}
              </Text>
              <Button
                title="إزالة"
                variant="outline"
                size="sm"
                block={false}
                onPress={() => setReceiptUri(null)}
              />
            </View>
          </Card>
        </FadeSlideIn>
      ) : null}

      <BillSplitSheet
        visible={splitOpen}
        onClose={() => setSplitOpen(false)}
        amount={amountValid ? parsedAmount : 0}
        currency={totals.currency}
        contacts={sortedContacts}
        onConfirm={(entries) => setSplit({ amount: parsedAmount, entries })}
      />
    </Screen>
  );
}
