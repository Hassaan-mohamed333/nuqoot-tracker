import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, Card, Field } from '@/components/ui';
import { InviteError, joinEvent, sharingAvailable } from '@/lib/sharedEvents';
import { logStepFailure, userMessage } from '@/lib/supabaseError';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import { formatInviteCode, parseInviteCode } from '@/utils/eventInvite';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type JoinRoute = RouteProp<RootStackParamList, 'JoinEvent'>;

/** الكود لاتيني: يُكتب من اليسار لليمين. `dir` يفهمه الويب وليس ضمن أنواع TextInput. */
const LTR_INPUT = { dir: 'ltr' };

/** الانضمام إلى مناسبة بكود أو رابط دعوة. */
export function JoinEventScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<JoinRoute>();
  const { refresh } = useLedger();

  // الكود يصل مملوءاً من الرابط؛ ويُكتب يدوياً إن لم يعمل الرابط.
  const [input, setInput] = useState(
    params?.code ? formatInviteCode(params.code) : '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = sharingAvailable();
  const valid = parseInviteCode(input) !== null;

  async function handleJoin() {
    if (busy || !valid) return;
    setBusy(true);
    setError(null);
    try {
      const eventId = await joinEvent(input);
      // المناسبة صارت ظاهرة لي: نحدّث القائمة ثم نفتح دفترها.
      await refresh();
      navigation.replace('EventLedger', { eventId });
    } catch (joinError) {
      if (!(joinError instanceof InviteError)) {
        logStepFailure('الانضمام إلى مناسبة', joinError);
      }
      setError(
        joinError instanceof InviteError ? joinError.message : userMessage(joinError),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-paper"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow justify-center gap-4 p-6"
        keyboardShouldPersistTaps="handled">
        <Text className="text-center font-display text-title text-ink">
          الانضمام إلى مناسبة
        </Text>

        {!available ? (
          <Card animate={false}>
            <Text className="text-right text-xs text-ink-soft">
              المشاركة تحتاج حساباً متصلاً. سجّل الدخول بحسابك ثم أعد المحاولة.
            </Text>
          </Card>
        ) : null}

        <Text className="text-right text-caption text-ink-faint">
          الصق رابط الدعوة أو اكتب الكود الذي وصلك من صاحب المناسبة.
        </Text>

        <Field
          {...LTR_INPUT}
          label="كود الدعوة أو رابطها"
          value={input}
          onChangeText={(text) => {
            setInput(text);
            setError(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="XXXX-XXXX-XXXX"
          returnKeyType="done"
          onSubmitEditing={() => void handleJoin()}
          error={error}
          inputClassName="font-mono tabular-nums text-ink"
        />
      </ScrollView>

      <View className="border-t border-rule-strong bg-paper p-4">
        <Button
          title="انضمام"
          onPress={() => void handleJoin()}
          loading={busy}
          disabled={!valid || !available}
          disabledReason={
            !available
              ? 'المشاركة تحتاج حساباً متصلاً لإكمال الانضمام'
              : 'اكتب كود دعوة صحيحاً لإكمال الانضمام'
          }
          size="lg"
        />
      </View>
    </KeyboardAvoidingView>
  );
}
