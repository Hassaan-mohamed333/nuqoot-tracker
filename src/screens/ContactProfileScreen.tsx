import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Check,
  MoreHorizontal,
  ArchiveRestore,
  CloudOff,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirmAction, reportError } from '@/lib/alerts';
import { ContactEditSheet } from '@/components/ContactEditSheet';
import { EventCard } from '@/components/EventCard';
import { NetBalanceBadge } from '@/components/NetBalanceBadge';
import { TransactionCard } from '@/components/TransactionCard';
import { TransactionEditSheet } from '@/components/TransactionEditSheet';
import { useContactLedger } from '@/hooks/useContactLedger';
import { Card, Icon, Sheet } from '@/components/ui';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { SETTLEMENT_NOTE, useLedger } from '@/store/LedgerProvider';
import type { Transaction, TransactionDirection } from '@/types';
import { emptySummary, formatAmount, summarize } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ProfileRoute = RouteProp<RootStackParamList, 'ContactProfile'>;

type Filter = 'ALL' | TransactionDirection;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'ALL', label: 'الكل' },
  { key: 'OUT', label: 'دفعت' },
  { key: 'IN', label: 'استلمت' },
];

const ARCHIVED_ADD_REASON =
  'الحساب مؤرشف وخارج الدفتر، فلا يمكن تسجيل حركات عليه. استعده أولاً من قائمة ⋯.';

