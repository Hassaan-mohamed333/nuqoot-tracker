import React from 'react';
import { Text, View } from 'react-native';

import { cx } from '@/lib/variants';

const TONES = {
  /** مدفوع. */
  debit: { border: 'border-debit', text: 'text-debit' },
  /** مستلم. */
  credit: { border: 'border-credit', text: 'text-credit' },
  /** مؤرشف. */
  'ink-soft': { border: 'border-ink-soft', text: 'text-ink-soft' },
} as const;

export type StampTone = keyof typeof TONES;

/** ختم مائل على صفّ الدفتر. */
export function Stamp({ label, tone = 'ink-soft' }: { label: string; tone?: StampTone }) {
  return (
    <View
      className={cx('shrink-0 rounded-[4px] px-2', TONES[tone].border)}
      style={{ borderWidth: 1.5, opacity: 0.85, transform: [{ rotate: '-9deg' }] }}>
      <Text className={cx('font-display text-[11px] leading-[18px]', TONES[tone].text)}>
        {label}
      </Text>
    </View>
  );
}
