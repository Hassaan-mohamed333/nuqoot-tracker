import type { LucideIcon } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { logger } from '@/lib/logger';
import { palette } from '@/lib/palette';

const TONES = {
  ink: palette.ink,
  'ink-soft': palette.inkSoft,
  'ink-faint': palette.inkFaint,
  'cover-fg': palette.onCover,
  credit: palette.credit,
  debit: palette.debit,
  card: palette.card,
  warn: palette.warn,
  margin: palette.margin,
} as const;

const SIZES: readonly number[] = [16, 20, 24];

export type IconTone = keyof typeof TONES;

/**
 * أيقونة lucide داخل حاوية بمقاسها لا تنكمش، حتى لا يضغطها نصٌّ طويل بجوارها.
 * المقاسات المسموحة 16 و20 و24.
 */
export function Icon({
  as: Glyph,
  size = 20,
  tone = 'ink',
}: {
  as: LucideIcon;
  size?: number;
  tone?: IconTone;
}) {
  if (logger.isDev() && !SIZES.includes(size)) {
    logger.warn('Icon', `مقاس غير مسموح: ${size}. المسموح ${SIZES.join(' و')}.`);
  }

  return (
    <View className="shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <Glyph size={size} color={TONES[tone]} strokeWidth={1.75} />
    </View>
  );
}