/** ملف جهة الاتصال: الرصيد، سجل الحركات (وارد/صادر)، والمناسبات المرتبطة. */
export function ContactProfileScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<ProfileRoute>();
  const [filter, setFilter] = useState<Filter>('ALL');

  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editingContact, setEditingContact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // استعلام مباشر مُرشَّح على الخادم بـ contact_id.
  const {
    data,
    loading,
    error,
    refresh,
    applyTransaction,
    dropTransaction,
    applyContact,
  } = useContactLedger(params.contactId);

  // النسخة المحمّلة مسبقاً في المزوّد تُستخدم كعنوان مؤقت ريثما يصل الطلب،
  // فلا تظهر الشاشة فارغة عند الدخول إليها.
  const {
    getContactById,
    setArchived,
    settleContact,
    editTransaction,
    setTransactionArchivedState,
    editContact,
  } = useLedger();
  const cachedContact = getContactById(params.contactId);

  const contact = data?.contact ?? cachedContact ?? null;
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const events = useMemo(() => data?.events ?? [], [data]);

  const isArchived = contact?.is_archived ?? false;

  // المؤرشف خارج الحساب: حركاته تُعرض سجلاً للقراءة، وأرقامه صفر كما في
  // الرئيسية والقائمة. الاستعادة تُرجع الأرقام لأن الملخّص مشتقّ هنا.
  const summary = useMemo(
    () => (isArchived ? emptySummary() : summarize(transactions)),
    [isArchived, transactions],
  );

  const eventTitles = useMemo(
    () => new Map(events.map((event) => [event.id, event.title])),
    [events],
  );

  const visibleTransactions = useMemo(
    () =>
      filter === 'ALL'
        ? transactions
        : transactions.filter((transaction) => transaction.direction === filter),
    [filter, transactions],
  );

  // الرصيد مقرَّباً لخانتين كما يُخزَّن، حتى لا يخدعنا فتات الفاصلة العائمة.
  const net = Math.round(summary.net * 100) / 100;
  // التسوية لرصيد غير صفري فقط؛ الصفري يُؤرشف مباشرة.
  const canSettle = !isArchived && net !== 0;
  const netText = formatAmount(Math.abs(net), summary.currency);

  // التسوية وحدها: تُسجَّل الحركة العكسية والحساب يبقى نشطاً. الأرشفة إجراء منفصل.
  async function confirmSettle() {
    if (!contact || net === 0) return;
    const reverse = net > 0 ? 'استلمت' : 'دفعت';
    const owed =
      net > 0
        ? `${contact.full_name} عليه لك ${netText}`
        : `عليك لـ${contact.full_name} ${netText}`;
    const approved = await confirmAction({
      title: 'تسوية فقط',
      message: `${owed}.\nسيُسجَّل حركة «${reverse}» بمبلغ ${netText} بوصف «${SETTLEMENT_NOTE}» فيصير الرصيد صفراً. يبقى الحساب نشطاً، ويمكنك أرشفته بعدها إن أردت.`,
      confirmLabel: `تسجيل ${reverse} ${netText}`,
    });
    if (!approved) return;

    try {
      await settleContact(contact.id, net, summary.currency);
    } catch (error) {
      reportError('تعذّرت التسوية', error);
      return;
    }
    await refresh();
  }

  /*
   * كل تعديل يُكتب مرّتين في الذاكرة: في المزوّد (لتُحدَّث الإجماليات في
   * الرئيسية وقائمة الأشخاص) وفي نسخة هذه الشاشة (لتُحدَّث أرصدة الدفتر).
   * المصدران حقيقيان معاً، وترك أحدهما يعني رقمين متناقضين على شاشتين.
   */

  async function saveTransaction(
    transactionId: string,
    updates: Parameters<typeof editTransaction>[1],
  ) {
    const saved = await editTransaction(transactionId, updates);
    applyTransaction(saved);
    return saved;
  }

  // الحذف نقلٌ إلى الأرشيف؛ الإتلاف فعلٌ واحد موضعه شاشة الأرشيف.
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
      // نسخة هذه الشاشة مستقلّة عن مصفوفة المزوّد، فتُحدَّث معها وإلا
      // بقي الرصيد هنا يعدّ حركةً خرجت من كل مكان آخر.
      dropTransaction(transaction.id);
    } catch (error) {
      reportError('تعذّرت الأرشفة', error);
    }
  }

  async function saveContact(
    contactId: string,
    updates: Parameters<typeof editContact>[1],
  ) {
    const saved = await editContact(contactId, updates);
    applyContact(saved);
    return saved;
  }

  async function confirmArchiveContact() {
    if (!contact) return;

    const count = transactions.length;
    const pending =
      net !== 0
        ? `\nالرصيد ${netText} سيبقى معلّقاً ولن يُسجَّل له سداد. الأفضل أن تختار «تسوية فقط» أولاً ثم ترجع للأرشفة.`
        : '';
    const message =
      count > 0
        ? `سيُؤرشف ${contact.full_name} و${count} حركة في دفتره، ويخرجون من أرصدتك. يمكنك استعادتهم في أي وقت، أو حذفهم نهائياً من شاشة الأرشيف.${pending}`
        : `سيُؤرشف ${contact.full_name}. يمكنك استعادته في أي وقت.${pending}`;

    const approved = await confirmAction({
      title: 'أرشفة الحساب',
      message,
      confirmLabel: 'أرشفة الحساب',
    });
    if (!approved) return;

    try {
      await setArchived(contact.id, true);
      navigation.goBack();
    } catch (error) {
      reportError('تعذّرت الأرشفة', error);
    }
  }

  async function restore() {
    if (!contact) return;
    try {
      await setArchived(contact.id, false);
    } catch (error) {
      reportError('تعذّرت الاستعادة', error);
    }
  }

  if (!contact) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-paper px-8">
        {loading ? (
          <ActivityIndicator color={palette.ink} />
        ) : (
          <Text className="text-center text-sm text-ink-soft">
            {error ?? 'جهة الاتصال غير موجودة.'}
          </Text>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pb-12"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void refresh()} />
        }>
        {error ? (
          <Card variant="recess" animate={false} className="gap-2 mb-3 flex-row items-center">
            <Icon as={TriangleAlert} size={16} tone="debit" />
            <Text className="flex-1 text-right text-xs text-debit">
              {error}
            </Text>
            <Pressable
              onPress={() => void refresh()}
              accessibilityRole="button"
              className="rounded-[8px] bg-card px-3 py-1">
              <Text className="text-xs font-sans-semibold text-debit">إعادة</Text>
            </Pressable>
          </Card>
        ) : data?.offline ? (
          <Card variant="recess" animate={false} className="gap-2 mb-3 flex-row items-center">
            <Icon as={CloudOff} size={16} tone="warn" />
            <Text className="flex-1 text-right text-xs text-ink-soft">
              تُعرض نسخة محفوظة على الجهاز.
            </Text>
          </Card>
        ) : null}

        <Card animate={false} className="items-center">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-cover/15">
            <Text className="text-2xl font-display text-ink">
              {contact.full_name.trim().charAt(0)}
            </Text>
          </View>
          <Text className="mt-3 text-lg font-display text-ink">
            {contact.full_name}
          </Text>
          <Text className="text-xs text-ink-soft">
            {contact.relation ?? 'بدون تصنيف'}
          </Text>

          {contact.phone ? (
            <Text className="mt-1 text-xs text-ink-soft">{contact.phone}</Text>
          ) : null}

          <View className="mt-3">
            {isArchived ? (
              <View className="rounded-[8px] bg-rule/60 px-3 py-1">
                <Text className="text-caption font-sans-semibold text-ink-soft">
                  مؤرشف
                </Text>
              </View>
            ) : (
              <NetBalanceBadge summary={summary} size="lg" />
            )}
          </View>

          {/* إجراء رئيسي واحد وثانوي واحد؛ الباقي (تسوية، أرشفة، استعادة)
              في قائمة «⋯». الأزرار الحمراء بجوار الرئيسي كانت تُضغط بالخطأ. */}
          <View className="gap-2 mt-4 w-full flex-row items-center">
            <Pressable
              onPress={() =>
                navigation.navigate('AddTransaction', { contactId: contact.id })
              }
              disabled={isArchived}
              accessibilityRole="button"
              accessibilityState={{ disabled: isArchived }}
              className={`gap-2 h-12 flex-1 flex-row items-center justify-center rounded-[8px] border border-cover-deep/70 bg-cover ${
                isArchived ? 'opacity-40' : ''
              }`}>
              <Icon as={Plus} size={20} tone="cover-fg" />
              <Text className="text-sm font-sans-semibold text-cover-fg">
                إضافة حركة
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setEditingContact(true)}
              accessibilityRole="button"
              accessibilityLabel="تعديل بيانات جهة الاتصال"
              className="gap-2 h-12 flex-row items-center rounded-[8px] border border-rule-strong bg-card px-4">
              <Text className="text-sm font-sans-semibold text-ink">تعديل</Text>
            </Pressable>

            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="المزيد من الإجراءات"
              className="h-12 w-12 items-center justify-center rounded-full border border-rule-strong bg-card">
              <Icon as={MoreHorizontal} size={20} />
            </Pressable>
          </View>

          {isArchived ? (
            <Text className="mt-2 text-center text-caption text-ink-soft">
              {ARCHIVED_ADD_REASON}
            </Text>
          ) : null}
        </Card>

        {/* الحساب المؤرشف خارج الدفتر: لا ملخّص له (T72). */}
        {isArchived ? null : (
          <View className="mt-4 flex-row">
            <Card animate={false} className="flex-1">
              <Text className="text-right text-caption text-ink-soft">
                إجمالي دائن
              </Text>
              <Text className="text-right text-base font-sans-semibold text-ink">
                {formatAmount(summary.totalOut, summary.currency)}
              </Text>
            </Card>
            <View className="w-3" />
            <Card animate={false} className="flex-1">
              <Text className="text-right text-caption text-ink-soft">
                إجمالي مدين
              </Text>
              <Text className="text-right text-base font-sans-semibold text-debit">
                {formatAmount(summary.totalIn, summary.currency)}
              </Text>
            </Card>
          </View>
        )}

        {contact.notes ? (
          <Text className="mt-3 text-right text-xs text-ink-soft">
            ملاحظات: {contact.notes}
          </Text>
        ) : null}

        <Text className="mb-2 mt-6 text-right text-base font-sans-semibold text-ink">
          سجل الحركات
        </Text>

        <View className="gap-2 mb-3 flex-row">
          {FILTERS.map((item) => {
            const isActive = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                accessibilityRole="button"
                className={`h-10 items-center justify-center rounded-[8px] px-4 ${
                  isActive ? 'border border-cover-deep bg-cover/40' : 'bg-card border border-rule-strong'
                }`}>
                <Text
                  className={`text-xs font-sans-semibold ${
                    isActive ? 'text-cover-fg' : 'text-ink-soft'
                  }`}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading && transactions.length === 0 ? (
          <ActivityIndicator color={palette.ink} />
        ) : visibleTransactions.length === 0 ? (
          <Card animate={false} className="items-center">
            <Text className="text-center text-sm text-ink-soft">
              {transactions.length === 0
                ? 'لا توجد حركات مسجّلة مع هذا الشخص بعد.'
                : 'لا توجد حركات في هذا التصنيف.'}
            </Text>
            {transactions.length === 0 ? (
              <Pressable
                onPress={() =>
                  navigation.navigate('AddTransaction', {
                    contactId: contact.id,
                  })
                }
                disabled={isArchived}
                accessibilityRole="button"
                accessibilityState={{ disabled: isArchived }}
                className={`mt-3 rounded-[8px] bg-cover px-5 py-2 ${
                  isArchived ? 'opacity-40' : ''
                }`}>
                <Text className="text-sm font-sans-semibold text-cover-fg">
                  تسجيل أول حركة
                </Text>
              </Pressable>
            ) : null}
          </Card>
        ) : (
          visibleTransactions.map((transaction) => (
            <TransactionCard
              key={transaction.id}
              transaction={transaction}
              eventTitle={
                transaction.event_id
                  ? (eventTitles.get(transaction.event_id) ?? null)
                  : null
              }
              onEdit={() => setEditing(transaction)}
              onDelete={() => void confirmArchiveTransaction(transaction)}
            />
          ))
        )}

        <Text className="mb-2 mt-6 text-right text-base font-sans-semibold text-ink">
          المناسبات المرتبطة
        </Text>
        {events.length === 0 ? (
          <Text className="text-right text-sm text-ink-soft">
            لا توجد مناسبات مسجّلة.
          </Text>
        ) : (
          events.map((event) => (
            <EventCard key={event.id} event={event} hostName={contact.full_name} />
          ))
        )}
      </ScrollView>


      <TransactionEditSheet
        transaction={editing}
        onClose={() => setEditing(null)}
        onSave={saveTransaction}
      />

      <ContactEditSheet
        contact={editingContact ? contact : null}
        onClose={() => setEditingContact(false)}
        onSave={saveContact}
      />

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="إجراءات الحساب">
        {isArchived ? (
          <MenuRow
            icon={<Icon as={ArchiveRestore} size={20} />}
            label="استعادة"
            hint="أعد الحساب إلى القائمة"
            onPress={() => {
              setMenuOpen(false);
              void restore();
            }}
          />
        ) : (
          <>
            {canSettle ? (
              <MenuRow
                icon={<Icon as={Check} size={20} />}
                label="تسوية فقط (مقترح)"
                hint={`سجّل حركة عكسية بمبلغ ${netText} ليصير الرصيد صفراً، والحساب يبقى نشطاً`}
                onPress={() => {
                  setMenuOpen(false);
                  void confirmSettle();
                }}
              />
            ) : null}
            <MenuRow
              icon={<Icon as={Trash2} size={20} tone="debit" />}
              label="أرشفة الحساب"
              hint={
                canSettle
                  ? `الرصيد ${netText} سيبقى معلّقاً؛ الأفضل التسوية أولاً`
                  : 'يخرج من القوائم ويمكن استعادته لاحقاً'
              }
              danger
              onPress={() => {
                setMenuOpen(false);
                void confirmArchiveContact();
              }}
            />
          </>
        )}
      </Sheet>
    </SafeAreaView>
  );
}

/** صفّ في قائمة الإجراءات: أيقونة وعنوان وسطر توضيحي. */
function MenuRow({
  icon,
  label,
  hint,
  danger = false,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="gap-3 flex-row items-center border-b border-rule-strong py-3">
      <View
        className={`h-11 w-11 items-center justify-center rounded-[8px] ${
          danger ? 'bg-debit/10' : 'bg-recess'
        }`}>
        {icon}
      </View>
      <View className="flex-1">
        <Text
          className={`text-right text-body font-sans-semibold ${
            danger ? 'text-debit' : 'text-ink'
          }`}>
          {label}
        </Text>
        <Text className="text-right text-caption text-ink-soft">{hint}</Text>
      </View>
    </Pressable>
  );
}
