import type { RouteProp } from '@react-navigation/native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { UserMinus } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';

import {
  Avatar,
  Button,
  Card,
  Icon,
  IconButton,
  Paper,
  SegmentedControl,
} from '@/components/ui';
import { confirmAction, notify, reportError } from '@/lib/alerts';
import { inviteBaseUrl } from '@/lib/appLinks';
import { palette } from '@/lib/palette';
import {
  createInvite,
  fetchEventMembers,
  fetchMyEventRole,
  removeMember,
  revokeInvites,
  setMemberRole,
  sharingAvailable,
} from '@/lib/sharedEvents';
import { composeInviteMessage, deliverText } from '@/lib/shareEvent';
import { logStepFailure, userMessage } from '@/lib/supabaseError';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthProvider';
import { useLedger } from '@/store/LedgerProvider';
import type { EventMember, EventRole } from '@/types';
import {
  ROLE_HINTS,
  ROLE_LABELS,
  buildInviteLink,
  canManageEvent,
  formatInviteCode,
} from '@/utils/eventInvite';

type MembersRoute = RouteProp<RootStackParamList, 'EventMembers'>;

const INVITE_ROLES = [
  { value: 'editor', label: 'محرّر' },
  { value: 'viewer', label: 'مشاهد' },
] as const;

