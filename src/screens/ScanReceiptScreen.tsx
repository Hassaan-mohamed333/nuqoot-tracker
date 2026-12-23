import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Receipt, Smartphone, Sun, type LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Image, Text, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { ReportAiButton } from '@/components/Assistant/ReportAiButton';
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

export function ScanReceiptScreen() {
  const navigation = useNavigation<Navigation>();
  const { ensureConsent, gate } = useAiConsent();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [scan, setScan] = useState<ReceiptScan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    onPress: () => void capture(),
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
          onPress={() => void pick()}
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
            <View className="h-52 w-44 items-center justify-center rounded-[8px] border-2 border-dashed border-rule-strong">
              <Text className="text-center text-sm text-ink-soft">
                ضع الإيصال داخل الإطار
              </Text>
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
