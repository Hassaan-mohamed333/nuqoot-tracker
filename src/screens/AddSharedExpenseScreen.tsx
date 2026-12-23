import type { RouteProp } from '@react-navigation/native';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import {
  AnimatedCheck,
  BalanceBar,
  FadeSlideIn,
  PressableScale,
} from '@/components/motion';
import {
  Amount,
  Avatar,
  Button,
  Card,
  Field,
  Paper,
  RadioRow,
  Screen,
} from '@/components/ui';
import { reportError } from '@/lib/alerts';
import { palette } from '@/lib/palette';
import type { EventLedger } from '@/lib/repository';
import { createSharedExpense, fetchEventLedger } from '@/lib/repository';
import { logStepFailure, userMessage } from '@/lib/supabaseError';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { EventParticipant, SplitMode } from '@/types';
import { DEFAULT_CURRENCY } from '@/utils/ledger';
import { participantName, sharesMatchAmount, splitEqually } from '@/utils/split';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ExpenseRoute = RouteProp<RootStackParamList, 'AddSharedExpense'>;

const SPLIT_MODES = [
  { value: 'equal' as const, label: 'بالتساوي' },
  { value: 'custom' as const, label: 'حصص مخصّصة' },
];

/** حقل المبلغ من اليسار لليمين. `dir` يفهمه الويب، وليس ضمن أنواع TextInput. */
const LTR_INPUT = { dir: 'ltr' };

