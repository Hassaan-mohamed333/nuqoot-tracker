import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  Image as ImageIcon,
  ScanLine,
  Split,
  TriangleAlert,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { useAiConsent } from '@/components/AiConsentGate';
import { ReportAiButton } from '@/components/Assistant/ReportAiButton';
import { notify } from '@/lib/alerts';
import { scanReceipt, type ReceiptScan } from '@/lib/ai';
import { Button, Card } from '@/components/ui';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { formatAmount, formatDate } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * قارئ الإيصالات: التقاط أو اختيار صورة، استخراج المبلغ والتاريخ والمتجر،
 * ثم متابعة في نموذج الحركة. الصورة تُرفع عند الحفظ لا قبله.
 */
/** نصائح تظهر قبل التصوير. */
const RECEIPT_TIPS = [
  'إضاءة كافية وبدون ظلّ على الورقة',
  'الإيصال كاملاً وبدون ثنيات',
  'ثبّت الهاتف قبل الالتقاط',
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

  return (
    <ScrollView className="flex-1 bg-paper" contentContainerClassName="p-4 pb-10">
      <View className="gap-2 flex-row-reverse">
        <Pressable
          onPress={() => void capture()}
          disabled={busy}
          accessibilityRole="button"
          className="gap-2 flex-1 flex-row-reverse items-center justify-center rounded-[8px] bg-cover py-3">
          <Camera size={18} color={palette.onCover} />
          <Text className="text-sm font-sans-semibold text-cover-fg">تصوير إيصال</Text>
        </Pressable>
        <Pressable
          onPress={() => void pick()}
          disabled={busy}
          accessibilityRole="button"
          className="gap-2 flex-1 flex-row-reverse items-center justify-center rounded-[8px] border border-rule-strong bg-card py-3">
          <ImageIcon size={18} color={palette.ink} />
          <Text className="text-sm font-sans-semibold text-ink">من المعرض</Text>
        </Pressable>
      </View>

      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          className="mt-4 h-64 w-full rounded-[8px]"
          resizeMode="contain"
        />
      ) : (
        // بدل صفحة فاضية: إطار مرشد وثلاث نصائح تُحسّن القراءة.
        <Card variant="cover" animate={false} className="mt-4 items-center">
          <View className="h-52 w-44 items-center justify-center rounded-[8px] border-2 border-dashed border-cover-fg">
            <ScanLine size={36} color={palette.onCover} />
            <Text className="mt-3 text-center text-sm text-cover-fg">
              ضع الإيصال داخل الإطار
            </Text>
          </View>
          <View className="mt-5 w-full">
            {RECEIPT_TIPS.map((tip) => (
              <Text
                key={tip}
                className="mt-1 text-right text-caption text-cover-fg/80">
                • {tip}
              </Text>
            ))}
          </View>
        </Card>
      )}

      {busy ? (
        <View className="mt-4 items-center">
          <ActivityIndicator color={palette.ink} />
          <Text className="mt-2 text-xs text-ink-soft">جارٍ قراءة الإيصال…</Text>
        </View>
      ) : null}

      {error ? (
        <Card variant="recess" animate={false} className="gap-2 mt-4 flex-row-reverse items-center">
          <TriangleAlert size={16} color={palette.warn} />
          <Text className="flex-1 text-right text-xs text-ink-soft">
            {error}
          </Text>
        </Card>
      ) : null}

      {scan ? (
        <Card animate={false} className="mt-4">
          <Text className="text-right text-sm font-sans-semibold text-ink">
            ما قرأناه
          </Text>
          <Row label="المتجر" value={scan.merchant ?? '—'} />
          <Row
            label="الإجمالي"
            value={
              scan.total === null
                ? '—'
                : formatAmount(scan.total, scan.currency ?? 'EGP')
            }
          />
          <Row label="التاريخ" value={scan.date ? formatDate(scan.date) : '—'} />
          <Row label="الوصف" value={scan.summary ?? '—'} />
          <ReportAiButton surface="receipt_scan" text={JSON.stringify(scan)} />
        </Card>
      ) : null}

      {imageUri && !busy ? (
        <Button
          title="متابعة في النموذج"
          onPress={() => continueToForm()}
          size="lg"
          className="mt-6"
        />
      ) : null}

      {/* فاتورةٌ بين عدّة أشخاص: نذهب إلى النموذج وورقة القسمة مفتوحة على
          الإجمالي المقروء، بدل أن يعيد المستخدم كتابته. */}
      {imageUri && !busy && (scan?.total ?? 0) > 0 ? (
        <Pressable
          onPress={() => continueToForm(true)}
          accessibilityRole="button"
          className="gap-2 mt-3 flex-row-reverse items-center justify-center rounded-[8px] border border-cover-deep/50 bg-cover/20 py-3">
          <Split size={16} color={palette.ink} />
          <Text className="text-base font-sans-semibold text-ink">
            تقسيم الفاتورة مع أفراد
          </Text>
        </Pressable>
      ) : null}

      {imageUri ? (
        <Text className="mt-2 text-center text-caption text-ink-soft">
          تُرفع الصورة عند حفظ الحركة، لا قبل ذلك.
        </Text>
      ) : null}
      {gate}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-2 flex-row-reverse items-center justify-between">
      <Text className="text-right text-xs text-ink-soft">{label}</Text>
      <Text className="flex-1 text-right text-sm font-sans-semibold text-ink">
        {value}
      </Text>
    </View>
  );
}
