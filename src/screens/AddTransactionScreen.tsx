import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Paperclip,
  Plus,
  Split,
  Users,
  UserPlus,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { BillSplitSheet } from '@/components/BillSplitSheet';
import { FadeSlideIn, PressableScale } from '@/components/motion';
import {
  Button,
  Card,
  Field,
  RadioRow,
  Screen,
  SectionTitle,
} from '@/components/ui';
import { reportError } from '@/lib/alerts';
import { palette } from '@/lib/palette';
import type { SplitEntry } from '@/lib/repository';
import { uploadReceipt } from '@/lib/repository';
import { isSupabaseReady } from '@/lib/supabase';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import type { TransactionDirection } from '@/types';
import { formatAmount, formatDate, getNetTheme } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type AddRoute = RouteProp<RootStackParamList, 'AddTransaction'>;

/** شاشة إضافة حركة: تحديد الاتجاه، جهة الاتصال، المناسبة، والمبلغ. */
export function AddTransactionScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<AddRoute>();
  const { contacts, events, totals, addTransaction, addSplitBill } = useLedger();

  const [direction, setDirection] = useState<TransactionDirection>('OUT');
  const [contactId, setContactId] = useState<string | null>(
    params?.contactId ?? null,
  );
  const [eventId, setEventId] = useState<string | null>(params?.eventId ?? null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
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
      [...contacts].sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar')),
    [contacts],
  );

  const parsedAmount = Number(amount.replace(',', '.'));
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;
  // القسمة سارية ما دام المبلغ لم يتغيّر عمّا حُسبت عليه.
  const activeSplit =
    split && amountValid && Math.abs(split.amount - parsedAmount) < 0.005
      ? split
      : null;
  // القسمة تختار مشاركيها بنفسها، فلا تُطلب جهة اتصال واحدة معها.
  const isValid = amountValid && (activeSplit !== null || contactId !== null);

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
          note: note.trim() || null,
          receipt_url: receiptPath,
        });
      } else if (contactId) {
        await addTransaction({
          contact_id: contactId,
          event_id: eventId,
          direction,
          amount: parsedAmount,
          // العملة تُترك للمستودع: هو من يقرأ تفضيل الملف الشخصي، وضبطها
          // هنا أيضاً كان سيعني مصدرين للحقيقة يتباعدان.
          note: note.trim() || null,
          receipt_url: receiptPath,
        });
      }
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
              : 'اختر جهة اتصال لإكمال الحفظ'
          }
          loading={saving}
          size="lg"
        />
      }>
      <FadeSlideIn index={0}>
        <SectionTitle>نوع الحركة</SectionTitle>
        <View className="flex-row-reverse">
          <DirectionOption
            active={direction === 'OUT'}
            label="دفعت نقوط"
            hint="واجب لي عند غيري"
            icon={
              <ArrowUpRight
                size={18}
                color={direction === 'OUT' ? '#FFFFFF' : palette.success}
              />
            }
            activeClass="bg-success border-success"
            onPress={() => setDirection('OUT')}
          />
          <View className="w-3" />
          <DirectionOption
            active={direction === 'IN'}
            label="استلمت نقوط"
            hint="واجب عليّ"
            icon={
              <ArrowDownLeft
                size={18}
                color={direction === 'IN' ? '#FFFFFF' : palette.danger}
              />
            }
            activeClass="bg-danger border-danger"
            onPress={() => setDirection('IN')}
          />
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={1} className="mt-6">
        <Field
          label="المبلغ"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          emphasis
          inputClassName={previewTheme.textClass}
          hint={
            direction === 'OUT'
              ? 'يزيد ما لك عند هذا الشخص.'
              : 'يزيد ما عليك لهذا الشخص.'
          }
        />
      </FadeSlideIn>

      <FadeSlideIn index={2} className="mt-6">
        {/* تقسيم الفاتورة: الفاتورة الواحدة تصير حركةً لكل مشارك، فتظهر
            حصّة كلٍّ في دفتره ورصيده مباشرة. */}
        <Card variant="panel" animate={false}>
          <View className="flex-row-reverse items-center">
            <Split size={16} color={palette.primaryStrong} />
            <Text className="mr-2 flex-1 text-right text-body font-sans-semibold text-ink">
              تقسيم الفاتورة مع أفراد
            </Text>
          </View>

          {activeSplit ? (
            <>
              <Text className="mt-2 text-right text-caption text-ink-muted">
                مقسومة على {activeSplit.entries.length}:{' '}
                {activeSplit.entries
                  .map(
                    (entry) =>
                      `${entry.name} ${formatAmount(
                        entry.amount,
                        totals.currency,
                      )}`,
                  )
                  .join(' · ')}
              </Text>
              <View className="mt-3 flex-row-reverse">
                <Button
                  title="تعديل القسمة"
                  variant="outline"
                  size="sm"
                  block={false}
                  className="flex-1"
                  onPress={() => setSplitOpen(true)}
                />
                <View className="w-3" />
                <Button
                  title="إلغاء القسمة"
                  variant="ghost"
                  size="sm"
                  block={false}
                  className="flex-1"
                  onPress={() => setSplit(null)}
                />
              </View>
            </>
          ) : (
            <>
              <Text className="mt-1 text-right text-caption text-ink-muted">
                {amountValid
                  ? 'اقسم المبلغ على عدة أشخاص — بالتساوي أو بنسبة أو بمبلغ محدّد — وتُسجَّل حركة لكل منهم.'
                  : 'أدخل المبلغ أولاً لتتمكن من قسمته.'}
              </Text>
              <Button
                title="اختر المشاركين"
                variant="primary"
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
        <SectionTitle
          action={
            <PillAction
              label="جديدة"
              icon={<UserPlus size={14} color={palette.text} />}
              onPress={() =>
                navigation.navigate('AddContact', { returnTo: 'AddTransaction' })
              }
            />
          }>
          جهة الاتصال
        </SectionTitle>

        <Card variant="panel" padded={false} animate={false} className="p-2">
          {sortedContacts.length === 0 ? (
            <View className="items-center p-4">
              <Text className="text-center text-body text-ink">
                لا توجد جهات اتصال بعد.
              </Text>
              <Text className="mt-1 text-center text-caption text-ink-muted">
                أضف جهة اتصال أولاً لتتمكن من تسجيل حركة.
              </Text>
              <Button
                title="إضافة جهة اتصال"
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
            // الاسم الطويل يُقطع بسطر، والمحدّد يمتلئ بالكهرماني.
            <View className="flex-row-reverse flex-wrap p-1">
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
                    className={`mb-2 ml-2 h-11 max-w-full flex-row-reverse items-center rounded-full border px-4 ${
                      selected
                        ? 'border-primary-strong/70 bg-primary'
                        : 'border-line-strong bg-surface'
                    }`}>
                    {selected ? (
                      <Check size={16} color={palette.onPrimary} />
                    ) : null}
                    <Text
                      numberOfLines={1}
                      className={`text-sm font-sans-semibold ${
                        selected ? 'mr-1.5 text-primary-fg' : 'text-ink'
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
        <SectionTitle
          action={
            <PillAction
              label="جديدة"
              icon={<Plus size={14} color={palette.text} />}
              onPress={() =>
                navigation.navigate('AddEvent', {
                  returnTo: 'AddTransaction',
                  hostContactId: contactId ?? undefined,
                })
              }
            />
          }>
          المناسبة (اختياري)
        </SectionTitle>

        <Card variant="panel" padded={false} animate={false} className="p-2">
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
          <Card variant="secondary" animate={false}>
            <View className="flex-row-reverse items-center">
              <Users size={16} color={palette.secondary} />
              <Text className="mr-2 text-right text-body font-sans-semibold text-ink">
                مصروف مشترك؟
              </Text>
            </View>
            <Text className="mt-1 text-right text-caption text-ink-muted">
              اختر من يشارك في هذا المصروف تحديداً، ويُقسَّم المبلغ على
              المحدّدين وحدهم. المستبعدون لا يتحمّلون شيئاً منه.
            </Text>
            <Button
              title="متابعة كمصروف مشترك"
              variant="secondary"
              size="sm"
              className="mt-3"
              onPress={continueAsSharedExpense}
            />
            <Text className="mt-2 text-center text-caption text-ink-muted">
              أو تابع بالأسفل لتسجيلها حركة شخصية عادية.
            </Text>
          </Card>
        </FadeSlideIn>
      ) : null}

      {receiptUri ? (
        <FadeSlideIn index={7} className="mt-6">
          <Card variant="primary" animate={false} padded={false}>
            <View className="flex-row-reverse items-center p-3">
              <Paperclip size={16} color={palette.primaryStrong} />
              <Text className="mr-2 flex-1 text-right text-caption text-ink">
                {isSupabaseReady()
                  ? 'إيصال مرفق — يُرفع عند الحفظ.'
                  : 'إيصال مرفق — يحتاج Supabase ليُرفع.'}
              </Text>
              <Button
                title="إزالة"
                variant="ghost"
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

interface DirectionOptionProps {
  active: boolean;
  label: string;
  hint: string;
  icon: React.ReactNode;
  activeClass: string;
  onPress: () => void;
}

/** خيار الاتجاه: بطاقة كبيرة تلوّن بدلالة الحركة عند اختيارها. */
function DirectionOption({
  active,
  label,
  hint,
  icon,
  activeClass,
  onPress,
}: DirectionOptionProps) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label} — ${hint}`}
      activeScale={0.965}
      className={`flex-1 items-center rounded-card border p-3 ${
        active ? activeClass : 'border-line bg-surface'
      }`}>
      {icon}
      <Text
        className={`mt-1 text-body font-sans-semibold ${
          active ? 'text-white' : 'text-ink'
        }`}>
        {label}
      </Text>
      <Text
        className={`text-caption ${active ? 'text-white/85' : 'text-ink-muted'}`}>
        {hint}
      </Text>
    </PressableScale>
  );
}

/** زرّ صغير بجوار عنوان القسم: "جديدة". */
function PillAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      activeScale={0.94}
      className="h-10 flex-row-reverse items-center rounded-full border border-accent/50 bg-accent-soft px-4">
      {icon}
      <Text className="mr-1 text-caption font-sans-semibold text-ink">{label}</Text>
    </PressableScale>
  );
}
