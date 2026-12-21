import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Archive,
  CalendarPlus,
  CloudOff,
  Plus,
  ScanLine,
  Sparkles,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandFace, BrandWordmark } from '@/components/brand/BrandLogo';
import { Avatar, Card } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { Paper } from '@/components/ui/Paper';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { PressableScale } from '@/components/motion';
import { confirmAction, reportError } from '@/lib/alerts';
import { EventCard } from '@/components/EventCard';
import { LedgerSummaryBar } from '@/components/LedgerSummaryBar';
import { TransactionCard } from '@/components/TransactionCard';
import { TransactionEditSheet } from '@/components/TransactionEditSheet';
import { greeting } from '@/lib/displayName';
import { useUserProfile } from '@/hooks/useUserProfile';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import { palette } from '@/lib/palette';
import { useTabBarInset } from '@/lib/tabBar';
import type { Transaction } from '@/types';
import { formatAmount, isUpcoming } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/** الإجراءات السريعة تحت بطاقة الرصيد. «حركة» هي الأساسية. */
const QUICK_ACTIONS = [
  { route: 'AddTransaction', label: 'حركة', Icon: Plus, main: true },
  { route: 'SmartInput', label: 'إدخال ذكي', Icon: Sparkles, main: false },
  { route: 'ScanReceipt', label: 'إيصال', Icon: ScanLine, main: false },
  { route: 'AddEvent', label: 'مناسبة', Icon: CalendarPlus, main: false },
] as const;

