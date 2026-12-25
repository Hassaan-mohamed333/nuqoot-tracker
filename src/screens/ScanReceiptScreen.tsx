import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { Receipt, Smartphone, Sun, type LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Image, Platform, Text, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { ReportAiButton } from '@/components/Assistant/ReportAiButton';
import { PressableScale } from '@/components/motion';
import { notify } from '@/lib/alerts';
import { scanReceipt, type ReceiptScan } from '@/lib/ai';
import { Amount, Button, Card, Icon, Paper, Screen } from '@/components/ui';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { formatDate } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * قارئ الإيصالات: التقاط أو اختيار صورة، استخراج المبلغ والتاريخ والمتجر،
 * ثم متابعة في نموذج الحركة. الصورة تُرفع عند الحفظ لا قبله.
 */
/** نصائح تظهر قبل التصوير. */
const RECEIPT_TIPS: { icon: LucideIcon; text: string }[] = [
  { icon: Sun, text: 'إضاءة كافية وبدون ظلّ على الورقة' },
  { icon: Receipt, text: 'الإيصال كاملاً وبدون ثنيات' },
  { icon: Smartphone, text: 'ثبّت الهاتف قبل الالتقاط' },
];

/** نص base64 خام (بلا بادئة data:)، كما يعطيه المنتقي على الويب. */
function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('تعذّرت القراءة'));
    reader.readAsDataURL(file);
  });
}

