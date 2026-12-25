import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Mic, Square } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { notify, reportError } from '@/lib/alerts';
import { smartParse } from '@/lib/ai';
import { readLocalFile } from '@/lib/files';
import { Amount, Button, Card, Field, Icon, Paper, Screen } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import {
  isUsableParse,
  parseTransactionText,
  type ParsedTransaction,
} from '@/utils/parseTransactionText';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const EXAMPLES = [
  'دفعت 750 جنيه لأحمد نقوط الفرح',
  'استلمت 1200 من سارة',
];

/**
 * إدخال ذكي: يكتب المستخدم أو يتكلم، ونحوّل الجملة إلى حقول حركة مقترحة
 * تُراجَع في نموذج الإضافة قبل الحفظ. لا يُحفظ شيء من هنا مباشرة.
 */
export function SmartInputScreen() {
  const navigation = useNavigation<Navigation>();
  const { contacts } = useLedger();
  const { ensureConsent, gate } = useAiConsent();

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<ParsedTransaction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const activeContacts = useMemo(
    () => contacts.filter((contact) => !contact.is_archived),
    [contacts],
  );
  const knownNames = useMemo(
    () => activeContacts.map((contact) => contact.full_name),
    [activeContacts],
  );

  /** يطابق الاسم المستخرَج بجهة اتصال قائمة (تطابق تام ثم جزئي). */
  const matchedContact = useMemo(() => {
    const name = result?.contactName?.trim().toLowerCase();
    if (!name) return null;
    return (
      activeContacts.find(
        (contact) => contact.full_name.toLowerCase() === name,
      ) ??
      activeContacts.find(
        (contact) =>
          contact.full_name.toLowerCase().includes(name) ||
          name.includes(contact.full_name.toLowerCase()),
      ) ??
      null
    );
  }, [result, activeContacts]);

  async function runParse(input: {
    text?: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) {
    setBusy(true);
    setNotice(null);

    // لا يغادر الجهازَ نصٌّ ولا تسجيلٌ قبل موافقة صريحة. الرفض لا يعطّل
    // الشاشة: النص يُحلَّل على الجهاز وحده، والتسجيل يُستبدل بالكتابة.
    if (!(await ensureConsent())) {
      if (input.text) {
        const local = parseTransactionText(input.text, knownNames);
        setResult(local);
        setNotice(
          isUsableParse(local)
            ? 'حُلِّل النص على جهازك فقط، ولم يُرسَل شيء. راجع النتيجة.'
            : 'لم يُرسَل شيء. لم نتعرّف على مبلغ أو اسم على جهازك؛ أكمل الحركة يدوياً.',
        );
      } else {
        setNotice('لن يُرسَل التسجيل. اكتب ما حدث وسيُحلَّل على جهازك.');
      }
      setBusy(false);
      return;
    }

    // النص يُحلَّل محلياً فوراً ويُعرض، ثم تحلّ نتيجة النموذج محلّه حين
    // تصل. الصوت لا تحليل محلياً له، فينتظر النموذج كما كان.
    const instant = input.text ? parseTransactionText(input.text, knownNames) : null;
    if (instant && isUsableParse(instant)) {
      setResult(instant);
      setNotice('نتيجة أولية من جهازك — جارٍ التأكّد بالذكاء الاصطناعي…');
    }
    try {
      const outcome = await smartParse(input, knownNames);
      setResult(outcome.parsed);
      setNotice(null);

      if (!isUsableParse(outcome.parsed)) {
        setNotice('لم نتعرّف على مبلغ أو اسم. جرّب صياغة أوضح.');
      } else if (!outcome.usedAi && outcome.fallbackReason) {
        setNotice(outcome.fallbackReason);
      }
    } catch (error) {
      reportError('تعذّر التحليل', error);
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    try {
      // قبل التسجيل لا بعده: رفضٌ بعد تسجيلٍ يهدر جهد المستخدم.
      if (!(await ensureConsent())) {
        setNotice('لن يُرسَل التسجيل. اكتب ما حدث وسيُحلَّل على جهازك.');
        return;
      }
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        notify('إذن مطلوب', 'فعّل إذن الميكروفون لاستخدام الإدخال الصوتي.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (error) {
      reportError('تعذّر التسجيل', error);
    }
  }

  async function stopRecordingAndParse() {
    setRecording(false);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('لم يُحفظ التسجيل.');

      // Gemini يقبل الصوت مباشرةً، فنرسله base64 بدل تفريغه على الجهاز.
      const { encode } = await import('base64-arraybuffer');
      const audioBase64 = encode((await readLocalFile(uri)).bytes);

      await runParse({
        audioBase64,
        audioMimeType: Platform.OS === 'ios' ? 'audio/mp4' : 'audio/m4a',
      });
    } catch (error) {
      reportError('تعذّر التسجيل', error);
    }
  }

  function applyToForm() {
    if (!result) return;
    navigation.navigate('AddTransaction', {
      contactId: matchedContact?.id,
      prefill: {
        amount: result.amount ?? undefined,
        direction: result.direction ?? undefined,
        note: result.note ?? undefined,
      },
    });
  }

  const analyzeProps = {
    title: 'تحليل',
    onPress: () => void runParse({ text }),
    disabled: busy || recording || text.trim().length === 0,
    loading: busy,
    disabledReason: recording
      ? 'أوقف التسجيل أولاً'
      : 'اكتب ما حدث أو سجّله لإكمال التحليل',
  };

  return (
    <Screen
      footer={
        result ? (
          <Button
            title="مراجعة في النموذج"
            onPress={applyToForm}
            disabled={busy}
            disabledReason="جارٍ التأكّد من النتيجة"
            size="lg"
          />
        ) : (
          <Button {...analyzeProps} size="lg" />
        )
      }>
      <Text className="mb-4 text-right text-caption text-ink-faint">
        لا يُسجَّل شيء هنا: تُملأ حركة تراجعها قبل الحفظ.
      </Text>
      <Field
        label="اكتب أو تكلّم"
        value={text}
        onChangeText={setText}
        multiline
        placeholder="اكتب ما حدث بلغتك…"
        inputClassName="min-h-24 text-ink"
      />

      {/* أمثلة بنقرة واحدة: تملأ الحقل فتُظهر ما يفهمه التحليل. */}
      <View className="gap-2 mt-3 flex-row flex-wrap">
        {EXAMPLES.slice(0, 3).map((example) => (
          <Pressable
            key={example}
            onPress={() => setText(example)}
            accessibilityRole="button"
            className="min-h-[44px] justify-center rounded-[8px] border border-rule-strong bg-card px-3 py-2">
            <Text className="text-caption font-sans-semibold text-ink-soft">
              {example}
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="gap-3 mt-4 flex-row items-start justify-center">
        <Pressable
          onPress={() =>
            void (recording ? stopRecordingAndParse() : startRecording())
          }
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={recording ? 'إيقاف التسجيل' : 'تسجيل صوتي'}
          className={`h-14 w-14 items-center justify-center rounded-full ${
            recording ? 'bg-debit' : 'border border-rule-strong bg-card'
          }`}>
          {recording ? (
            <Icon as={Square} size={20} tone="card" />
          ) : (
            <Icon as={Mic} size={20} />
          )}
        </Pressable>

        {/* بعد ظهور النتيجة يصير «مراجعة» هو الرئيسي، ويبقى التحليل هنا. */}
        {result ? (
          <Button
            {...analyzeProps}
            variant="outline"
            size="lg"
            block={false}
            className="flex-1"
          />
        ) : null}
      </View>

      {recording ? (
        <Text className="mt-2 text-center text-xs text-debit">
          جارٍ التسجيل… اضغط المربع للإيقاف والتحليل.
        </Text>
      ) : null}

      {notice ? (
        <Card variant="recess" animate={false} className="mt-4">
          <Text className="text-right text-xs text-warn">{notice}</Text>
        </Card>
      ) : null}

      {result ? (
        <View className="mt-4 gap-2">
          <Text className="text-right text-label font-sans-semibold text-ink">
            ما فهمناه
          </Text>

          <Paper ruled>
            <Row label="المبلغ">
              {result.amount === null ? (
                <RowValue value="—" />
              ) : result.direction ? (
                <Amount
                  value={result.direction === 'OUT' ? result.amount : -result.amount}
                  currency={result.currency ?? 'EGP'}
                  tone={result.direction === 'OUT' ? 'credit' : 'debit'}
                  showSign
                />
              ) : (
                // بلا اتجاه لا تُعرف الإشارة، فيبقى المبلغ محايداً.
                <Amount value={result.amount} currency={result.currency ?? 'EGP'} />
              )}
            </Row>
            <Row label="النوع">
              <RowValue
                value={
                  result.direction === 'OUT'
                    ? 'دفعت (دائن)'
                    : result.direction === 'IN'
                      ? 'استلمت (مدين)'
                      : '—'
                }
              />
            </Row>
            <Row label="الشخص">
              <RowValue
                value={
                  matchedContact?.full_name ??
                  (result.contactName
                    ? `${result.contactName} (غير مسجّل)`
                    : '—')
                }
              />
            </Row>
            <Row label="الملاحظة">
              <RowValue value={result.note ?? '—'} />
            </Row>
          </Paper>

          {result.contactName && !matchedContact ? (
            <Text className="text-right text-caption text-ink-soft">
              لا توجد جهة اتصال بهذا الاسم — ستحتاج لاختيارها أو إضافتها.
            </Text>
          ) : null}
        </View>
      ) : null}
      {gate}
    </Screen>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="min-h-[44px] flex-row items-center justify-between gap-3 px-4 py-2">
      <Text className="text-right text-caption text-ink-soft">{label}</Text>
      {children}
    </View>
  );
}

function RowValue({ value }: { value: string }) {
  return (
    <Text className="min-w-0 shrink text-right text-label font-sans-semibold text-ink">
      {value}
    </Text>
  );
}
