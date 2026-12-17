import React from 'react';
import type { ViewStyle } from 'react-native';
import { Text, View } from 'react-native';

import { FadeSlideIn, PressableScale } from '@/components/motion';
import { sv } from '@/lib/variants';

const card = sv({
  // بلا حشوة في الأساس: لو وضعناها هنا لاجتمع `p-4` مع `p-2` القادم من
  // المستدعي، ولا يفوز الأخير في السلسلة بل ترتيبُ قواعد Tailwind.
  base: 'rounded-card',
  variants: {
    variant: {
      /** السطح العادي: حدّ شعري مع ظلّ خفيف، ليُفصل عن أرضية بلونه. */
      surface: 'border border-rule-strong bg-card shadow-card',
      /** لوح غائر: أغمق قليلاً من الأرضية، لتجميع عناصر داخل الشاشة. */
      panel: 'bg-recess',
      /** مرتفع: للبطاقة التي تحمل الرقم الأهم. */
      raised: 'border border-rule-strong bg-card shadow-raised',
      /** زجاجي: فوق خلفية ملوّنة أو متدرّجة. */
      glass: 'border border-cover-fg/30 bg-cover-fg/12',
      outline: 'border border-rule-strong bg-transparent',
      primary: 'border border-cover-deep/25 bg-cover/10',
      secondary: 'border border-ink/25 bg-ink/10',
      success: 'border border-credit/25 bg-credit/10',
      danger: 'border border-debit/25 bg-debit/10',
      warning: 'border border-warn/30 bg-warn/10',
      /** حاوية بلمسة ذهبية: ملخّصات وأرصدة مبرَزة. */
      accent: 'border border-cover-deep/40 bg-cover/10',
    },
    padded: { true: 'p-4', false: '' },
  },
  defaultVariants: { variant: 'surface', padded: true },
});

export type CardVariant =
  | 'surface'
  | 'panel'
  | 'raised'
  | 'glass'
  | 'outline'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'warning'
  | 'accent';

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

/** الحاوية الأساسية للمحتوى: حدّ رفيع، زوايا كبيرة، ودخول متتابع. */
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
