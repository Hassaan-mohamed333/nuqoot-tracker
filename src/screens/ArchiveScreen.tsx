import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import { Amount, Button, Dialog, Paper, Screen, SectionTitle, Stamp } from '@/components/ui';
import { reportError } from '@/lib/alerts';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import { useToast } from '@/store/ToastProvider';
import type { Contact, Transaction } from '@/types';
import { formatAmount, formatDate } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * الأرشيف: ما أُخرج من الدفتر ولم يُتلف.
 *
 * كل حذف في التطبيق ينتهي هنا لا في العدم. وهذه الشاشة هي الموضع
 * الوحيد الذي يقع فيه حذفٌ نهائي، بتأكيد صريح — فلا تُتلف حركةٌ بجملة
 * قيلت للمساعد ولا بضغطة في قائمة.
 */
export function ArchiveScreen() {
  const navigation = useNavigation<Navigation>();
  const {
    archivedTransactions,
    archivedContacts,
    contacts,
    loading,
    setTransactionArchivedState,
    removeTransaction,
    setArchived,
    removeContact,
    archivedContactTransactions,
    archivedEvents,
    restoreEvent,
  } = useLedger();
  const toast = useToast();

  const [busy, setBusy] = useState<string | null>(null);
  // الحذف النهائي يمرّ بحوار تأكيد: ما يُحذف ونصّ التحذير ودالة التنفيذ.
  const [pendingPurge, setPendingPurge] = useState<{
    message: string;
    run: () => Promise<void>;
  } | null>(null);

  const contactNames = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact.full_name])),
    [contacts],
  );

  const isEmpty =
    archivedTransactions.length === 0 &&
    archivedContacts.length === 0 &&
    archivedEvents.length === 0;

  async function restoreArchivedEvent(eventId: string) {
    setBusy(eventId);
    try {
      await restoreEvent(eventId);
      toast.show({ message: 'استُعيدت المناسبة' });
    } catch (error) {
      reportError('تعذّرت الاستعادة', error);
    } finally {
      setBusy(null);
    }
  }

  async function restoreTransaction(row: Transaction) {
    setBusy(row.id);
    try {
      await setTransactionArchivedState(row.id, false);
      toast.show({
        message: 'استُعيدت الحركة',
        undo: () => setTransactionArchivedState(row.id, true),
      });
    } catch (error) {
      reportError('تعذّرت الاستعادة', error);
    } finally {
      setBusy(null);
    }
  }

  async function purgeTransaction(row: Transaction) {
    setPendingPurge({
      message: `ستُحذف حركة بمبلغ ${formatAmount(
        row.amount,
        row.currency,
      )} نهائياً. لا يمكن التراجع بعدها.`,
      run: async () => {
        setBusy(row.id);
        try {
          await removeTransaction(row.id);
          toast.show({ message: 'حُذفت الحركة نهائياً' });
        } catch (error) {
          reportError('تعذّر الحذف', error);
        } finally {
          setBusy(null);
        }
      },
    });
  }

  async function restoreContact(contact: Contact) {
    setBusy(contact.id);
    try {
      await setArchived(contact.id, false);
      toast.show({
        message: 'استُعيدت جهة الاتصال',
        undo: () => setArchived(contact.id, true),
      });
    } catch (error) {
      reportError('تعذّرت الاستعادة', error);
    } finally {
      setBusy(null);
    }
  }

  async function purgeContact(contact: Contact) {
    // العدد في التحذير لا شرحٌ عام: «ستُحذف المعاملات المرتبطة» لا تقول
    // للمستخدم حجم ما يخسره، و«٧ حركات» تقوله. والعدّ يشمل المؤرشفة
    // منها، فهي تذهب مع صاحبها أيضاً.
    const count = archivedContactTransactions.filter(
      (row) => row.contact_id === contact.id,
    ).length;

    setPendingPurge({
      message:
        count > 0
          ? `سيُحذف ${contact.full_name} نهائياً، ومعه ${count} حركة مسجّلة في دفتره. لا يمكن التراجع بعدها.`
          : `سيُحذف ${contact.full_name} نهائياً. لا يمكن التراجع بعدها.`,
      run: async () => {
        setBusy(contact.id);
        try {
          await removeContact(contact.id);
          toast.show({ message: 'حُذفت جهة الاتصال نهائياً' });
        } catch (error) {
          reportError('تعذّر الحذف', error);
        } finally {
          setBusy(null);
        }
      },
    });
  }

  function confirmPurge() {
    const pending = pendingPurge;
    setPendingPurge(null);
    if (pending) void pending.run();
  }

  if (loading && isEmpty) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={palette.ink} />
        </View>
      </Screen>
    );
  }

  // زرّ العودة في كل حالة، لا في الحالة المملوءة وحدها: استعادةُ آخر
  // عنصر تُفرغ الشاشة، فلا يصحّ أن يختفي معه طريق الخروج.
  const backButton = (
    <Button
      title="العودة إلى الدفتر"
      variant="outline"
      onPress={() => navigation.goBack()}
      accessibilityLabel="العودة إلى الدفتر"
      className="mt-6"
    />
  );

  if (isEmpty) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-body text-ink-faint">
            {'الأرشيف فارغ\nما تحذفه من الدفتر يظهر هنا، ويمكنك استعادته في أي وقت.'}
          </Text>
          {backButton}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text className="text-right font-display text-title text-ink">الأرشيف</Text>
      <Text className="mb-4 mt-1 text-right text-caption text-ink-soft">
        العناصر هنا خارج كل الأرصدة والإجماليات. استعدها لتعود، أو احذفها
        نهائياً — والحذف النهائي لا تراجع عنه.
      </Text>

      {archivedContacts.length > 0 ? (
        <>
          <SectionTitle>{`الحسابات (${archivedContacts.length})`}</SectionTitle>
          <Paper ruled>
            {archivedContacts.map((contact) => (
              <ArchiveRow
                key={contact.id}
                title={contact.full_name}
                subtitle={
                  contact.archived_at
                    ? `أُرشف في ${formatDate(contact.archived_at)}`
                    : 'مؤرشف'
                }
                busy={busy === contact.id}
                onRestore={() => void restoreContact(contact)}
                onPurge={() => void purgeContact(contact)}
              />
            ))}
          </Paper>
        </>
      ) : null}

      {archivedTransactions.length > 0 ? (
        <>
          <SectionTitle
            className={archivedContacts.length > 0 ? 'mt-6' : undefined}>
            {`الحركات (${archivedTransactions.length})`}
          </SectionTitle>
          <Paper ruled>
            {archivedTransactions.map((row) => (
              <ArchiveRow
                key={row.id}
                lead={row.direction === 'IN' ? 'استلمت' : 'دفعت'}
                amount={{ value: row.amount, currency: row.currency }}
                title={`${row.direction === 'IN' ? 'استلمت' : 'دفعت'} ${row.amount} ${row.currency}`}
                subtitle={`${contactNames.get(row.contact_id) ?? 'بلا صاحب'} · ${formatDate(
                  row.occurred_at,
                )}`}
                busy={busy === row.id}
                onRestore={() => void restoreTransaction(row)}
                onPurge={() => void purgeTransaction(row)}
              />
            ))}
          </Paper>
        </>
      ) : null}

      {archivedEvents.length > 0 ? (
        <>
          <SectionTitle
            className={
              archivedContacts.length > 0 || archivedTransactions.length > 0
                ? 'mt-6'
                : undefined
            }>
            {`المناسبات (${archivedEvents.length})`}
          </SectionTitle>
          <Text className="mb-2 text-right text-caption text-ink-soft">
            النقوط المسجّلة على هذه المناسبات تبقى محسوبة في دفاتر أصحابها.
          </Text>
          <Paper ruled>
            {archivedEvents.map((event) => (
              <ArchiveRow
                key={event.id}
                title={event.title}
                subtitle={`أُرشفت في ${formatDate(event.archived_at ?? event.event_date)}`}
                busy={busy === event.id}
                onRestore={() => void restoreArchivedEvent(event.id)}
              />
            ))}
          </Paper>
        </>
      ) : null}

      {backButton}

      <Dialog
        visible={pendingPurge !== null}
        onClose={() => setPendingPurge(null)}
        title="حذف نهائي"
        message={pendingPurge?.message}>
        <View className="gap-2">
          <PressableScale
            onPress={confirmPurge}
            accessibilityRole="button"
            accessibilityLabel="حذف نهائي"
            className="min-h-[44px] items-center justify-center rounded-[8px] border border-debit px-4 py-2">
            <Text className="text-center font-sans-semibold text-xs text-debit">حذف نهائي</Text>
          </PressableScale>
          <Button
            title="إلغاء"
            variant="outline"
            size="sm"
            onPress={() => setPendingPurge(null)}
          />
        </View>
      </Dialog>
    </Screen>
  );
}

