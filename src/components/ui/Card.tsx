import React from 'react';
import type { ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import { FadeSlideIn, PressableScale } from '@/components/motion';
import { sv } from '@/lib/variants';

const card = sv({
  // بلا حشوة في الأساس: لو وضعناها هنا لاجتمع `p-4` مع `p-2` القادم من
  // المستدعي، ولا يفوز الأخير في السلسلة بل ترتيبُ قواعد Tailwind.
  base: 'rounded-[8px]',
  variants: {
    variant: {
      /** السطح العادي: حدّ 1px بلون rule-strong، ليُفصل عن الأرضية بلا ظلّ. */
      surface: 'border border-rule-strong bg-card',
      /** بلوك غائر: لتجميع عناصر داخل الشاشة، وللتنبيهات. */
      recess: 'border border-rule-strong bg-recess',
      /** بطاقة الغلاف الأصفر: للرصيد وما في حكمه (DESIGN.md، القاعدة ٤). */
      cover: 'border border-rule-strong bg-cover',
    },
    padded: { true: 'p-4', false: '' },
  },
  defaultVariants: { variant: 'surface', padded: true },
});

export type CardVariant = 'surface' | 'recess' | 'cover';

interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  padded?: boolean;
  className?: string;
  style?: ViewStyle;
  onPress?: () => void;
  /** ترتيب البطاقة في القائمة، لدخول متتابع. */
  index?: number;
  /** يعطّل حركة الدخول للبطاقات الثابتة داخل نموذج. */
  animate?: boolean;
  accessibilityLabel?: string;
}

/** الحاوية الأساسية للمحتوى: حدّ رفيع، زاوية 8، ودخول متتابع. */
export function Card({
  children,
  variant = 'surface',
  padded = true,
  className,
  style,
  onPress,
  index = 0,
  animate = true,
  accessibilityLabel,
}: CardProps) {
  const classes = card({ variant, padded, className });

  const inner = onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeScale={0.985}
      className={classes}
      style={style}>
      {children}
    </PressableScale>
  ) : (
    <View className={classes} style={style}>
      {children}
    </View>
  );

  return animate ? <FadeSlideIn index={index}>{inner}</FadeSlideIn> : inner;
}

/** عنوان قسم فوق بطاقة أو مجموعة حقول. */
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
    <View
      className={`mb-2 flex-row-reverse items-center justify-between ${
        className ?? ''
      }`}>
      <Text className="text-right text-sm font-sans-semibold text-ink">{children}</Text>
      {action}
    </View>
  );
}
