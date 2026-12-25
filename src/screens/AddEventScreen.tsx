import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Archive, MoreHorizontal, Trash2 } from 'lucide-react-native';
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  Button,
  Card,
  DateField,
  Field,
  Icon,
  IconButton,
  RadioRow,
  Screen,
  Sheet,
} from '@/components/ui';
import { confirmAction, reportError } from '@/lib/alerts';
import { getEventLinks } from '@/lib/repository';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import { useToast } from '@/store/ToastProvider';
import type { EventType } from '@/types';
import { toLocalNoon } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type AddEventRoute = RouteProp<RootStackParamList, 'AddEvent'>;

const EVENT_TYPES: { key: EventType; label: string }[] = [
  { key: 'wedding', label: 'فرح' },
  { key: 'engagement', label: 'خطوبة' },
  { key: 'newborn', label: 'مولود' },
  { key: 'graduation', label: 'تخرج' },
  { key: 'funeral', label: 'عزاء' },
  { key: 'other', label: 'أخرى' },
];

const ARCHIVED_MESSAGE = 'الحساب مؤرشف، استعيده الأول عشان تسجّل عليه';

/**
 * تأكيدا حذف المناسبة وأرشفتها، مشتركان مع دفترها.
 * كلاهما يعيد true إذا خرجت المناسبة من القوائم.
 */
export function useEventRemoval() {
  const { removeEvent, archiveEvent, restoreEvent } = useLedger();
  const toast = useToast();
  const [removing, setRemoving] = useState(false);

  async function run(failureTitle: string, task: () => Promise<boolean>) {
    if (removing) return false;
    setRemoving(true);
    try {
      return await task();
    } catch (error) {
      reportError(failureTitle, error);
      return false;
    } finally {
      setRemoving(false);
    }
  }

  function confirmDelete(eventId: string, title: string) {
    return run('تعذّر الحذف', async () => {
      const { expenses, participants } = await getEventLinks(eventId);
      const counts = `المصاريف: ${expenses} · المشاركون: ${participants}.`;
      const blocked = expenses > 0;

      const approved = await confirmAction(
        blocked
          ? {
              title: 'لا يمكن حذف المناسبة',
              message: `«${title}» عليها مصاريف. ${counts}\nهل تريد أرشفتها بدلاً من ذلك؟`,
              confirmLabel: 'أرشفة',
            }
          : {
              title: 'حذف المناسبة',
              message: `ستُحذف «${title}» نهائياً. ${counts}\nالنقوط المسجّلة عليها تبقى بلا مناسبة. لا يمكن التراجع بعدها.`,
              confirmLabel: 'حذف المناسبة',
              destructive: true,
            },
      );
      if (!approved) return false;

      if (blocked) {
        await archiveEvent(eventId);
        toast.show({
          message: 'نُقلت المناسبة إلى الأرشيف',
          undo: () => restoreEvent(eventId),
        });
      } else {
        await removeEvent(eventId);
        toast.show({ message: 'حُذفت المناسبة' });
      }
      return true;
    });
  }

  function confirmArchive(eventId: string, title: string) {
    return run('تعذّرت الأرشفة', async () => {
      const approved = await confirmAction({
        title: 'أرشفة المناسبة',
        message: `ستخرج «${title}» من قوائم المناسبات، ويمكنك استعادتها من الأرشيف.`,
        confirmLabel: 'أرشفة',
      });
      if (!approved) return false;

      await archiveEvent(eventId);
      toast.show({
        message: 'نُقلت المناسبة إلى الأرشيف',
        undo: () => restoreEvent(eventId),
      });
      return true;
    });
  }

  return { removing, confirmDelete, confirmArchive };
}

