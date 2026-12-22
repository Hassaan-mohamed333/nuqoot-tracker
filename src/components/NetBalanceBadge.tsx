import React from 'react';
import { Text, View } from 'react-native';

import type { LedgerSummary } from '@/types';
import { Amount } from '@/components/ui/Amount';
import { getStatusTheme } from '@/utils/ledger';

interface NetBalanceBadgeProps {
  summary: LedgerSummary;
  /** يعرض التسمية (دائن / مدين / متعادل) بجانب المبلغ. */
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: { container: 'px-2 py-1', amount: 'sm', label: 'text-caption' },
  md: { container: 'px-3 py-2', amount: 'md', label: 'text-caption' },
  lg: { container: 'px-4 py-2', amount: 'lg', label: 'text-label' },
} as const;

/**
 * شارة الرصيد الصافي: أخضر للدائن، أحمر للمدين، رمادي للمتعادل.
 */
export function NetBalanceBadge({
  summary,
  showLabel = true,
  size = 'md',
}: NetBalanceBadgeProps) {
  const theme = getStatusTheme(summary.status);
  const sizes = SIZE_CLASSES[size];

  return (
    <View
      className={`items-center rounded-[8px] border ${theme.bgClass} ${theme.borderClass} ${sizes.container}`}>
      <Amount
        value={summary.net}
        currency={summary.currency}
        size={sizes.amount}
        showSign
        tone={summary.status === 'settled' ? 'ink-soft' : summary.status}
      />
      {showLabel ? (
        <Text className={`${theme.textClass} ${sizes.label}`}>
          {theme.label}
        </Text>
      ) : null}
    </View>
  );
}
