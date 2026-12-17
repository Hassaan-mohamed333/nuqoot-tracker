import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import { palette, type Palette } from '@/lib/palette';
import { sv } from '@/lib/variants';

const button = sv({
  // الأزرار زاويتها 8؛ الحبّة الكاملة للأزرار الدائرية 44×44 فقط (IconButton).
  base: 'flex-row-reverse items-center justify-center gap-2 rounded-[8px]',
  variants: {
    variant: {
      /*
       * حدٌّ كهرماني داكن حول التعبئة الساطعة.
       *
       * الأصفر فوق الورق تباينه دون ‎1.5:1‎ — دون ‎3:1‎ التي يطلبها
       * WCAG 1.4.11 لحدود عناصر الواجهة. فالزرّ الأصفر على بطاقة بيضاء
       * لا حافّةَ له تُرى، وشكلُه هو الزرّ. والحدّ يردّ الحافّة بلا أن
       * يُعتم اللون الذي اختير للهوية.
       */
      primary: 'border border-cover-deep/70 bg-cover',
      secondary: 'bg-ink',
      success: 'bg-credit',
      danger: 'bg-debit',
      outline: 'border border-rule-strong bg-transparent',
      /** حبّة فاتحة فوق صورة أو سطح ملوّن، كأزرار المرجع الدائرية. */
      contrast: 'bg-card',
      // لمسة زجاجية: تعبئة شبه شفّافة فوق السطح مع حدّ فاتح.
      glass: 'border border-cover-fg/40 bg-cover-fg/15',
      ghost: 'bg-transparent',
      /** حالة التعطيل: رمادي ورقي. الشفافية وحدها لا تظهر على الويب. */
      muted: 'border border-rule-strong bg-recess',
    },
    size: {
      // المرجع سخيّ في الحشوة الأفقية، فتبدو الحبّة ممتلئة لا ضيّقة.
      sm: 'px-4 py-3',
      md: 'px-5 py-4',
      lg: 'px-6 py-4',
    },
    block: { true: 'w-full', false: 'self-start' },
    disabled: { true: 'opacity-40', false: '' },
  },
  defaultVariants: { variant: 'primary', size: 'md', block: true },
});

const label = sv({
  base: 'text-center font-sans-semibold',
  variants: {
    variant: {
      primary: 'text-cover-fg',
      secondary: 'text-paper',
      success: 'text-white',
      danger: 'text-white',
      outline: 'text-ink',
      contrast: 'text-ink',
      glass: 'text-ink',
      ghost: 'text-ink',
      muted: 'text-ink-soft',
    },
    size: { sm: 'text-xs', md: 'text-sm', lg: 'text-base' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'outline'
  | 'contrast'
  | 'glass'
  | 'ghost'
  | 'muted';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  /** يملأ العرض. الافتراضي `true` لأن معظم أزرار التطبيق أزرار حفظ. */
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  /** أيقونة تظهر قبل النص (يمين النص في الواجهة العربية). */
  icon?: React.ReactNode;
  className?: string;
  accessibilityLabel?: string;
  /**
   * سبب تعطيل الزرّ، يُعرض تحته ما دام معطّلاً.
   *
   * كان الزرّ المعطّل يبهت فقط، فلا يعرف المستخدم ما الناقص. ولا يظهر
   * السبب أثناء `loading` لأن التعطيل حينها ليس نقصاً في المدخلات.
   */
  disabledReason?: string;
}

/** الزرّ الأساسي: نغمات الهوية، وانكماش ملموس عند الضغط. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  block = true,
  disabled = false,
  loading = false,
  icon,
  className,
  accessibilityLabel,
  disabledReason,
}: ButtonProps) {
  const inactive = disabled || loading;
  // المعطّل (لا الجاري تحميله) يُرى رمادياً: الكهرماني الساطع يوحي بأنه يعمل.
  const shownVariant: ButtonVariant =
    disabled && !loading && variant === 'primary' ? 'muted' : variant;

  // لون المؤشّر يتبع لون النص، وإلا اختفى فوق التعبئة.
  const spinnerColor = SPINNER_TONE[variant](palette);

  const showReason = disabled && !loading && Boolean(disabledReason);

  const pressable = (
    <PressableScale
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityLabel={accessibilityLabel ?? title}
      activeScale={size === 'lg' ? 0.975 : 0.955}
      className={button({
        variant: shownVariant,
        size,
        block,
        disabled: inactive,
        className,
      })}>
      {loading ? (
        <ActivityIndicator color={spinnerColor} size="small" />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <Text className={label({ variant: shownVariant, size })}>{title}</Text>
        </>
      )}
    </PressableScale>
  );

  if (!showReason) return pressable;

  return (
    <View className={block ? 'w-full' : 'self-start'}>
      {pressable}
      <Text className="mt-2 text-center text-caption text-ink-soft">
        {disabledReason}
      </Text>
    </View>
  );
}

/** لون مؤشّر التحميل لكل نغمة، مطابقاً للون النص في `label` أعلاه. */
const SPINNER_TONE: Record<ButtonVariant, (palette: Palette) => string> = {
  primary: (palette) => palette.onCover,
  secondary: (palette) => palette.paper,
  success: (palette) => palette.card,
  danger: (palette) => palette.card,
  outline: (palette) => palette.ink,
  contrast: (palette) => palette.ink,
  glass: (palette) => palette.ink,
  ghost: (palette) => palette.ink,
  muted: (palette) => palette.inkFaint,
};
