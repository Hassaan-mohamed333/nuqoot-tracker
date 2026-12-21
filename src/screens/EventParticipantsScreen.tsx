import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, UserPlus, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useEventLedger } from '@/hooks/useEventLedger';
import { reportError } from '@/lib/alerts';
import { Button, Card, CheckRow, Field, Icon } from '@/components/ui';
import { palette } from '@/lib/palette';
import { setEventParticipants } from '@/lib/repository';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import type { NewEventMember } from '@/types';
import { ME_LABEL } from '@/utils/split';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ParticipantsRoute = RouteProp<RootStackParamList, 'EventParticipants'>;

/** اختيار من يشارك في المناسبة (بمن فيهم المستخدم نفسه). */
export function EventParticipantsScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<ParticipantsRoute>();
  const { contacts } = useLedger();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [includeMe, setIncludeMe] = useState(true);
  /** أعضاء بأسماء حرة، خارج دفتر جهات الاتصال. */
  const [guests, setGuests] = useState<string[]>([]);
  const [guestDraft, setGuestDraft] = useState('');
  const {
    data,
    participantCount: savedCount,
    loading,
    error: loadError,
    refresh,
  } = useEventLedger(params.eventId);
  /** الاختيار يُملأ من المحفوظ مرة واحدة؛ إعادة الجلب لا تمسح تعديلات المستخدم. */
  const [seeded, setSeeded] = useState(false);
  const [saving, setSaving] = useState(false);

  const sortedContacts = useMemo(
    () =>
      [...contacts]
        .filter((contact) => !contact.is_archived)
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar')),
    [contacts],
  );

  // نبدأ من المشاركين المحفوظين حتى يكون الحفظ تعديلاً لا استبدالاً أعمى.
  useEffect(() => {
    if (seeded || !data) return;
    setSelected(
      new Set(
        data.participants
          .map((row) => row.contact_id)
          .filter((id): id is string => id !== null),
      ),
    );
    setIncludeMe(
      data.participants.length === 0 ||
        data.participants.some((row) => !row.contact_id && !row.display_name),
    );
    setGuests(
      data.participants
        // الأعضاء الحقيقيون يُدارون من شاشة الأعضاء، لا كأسماء حرة هنا.
        .filter((row) => !row.member_user_id)
        .map((row) => row.display_name)
        .filter((name): name is string => Boolean(name)),
    );
    setSeeded(true);
  }, [data, seeded]);

  // الأعضاء المنضمّون بدعوة لا يظهرون في القوائم هنا، لكن الحفظ يُبقيهم.
  const memberCount = (data?.participants ?? []).filter(
    (row) => row.member_user_id && row.display_name && !row.contact_id,
  ).length;
  const selectedCount =
    selected.size + guests.length + (includeMe ? 1 : 0) + memberCount;

  // مقارنة الأشخاص لا العدد: استبدال شخص بآخر تغيير غير محفوظ أيضاً.
  const hasUnsavedChanges = useMemo(() => {
    if (!data) return false;
    const saved = new Set(
      data.participants
        .filter((row) => row.contact_id || !row.member_user_id || !row.display_name)
        .map((row) =>
          row.contact_id
            ? `contact:${row.contact_id}`
            : row.display_name
              ? `guest:${row.display_name}`
              : 'self',
        ),
    );
    const current = [
      ...(includeMe ? ['self'] : []),
      ...[...selected].map((id) => `contact:${id}`),
      ...guests.map((name) => `guest:${name}`),
    ];
    return (
      current.length !== saved.size || current.some((key) => !saved.has(key))
    );
  }, [data, includeMe, selected, guests]);

  function addGuest() {
    const name = guestDraft.trim();
    // الأسماء الحرة فريدة داخل المناسبة، فنمنع التكرار قبل الحفظ.
    if (!name || guests.includes(name)) {
      setGuestDraft('');
      return;
    }
    setGuests((current) => [...current, name]);
    setGuestDraft('');
  }

  function toggle(contactId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(contactId)) next.delete(contactId);
      else next.add(contactId);
      return next;
    });
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      const members: NewEventMember[] = [
        ...(includeMe ? [{ kind: 'self' as const }] : []),
        ...[...selected].map((contactId) => ({
          kind: 'contact' as const,
          contactId,
        })),
        ...guests.map((displayName) => ({
          kind: 'guest' as const,
          displayName,
        })),
      ];
      await setEventParticipants(params.eventId, members);
      navigation.goBack();
    } catch (error) {
      reportError('تعذّر الحفظ', error);
      // قد ينجح الحذف وتفشل الإضافة: نعيد قراءة المحفوظ حتى لا يبقى العدّاد قديماً.
      void refresh();
    } finally {
      setSaving(false);
    }
  }

  if (!seeded && (loading || data)) {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-paper">
      <ScrollView className="flex-1" contentContainerClassName="p-4 pb-40">
        <Text className="mb-2 text-right text-sm font-sans-semibold text-ink">
          من يشارك في هذه المناسبة؟
        </Text>

        {loadError ? (
          <Card variant="recess" animate={false} className="mb-3">
            <Text className="text-right text-xs text-debit">
              تعذّر تحميل المشاركين الحاليين: {loadError}
            </Text>
          </Card>
        ) : null}

        <Card padded={false} animate={false} className="p-2">
          <CheckRow
            label={ME_LABEL}
            checked={includeMe}
            onToggle={() => setIncludeMe((current) => !current)}
          />

          {sortedContacts.length === 0 ? (
            <Text className="p-3 text-right text-xs text-ink-soft">
              لا توجد جهات اتصال نشطة.
            </Text>
          ) : (
            sortedContacts.map((contact) => (
              <CheckRow
                key={contact.id}
                label={contact.full_name}
                checked={selected.has(contact.id)}
                onToggle={() => toggle(contact.id)}
              />
            ))
          )}
        </Card>

        <Text className="mb-2 mt-6 text-right text-sm font-sans-semibold text-ink">
          أعضاء من خارج جهات الاتصال
        </Text>
        <Text className="mb-2 text-right text-caption text-ink-soft">
          لرحلة أو مناسبة عابرة: أضف اسماً دون إنشاء جهة اتصال. أرصدة هؤلاء
          تبقى داخل هذه المناسبة ولا تدخل دفتر النقوط.
        </Text>

        <View className="gap-2 flex-row items-start">
          <Field
            className="flex-1"
            value={guestDraft}
            onChangeText={setGuestDraft}
            onSubmitEditing={addGuest}
            returnKeyType="done"
            placeholder="اسم العضو"
          />
          <Pressable
            onPress={addGuest}
            disabled={guestDraft.trim().length === 0}
            accessibilityRole="button"
            accessibilityLabel="إضافة عضو"
            className={`h-[52px] w-[52px] items-center justify-center rounded-full ${
              guestDraft.trim().length === 0
                ? 'bg-recess'
                : 'border border-cover-deep/70 bg-cover'
            }`}>
            <Icon
              as={UserPlus}
              size={20}
              tone={guestDraft.trim().length === 0 ? 'ink-faint' : 'cover-fg'}
            />
          </Pressable>
        </View>

        {guests.length > 0 ? (
          <Card padded={false} animate={false} className="p-2 mt-2">
            {guests.map((name) => (
              <View
                key={name}
                className="mb-1 flex-row items-center justify-between rounded-none px-3 py-2">
                <Text className="text-right text-sm text-ink">{name}</Text>
                <Pressable
                  onPress={() =>
                    setGuests((current) => current.filter((g) => g !== name))
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`إزالة ${name}`}
                  hitSlop={8}>
                  <Icon as={X} size={16} tone="ink-soft" />
                </Pressable>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>

      <View className="absolute inset-x-0 bottom-0 border-t border-rule-strong bg-card p-4 pb-6">
        <Text className="text-right text-caption text-ink-soft">
          محدَّد: {selectedCount} · محفوظ: {savedCount}
        </Text>
        {hasUnsavedChanges ? (
          <Text className="text-right text-caption text-warn">
            التغييرات لم تُحفظ
          </Text>
        ) : null}
        <Button
          title="حفظ المشاركين"
          onPress={() => void handleSave()}
          loading={saving}
          size="lg"
          className="mt-2"
        />
      </View>
    </View>
  );
}
