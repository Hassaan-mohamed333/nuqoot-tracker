import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  CloudOff,
  Pencil,
  Plus,
  Send,
  TriangleAlert,
  Users,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BalanceBar, FadeSlideIn, staggerDelay } from '@/components/motion';
import { Amount, Button, Card, Icon, Paper, SectionTitle } from '@/components/ui';
import { useEventLedger } from '@/hooks/useEventLedger';
import { palette } from '@/lib/palette';
import { notify, reportError } from '@/lib/alerts';
import { sendEventInvite } from '@/lib/shareEvent';
import { fetchMyEventRole, sharingAvailable } from '@/lib/sharedEvents';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { EventRole } from '@/types';
import { canEditEvent } from '@/utils/eventInvite';
import { formatDate } from '@/utils/ledger';
import {
  computeEventBalances,
  participantName,
  settleBalances,
  totalEventSpend,
} from '@/utils/split';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type LedgerRoute = RouteProp<RootStackParamList, 'EventLedger'>;

/** الدفتر الجماعي: مصاريف المناسبة، أرصدة المشاركين، ومن يدين لمن. */
export function EventLedgerScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<LedgerRoute>();
  const { contacts, getEventById } = useLedger();
  const { data, loading, error, refresh } = useEventLedger(params.eventId);

  const event = data?.event ?? getEventById(params.eventId) ?? null;
  const { userId } = useAuth();
  // null = دفتر محلي أو لست عضواً مشاركاً: لا قيود دور. القيد يسري على الأعضاء فقط.
  const [role, setRole] = useState<EventRole | null>(null);
  useEffect(() => {
    let active = true;
    void fetchMyEventRole(params.eventId).then((next) => {
      if (active) setRole(next);
    });
    return () => {
      active = false;
    };
  }, [params.eventId]);
  const canEdit = role === null || canEditEvent(role);
  // تعديل بيانات المناسبة (العنوان والتاريخ…) لصاحبها وحده؛ والدفتر المحلي لصاحبه.
  const canManage = role === null || role === 'owner';
  // الدعوة لصاحب المناسبة وحده، ولمناسبة على الخادم لا محلية.
  const canInvite = role === 'owner' && sharingAvailable();
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!event || sending) return;
    setSending(true);
    try {
      const { delivery, message } = await sendEventInvite(event);
      if (delivery === 'copied') {
        notify('تم النسخ', 'الصق الدعوة في واتساب أو أي محادثة.');
      } else if (delivery === 'shown') {
        notify('الدعوة', message);
      }
    } catch (sendError) {
      reportError('تعذّر إرسال المناسبة', sendError);
    } finally {
      setSending(false);
    }
  }
  const participants = useMemo(() => data?.participants ?? [], [data]);
  const expenses = useMemo(() => data?.expenses ?? [], [data]);

  const balances = useMemo(
    () => computeEventBalances(participants, expenses, contacts, userId),
    [participants, expenses, contacts, userId],
  );

  const settlements = useMemo(() => settleBalances(balances), [balances]);
  const total = useMemo(() => totalEventSpend(expenses), [expenses]);
  const currency = expenses[0]?.currency ?? 'EGP';

  // مرجع تطبيع أشرطة الأرصدة: أكبر رصيد مطلق يملأ الشريط كاملاً.
  const maxAbsNet = useMemo(
    () => balances.reduce((max, row) => Math.max(max, Math.abs(row.net)), 0),
    [balances],
  );

  const contactNames = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact.full_name])),
    [contacts],
  );

  const participantsById = useMemo(
    () => new Map(participants.map((row) => [row.id, row])),
    [participants],
  );

  function payerName(payerParticipantId: string | null): string {
    if (!payerParticipantId) return 'غير معروف';
    const member = participantsById.get(payerParticipantId);
    return member ? participantName(member, contactNames, userId) : 'عضو محذوف';
  }

  if (!event) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-paper px-8">
        {loading ? (
          <ActivityIndicator color={palette.ink} />
        ) : (
          <Text className="text-center text-body text-ink-soft">
            {error ?? 'المناسبة غير موجودة.'}
          </Text>
        )}
      </SafeAreaView>
    );
  }

  const noParticipants = participants.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void refresh()}
            tintColor={palette.ink}
          />
        }>
        {error ? (
          <Card variant="recess" className="mb-3" padded={false}>
            <View className="gap-2 flex-row-reverse items-center p-3">
              <TriangleAlert size={16} color={palette.debit} />
              <Text className="flex-1 text-right text-caption text-debit">
                {error}
              </Text>
            </View>
          </Card>
        ) : data?.offline ? (
          <Card variant="recess" className="mb-3" padded={false}>
            <View className="gap-2 flex-row-reverse items-center p-3">
              <CloudOff size={16} color={palette.warn} />
              <Text className="flex-1 text-right text-caption text-ink-soft">
                تُعرض نسخة محفوظة على الجهاز.
              </Text>
            </View>
          </Card>
        ) : null}

        {/* رأس الدفتر على الورق مباشرة: العنوان ثم المجاميع في سطر واحد. */}
        <Text numberOfLines={2} className="text-right font-display text-display text-ink">
          {event.title}
        </Text>
        <Text numberOfLines={1} className="text-right text-caption text-ink-faint">
          {formatDate(event.event_date)}
          {event.location ? ` · ${event.location}` : ''}
        </Text>

        <View className="mt-3 flex-row items-center gap-2 border-y border-rule-strong py-2">
          <Text numberOfLines={1} className="shrink text-caption text-ink-soft">
            إجمالي المصروف
          </Text>
          <Amount value={total} currency={currency} />
          <Text className="text-caption text-ink-faint">·</Text>
          <Text numberOfLines={1} className="text-caption text-ink-soft">
            <Text className="font-mono tabular-nums">{participants.length}</Text> مشارك
          </Text>
        </View>

        <View className="mt-4 flex-row gap-2">
          <Button
            title="مصروف جماعي"
            size="sm"
            block={false}
            disabled={noParticipants || !canEdit}
            onPress={() =>
              navigation.navigate('AddSharedExpense', { eventId: event.id })
            }
            icon={<Icon as={Plus} size={16} tone="cover-fg" />}
            className="flex-1"
          />
          {canEdit ? (
            <Button
              title="المشاركون"
              variant="outline"
              size="sm"
              block={false}
              onPress={() =>
                navigation.navigate('EventParticipants', { eventId: event.id })
              }
              icon={<Icon as={Users} size={16} />}
              className="flex-1"
            />
          ) : null}
        </View>

        {canInvite ? (
          <Button
            title="إرسال المناسبة للأعضاء"
            variant="outline"
            size="sm"
            icon={<Icon as={Send} size={16} />}
            onPress={() => void handleSend()}
            loading={sending}
            className="mt-2"
          />
        ) : null}

        <View className="mt-2 flex-row gap-2">
          {sharingAvailable() ? (
            <Button
              title="الأعضاء والدعوة"
              variant="outline"
              size="sm"
              block={false}
              onPress={() =>
                navigation.navigate('EventMembers', { eventId: event.id })
              }
              icon={<Icon as={Users} size={16} />}
              className="flex-1"
            />
          ) : null}
          {canManage ? (
            <Button
              title="تعديل المناسبة"
              variant="outline"
              size="sm"
              block={false}
              onPress={() => navigation.navigate('AddEvent', { eventId: event.id })}
              icon={<Icon as={Pencil} size={16} />}
              className="flex-1"
            />
          ) : null}
        </View>

        {noParticipants && canEdit ? (
          <Card variant="surface" className="mt-4 items-center" index={1}>
            <Text className="text-center text-body text-ink-soft">
              حدّد المشاركين أولاً لتتمكن من تقسيم المصاريف.
            </Text>
            <Button
              title="تحديد المشاركين"
              variant="primary"
              size="sm"
              block={false}
              className="mt-3"
              onPress={() =>
                navigation.navigate('EventParticipants', { eventId: event.id })
              }
            />
          </Card>
        ) : null}

        <SectionTitle className="mb-2 mt-6">التسوية — من يدفع لمن</SectionTitle>
        {settlements.length === 0 ? (
          <Card variant="surface" index={2}>
            <Text className="text-center text-body text-ink-soft">
              {expenses.length === 0
                ? 'لا توجد مصاريف بعد.'
                : 'الحسابات متعادلة — لا أحد يدين لأحد.'}
            </Text>
          </Card>
        ) : (
          <Paper ruled>
            {settlements.map((settlement, index) => (
              <FadeSlideIn
                key={`${settlement.fromName}-${settlement.toName}-${index}`}
                index={index}>
                <View className="flex-row items-center gap-3 p-3">
                  <View className="min-w-0 flex-1">
                    {/* سطران: قطع السطر الواحد يخفي اسم المستلم. */}
                    <Text numberOfLines={2} className="text-right text-body text-ink">
                      <Text className="font-sans-semibold">{settlement.fromName}</Text> يدفع لـ{' '}
                      <Text className="font-sans-semibold">{settlement.toName}</Text>
                    </Text>
                  </View>
                  <Amount value={settlement.amount} currency={currency} />
                </View>
              </FadeSlideIn>
            ))}
          </Paper>
        )}

        <SectionTitle className="mb-2 mt-6">أرصدة المشاركين</SectionTitle>
        {balances.length > 0 ? (
          <Paper ruled>
            {balances.map((balance, index) => {
              const positive = balance.net > 0;
              const settled = balance.net === 0;
              return (
                <FadeSlideIn key={balance.participantId} index={index}>
                  <View className="p-3">
                    <View className="flex-row items-center gap-3">
                      <View className="min-w-0 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-right text-body font-sans-semibold text-ink">
                          {balance.name}
                        </Text>
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Text className="text-caption text-ink-soft">دفع</Text>
                          <Amount value={balance.paid} currency={currency} size="sm" tone="ink-soft" />
                          <Text className="text-caption text-ink-soft">· عليه</Text>
                          <Amount value={balance.owed} currency={currency} size="sm" tone="ink-soft" />
                        </View>
                      </View>
                      <Amount
                        value={balance.net}
                        currency={currency}
                        tone={settled ? 'ink' : positive ? 'credit' : 'debit'}
                      />
                    </View>

                    {/* شريط الرصيد: يجعل حجم الفروق مقروءاً دون قراءة كل رقم. */}
                    <View className="mt-2">
                      <BalanceBar
                        ratio={maxAbsNet === 0 ? 0 : Math.abs(balance.net) / maxAbsNet}
                        color={settled ? palette.inkSoft : positive ? palette.credit : palette.debit}
                        trackColor={palette.ruleStrong}
                        delay={staggerDelay(index)}
                      />
                    </View>
                  </View>
                </FadeSlideIn>
              );
            })}
          </Paper>
        ) : null}

        <SectionTitle className="mb-2 mt-6">المصاريف</SectionTitle>
        {loading && expenses.length === 0 ? (
          <ActivityIndicator color={palette.ink} />
        ) : expenses.length === 0 ? (
          <Card variant="recess" index={0}>
            <Text className="text-center text-body text-ink-soft">
              لم تُسجَّل مصاريف بعد.
            </Text>
          </Card>
        ) : (
          <Paper ruled>
            {expenses.map((expense, index) => (
              <FadeSlideIn key={expense.id} index={index}>
                <View className="p-3">
                  <View className="flex-row items-center gap-3">
                    <View className="min-w-0 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-right text-body font-sans-semibold text-ink">
                        {expense.description}
                      </Text>
                    </View>
                    <Amount value={expense.amount} currency={expense.currency} />
                  </View>
                  <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
                    دفعها {payerName(expense.payer_participant_id)} ·{' '}
                    {formatDate(expense.occurred_at)} · مقسومة على{' '}
                    {expense.shares.length}
                  </Text>
                </View>
              </FadeSlideIn>
            ))}
          </Paper>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