/** تسجيل مصروف جماعي وتقسيمه بالتساوي أو بحصص مخصّصة. */
export function AddSharedExpenseScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<ExpenseRoute>();
  const { contacts } = useLedger();
  const { userId } = useAuth();

  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** الدفتر جاء من النسخة المحلية لتعذّر الوصول للخادم. */
  const [offline, setOffline] = useState(false);
  // قيم منقولة من نموذج الحركة عند التحويل إلى مصروف مشترك.
  const [description, setDescription] = useState(
    params.prefill?.description ?? '',
  );
  const [amount, setAmount] = useState(
    params.prefill?.amount !== undefined ? String(params.prefill.amount) : '',
  );
  const [payerId, setPayerId] = useState<string>('');
  const [mode, setMode] = useState<SplitMode>('equal');
  const [includedKeys, setIncludedKeys] = useState<Set<string>>(new Set());
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const contactNames = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact.full_name])),
    [contacts],
  );

  const nameOf = (participant: EventParticipant) =>
    participantName(participant, contactNames, userId);

  /** أعضاء آخر تحميل، للتمييز بين من استُبعد يدوياً ومن استجدّ. */
  const knownIds = useRef<Set<string>>(new Set());
  const hydrated = useRef(false);

  const applyLedger = useCallback((ledger: EventLedger) => {
    const rows = ledger.participants;
    const ids = rows.map((row) => row.id);
    setParticipants(rows);
    setOffline(ledger.offline);

    // تُقرأ قبل `setIncludedKeys`: دالّة التحديث قد تُنفَّذ بعد تغيير المرجعين
    // أدناه، فتحسب أول تحميل كأنه إعادة تحميل ويظهر الجميع غير محدَّدين.
    const isFirstLoad = !hydrated.current;
    const previousIds = knownIds.current;
    knownIds.current = new Set(ids);
    hydrated.current = true;

    setIncludedKeys((current) => {
      // أول تحميل: الجميع مشاركون في هذا المصروف.
      if (isFirstLoad) return new Set(ids);
      // إعادة تحميل (بعد إضافة أعضاء مثلاً): نحافظ على استبعاد المستخدم
      // اليدوي، ونضمّ من استجدّ فقط بدل إعادة الضبط فوق تعديلاته.
      const next = new Set(ids.filter((id) => current.has(id)));
      ids.forEach((id) => {
        if (!previousIds.has(id)) next.add(id);
      });
      return next;
    });

    setPayerId((current) => {
      if (current && ids.includes(current)) return current;
      // الدافع الافتراضي: المستخدم نفسه إن كان ضمن الأعضاء.
      // صفّي أنا: المرتبط بحسابي، وإلا صفّ «أنا» القديم في الدفتر المحلي.
      const self =
        rows.find((row) => userId && row.member_user_id === userId) ??
        rows.find((row) => !row.contact_id && !row.display_name);
      return self?.id ?? ids[0] ?? '';
    });
  }, [userId]);

  // useFocusEffect لا useEffect: العودة من شاشة المشاركين تعيد التحميل،
  // وإلا بقيت القائمة فارغة بعد إضافة الأعضاء للتوّ.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        try {
          const ledger = await fetchEventLedger(params.eventId);
          if (!active) return;
          applyLedger(ledger);
          setLoadError(null);
        } catch (error) {
          // لا نترك الرفض بلا معالجة: الشاشة تبقى قابلة للاستخدام والسبب يظهر.
          logStepFailure('تحميل مشاركي المناسبة', error);
          if (active) setLoadError(userMessage(error));
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [params.eventId, applyLedger]),
  );

  const hasParticipants = participants.length > 0;

  const parsedAmount = Number(amount.replace(',', '.'));
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;

  const includedList = useMemo(
    () => participants.filter((row) => includedKeys.has(row.id)),
    [participants, includedKeys],
  );

  /** الحصص النهائية حسب الوضع المختار. */
  const shares = useMemo(() => {
    if (!amountValid || includedList.length === 0) return [];

    if (mode === 'equal') {
      const amounts = splitEqually(parsedAmount, includedList.length);
      return includedList.map((member, index) => ({
        participant_id: member.id,
        share_amount: amounts[index],
      }));
    }

    return includedList.map((member) => ({
      participant_id: member.id,
      share_amount: Number((customShares[member.id] ?? '').replace(',', '.')),
    }));
  }, [amountValid, includedList, mode, parsedAmount, customShares]);

  /** الحصة لكل مشارك، لعرضها بجانب اسمه بلا إعادة حساب في كل صف. */
  const shareByParticipant = useMemo(
    () =>
      new Map(shares.map((share) => [share.participant_id, share.share_amount])),
    [shares],
  );

  const sharesTotal = shares.reduce(
    (sum, share) =>
      sum + (Number.isFinite(share.share_amount) ? share.share_amount : 0),
    0,
  );
  const sharesValid =
    shares.length > 0 &&
    shares.every(
      (share) => Number.isFinite(share.share_amount) && share.share_amount >= 0,
    ) &&
    sharesMatchAmount(shares, parsedAmount);

  const isValid =
    description.trim().length > 0 && amountValid && sharesValid && payerId !== '';

  function toggleIncluded(key: string) {
    setIncludedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function changeMode(next: SplitMode) {
    // الرجوع إلى «بالتساوي» يعيد تحديد الجميع. الضغط عليه وهو مختار أصلاً
    // لا يمسّ من استبعده المستخدم.
    if (next === 'equal' && mode !== 'equal') {
      setIncludedKeys(new Set(participants.map((row) => row.id)));
    }
    setMode(next);
    if (next === 'custom') seedCustomFromEqual();
  }

  /** يملأ الحصص المخصّصة بقيم التقسيم بالتساوي كنقطة بداية. */
  function seedCustomFromEqual() {
    if (!amountValid || includedList.length === 0) return;
    const amounts = splitEqually(parsedAmount, includedList.length);
    const seeded: Record<string, string> = {};
    includedList.forEach((member, index) => {
      seeded[member.id] = String(amounts[index]);
    });
    setCustomShares(seeded);
  }

  async function handleSave() {
    if (!isValid || saving) return;
    setSaving(true);
    try {
      await createSharedExpense({
        event_id: params.eventId,
        payer_participant_id: payerId,
        description,
        amount: parsedAmount,
        currency: DEFAULT_CURRENCY,
        shares,
      });
      navigation.goBack();
    } catch (error) {
      reportError('تعذّر الحفظ', error);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title="حفظ المصروف"
          onPress={() => void handleSave()}
          disabled={!isValid}
          disabledReason={
            description.trim().length === 0
              ? 'اكتب وصف المصروف لإكمال الحفظ'
              : !amountValid
                ? 'أدخل المبلغ الإجمالي لإكمال الحفظ'
                : payerId === ''
                  ? 'اختر من دفع لإكمال الحفظ'
                  : includedList.length === 0
                    ? undefined // رسالته تحت قائمة المشاركين.
                    : 'اجعل مجموع الحصص مطابقاً للمبلغ لإكمال الحفظ'
          }
          loading={saving}
          size="lg"
        />
      }>
      <FadeSlideIn index={0}>
        <Text className="mb-4 text-right text-caption text-ink-faint">
          سيُسجَّل مصروف جماعي مقسوم على من تختارهم.
        </Text>
        <Field
          label="الوصف"
          value={description}
          onChangeText={setDescription}
          placeholder="مثال: عشاء المطعم"
        />
      </FadeSlideIn>

      <FadeSlideIn index={1} className="mt-6">
        <Field
          {...LTR_INPUT}
          label="المبلغ الإجمالي"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          inputClassName="!text-left font-mono !text-amount-lg text-ink"
        />
      </FadeSlideIn>

      {loadError ? (
        <Card variant="recess" className="mt-6" padded={false} animate={false}>
          <View className="gap-2 flex-row items-center p-3">
            <Text className="flex-1 text-right text-caption text-debit">
              تعذّر تحميل المشاركين: {loadError}
            </Text>
          </View>
        </Card>
      ) : null}

      {offline ? (
        <Card
          variant="recess"
          className="mt-6"
          padded={false}
          animate={false}>
          <View className="gap-2 flex-row items-center p-3">
            <Text className="flex-1 text-right text-caption text-ink-soft">
              نسخة محلية: تعذّر الوصول للخادم، والاختيار يجري على آخر قائمة
              مشاركين محفوظة على الجهاز.
            </Text>
          </View>
        </Card>
      ) : null}

      {hasParticipants ? (
        <>
          <FadeSlideIn index={2} className="mt-6">
            <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
              من دفع؟
            </Text>
            <Card
              variant="recess"
              padded={false}
              animate={false}
              className="p-2">
              {participants.map((row) => (
                <RadioRow
                  key={row.id}
                  label={nameOf(row)}
                  selected={payerId === row.id}
                  onSelect={() => setPayerId(row.id)}
                />
              ))}
            </Card>
          </FadeSlideIn>

          <FadeSlideIn index={3} className="mt-6">
            <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
              طريقة القسمة
            </Text>
            <View className="gap-2 flex-row">
              {SPLIT_MODES.map((item) => {
                const isActive = mode === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => changeMode(item.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={item.label}
                    className={`h-11 flex-1 items-center justify-center rounded-[8px] border px-4 ${
                      isActive
                        ? 'border-cover-deep bg-cover/20'
                        : 'border-rule-strong bg-card'
                    }`}>
                    <Text
                      className={`text-sm font-sans-semibold ${
                        isActive ? 'text-cover-fg' : 'text-ink-soft'
                      }`}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FadeSlideIn>

          <FadeSlideIn index={4} className="mt-6">
            <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
              على من تُقسم؟
            </Text>
            <Paper ruled>
              {participants.map((row) => {
                const included = includedKeys.has(row.id);
                const share = shareByParticipant.get(row.id);
                const name = nameOf(row);

                return (
                  <PressableScale
                    key={row.id}
                    onPress={() => toggleIncluded(row.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: included }}
                    accessibilityLabel={name}
                    activeScale={0.985}
                    className={`min-h-[56px] flex-row items-center gap-3 px-3 py-2 ${
                      included ? 'bg-cover/10' : 'bg-transparent'
                    }`}>
                    <AnimatedCheck
                      checked={included}
                      activeColor={palette.cover}
                      inactiveColor={palette.ruleStrong}
                      markColor={palette.onCover}
                    />
                    <Avatar profileName={name} size={40} className="bg-recess" />
                    <Text
                      numberOfLines={1}
                      className="min-w-0 flex-1 text-right text-body font-sans-semibold text-ink">
                      {name}
                    </Text>
                    {included && mode === 'custom' ? (
                      <Field
                        {...LTR_INPUT}
                        accessibilityLabel={`حصة ${name}`}
                        value={customShares[row.id] ?? ''}
                        onChangeText={(value) =>
                          setCustomShares((current) => ({
                            ...current,
                            [row.id]: value,
                          }))
                        }
                        keyboardType="decimal-pad"
                        placeholder="0"
                        className="w-32"
                        inputClassName="min-w-0 !text-left font-mono !text-amount text-ink"
                      />
                    ) : included && share !== undefined ? (
                      <Amount
                        value={share}
                        currency={DEFAULT_CURRENCY}
                        size="sm"
                      />
                    ) : null}
                  </PressableScale>
                );
              })}
            </Paper>

            {includedList.length === 0 ? (
              <Text className="mt-2 text-right text-caption text-debit">
                حدّد مشاركاً واحداً على الأقل لإكمال الحفظ.
              </Text>
            ) : null}

            {/* شريط المطابقة: يُظهر بُعد مجموع الحصص عن المبلغ بلا حساب ذهني. */}
            {amountValid && shares.length > 0 ? (
              <View className="mt-3">
                <BalanceBar
                  ratio={parsedAmount === 0 ? 0 : sharesTotal / parsedAmount}
                  color={sharesValid ? palette.credit : palette.debit}
                  trackColor={palette.ruleStrong}
                />
                <Text
                  className={`mt-2 text-right text-caption ${
                    sharesValid ? 'text-ink-soft' : 'text-debit'
                  }`}>
                  مجموع الحصص{' '}
                  <Amount
                    value={sharesTotal}
                    currency={DEFAULT_CURRENCY}
                    tone={sharesValid ? 'credit' : 'debit'}
                    size="sm"
                  />{' '}
                  من{' '}
                  <Amount
                    value={parsedAmount}
                    currency={DEFAULT_CURRENCY}
                    tone={sharesValid ? 'credit' : 'debit'}
                    size="sm"
                  />
                  {sharesValid ? '' : ' — يجب أن يتطابقا.'}
                </Text>
              </View>
            ) : null}
          </FadeSlideIn>
        </>
      ) : (
        <FadeSlideIn index={2} className="mt-6">
          <Card variant="surface" animate={false}>
            <Text className="text-right text-body font-sans-semibold text-ink">
              لا يوجد مشاركون في هذه المناسبة بعد
            </Text>
            <Text className="mt-1 text-right text-caption text-ink-soft">
              المصروف الجماعي يُقسَّم على أعضاء المناسبة، فأضِف الأعضاء أولاً —
              من جهات الاتصال أو بأسماء حرة لمن ليس في الدفتر.
            </Text>
            <Button
              title="إضافة مشاركين"
              variant="outline"
              className="mt-3"
              onPress={() =>
                navigation.navigate('EventParticipants', {
                  eventId: params.eventId,
                })
              }
            />
          </Card>
        </FadeSlideIn>
      )}
    </Screen>
  );
}