/** شاشة إضافة مناسبة جديدة. */
export function AddEventScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<AddEventRoute>();
  const { contactsWithSummary, archivedContacts, addEvent, editEvent, getEventById } = useLedger();
  const toast = useToast();

  /** وضع التعديل: المناسبة القائمة، أو undefined للإنشاء. */
  const editingId = params?.eventId;
  const existing = editingId ? getEventById(editingId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [eventType, setEventType] = useState<EventType>(
    existing?.event_type ?? 'wedding',
  );
  const [hostContactId, setHostContactId] = useState<string | null>(
    existing ? existing.host_contact_id : (params?.hostContactId ?? null),
  );
  const [eventDate, setEventDate] = useState(
    existing ? new Date(existing.event_date) : new Date(),
  );
  const [location, setLocation] = useState(existing?.location ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { removing, confirmDelete, confirmArchive } = useEventRemoval();

  const sortedContacts = useMemo(
    () =>
      [...contactsWithSummary].sort((a, b) =>
        a.full_name.localeCompare(b.full_name, 'ar'),
      ),
    [contactsWithSummary],
  );

  // مضيف مؤرشف جاء من معاملات التنقل. في التعديل نسمح بمضيف المناسبة
  // الحالي كما هو، ونمنع اختيار مؤرشف جديد.
  const hostArchived =
    hostContactId !== null &&
    hostContactId !== existing?.host_contact_id &&
    archivedContacts.some((c) => c.id === hostContactId);

  const isValid = title.trim().length >= 2 && !hostArchived;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: editingId ? 'تعديل المناسبة' : 'مناسبة جديدة',
    });
  }, [editingId, navigation]);

  async function handleSave() {
    if (!isValid || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await editEvent(editingId, {
          title,
          event_type: eventType,
          host_contact_id: hostContactId,
          event_date: toLocalNoon(eventDate),
          location,
          notes,
        });
        toast.show({ message: 'حُفظ تعديل المناسبة' });
        navigation.goBack();
        return;
      }

      const created = await addEvent({
        title,
        event_type: eventType,
        host_contact_id: hostContactId,
        event_date: toLocalNoon(eventDate),
        location,
        notes,
      });

      toast.show({ message: 'أُضيفت المناسبة' });
      if (params?.returnTo === 'AddTransaction') {
        navigation.navigate('AddTransaction', { eventId: created.id });
      } else {
        navigation.goBack();
      }
    } catch (error) {
      reportError('تعذّر الحفظ', error);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoval(action: typeof confirmDelete) {
    setMenuOpen(false);
    if (!existing || saving) return;
    // إلى الجذر لا خطوةً للخلف: ما قبلها دفتر المناسبة التي خرجت.
    if (await action(existing.id, existing.title)) navigation.popToTop();
  }

  return (
    <Screen
      footer={
        <Button
          title={editingId ? 'حفظ التعديلات' : 'حفظ المناسبة'}
          onPress={() => void handleSave()}
          disabled={!isValid || saving}
          loading={saving}
          disabledReason={
            hostArchived
              ? ARCHIVED_MESSAGE
              : !isValid
                ? 'اكتب عنوان المناسبة (حرفان على الأقل) لإكمال الحفظ'
                : undefined
          }
          size="lg"
        />
      }>
      <View className="mb-4 flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 text-right text-caption text-ink-faint">
          {editingId
            ? 'ستُحفظ التعديلات على هذه المناسبة.'
            : 'ستُسجَّل مناسبة جديدة في الكراسة.'}
        </Text>
        {existing ? (
          <IconButton
            onPress={() => setMenuOpen(true)}
            disabled={removing || saving}
            accessibilityLabel="المزيد من الإجراءات">
            <Icon as={MoreHorizontal} size={20} />
          </IconButton>
        ) : null}
      </View>

      <Field
        label="عنوان المناسبة"
        value={title}
        onChangeText={setTitle}
        placeholder="مثال: فرح أحمد"
      />

      <Text className="mb-2 mt-6 text-right font-sans-medium text-label text-ink-soft">
        النوع
      </Text>
      <View className="gap-2 flex-row flex-wrap">
        {EVENT_TYPES.map((item) => {
          const isActive = eventType === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setEventType(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              className={`h-11 items-center justify-center rounded-[8px] border px-4 ${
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

      <DateField
        label="التاريخ"
        className="mt-6"
        value={eventDate}
        onChange={setEventDate}
        accessibilityLabel="اختيار تاريخ المناسبة"
      />

      <Text className="mb-2 mt-6 text-right font-sans-medium text-label text-ink-soft">
        صاحب المناسبة (اختياري)
      </Text>
      {hostArchived ? (
        <Card variant="recess" animate={false} className="mb-2">
          <Text className="text-right text-caption text-ink-soft">
            {ARCHIVED_MESSAGE}
          </Text>
        </Card>
      ) : null}
      <Card padded={false} animate={false} className="p-2">
        <RadioRow
          label="بدون تحديد"
          selected={hostContactId === null}
          onSelect={() => setHostContactId(null)}
        />

        {sortedContacts.length === 0 ? (
          <Text className="px-3 py-2 text-right text-xs text-ink-soft">
            لا توجد جهات اتصال بعد.
          </Text>
        ) : (
          sortedContacts.map((contact) => (
            <RadioRow
              key={contact.id}
              label={contact.full_name}
              selected={hostContactId === contact.id}
              onSelect={() => setHostContactId(contact.id)}
            />
          ))
        )}
      </Card>

      <Field
        label="المكان (اختياري)"
        className="mt-4"
        value={location}
        onChangeText={setLocation}
        placeholder="مثال: قاعة النيل"
      />
      <Field
        label="ملاحظات (اختياري)"
        className="mt-4"
        value={notes}
        onChangeText={setNotes}
        placeholder="أي تفاصيل تخص المناسبة"
      />

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="إجراءات المناسبة">
        <Pressable
          onPress={() => void handleRemoval(confirmArchive)}
          accessibilityRole="button"
          className="min-h-[44px] flex-row items-center gap-3 border-b border-rule-strong py-3">
          <Icon as={Archive} size={20} />
          <Text className="flex-1 text-right font-sans-semibold text-body text-ink">
            أرشفة
          </Text>
        </Pressable>
        <Pressable
          onPress={() => void handleRemoval(confirmDelete)}
          accessibilityRole="button"
          className="min-h-[44px] flex-row items-center gap-3 py-3">
          <Icon as={Trash2} size={20} tone="debit" />
          <Text className="flex-1 text-right font-sans-semibold text-body text-debit">
            حذف المناسبة
          </Text>
        </Pressable>
      </Sheet>
    </Screen>
  );
}
