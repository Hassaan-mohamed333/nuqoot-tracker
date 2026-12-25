import { Fingerprint } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, Modal, Platform, Text, View } from 'react-native';

import { BrandLogo } from '@/components/brand/BrandLogo';
import type { BiometricLock } from '@/hooks/useBiometricLock';
import { APP_NAME } from '@/lib/brand';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { palette } from '@/lib/palette';

interface GateProps {
  lock: BiometricLock;
  /**
   * مخرج كلمة المرور: يُخرج من الحساب على هذا الجهاز ويعيد شاشة الدخول.
   * غيابه يُخفي الزرّ (الويب، والوضع المحلي الذي لا حساب فيه).
   */
  onUsePassword?: () => void;
}

/**
 * وجه الحاجب: ما يراه من لم يتحقّق بعد.
 *
 * يُرسم في موضعين: داخل `BiometricGate` (نافذة فوق شجرة مركّبة)، ومكان
 * الشجرة نفسها عند الإقلاع البارد على الهاتف (`LockProvider`).
 *
 * `status === 'unknown'` ورقة فارغة بلون الأرضية: لحظة قراءة التفضيل
 * أقصر من أن تُقرأ فيها كلمة، ووميضُ عنوانٍ «مقفل» أمام من لا قفل عنده
 * أسوأ من ورقة ساكنة.
 */
export function LockCover({ lock, onUsePassword }: GateProps) {
  if (lock.status === 'unknown') return <View className="flex-1 bg-paper" />;

  return (
    <View className="flex-1 items-center justify-center bg-paper px-8">
      <BrandLogo width={220} label={APP_NAME} />

      <Text className="mt-6 font-display text-title text-ink">{APP_NAME} مقفل</Text>

      <Text className="mt-2 text-center text-caption text-ink-soft">
        افتح بالبصمة أو الوجه لعرض دفترك.
      </Text>

      {lock.lastError ? (
        <Text className="mt-3 text-center text-caption text-debit">
          {lock.lastError}
        </Text>
      ) : null}

      <Button
        title={lock.checking ? 'جارٍ التحقّق…' : 'فتح'}
        onPress={() => void lock.unlock()}
        disabled={lock.checking}
        accessibilityLabel="فتح القفل بالبصمة"
        size="lg"
        className="mt-8"
        icon={
          lock.checking ? (
            <ActivityIndicator color={palette.onCover} size="small" />
          ) : (
            <Icon as={Fingerprint} size={24} tone="cover-fg" />
          )
        }
      />

      {onUsePassword ? (
        // ثانويّ صراحةً (`ghost`): الإجراء الرئيسي الواحد هو «فتح».
        <Button
          title="الدخول بكلمة المرور"
          variant="ghost"
          size="sm"
          onPress={onUsePassword}
          className="mt-3"
        />
      ) : null}
    </View>
  );
}

/**
 * حاجب المحتوى حتى يتحقّق صاحب الجهاز، بعد أن رُكّبت الشجرة.
 *
 * `Modal` لا طبقة داخل الشجرة: الشجرة تبقى مركّبة تحته بحالتها، فلا
 * يُعاد بناء التطبيق مع كل قفل. وهو يعلو كل شيء بما فيه الأوراق السفلية
 * المفتوحة.
 *
 * وهذا للقفل العائد بعد غياب. الإقلاع البارد على الهاتف لا يمرّ من هنا:
 * هناك لا تُركَّب الشجرة أصلاً حتى يُفتح القفل (`LockProvider`)، لأن
 * النافذة تظهر بعد إطار من رسم ما تحتها.
 *
 * على الهاتف بلا حركة ظهور: التلاشي يكشف المحتوى أثناءه. والويب كما كان.
 */
export function BiometricGate({ lock, onUsePassword }: GateProps) {
  // القفل للهاتف وحده: لا حاجب على الويب أياً كانت الحالة (لا مصادق منصّة
  // يُعتمد عليه هناك، والحاجب كان يحبس المعاينة خارجها).
  if (Platform.OS === 'web') return null;

  return (
    <Modal
      visible={lock.locked}
      animationType="none"
      statusBarTranslucent
      // لا إغلاق بزرّ الرجوع في أندرويد: الحاجب لا يُتجاوَز.
      onRequestClose={() => undefined}>
      <LockCover lock={lock} onUsePassword={onUsePassword} />
    </Modal>
  );
}
