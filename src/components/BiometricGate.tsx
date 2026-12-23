import { Fingerprint } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, Modal, Text, View } from 'react-native';

import { BrandFace } from '@/components/brand/BrandLogo';
import type { BiometricLock } from '@/hooks/useBiometricLock';
import { APP_NAME } from '@/lib/brand';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { palette } from '@/lib/palette';

/**
 * حاجب المحتوى حتى يتحقّق صاحب الجهاز.
 *
 * `Modal` لا طبقة داخل الشجرة: الشجرة تبقى مركّبة تحته بحالتها، فلا
 * يُعاد بناء التطبيق مع كل قفل، ولا يظهر المحتوى للحظة قبل الحجب. وهو
 * يعلو كل شيء بما فيه الأوراق السفلية المفتوحة.
 */
export function BiometricGate({ lock }: { lock: BiometricLock }) {
  return (
    <Modal
      visible={lock.locked}
      animationType="fade"
      statusBarTranslucent
      // لا إغلاق بزرّ الرجوع في أندرويد: الحاجب لا يُتجاوَز.
      onRequestClose={() => undefined}>
      <View className="flex-1 items-center justify-center bg-paper px-8">
        <BrandFace height={72} />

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
      </View>
    </Modal>
  );
}
