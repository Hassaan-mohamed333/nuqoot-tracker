import React from 'react';
import { Text } from 'react-native';

import { typeScale } from '@/lib/typography';
import { cx } from '@/lib/variants';

const TONES = {
  ink: 'text-ink',
  credit: 'text-credit',
  debit: 'text-debit',
  'cover-fg': 'text-cover-fg',
} as const;

/** حجم الرقم، ومعه حجم الإشارة والعملة الأصغر. */
const SIZES = {
  md: { number: typeScale.amount, small: 11 },
  lg: { number: typeScale['amount-lg'], small: 16 },
} as const;

export type AmountTone = keyof typeof TONES;

/** أرقام لاتينية دائماً ليتراصّ عمود المبالغ. */
const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** المبلغ: الإشارة من قيمته، والعملة بعده بحجم أصغر. */
export function Amount({
  value,
  currency,
  tone = 'ink',
  size = 'md',
  className,
}: {
  value: number;
  currency: string;
  tone?: AmountTone;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const { number, small } = SIZES[size];

  return (
    <Text
      numberOfLines={1}
      className={cx('shrink-0 font-mono', TONES[tone], className)}
      style={{ ...number, writingDirection: 'ltr', fontVariant: ['tabular-nums'] }}>
      {sign ? <Text style={{ fontSize: small }}>{sign}</Text> : null}
      {numberFormat.format(Math.abs(value))}
      <Text style={{ fontSize: small }}> {currency}</Text>
    </Text>
  );
}
