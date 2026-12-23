import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Archive,
  CloudOff,
  MoreHorizontal,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BalanceBar, FadeSlideIn, staggerDelay } from '@/components/motion';
import {
  Amount,
  Button,
  Card,
  Icon,
  IconButton,
  Paper,
  SectionTitle,
  Sheet,
  Stamp,
} from '@/components/ui';
import { useEventLedger } from '@/hooks/useEventLedger';
import { palette } from '@/lib/palette';
import { notify, reportError } from '@/lib/alerts';
import { sendEventInvite } from '@/lib/shareEvent';
import { REPORT_LABEL } from '@/lib/policy';
import {
  fetchEventMembers,
  fetchMyEventRole,
  openReport,
  sharingAvailable,
} from '@/lib/sharedEvents';
import { requireSupabase, usesServerData } from '@/lib/supabase';
import { logStepFailure } from '@/lib/supabaseError';
import { isServerRowId } from '@/lib/validation';
import type { RootStackParamList } from '@/navigation/types';
import { useEventRemoval } from '@/screens/AddEventScreen';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { EventRole } from '@/types';
import { canEditEvent } from '@/utils/eventInvite';
import { eventSpendBreakdown, formatAmount, formatDate } from '@/utils/ledger';
import {
  archivedOutstanding,
  computeEventBalances,
  participantName,
  settleBalances,
  splitArchivedBalances,
  totalEventSpend,
} from '@/utils/split';

/** سطر من سجل المناسبة (event_activity). يكتبه الخادم، والشاشة تقرأ فقط. */
interface ActivityRow {
  id: string;
  user_id: string | null;
  action: string;
  entity: string;
  at: string;
  detail: Record<string, unknown> | null;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'مالك',
  editor: 'محرّر',
  viewer: 'مشاهد',
};

function activityText(row: ActivityRow): string {
  const detail = row.detail ?? {};
  const label = typeof detail.description === 'string' ? detail.description : '';
  const amount =
    typeof detail.amount === 'number' || typeof detail.amount === 'string'
      ? ` (${String(detail.amount)} ${String(detail.currency ?? '')})`.trimEnd()
      : '';
  switch (`${row.entity}:${row.action}`) {
    case 'expense:create':
      return `أضاف مصروف «${label}»${amount}`;
    case 'expense:update':
      return `عدّل مصروف «${label}»${amount}`;
    case 'expense:delete':
      return `حذف مصروف «${label}»${amount}`;
    case 'member:role_change':
      return `غيّر دور عضو من ${ROLE_LABELS[String(detail.from)] ?? '—'} إلى ${
        ROLE_LABELS[String(detail.to)] ?? '—'
      }`;
    case 'member:join':
      return `انضمّ إلى المناسبة بدور ${ROLE_LABELS[String(detail.role)] ?? '—'}`;
    case 'member:leave':
      return 'غادر المناسبة';
    case 'member:remove':
      return 'أزال عضواً من المناسبة';
    case 'participant:add':
      return `أضاف مشاركاً «${String(detail.name ?? '')}»`;
    case 'participant:remove':
      return `أزال مشاركاً «${String(detail.name ?? '')}»`;
    default:
      return 'تغيير في المناسبة';
  }
}

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type LedgerRoute = RouteProp<RootStackParamList, 'EventLedger'>;

