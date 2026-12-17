import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Archive,
  MoreHorizontal,
  ArchiveRestore,
  CloudOff,
  Pencil,
  Phone,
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
import { Sheet } from '@/components/ui';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import type { Transaction, TransactionDirection } from '@/types';
import { formatAmount, summarize } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ProfileRoute = RouteProp<RootStackParamList, 'ContactProfile'>;

type Filter = 'ALL' | TransactionDirection;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'ALL', label: 'الكل' },
  { key: 'OUT', label: 'دفعت' },
  { key: 'IN', label: 'استلمت' },
];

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
    editTransaction,
    setTransactionArchivedState,
    editContact,
  } = useLedger();
  const cachedContact = getContactById(params.contactId);

  const contact = data?.contact ?? cachedContact ?? null;
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const events = useMemo(() => data?.events ?? [], [data]);

  const summary = useMemo(() => summarize(transactions), [transactions]);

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

  const isArchived = contact?.is_archived ?? false;
  // التسوية متاحة فقط عند صافي صفر: لا حقوق معلّقة في الاتجاهين.
  const canSettle =
    !isArchived && summary.net === 0 && summary.transactionCount > 0;

  async function confirmArchive() {
    if (!contact) return;
    const approved = await confirmAction({
      title: 'تسوية وأرشفة',
      message: `سيتم إخفاء ${contact.full_name} من القائمة النشطة. الحركات تبقى محفوظة ويمكن الاستعادة في أي وقت.`,
      confirmLabel: 'تسوية وأرشفة',
    });
    if (!approved) return;

    try {
      await setArchived(contact.id, true);
      navigation.goBack();
    } catch (error) {
      reportError('تعذّر الأرشفة', error);
    }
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
    const message =
      count > 0
        ? `سيُنقل ${contact.full_name} و${count} حركة في دفتره إلى الأرشيف، ويخرجون من أرصدتك. يمكنك استعادتهم في أي وقت، أو حذفهم نهائياً من شاشة الأرشيف.`
        : `سيُنقل ${contact.full_name} إلى الأرشيف. يمكنك استعادته في أي وقت.`;

    const approved = await confirmAction({
      title: 'نقل إلى الأرشيف',
      message,
      confirmLabel: 'نقل إلى الأرشيف',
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
      <SafeAreaView className="flex-1 items-center justify-center bg-base px-8">
        {loading ? (
          <ActivityIndicator color={palette.primaryStrong} />
        ) : (
          <Text className="text-center text-sm text-ink-muted">
            {error ?? 'جهة الاتصال غير موجودة.'}
          </Text>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pb-12"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void refresh()} />
        }>
        {error ? (
          <View className="mb-3 flex-row-reverse items-center rounded-xl bg-danger-soft p-3">
            <TriangleAlert size={16} color={palette.danger} />
            <Text className="mr-2 flex-1 text-right text-xs text-danger">
              {error}
            </Text>
            <Pressable
              onPress={() => void refresh()}
              accessibilityRole="button"
              className="rounded-full bg-surface px-3 py-1">
              <Text className="text-xs font-sans-semibold text-danger">إعادة</Text>
            </Pressable>
          </View>
        ) : data?.offline ? (
          <View className="mb-3 flex-row-reverse items-center rounded-xl bg-warning-soft p-3">
            <CloudOff size={16} color={palette.warning} />
            <Text className="mr-2 flex-1 text-right text-xs text-ink-muted">
              تُعرض نسخة محفوظة على الجهاز.
            </Text>
          </View>
        ) : null}

        <View className="items-center rounded-2xl border border-line bg-surface p-5">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-primary/15">
            <Text className="text-2xl font-display text-primary-strong">
              {contact.full_name.trim().charAt(0)}
            </Text>
          </View>
          <Text className="mt-3 text-lg font-display text-ink">
            {contact.full_name}
          </Text>
          <Text className="text-xs text-ink-muted">
            {contact.relation ?? 'بدون تصنيف'}
          </Text>

          {contact.phone ? (
            <View className="mt-1 flex-row-reverse items-center">
              <Phone size={13} color={palette.muted} />
              <Text className="mr-1 text-xs text-ink-muted">{contact.phone}</Text>
            </View>
          ) : null}

          <View className="mt-3">
            <NetBalanceBadge summary={summary} size="lg" />
          </View>

          {/* إجراء رئيسي واحد وثانوي واحد؛ الباقي (تسوية، أرشفة، استعادة)
              في قائمة «⋯». الأزرار الحمراء بجوار الرئيسي كانت تُضغط بالخطأ. */}
          <View className="mt-4 w-full flex-row-reverse items-center">
            <Pressable
              onPress={() =>
                navigation.navigate('AddTransaction', { contactId: contact.id })
              }
              accessibilityRole="button"
              className="h-12 flex-1 flex-row-reverse items-center justify-center rounded-full border border-primary-strong/70 bg-primary">
              <Plus size={18} color={palette.onPrimary} />
              <Text className="mr-1.5 text-sm font-sans-semibold text-primary-fg">
                إضافة حركة
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setEditingContact(true)}
              accessibilityRole="button"
              accessibilityLabel="تعديل بيانات جهة الاتصال"
              className="mr-2 h-12 flex-row-reverse items-center rounded-full border border-line-strong bg-surface px-4">
              <Pencil size={15} color={palette.text} />
              <Text className="mr-1.5 text-sm font-sans-semibold text-ink">تعديل</Text>
            </Pressable>

            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="المزيد من الإجراءات"
              className="mr-2 h-12 w-12 items-center justify-center rounded-full border border-line-strong bg-surface">
              <MoreHorizontal size={20} color={palette.text} />
            </Pressable>
          </View>

          {isArchived ? (
            <View className="mt-3 rounded-full bg-line/60 px-3 py-1">
              <Text className="text-caption font-sans-semibold text-ink-muted">
                مؤرشف — الحساب مسوّى
              </Text>
            </View>
          ) : null}
        </View>

        <View className="mt-4 flex-row-reverse">
          <View className="flex-1 rounded-2xl border border-line bg-surface p-3">
            <Text className="text-right text-caption text-ink-muted">
              إجمالي دائن
            </Text>
            <Text className="text-right text-base font-sans-semibold text-primary-strong">
              {formatAmount(summary.totalOut, summary.currency)}
            </Text>
          </View>
          <View className="w-3" />
          <View className="flex-1 rounded-2xl border border-line bg-surface p-3">
            <Text className="text-right text-caption text-ink-muted">
              إجمالي مدين
            </Text>
            <Text className="text-right text-base font-sans-semibold text-danger">
              {formatAmount(summary.totalIn, summary.currency)}
            </Text>
          </View>
        </View>

        {contact.notes ? (
          <Text className="mt-3 text-right text-xs text-ink-muted">
            ملاحظات: {contact.notes}
          </Text>
        ) : null}

        <Text className="mb-2 mt-6 text-right text-base font-sans-semibold text-ink">
          سجل الحركات
        </Text>

        <View className="mb-3 flex-row-reverse">
          {FILTERS.map((item) => {
            const isActive = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                accessibilityRole="button"
                className={`ml-2 h-10 items-center justify-center rounded-full px-4 ${
                  isActive ? 'bg-primary' : 'bg-surface border border-line'
                }`}>
                <Text
                  className={`text-xs font-sans-semibold ${
                    isActive ? 'text-primary-fg' : 'text-ink-muted'
                  }`}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading && transactions.length === 0 ? (
          <ActivityIndicator color={palette.primaryStrong} />
        ) : visibleTransactions.length === 0 ? (
          <View className="items-center rounded-2xl border border-line bg-surface p-6">
            <Text className="text-center text-sm text-ink-muted">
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
                accessibilityRole="button"
                className="mt-3 rounded-full bg-primary px-5 py-2">
                <Text className="text-sm font-sans-semibold text-primary-fg">
                  تسجيل أول حركة
                </Text>
              </Pressable>
            ) : null}
          </View>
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
          <Text className="text-right text-sm text-ink-muted">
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
        {canSettle ? (
          <MenuRow
            icon={<Archive size={20} color={palette.text} />}
            label="تسوية وأرشفة"
            hint="الرصيد صفر: انقل الحساب إلى الأرشيف"
            onPress={() => {
              setMenuOpen(false);
              void confirmArchive();
            }}
          />
        ) : null}
        {isArchived ? (
          <MenuRow
            icon={<ArchiveRestore size={20} color={palette.text} />}
            label="استعادة"
            hint="أعد الحساب إلى القائمة"
            onPress={() => {
              setMenuOpen(false);
              void restore();
            }}
          />
        ) : null}
        <MenuRow
          icon={<Trash2 size={20} color={palette.danger} />}
          label="نقل الحساب إلى الأرشيف"
          hint="يخرج من القوائم ويمكن استعادته لاحقاً"
          danger
          onPress={() => {
            setMenuOpen(false);
            void confirmArchiveContact();
          }}
        />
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
      className="flex-row-reverse items-center border-b border-line py-3">
      <View
        className={`h-11 w-11 items-center justify-center rounded-2xl ${
          danger ? 'bg-danger-soft' : 'bg-surface-raised'
        }`}>
        {icon}
      </View>
      <View className="mr-3 flex-1">
        <Text
          className={`text-right text-body font-sans-semibold ${
            danger ? 'text-danger' : 'text-ink'
          }`}>
          {label}
        </Text>
        <Text className="text-right text-caption text-ink-muted">{hint}</Text>
      </View>
    </Pressable>
  );
}