/** أعضاء المناسبة المشتركة: الدعوة وتغيير الأدوار والإزالة. */
export function EventMembersScreen() {
  const { params } = useRoute<MembersRoute>();
  const { getEventById } = useLedger();
  const { userId } = useAuth();
  const event = getEventById(params.eventId);

  const [role, setRole] = useState<EventRole | null>(null);
  const [members, setMembers] = useState<EventMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  /** الكود الخام لا يُسترجع من الخادم: نعرضه هنا حتى تُغلق الشاشة. */
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  const available = sharingAvailable();
  const isOwner = canManageEvent(role);

  const load = useCallback(async () => {
    if (!available) {
      setLoading(false);
      return;
    }
    try {
      const [myRole, rows] = await Promise.all([
        fetchMyEventRole(params.eventId),
        fetchEventMembers(params.eventId),
      ]);
      setRole(myRole);
      setMembers(rows);
      setLoadError(null);
    } catch (error) {
      logStepFailure('تحميل أعضاء المناسبة', error);
      setLoadError(userMessage(error));
    } finally {
      setLoading(false);
    }
  }, [available, params.eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const link = inviteCode ? buildInviteLink(inviteCode, inviteBaseUrl()) : null;

  async function handleCreateInvite() {
    if (inviting) return;
    setInviting(true);
    try {
      setInviteCode(await createInvite(params.eventId, inviteRole));
    } catch (error) {
      reportError('تعذّر إنشاء الدعوة', error);
    } finally {
      setInviting(false);
    }
  }

  async function handleShare() {
    if (!inviteCode || !event) return;
    const { message } = composeInviteMessage(event, inviteCode);
    const delivery = await deliverText(message);
    if (delivery === 'copied') notify('تم النسخ', 'الصق الدعوة في واتساب أو أي محادثة.');
    else if (delivery === 'shown') notify('الدعوة', message);
  }
  async function handleCopyCode() {
    if (!inviteCode) return;
    const delivery = await deliverText(formatInviteCode(inviteCode));
    if (delivery === 'copied') notify('تم النسخ', 'نُسخ الكود.');
    else if (delivery === 'shown') notify('الكود', formatInviteCode(inviteCode));
  }

  async function handleRevoke() {
    const approved = await confirmAction({
      title: 'إلغاء الدعوات',
      message: 'ستتوقف كل روابط الدعوة الجارية عن العمل. الأعضاء الحاليون يبقون.',
      confirmLabel: 'إلغاء الدعوات',
      destructive: true,
    });
    if (!approved) return;
    try {
      await revokeInvites(params.eventId);
      setInviteCode(null);
      notify('تم', 'أُلغيت كل الدعوات.');
    } catch (error) {
      reportError('تعذّر إلغاء الدعوات', error);
    }
  }

  async function handleRole(member: EventMember, next: 'editor' | 'viewer') {
    if (busyUser || member.role === next) return;
    setBusyUser(member.user_id);
    try {
      await setMemberRole(params.eventId, member.user_id, next);
      await load();
    } catch (error) {
      reportError('تعذّر تغيير الدور', error);
    } finally {
      setBusyUser(null);
    }
  }

  async function handleRemove(member: EventMember, leaving: boolean) {
    const approved = await confirmAction({
      title: leaving ? 'مغادرة المناسبة' : 'إزالة عضو',
      message: leaving
        ? 'لن ترى هذه المناسبة بعد الآن. ما أضفته من مصروفات يبقى فيها.'
        : `سيفقد ${member.full_name ?? 'هذا العضو'} الوصول إلى المناسبة.`,
      confirmLabel: leaving ? 'مغادرة' : 'إزالة',
      destructive: true,
    });
    if (!approved) return;
    setBusyUser(member.user_id);
    try {
      await removeMember(params.eventId, member.user_id);
      if (leaving) {
        notify('تمت المغادرة', 'لم تعد عضواً في هذه المناسبة.');
      }
      await load();
    } catch (error) {
      reportError(leaving ? 'تعذّرت المغادرة' : 'تعذّرت الإزالة', error);
    } finally {
      setBusyUser(null);
    }
  }

  if (!available) {
    return (
      <View className="flex-1 items-center justify-center bg-paper px-8">
        <Text className="text-center text-body text-ink-soft">
          مشاركة المناسبة تحتاج حساباً متصلاً. سجّل الدخول بحسابك أولاً.
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-paper"
      contentContainerClassName="p-4 pb-12"
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => void load()}
          tintColor={palette.ink}
        />
      }>
      {loadError ? (
        <Card variant="recess" animate={false} className="mb-3">
          <Text className="text-right text-xs text-debit">{loadError}</Text>
        </Card>
      ) : null}

      <Text className="mb-2 text-right text-sm font-sans-semibold text-ink">
        الأعضاء ({members.length})
      </Text>
      <Paper ruled>
        {members.map((member) => {
          const mine = member.user_id === userId;
          const name = member.full_name?.trim() || 'عضو';
          return (
            <View key={member.user_id} className="px-4 py-3">
              <View className="flex-row items-center gap-3">
                <Avatar profileName={name} size={40} />
                <View className="min-w-0 flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-right text-sm font-sans-semibold text-ink">
                    {mine ? `${name} (أنت)` : name}
                  </Text>
                  <Text
                    className="text-right text-caption text-ink-soft"
                    style={{ lineHeight: 20 }}>
                    {ROLE_LABELS[member.role]} · {ROLE_HINTS[member.role]}
                  </Text>
                </View>

                {busyUser === member.user_id ? (
                  <ActivityIndicator color={palette.ink} />
                ) : isOwner && member.role !== 'owner' ? (
                  <IconButton
                    onPress={() => void handleRemove(member, false)}
                    accessibilityLabel={`إزالة ${name}`}>
                    <Icon as={UserMinus} size={20} tone="debit" />
                  </IconButton>
                ) : null}
              </View>

              {isOwner && member.role !== 'owner' ? (
                <SegmentedControl
                  className="mt-2"
                  options={INVITE_ROLES}
                  value={member.role === 'viewer' ? 'viewer' : 'editor'}
                  onChange={(next) => void handleRole(member, next)}
                />
              ) : null}
            </View>
          );
        })}
      </Paper>

      {!isOwner && role ? (
        <Button
          className="mt-4"
          title="مغادرة المناسبة"
          variant="outline"
          onPress={() => {
            const me = members.find((row) => row.user_id === userId);
            if (me) void handleRemove(me, true);
          }}
        />
      ) : null}

      {isOwner ? (
        <>
          <Text className="mb-2 mt-6 text-right text-sm font-sans-semibold text-ink">
            دعوة أعضاء
          </Text>
          <Text className="mb-3 text-right text-caption text-ink-soft">
            أنشئ رابطاً وأرسله على واتساب. صالح 72 ساعة ولخمسة أشخاص كحدّ أقصى. من
            ينضمّ يظهر في قسمة المناسبة باسمه تلقائياً.
          </Text>

          <SegmentedControl
            options={INVITE_ROLES}
            value={inviteRole}
            onChange={setInviteRole}
          />
          <Text className="mb-3 mt-2 text-right text-caption text-ink-soft">
            {ROLE_HINTS[inviteRole]}
          </Text>

          <Button
            title={inviteCode ? 'دعوة جديدة' : 'إنشاء رابط دعوة'}
            onPress={() => void handleCreateInvite()}
            loading={inviting}
          />

          {inviteCode && link ? (
            <Card variant="recess" animate={false} className="mt-4">
              <Text
                className="text-center text-caption text-ink-soft"
                style={{ lineHeight: 20 }}>
                كود الدعوة
              </Text>
              <Text
                selectable
                className="mt-1 text-center font-mono text-title tracking-widest text-ink"
                style={{
                  writingDirection: 'ltr',
                  fontVariant: ['tabular-nums'],
                  lineHeight: 32,
                }}>
                {formatInviteCode(inviteCode)}
              </Text>
              <Text
                selectable
                className="mt-2 text-center font-mono-regular text-caption text-ink-soft"
                style={{
                  writingDirection: 'ltr',
                  fontVariant: ['tabular-nums'],
                  lineHeight: 20,
                }}>
                {link}
              </Text>

              <View className="mt-3 flex-row justify-center gap-2">
                <Button
                  title="مشاركة"
                  size="sm"
                  variant="outline"
                  onPress={() => void handleShare()}
                />
                <Button
                  title="نسخ الكود"
                  size="sm"
                  variant="outline"
                  onPress={() => void handleCopyCode()}
                />
              </View>
              <Text
                className="mt-3 text-center text-caption text-ink-faint"
                style={{ lineHeight: 20 }}>
                لا يُعرض الكود مرة أخرى بعد إغلاق هذه الشاشة.
              </Text>
            </Card>
          ) : null}

          <Button
            className="mt-4"
            title="إلغاء كل الدعوات"
            variant="outline"
            onPress={() => void handleRevoke()}
          />
        </>
      ) : null}
    </ScrollView>
  );
}
