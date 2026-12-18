import React from 'react';
import { Text, View } from 'react-native';

import { cx } from '@/lib/variants';

/** عنوان قسم يمتدّ بعده سطر الدفتر إلى آخر السطر. */
export function SectionTitle({
  children,
  className,
  action,
}: {
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <View className={cx('mb-2 flex-row-reverse items-center gap-3', className)}>
      <Text className="shrink text-right font-display text-title text-ink">{children}</Text>
      <View className="h-px min-w-4 flex-1 bg-rule-strong" />
      {action}
    </View>
  );
}
