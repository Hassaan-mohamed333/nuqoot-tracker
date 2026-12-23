import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ban, Flag, MoreHorizontal, UserMinus, UserPlus, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useEventLedger } from '@/hooks/useEventLedger';
import { confirmAction, notify, reportError } from '@/lib/alerts';
import { Avatar, Button, Card, CheckRow, Field, Icon, Paper, Sheet } from '@/components/ui';
import { palette } from '@/lib/palette';
import { REPORT_LABEL } from '@/lib/policy';
import { setEventParticipants } from '@/lib/repository';
import {
  blockUser,
  fetchEventMembers,
  fetchMyEventRole,
  openReport,
  removeMember,
  sharingAvailable,
} from '@/lib/sharedEvents';
import { logStepFailure } from '@/lib/supabaseError';
import { isServerRowId } from '@/lib/validation';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { EventMember, EventRole, NewEventMember } from '@/types';
import { ROLE_LABELS, canManageEvent } from '@/utils/eventInvite';
import { ME_LABEL } from '@/utils/split';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ParticipantsRoute = RouteProp<RootStackParamList, 'EventParticipants'>;

/** اختيار من يشارك في المناسبة (بمن فيهم المستخدم نفسه). */
export function EventParticipantsScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<ParticipantsRoute>();
  const { contacts, getEventById } = useLedger();
  const { userId } = useAuth();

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

  // الأعضاء الحقيقيون (بدعوة): إزالة وحجب وإبلاغ. للمناسبة المشتركة وحدها.
  const shared = sharingAvailable() && isServerRowId(params.eventId);
  const eventTitle =
    data?.event?.title ?? getEventById(params.eventId)?.title ?? '';
  const [role, setRole] = useState<EventRole | null>(null);
  const [members, setMembers] = useState<EventMember[]>([]);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  /** العضو الذي تُفتح له ورقة الإجراءات «⋯». */
  const [actionMember, setActionMember] = useState<EventMember | null>(null);
  const isOwner = canManageEvent(role);

  const loadMembers = useCallback(async () => {
    if (!shared) return;
    try {
      const [myRole, rows] = await Promise.all([
        fetchMyEventRole(params.eventId),
        fetchEventMembers(params.eventId),
      ]);
      setRole(myRole);
      setMembers(rows);
    } catch (error) {
      logStepFailure('تحميل أعضاء المناسبة', error);
    }
  }, [shared, params.eventId]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  function memberName(member: EventMember): string {
    return member.full_name?.trim() || 'عضو';
  }

  async function handleRemoveMember(member: EventMember) {
    if (busyUser) return;
    const approved = await confirmAction({
      title: 'إزالة عضو',
      message: `سيفقد ${memberName(member)} الوصول إلى المناسبة ومصاريفها.`,
      confirmLabel: 'إزالة',
      destructive: true,
    });
    if (!approved) return;
    setBusyUser(member.user_id);
    try {
      await removeMember(params.eventId, member.user_id);
      await loadMembers();
      void refresh();
    } catch (error) {
      reportError('تعذّرت الإزالة', error);
    } finally {
      setBusyUser(null);
    }
  }

  async function handleBlockMember(member: EventMember) {
    if (busyUser) return;
    const approved = await confirmAction({
      title: 'حجب عضو',
      message: `لن يستطيع ${memberName(member)} الانضمام إلى أي مناسبة مشتركة جديدة لك. ولإخراجه من هذه المناسبة استعمل «إزالة».`,
      confirmLabel: 'حجب',
      destructive: true,
    });
    if (!approved) return;
    setBusyUser(member.user_id);
    try {
      await blockUser(member.user_id);
      notify('تم الحجب', `لن يرى ${memberName(member)} مناسباتك المشتركة الجديدة.`);
    } catch (error) {
      reportError('تعذّر الحجب', error);
    } finally {
      setBusyUser(null);
    }
  }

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
            className={`h-[52px] w-[52px] items-center justify-center rounded-full border ${
              guestDraft.trim().length === 0
                ? 'border-transparent bg-recess'
                : 'border-cover-deep bg-cover/20'
            }`}>
            <Icon
              as={UserPlus}
              size={20}
              tone={guestDraft.trim().length === 0 ? 'ink-faint' : 'ink'}
            />
          </Pressable>
        </View>

        {guests.length > 0 ? (
          <Paper ruled className="mt-2">
            {guests.map((name) => (
              <View
                key={name}
                className="min-h-[44px] flex-row items-center justify-between gap-3 px-3">
                <Text
                  numberOfLines={1}
                  className="min-w-0 flex-1 text-right text-sm text-ink">
                  {name}
                </Text>
                <Pressable
                  onPress={() =>
                    setGuests((current) => current.filter((g) => g !== name))
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`إزالة ${name}`}
                  className="h-[44px] w-[44px] items-center justify-center">
                  <Icon as={X} size={16} tone="ink-soft" />
                </Pressable>
              </View>
            ))}
          </Paper>
        ) : null}

        {shared && role !== null && members.length > 0 ? (
          <>
            <Text className="mb-2 mt-6 text-right text-sm font-sans-semibold text-ink">
              أعضاء المناسبة
            </Text>
            <Paper ruled>
              {members.map((member) => {
                const mine = member.user_id === userId;
                const name = memberName(member);
                return (
                  <View
                    key={member.user_id}
                    className="min-h-[56px] flex-row items-center gap-3 px-3 py-2">
                    <Avatar profileName={member.full_name} size={40} className="bg-recess" />
                    <View className="min-w-0 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-right text-sm text-ink">
                        {mine ? `${name} (أنت)` : name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-right text-caption text-ink-soft">
                        {ROLE_LABELS[member.role]}
                      </Text>
                    </View>
                    {busyUser === member.user_id ? (
                      <ActivityIndicator color={palette.ink} />
                    ) : mine ? null : (
                      <Pressable
                        onPress={() => setActionMember(member)}
                        accessibilityRole="button"
                        accessibilityLabel={`خيارات ${name}`}
                        className="h-[44px] w-[44px] items-center justify-center">
                        <Icon as={MoreHorizontal} size={20} tone="ink-soft" />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </Paper>
            <Pressable
              onPress={() =>
                void openReport({ eventId: params.eventId, eventTitle })
              }
              accessibilityRole="link"
              hitSlop={8}
              className="mt-4 self-center py-2">
              <Text className="text-center text-caption text-ink-soft underline">
                {REPORT_LABEL}
              </Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>

      <Sheet
        visible={actionMember !== null}
        onClose={() => setActionMember(null)}
        title={actionMember ? memberName(actionMember) : undefined}>
        {actionMember ? (
          <View className="gap-2">
            <Button
              title={REPORT_LABEL}
              variant="outline"
              size="sm"
              icon={<Icon as={Flag} size={20} tone="ink-soft" />}
              onPress={() => {
                const member = actionMember;
                setActionMember(null);
                void openReport({
                  eventId: params.eventId,
                  eventTitle,
                  memberName: memberName(member),
                });
              }}
            />
            <Button
              title="حجب"
              variant="outline"
              size="sm"
              icon={<Icon as={Ban} size={20} tone="ink-soft" />}
              onPress={() => {
                const member = actionMember;
                setActionMember(null);
                void handleBlockMember(member);
              }}
            />
            {isOwner && actionMember.role !== 'owner' ? (
              <Button
                title="إزالة"
                variant="outline"
                size="sm"
                icon={<Icon as={UserMinus} size={20} tone="debit" />}
                onPress={() => {
                  const member = actionMember;
                  setActionMember(null);
                  void handleRemoveMember(member);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </Sheet>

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