/** الشاشة الرئيسية: نظرة عامة على الواجبات، آخر الحركات، والمناسبات القادمة. */
export function HomeScreen() {
  const navigation = useNavigation<Navigation>();
  // لا `signOut` هنا: الخروج انتقل إلى الملف الشخصي، فالترويسة للعرض
  // لا للإجراءات الحسّاسة — زرُّ خروجٍ بجانب زرّ إضافةٍ يُضغط بالخطأ.
  const { authDisabled, user } = useAuth();
  const {
    totals,
    transactions,
    events,
    contacts,
    contactsWithSummary,
    loading,
    offline,
    refresh,
    getEventById,
    editTransaction,
    setTransactionArchivedState,
    archivedTransactions,
    archivedContacts,
  } = useLedger();

  const tabBarInset = useTabBarInset();
  const [editing, setEditing] = useState<Transaction | null>(null);
  const { profile } = useUserProfile();

  const contactNames = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact.full_name])),
    [contacts],
  );

  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .slice(0, 5),
    [transactions],
  );

  /**
   * الحذف هنا نقلٌ إلى الأرشيف لا إتلاف.
   *
   * الحركة تخرج من القوائم والإجماليات وتبقى قابلة للاستعادة. والحذف
   * النهائي فعلٌ واحد في التطبيق، موضعه شاشة الأرشيف وحدها.
   */
  async function confirmArchiveTransaction(transaction: Transaction) {
    const approved = await confirmAction({
      title: 'نقل إلى الأرشيف',
      message: `ستُنقل حركة بمبلغ ${formatAmount(
        transaction.amount,
        transaction.currency,
      )} إلى الأرشيف، وتخرج من أرصدتك. يمكنك استعادتها في أي وقت.`,
      confirmLabel: 'نقل إلى الأرشيف',
    });
    if (!approved) return;

    try {
      await setTransactionArchivedState(transaction.id, true);
    } catch (error) {
      reportError('تعذّرت الأرشفة', error);
    }
  }

  /**
   * ضغطة صفّ الحركة: تعديلها، أو ملف صاحبها إن كانت للقراءة فقط.
   * حركة الحساب المؤرشف هي ما يرفض `editTransaction` تعديلَه.
   */
  function openTransaction(transaction: Transaction) {
    if (archivedContacts.some((c) => c.id === transaction.contact_id)) {
      navigation.navigate('ContactProfile', {
        contactId: transaction.contact_id,
      });
      return;
    }
    setEditing(transaction);
  }

  // بطاقة البداية فيها «إضافة مناسبة»، فتختفي خانتها من الإجراءات السريعة
  // ما دامت البطاقة ظاهرة: طريق واحد للشاشة نفسها.
  const showEmptyStart = !loading && contacts.length === 0;
  const quickActions = showEmptyStart
    ? QUICK_ACTIONS.filter((action) => action.route !== 'AddEvent')
    : QUICK_ACTIONS;

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((event) => isUpcoming(event.event_date))
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .slice(0, 3),
    [events],
  );

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: tabBarInset }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void refresh()} />
        }>
        <View className="gap-3 flex-row items-center px-4 py-3">
          {/* الوجه في التايل، والاسم المرسوم بجانبه: لا عنوان نصّي، لأن
              الاسم المرسوم لا يطابقه أي خط. */}
          <View
            accessible={false}
            className="h-10 w-10 items-center justify-center rounded-[8px] bg-cover">
            <BrandFace height={36} />
          </View>

          <View className="min-w-0 flex-1 gap-1">
            <BrandWordmark width={112} />
            <Text numberOfLines={2} className="text-right text-caption text-ink-soft">
              {/* النشط في العدّادين معاً: `transactions` صار يستبعد
                  المؤرشف، فعدّ جهات الاتصال كلَّها بجانبه كان يعطي
                  رقمين بمعنيين مختلفين في سطر واحد. */}
              {contactsWithSummary.length} جهة اتصال · {transactions.length} حركة
            </Text>
          </View>

          <View className="gap-2 flex-row items-center">
            {archivedTransactions.length + archivedContacts.length > 0 ? (
              <PressableScale
                onPress={() => navigation.navigate('Archive')}
                accessibilityRole="button"
                accessibilityLabel={`الأرشيف (${
                  archivedTransactions.length + archivedContacts.length
                } عنصر)`}
                activeScale={0.9}
                className="h-11 w-11 items-center justify-center rounded-[8px] border border-rule-strong">
                <Icon as={Archive} size={20} tone="ink-soft" />
                <View className="absolute -end-1 -top-1 min-w-[18px] items-center rounded-[8px] bg-ink px-1">
                  <Text className="text-[11px] font-sans-semibold text-paper">
                    {archivedTransactions.length + archivedContacts.length}
                  </Text>
                </View>
              </PressableScale>
            ) : null}

            <PressableScale
              onPress={() => navigation.navigate('Profile')}
              accessibilityRole="button"
              accessibilityLabel="الملف الشخصي"
              activeScale={0.9}
              className="h-11 w-11 items-center justify-center rounded-[8px] border border-rule-strong">
              {/* الحرف الأوّل بدل أيقونة عامّة حين لا صورة — أو حين
                  يفشل تحميلها: يميّز الحساب بلحظة نظر، ولا يبدو مكاناً
                  فارغاً ينتظر صورة. */}
              <Avatar
                url={profile?.avatar_url}
                size={32}
                profileName={profile?.full_name}
                metadataName={user?.user_metadata?.full_name}
                accessibilityLabel="صورتك الشخصية"
              />
            </PressableScale>
          </View>
        </View>

        <View className="h-[2px] bg-ink" />

        <View className="px-4">
        {/* التحية بالاسم لا بالبريد: البريد معرّف حساب لا اسم. */}
        <Text numberOfLines={1} className="mt-2 text-right text-caption text-ink-soft">
          {greeting({
            profileName: profile?.full_name,
            metadataName: user?.user_metadata?.full_name,
          })}
        </Text>

        {offline ? (
          <Card variant="recess" animate={false} className="gap-2 mt-3 flex-row items-center">
            <Icon as={CloudOff} size={16} tone="warn" />
            <Text className="flex-1 text-right text-xs text-ink-soft">
              {authDisabled
                ? 'وضع محلي: البيانات محفوظة على الجهاز. اضبط مفاتيح Supabase للمزامنة.'
                : 'تعذّر الوصول إلى الخادم. تُعرض آخر نسخة محفوظة على الجهاز.'}
            </Text>
          </Card>
        ) : null}

        {showEmptyStart ? (
          <Card animate={false} className="mt-4">
            <Text className="text-right text-base font-sans-semibold text-ink">
              لنبدأ من الصفر
            </Text>
            <Text className="mt-1 text-right text-xs text-ink-soft">
              أضف جهات الاتصال والمناسبات، ثم سجّل النقوط والواجبات بينكم.
            </Text>

            <Pressable
              onPress={() => navigation.navigate('AddContact')}
              accessibilityRole="button"
              className="gap-2 mt-4 flex-row items-center justify-center rounded-[8px] bg-cover py-3">
              <Text className="text-sm font-sans-semibold text-cover-fg">
                إضافة جهة اتصال
              </Text>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('AddEvent')}
              accessibilityRole="button"
              className="gap-2 mt-2 flex-row items-center justify-center rounded-[8px] border border-rule-strong bg-card py-3">
              <Text className="text-sm font-sans-semibold text-ink">
                إضافة مناسبة
              </Text>
            </Pressable>
          </Card>
        ) : null}

        <View className="mt-4">
          <LedgerSummaryBar summary={totals} />
        </View>

        <Paper className="mt-4">
          <View className="gap-3 flex-row p-3">
            {quickActions.map((action) => (
              <PressableScale
                key={action.route}
                onPress={() => navigation.navigate(action.route)}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                activeScale={0.94}
                className="gap-1 flex-1 items-center">
                <View
                  className={`h-11 w-11 items-center justify-center ${
                    action.main ? 'rounded-[8px] bg-cover' : ''
                  }`}>
                  <Icon
                    as={action.Icon}
                    size={20}
                    tone={action.main ? 'cover-fg' : 'ink'}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  className="text-center text-caption font-sans-semibold text-ink">
                  {action.label}
                </Text>
              </PressableScale>
            ))}
          </View>
        </Paper>

        <SectionTitle className="mt-8">مناسبات قادمة</SectionTitle>
        {upcomingEvents.length === 0 ? (
          <Text className="text-center text-sm text-ink-faint">
            لا توجد مناسبات قادمة.
          </Text>
        ) : (
          <Paper ruled>
            {upcomingEvents.map((event) => (
              <EventCard
                key={event.id}
                row
                event={event}
                hostName={
                  event.host_contact_id
                    ? contactNames.get(event.host_contact_id)
                    : null
                }
                onPress={() =>
                  navigation.navigate('EventLedger', { eventId: event.id })
                }
              />
            ))}
          </Paper>
        )}

        <SectionTitle className="mt-8">آخر الحركات</SectionTitle>
        {loading && transactions.length === 0 ? (
          <ActivityIndicator color={palette.ink} />
        ) : recentTransactions.length === 0 ? (
          <Text className="text-center text-sm text-ink-faint">
            لم تُسجَّل أي حركة بعد.
          </Text>
        ) : (
          <Paper ruled>
            {recentTransactions.map((transaction) => (
              /* بلا `accessibilityRole="button"`: على الويب يصير `<button>`
                 يحوي زرَّي «تعديل» و«أرشفة». و`accessible={false}` كي لا
                 يبتلعهما الصفّ عن قارئ الشاشة. */
              <Pressable
                key={transaction.id}
                accessible={false}
                onPress={() => openTransaction(transaction)}
                className="active:bg-recess">
                <TransactionCard
                  row
                  transaction={transaction}
                  contactName={contactNames.get(transaction.contact_id)}
                  eventTitle={
                    transaction.event_id
                      ? (getEventById(transaction.event_id)?.title ?? null)
                      : null
                  }
                  onEdit={(event?: GestureResponderEvent) => {
                    event?.stopPropagation();
                    setEditing(transaction);
                  }}
                  onDelete={(event?: GestureResponderEvent) => {
                    event?.stopPropagation();
                    void confirmArchiveTransaction(transaction);
                  }}
                />
              </Pressable>
            ))}
          </Paper>
        )}
        </View>
      </ScrollView>

      <TransactionEditSheet
        transaction={editing}
        onClose={() => setEditing(null)}
        onSave={editTransaction}
      />
    </SafeAreaView>
  );
}
