import { Check, CircleAlert, Send, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { ReportAiButton } from '@/components/Assistant/ReportAiButton';
import { PressableScale } from '@/components/motion';
import { Button, Card, Field, Icon, IconButton, Sheet } from '@/components/ui';
import type { AppAssistant, AssistantMessage } from '@/hooks/useAppAssistant';
import { palette } from '@/lib/palette';

interface AssistantModalProps {
  visible: boolean;
  onClose: () => void;
  assistant: AppAssistant;
}

/**
 * نافذة محادثة المساعد.
 *
 * مبنية على `Sheet` لا على طبقة جديدة: الورقة السفلية موجودة في نظام
 * التصميم بحركتها وحدودها وظلّها، وبناء غلافٍ ثانٍ كان سيعني نافذتين
 * تتباعدان مع أول تعديل على الهوية.
 */
export function AssistantModal({
  visible,
  onClose,
  assistant,
}: AssistantModalProps) {
  const { messages, loading, pending, send, confirmPending, cancelPending } =
    assistant;
  const { ensureConsent, gate } = useAiConsent();
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  // كل رسالة جديدة تنزل بالقائمة إلى آخرها، وإلا بقي الردّ خارج الشاشة.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      80,
    );
    return () => clearTimeout(timer);
  }, [messages.length, pending, visible]);

  const sendDisabled = loading || draft.trim().length === 0;

  async function handleSend() {
    const text = draft;
    if (!text.trim() || loading) return;
    // الرفض: النصّ لا يُرسَل ويبقى في الحقل، والتطبيق يكمل يدوياً.
    if (!(await ensureConsent())) return;
    setDraft('');
    await send(text);
  }

  return (
    <Sheet visible={visible} onClose={onClose} dismissable={!loading}>
      <View className="flex-row items-center justify-between">
        <Text className="text-right font-display text-title text-ink">المساعد</Text>
        <IconButton onPress={onClose} accessibilityLabel="إغلاق المساعد">
          <Icon as={X} size={20} tone="ink-soft" />
        </IconButton>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          className="mt-3 max-h-96"
          contentContainerClassName="pb-2"
          keyboardShouldPersistTaps="handled">
          {messages.map((message) => (
            <React.Fragment key={message.id}>
              <MessageRow message={message} />
              {/* بعد كل ردّ، لا بعد كلام المستخدم ولا الترحيب الثابت ولا
                  فعلٍ ما زال يُنفَّذ. */}
              {message.role !== 'user' &&
              message.id !== 'greeting' &&
              message.status !== 'running' ? (
                <ReportAiButton surface="assistant" text={message.text} />
              ) : null}
            </React.Fragment>
          ))}

          {pending ? (
            <Card variant="recess" animate={false} className="mt-3">
              <Text className="text-right text-caption text-ink-soft">
                يحتاج موافقتك قبل التنفيذ
              </Text>
              <Text className="mt-1 text-right text-body font-sans-semibold text-ink">
                {pending.description}
              </Text>
              <View className="gap-2 mt-3 flex-row">
                <Button
                  title="تأكيد"
                  size="sm"
                  block={false}
                  onPress={() => void confirmPending()}
                />
                <Button
                  title="إلغاء"
                  variant="ghost"
                  size="sm"
                  block={false}
                  onPress={cancelPending}
                />
              </View>
            </Card>
          ) : null}

          {loading ? (
            <View className="gap-2 mt-3 flex-row items-center">
              <ActivityIndicator color={palette.ink} />
              <Text className="text-right text-caption text-ink-soft">
                جارٍ التفكير…
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <Field
          className="mt-3"
          value={draft}
          onChangeText={setDraft}
          placeholder="اكتب طلبك…"
          editable={!loading}
          returnKeyType="send"
          onSubmitEditing={() => void handleSend()}
          accessibilityLabel="رسالة إلى المساعد"
          trailing={
            <PressableScale
              onPress={sendDisabled ? undefined : () => void handleSend()}
              disabled={sendDisabled}
              accessibilityRole="button"
              accessibilityLabel="إرسال"
              accessibilityState={{ disabled: sendDisabled }}
              activeScale={0.9}
              className={`h-[44px] w-[44px] items-center justify-center rounded-full border border-cover-deep bg-cover/40 ${
                sendDisabled ? 'opacity-40' : ''
              }`}>
              <Icon as={Send} size={20} tone="cover-fg" />
            </PressableScale>
          }
        />
      </KeyboardAvoidingView>
      {gate}
    </Sheet>
  );
}

/** فقاعة رسالة أو بطاقة إجراء، حسب الدور. */
function MessageRow({ message }: { message: AssistantMessage }) {
  if (message.role === 'action') return <ActionCard message={message} />;

  const isUser = message.role === 'user';
  return (
    <View
      // في التخطيط العربي تُعرض رسائل المستخدم على اليسار والواردة على
      // اليمين حيث تبدأ القراءة — عكس الإنجليزية. `self-end` في حاوية
      // RTL هو اليسار، فالاتجاه يتبع اللغة تلقائياً بلا شرط منفصل.
      className={`mt-2 max-w-[85%] rounded-sheet border border-rule-strong px-3 py-2 ${
        isUser
          ? 'self-end bg-recess'
          : 'self-start bg-card'
      }`}>
      <Text className="text-right text-body text-ink">
        {message.text}
      </Text>
    </View>
  );
}

/** بطاقة تنفيذ: نغمتها تتبع الحالة، لا لوناً ثابتاً. */
function ActionCard({ message }: { message: AssistantMessage }) {
  const failed = message.status === 'failed';
  const cancelled = message.status === 'cancelled';

  return (
    <Card
      variant="recess"
      animate={false}
      padded={false}
      className="mt-2">
      <View className="gap-2 flex-row items-center p-3">
        {message.status === 'running' ? (
          <ActivityIndicator size="small" color={palette.ink} />
        ) : failed || cancelled ? (
          <Icon as={CircleAlert} size={16} tone={failed ? 'debit' : 'ink-soft'} />
        ) : (
          <Icon as={Check} size={16} tone="credit" />
        )}
        <Text className="flex-1 text-right text-caption text-ink">
          {message.text}
        </Text>
      </View>
    </Card>
  );
}