/** الدفتر الجماعي: مصاريف المناسبة، أرصدة المشاركين، ومن يدين لمن. */
export function EventLedgerScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<LedgerRoute>();
  const { contacts, transactions, getEventById } = useLedger();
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
  const [menuOpen, setMenuOpen] = useState(false);
  const { removing, confirmDelete, confirmArchive } = useEventRemoval();

  async function handleRemoval(action: typeof confirmDelete) {
    setMenuOpen(false);
    if (!event) return;
    if (await action(event.id, event.title)) navigation.popToTop();
  }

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
  // سجل المناسبة: يقرؤه الأعضاء وحدهم (RLS)؛ غير الأعضاء والدفتر المحلي لا يرون شيئاً.
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [actorNames, setActorNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!usesServerData() || !isServerRowId(params.eventId)) return;
    let active = true;
    void (async () => {
      try {
        const { data: rows, error: readError } = await requireSupabase()
          .from('event_activity')
          .select('id, user_id, action, entity, at, detail')
          .eq('event_id', params.eventId)
          .order('at', { ascending: false })
          .limit(100);
        if (readError) throw readError;
        const members = await fetchEventMembers(params.eventId).catch(() => []);
        if (!active) return;
        setActivity((rows ?? []) as ActivityRow[]);
        setActorNames(
          new Map(members.map((member) => [member.user_id, member.full_name ?? ''])),
        );
      } catch (activityError) {
        logStepFailure('قراءة سجل المناسبة', activityError);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.eventId, data]);
  function actorName(actorId: string | null): string {
    if (!actorId) return 'عضو سابق';
    if (actorId === userId) return 'أنت';
    return actorNames.get(actorId) || 'عضو';
  }

  const participants = useMemo(() => data?.participants ?? [], [data]);
  const expenses = useMemo(() => data?.expenses ?? [], [data]);

  const balances = useMemo(
    () => computeEventBalances(participants, expenses, contacts, userId),
    [participants, expenses, contacts, userId],
  );

  // المؤرشف خارج الحساب: سجلّه ظاهر، لكن لا تسوية ولا رصيد نشط له.
  const archivedContactIds = useMemo(
    () =>
      new Set(
        contacts.filter((contact) => contact.is_archived).map((c) => c.id),
      ),
    [contacts],
  );
  const archivedParticipantIds = useMemo(
    () =>
      new Set(
        splitArchivedBalances(balances, archivedContactIds).archived.map(
          (row) => row.participantId,
        ),
      ),
    [balances, archivedContactIds],
  );
  const activeBalances = useMemo(
    () => splitArchivedBalances(balances, archivedContactIds).active,
    [balances, archivedContactIds],
  );

  const archivedTotal = useMemo(
    () =>
      archivedOutstanding(splitArchivedBalances(balances, archivedContactIds).archived),
    [balances, archivedContactIds],
  );

  const settlements = useMemo(
    () => settleBalances(activeBalances),
    [activeBalances],
  );
  // نفس الدالة التي تعتمدها بطاقة المناسبة: رقم واحد لا رقمان.
  const breakdown = useMemo(
    () =>
      eventSpendBreakdown(params.eventId, totalEventSpend(expenses), transactions),
    [params.eventId, expenses, transactions],
  );
  const personalRows = useMemo(
    () =>
      transactions
        .filter((row) => row.event_id === params.eventId && row.direction === 'OUT')
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    [transactions, params.eventId],
  );
  const currency = expenses[0]?.currency ?? 'EGP';

  // مرجع تطبيع أشرطة الأرصدة: أكبر رصيد مطلق يملأ الشريط كاملاً.
  const maxAbsNet = useMemo(
    () =>
      activeBalances.reduce((max, row) => Math.max(max, Math.abs(row.net)), 0),
    [activeBalances],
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
            <View className="gap-2 flex-row items-center p-3">
              <Icon as={TriangleAlert} size={16} tone="debit" />
              <Text className="flex-1 text-right text-caption text-debit">
                {error}
              </Text>
            </View>
          </Card>
        ) : data?.offline ? (
          <Card variant="recess" className="mb-3" padded={false}>
            <View className="gap-2 flex-row items-center p-3">
              <Icon as={CloudOff} size={16} tone="warn" />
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

        <Card variant="surface" padded={false} animate={false} className="mt-3">
          <View className="flex-row items-center gap-2 p-3">
            <Text numberOfLines={1} className="shrink text-caption text-ink-soft">
              إجمالي المناسبة
            </Text>
            <Amount value={breakdown.total} currency={currency} />
            <Text className="text-caption text-ink-faint">·</Text>
            <Text numberOfLines={1} className="text-caption text-ink-soft">
              <Text className="font-mono tabular-nums">{participants.length}</Text> مشارك
            </Text>
          </View>
        </Card>

        <View className="mt-4 flex-row gap-2">
          <Button
            title="مصروف جماعي"
            size="sm"
            block={false}
            disabled={noParticipants || !canEdit}
            onPress={() =>
              navigation.navigate('AddSharedExpense', { eventId: event.id })
            }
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
              className="flex-1"
            />
          ) : null}
        </View>

        {canInvite ? (
          <Button
            title="إرسال المناسبة للأعضاء"
            variant="outline"
            size="sm"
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
              className="flex-1"
            />
          ) : null}
          {canManage ? (
            <IconButton
              onPress={() => setMenuOpen(true)}
              disabled={removing}
              accessibilityLabel="المزيد من الإجراءات">
              <Icon as={MoreHorizontal} size={20} />
            </IconButton>
          ) : null}
        </View>

        {noParticipants && canEdit ? (
          <Card variant="surface" className="mt-4 items-center" index={1}>
            <Text className="text-center text-body text-ink-soft">
              حدّد المشاركين أولاً لتتمكن من تقسيم المصاريف.
            </Text>
            <Button
              title="تحديد المشاركين"
              variant="outline"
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
        {archivedTotal > 0 ? (
          <Text className="mb-2 text-right text-caption text-ink-faint">
            <Amount value={archivedTotal} currency={currency} tone="ink-soft" size="sm" /> مستحقة على حساب مؤرشف — خارج التسوية
          </Text>
        ) : null}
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
              const isArchived = archivedParticipantIds.has(balance.participantId);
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
                      {isArchived ? (
                        <Stamp label="مؤرشف" tone="ink-soft" />
                      ) : (
                        <Amount
                          value={balance.net}
                          currency={currency}
                          tone={settled ? 'ink' : positive ? 'credit' : 'debit'}
                        />
                      )}
                    </View>

                    {/* شريط الرصيد: يجعل حجم الفروق مقروءاً دون قراءة كل رقم. */}
                    <View className="mt-2">
                      <BalanceBar
                        ratio={
                          isArchived || maxAbsNet === 0
                            ? 0
                            : Math.abs(balance.net) / maxAbsNet
                        }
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

        <SectionTitle
          className="mb-2 mt-6"
          action={<Amount value={breakdown.shared} currency={currency} />}>
          مصاريف جماعية
        </SectionTitle>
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

        <SectionTitle
          className="mb-2 mt-6"
          action={<Amount value={breakdown.personal} currency={currency} />}>
          نقوط مسجّلة عليك في المناسبة
        </SectionTitle>
        {personalRows.length === 0 ? (
          <Card variant="recess" index={0}>
            <Text className="text-center text-body text-ink-soft">
              لا نقوط مسجّلة عليك في هذه المناسبة.
            </Text>
          </Card>
        ) : (
          <Paper ruled>
            {personalRows.map((row, index) => (
              <FadeSlideIn key={row.id} index={index}>
                <View className="flex-row items-center gap-3 p-3">
                  <View className="min-w-0 flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-right text-body font-sans-semibold text-ink">
                      {contactNames.get(row.contact_id) ?? 'غير معروف'}
                    </Text>
                    <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
                      {formatDate(row.occurred_at)}
                      {row.note ? ` · ${row.note}` : ''}
                    </Text>
                  </View>
                  <Amount value={row.amount} currency={row.currency} />
                </View>
              </FadeSlideIn>
            ))}
          </Paper>
        )}

        {activity.length > 0 ? (
          <>
            <SectionTitle className="mb-2 mt-6">سجل المناسبة</SectionTitle>
            <Paper ruled>
              {activity.map((row) => (
                <View key={row.id} className="p-3">
                  <Text className="text-right text-body text-ink">
                    <Text className="font-sans-semibold">{actorName(row.user_id)}</Text>{' '}
                    {activityText(row)}
                  </Text>
                  <Text className="text-right text-caption text-ink-soft">
                    {formatDate(row.at)}
                  </Text>
                </View>
              ))}
            </Paper>
          </>
        ) : null}

        {/* البلاغ للمناسبة المشتركة وحدها: الدفتر المحلي لا أعضاء فيه. */}
        {role !== null && sharingAvailable() ? (
          <Pressable
            onPress={() =>
              void openReport({ eventId: event.id, eventTitle: event.title })
            }
            accessibilityRole="link"
            hitSlop={8}
            className="mt-6 self-center py-2">
            <Text className="text-center text-caption text-ink-soft underline">
              {REPORT_LABEL}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="إجراءات المناسبة">
        <Pressable
          onPress={() => void handleRemoval(confirmArchive)}
          accessibilityRole="button"
          className="flex-row items-center gap-3 border-b border-rule-strong py-3">
          <Icon as={Archive} size={20} />
          <Text className="flex-1 text-right text-body font-sans-semibold text-ink">
            أرشفة
          </Text>
        </Pressable>
        <Pressable
          onPress={() => void handleRemoval(confirmDelete)}
          accessibilityRole="button"
          className="flex-row items-center gap-3 py-3">
          <Icon as={Trash2} size={20} tone="debit" />
          <Text className="flex-1 text-right text-body font-sans-semibold text-debit">
            حذف
          </Text>
        </Pressable>
      </Sheet>
    </SafeAreaView>
  );
}