/**
 * صفّ واحد في الأرشيف: ما هو، ومتى أُرشف، وماذا يمكن فعله به.
 *
 * الأزرار في سطر تحت النصّ لا بجواره: على عرض 320 يبقى لاسم المبلغ
 * والختم والزرّين أقلّ من 70 بكسل إن اجتمعوا في سطر واحد، فيتراكبون.
 */
function ArchiveRow({
  title,
  lead,
  amount,
  subtitle,
  busy,
  onRestore,
  onPurge,
}: {
  title: string;
  /** حين يكون في العنوان مبلغ: كلمة قبله، والمبلغ بمكوّن <Amount>. */
  lead?: string;
  amount?: { value: number; currency: string };
  subtitle: string;
  busy: boolean;
  onRestore: () => void;
  /** غائب حين لا حذف نهائياً من الأرشيف (المناسبات). */
  onPurge?: () => void;
}) {
  return (
    <View className="gap-2 p-3">
      <View className="gap-2 flex-row items-center">
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-right text-body font-sans-semibold text-ink">
            {amount ? (
              <>
                {lead}{' '}
                <Amount value={amount.value} currency={amount.currency} size="sm" />
              </>
            ) : (
              title
            )}
          </Text>
          <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
            {subtitle}
          </Text>
        </View>
        <Stamp label="مؤرشف" tone="ink-soft" />
      </View>

      {busy ? (
        <ActivityIndicator color={palette.ink} />
      ) : (
        <View className="gap-2 flex-row">
          <Button
            title="استعادة"
            variant="outline"
            size="sm"
            block={false}
            className="flex-1"
            accessibilityLabel={`استعادة ${title}`}
            onPress={onRestore}
          />
          {/* الحذف النهائي زرٌّ مستقلّ بتسميته، بعيداً عن الاستعادة بمسافة. */}
          {onPurge ? (
            <Button
              title="حذف نهائي"
              variant="outline"
              size="sm"
              block={false}
              className="flex-1"
              accessibilityLabel={`حذف ${title} نهائياً`}
              onPress={onPurge}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}
