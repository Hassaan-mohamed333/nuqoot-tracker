import { Check, CircleAlert, Send, Sparkles, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { ReportAiButton } from '@/components/Assistant/ReportAiButton';
import { PressableScale } from '@/components/motion';
import { Button, Card, Sheet } from '@/components/ui';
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
      <View className="flex-row-reverse items-center justify-between">
        <View className="gap-2 flex-row-reverse items-center">
          <Sparkles size={18} color={palette.ink} />
          <Text className="text-right font-display text-title text-ink">المساعد</Text>
        </View>
        <PressableScale
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="إغلاق المساعد"
          activeScale={0.9}
          className="h-9 w-9 items-center justify-center rounded-full border border-rule-strong bg-card">
          <X size={18} color={palette.inkSoft} />
        </PressableScale>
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
              <View className="gap-2 mt-3 flex-row-reverse">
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
            <View className="gap-2 mt-3 flex-row-reverse items-center">
              <ActivityIndicator color={palette.ink} />
              <Text className="text-right text-caption text-ink-soft">
                جارٍ التفكير…
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <View className="gap-1 mt-3 flex-row-reverse items-center rounded-[8px] border border-rule-strong bg-card px-4">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="اكتب طلبك…"
            placeholderTextColor={palette.inkFaint}
            editable={!loading}
            returnKeyType="send"
            onSubmitEditing={() => void handleSend()}
            accessibilityLabel="رسالة إلى المساعد"
            className="flex-1 py-3 text-right text-body text-ink"
          />
          <PressableScale
            onPress={() => void handleSend()}
            disabled={loading || draft.trim().length === 0}
            accessibilityRole="button"
            accessibilityLabel="إرسال"
            accessibilityState={{ disabled: loading || draft.trim().length === 0 }}
            activeScale={0.9}
            className={`h-9 w-9 items-center justify-center rounded-full bg-cover ${
              loading || draft.trim().length === 0 ? 'opacity-40' : ''
            }`}>
            <Send size={16} color={palette.onCover} />
          </PressableScale>
        </View>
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
      className={`mt-2 max-w-[85%] rounded-[8px] px-3 py-2 ${
        isUser ? 'self-end bg-cover' : 'self-start bg-recess'
      }`}>
      <Text
        className={`text-right text-body ${
          isUser ? 'text-cover-fg' : 'text-ink'
        }`}>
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
      <View className="gap-2 flex-row-reverse items-center p-3">
        {message.status === 'running' ? (
          <ActivityIndicator size="small" color={palette.ink} />
        ) : failed || cancelled ? (
          <CircleAlert size={16} color={failed ? palette.debit : palette.inkSoft} />
        ) : (
          <Check size={16} color={palette.credit} />
        )}
        <Text className="flex-1 text-right text-caption text-ink">
          {message.text}
        </Text>
      </View>
    </Card>
  );
}