/** هاتف أو جهاز لمسي على الويب: المؤشّر الأساسي «خشن». لا نفحص user-agent. */
function isTouchWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function ScanReceiptScreen() {
  const navigation = useNavigation<Navigation>();
  const { ensureConsent, gate, accepted } = useAiConsent();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [scan, setScan] = useState<ReceiptScan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const dropZoneRef = useRef<View>(null);
  const dropHandlerRef = useRef<(file: File) => Promise<void>>(async () => {});
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const showFrame = !imageUri;

  // نُبقي المعالج الأحدث، فالمستمعون الأصليون على الـDOM لا يرون حالة `busy` الجديدة إلا بهذا.
  useEffect(() => {
    dropHandlerRef.current = handleWebFile;
  });

  // حقلا ملف مخفيان على الويب، يُنشآن مرةً عند التركيب ويُزالان عند الخروج:
  // كاميرا (capture) ومعرض/منتقي. نقرتهما برمجياً تتمّ داخل نقرة المستخدم
  // مباشرةً بلا await (انظر openWebInput)، فيقبلها متصفّح iOS.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const make = (capture: boolean) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (capture) input.setAttribute('capture', 'environment');
      input.style.display = 'none';
      const onChange = () => {
        const file = input.files?.[0];
        input.value = ''; // يسمح باختيار الصورة نفسها مرةً أخرى
        if (file) void dropHandlerRef.current(file);
      };
      input.addEventListener('change', onChange);
      document.body.appendChild(input);
      return {
        input,
        dispose: () => {
          input.removeEventListener('change', onChange);
          input.remove();
        },
      };
    };
    const camera = make(true);
    const library = make(false);
    cameraInputRef.current = camera.input;
    libraryInputRef.current = library.input;
    return () => {
      camera.dispose();
      library.dispose();
      cameraInputRef.current = null;
      libraryInputRef.current = null;
    };
  }, []);

  // إفلات خارج الإطار لا يترك المتصفّح يفتح الملف ويغادر الصفحة. الإطار نفسه يعالج إفلاته داخلياً.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const keepPage = (event: Event) => event.preventDefault();
    window.addEventListener('dragover', keepPage);
    window.addEventListener('drop', keepPage);
    return () => {
      window.removeEventListener('dragover', keepPage);
      window.removeEventListener('drop', keepPage);
    };
  }, []);

  // السحب والإفلات على الويب وحده: الـDOM غير موجود على الهاتف.
  useEffect(() => {
    if (Platform.OS !== 'web' || !showFrame) return;
    const node = dropZoneRef.current as unknown as HTMLElement | null;
    if (!node) return;

    const carriesFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      // بدون preventDefault لا يُقبل الإفلات، ويفتح المتصفّح الملف مكانه.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      setDragOver(true);
    };
    const onDragLeave = (event: DragEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && node.contains(next)) return;
      setDragOver(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragOver(false);
      const file = event.dataTransfer?.files?.[0];
      if (file) void dropHandlerRef.current(file);
    };

    node.addEventListener('dragover', onDragOver);
    node.addEventListener('dragleave', onDragLeave);
    node.addEventListener('drop', onDrop);
    return () => {
      node.removeEventListener('dragover', onDragOver);
      node.removeEventListener('dragleave', onDragLeave);
      node.removeEventListener('drop', onDrop);
    };
  }, [showFrame]);

  async function handleImage(uri: string, base64: string | null | undefined) {
    setImageUri(uri);
    setScan(null);
    setError(null);

    // على الويب لا يملأ المنتقي base64 أحياناً، لكن الـ uri نفسه يكون
    // data URL. الدالة على الخادم تزيل البادئة، فيصلح الاثنان.
    const payload =
      base64 ?? (uri.startsWith('data:') ? uri : null);

    if (!payload) {
      setError('تعذّرت قراءة الصورة.');
      return;
    }

    setBusy(true);
    try {
      setScan(await scanReceipt(payload));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'تعذّرت قراءة الإيصال. يمكنك إدخال البيانات يدوياً.',
      );
    } finally {
      setBusy(false);
    }
  }

  /** الرفض = مسار يدوي: نموذج الحركة بلا صورة تُرسَل لأي جهة. */
  async function consentOrManual(): Promise<boolean> {
    if (await ensureConsent()) return true;
    notify('إدخال يدوي', 'لن يُرسَل شيء للتحليل. أكمل بيانات الحركة يدوياً.');
    navigation.navigate('AddTransaction', undefined);
    return false;
  }

  async function capture() {
    if (!(await consentOrManual())) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      notify('إذن مطلوب', 'فعّل إذن الكاميرا لتصوير الإيصالات.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.6,
    });
    if (!result.canceled && result.assets[0]) {
      await handleImage(result.assets[0].uri, result.assets[0].base64);
    }
  }

  async function pick() {
    if (!(await consentOrManual())) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.6,
    });
    if (!result.canceled && result.assets[0]) {
      await handleImage(result.assets[0].uri, result.assets[0].base64);
    }
  }

  /** ملف قادم من الإطار على الويب: إفلات، أو حقل الكاميرا. يمرّ على المسار نفسه: الموافقة ثم handleImage. */
  async function handleWebFile(file: File) {
    if (busy) return;
    if (!file.type.startsWith('image/')) {
      setError('الملف المختار ليس صورة.');
      return;
    }
    if (!(await consentOrManual())) return;
    try {
      const base64 = await readFileAsBase64(file);
      // المنتقي على الويب يعطي uri بعنوان blob: و base64 خاماً، فنطابقه.
      await handleImage(URL.createObjectURL(file), base64);
    } catch {
      setError('تعذّرت قراءة الملف المختار.');
    }
  }

  /**
   * نقرة حقل الملف على الويب، متزامنة تماماً. متصفّح iOS يُسقط نقرة برمجية
   * تأتي بعد `await`، فلا ننتظر الموافقة هنا: حالتها تُقرأ عند التركيب
   * (`accepted`). إن لم تكن مقبولة نعرض البوّابة ولا نفتح شيئاً؛ يوافق
   * المستخدم ثم يضغط ثانيةً. الرفض يأخذه إلى الإدخال اليدوي.
   */
  function openWebInput(kind: 'camera' | 'library') {
    const input = (kind === 'camera' ? cameraInputRef : libraryInputRef).current;
    if (!input) return;
    if (accepted !== true) {
      void consentOrManual();
      return;
    }
    input.click();
  }

  /**
   * مسار واحد لزرّ «تصوير إيصال» والإطار: على الهاتف الكاميرا (الأصلي
   * وهاتف الويب)، وعلى سطح المكتب المنتقي لأن الكاميرا لا تفتح هناك.
   */
  function openCamera() {
    if (busy) return;
    if (Platform.OS !== 'web') void capture();
    else openWebInput(isTouchWeb() ? 'camera' : 'library');
  }

  /** «من المعرض»: على الويب حقل المنتقي نفسه، بلا ImagePicker. */
  function openLibrary() {
    if (busy) return;
    if (Platform.OS !== 'web') void pick();
    else openWebInput('library');
  }

  function continueToForm(split = false) {
    navigation.navigate('AddTransaction', {
      prefill: {
        amount: scan?.total ?? undefined,
        // الإيصال إثبات دفع، فالاتجاه الافتراضي OUT ويظل قابلاً للتغيير.
        direction: 'OUT',
        note: scan?.merchant ?? scan?.summary ?? undefined,
        receiptUri: imageUri ?? undefined,
        split,
      },
    });
  }

  const canContinue = Boolean(imageUri) && !busy;
  const captureButton = {
    title: 'تصوير إيصال',
    onPress: openCamera,
  };

  return (
    <Screen
      footer={
        canContinue ? (
          <Button
            title="متابعة في النموذج"
            onPress={() => continueToForm()}
            size="lg"
          />
        ) : (
          <Button {...captureButton} loading={busy} size="lg" />
        )
      }>
      <Text className="mb-4 text-right text-caption text-ink-faint">
        تُملأ من الإيصال حركة دفع تراجعها قبل الحفظ.
      </Text>
      <View className="gap-3">
        {canContinue ? <Button {...captureButton} variant="outline" /> : null}
        <Button
          title="من المعرض"
          variant="outline"
          onPress={openLibrary}
          disabled={busy}
        />
      </View>

      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          className="mt-4 h-64 w-full rounded-[8px] border border-rule-strong"
          resizeMode="contain"
        />
      ) : (
        // بدل صفحة فاضية: إطار مرشد وثلاث نصائح تُحسّن القراءة.
        <>
          <Card variant="recess" animate={false} className="mt-4 items-center">
            <View ref={dropZoneRef}>
              <PressableScale
                onPress={openCamera}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={
                  Platform.OS === 'web'
                    ? 'اختيار صورة الإيصال من الجهاز أو سحبها إلى هذا الإطار'
                    : 'تصوير الإيصال بالكاميرا'
                }
                className={`h-52 w-44 items-center justify-center rounded-[8px] border-2 border-dashed ${
                  dragOver && !busy ? 'border-ink bg-card' : 'border-rule-strong'
                }`}>
                <Text className="text-center text-sm text-ink-soft">
                  ضع الإيصال داخل الإطار
                </Text>
              </PressableScale>
            </View>
          </Card>
          <Paper ruled className="mt-4">
            {RECEIPT_TIPS.map((tip) => (
              <View
                key={tip.text}
                className="min-h-[44px] flex-row items-center gap-3 py-2 pe-5 ps-4">
                <Icon as={tip.icon} size={20} tone="ink-soft" />
                <Text className="flex-1 text-right text-caption text-ink-soft">
                  {tip.text}
                </Text>
              </View>
            ))}
          </Paper>
        </>
      )}

      {busy ? (
        <View className="mt-4 items-center">
          <ActivityIndicator color={palette.ink} />
          <Text className="mt-2 text-xs text-ink-soft">جارٍ قراءة الإيصال…</Text>
        </View>
      ) : null}

      {error ? (
        <Card variant="recess" animate={false} className="mt-4">
          <Text className="text-right text-xs text-warn">{error}</Text>
        </Card>
      ) : null}

      {scan ? (
        <Card animate={false} className="mt-4">
          <Text className="text-right text-sm font-sans-semibold text-ink">
            ما قرأناه
          </Text>
          <Row label="المتجر" value={scan.merchant ?? '—'} />
          {scan.total === null ? (
            <Row label="الإجمالي" value="—" />
          ) : (
            <View className="mt-2 flex-row items-center justify-between">
              <Text className="text-right text-xs text-ink-soft">الإجمالي</Text>
              {/* الإيصال يُسجَّل دفعاً (OUT)، فإشارته وإشارة الحركة واحدة. */}
              <Amount
                value={scan.total}
                currency={scan.currency ?? 'EGP'}
                tone="credit"
              />
            </View>
          )}
          <Row label="التاريخ" value={scan.date ? formatDate(scan.date) : '—'} />
          <Row label="الوصف" value={scan.summary ?? '—'} />
          <ReportAiButton surface="receipt_scan" text={JSON.stringify(scan)} />
        </Card>
      ) : null}

      {/* فاتورةٌ بين عدّة أشخاص: نذهب إلى النموذج وورقة القسمة مفتوحة على
          الإجمالي المقروء، بدل أن يعيد المستخدم كتابته. */}
      {canContinue && (scan?.total ?? 0) > 0 ? (
        <Button
          title="تقسيم الفاتورة مع أفراد"
          variant="outline"
          onPress={() => continueToForm(true)}
          className="mt-4"
        />
      ) : null}

      {imageUri ? (
        <Text className="mt-2 text-center text-caption text-ink-soft">
          تُرفع الصورة عند حفظ الحركة، لا قبل ذلك.
        </Text>
      ) : null}
      {gate}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-2 flex-row items-center justify-between">
      <Text className="text-right text-xs text-ink-soft">{label}</Text>
      <Text className="flex-1 text-right text-sm font-sans-semibold text-ink">
        {value}
      </Text>
    </View>
  );
}
