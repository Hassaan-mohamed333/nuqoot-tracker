import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import { palette, type Palette } from '@/lib/palette';
import { cx, sv } from '@/lib/variants';

const button = sv({
  // الأزرار زاويتها 8. الارتفاع حدٌّ أدنى حتى لا يُقصّ عنوانٌ التفّ على سطرين.
  base: 'flex-row-reverse items-center justify-center gap-2 rounded-[8px] py-2',
  variants: {
    variant: {
      /** تعبئة الغلاف بحدّ حبر، وتحتها لوح حبر مزحوم (يُرسم في المكوّن). */
      primary: 'border border-ink bg-cover',
      outline: 'border border-rule-strong bg-transparent',
      ghost: 'bg-transparent',
    },
    size: {
      sm: 'min-h-[44px] px-4',
      md: 'min-h-[48px] px-5',
      lg: 'min-h-[56px] px-6',
    },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

const label = sv({
  base: 'text-center font-sans-semibold',
  variants: {
    variant: {
      primary: 'text-cover-fg',
      outline: 'text-ink',
      ghost: 'text-ink-soft',
    },
    size: { sm: 'text-xs', md: 'text-sm', lg: 'text-base' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

export type ButtonVariant = 'primary' | 'outline' | 'ghost';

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
  // المعطّل (لا الجاري تحميله) يفقد التعبئة واللوح: الأصفر الساطع يوحي بأنه يعمل.
  const shownVariant: ButtonVariant =
    disabled && !loading && variant === 'primary' ? 'outline' : variant;

  // لون المؤشّر يتبع لون النص، وإلا اختفى فوق التعبئة.
  const spinnerColor = SPINNER_TONE[shownVariant](palette);

  const showReason = disabled && !loading && Boolean(disabledReason);

  const layout = block ? 'w-full' : 'self-start';

  const pressable = (
    <View>
      {/* لوح الحبر: مزحوم 2px تحت و2px يمين، عنصرٌ مصمت لا ظلّ. */}
      {shownVariant === 'primary' ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 2, bottom: -2, left: 2, right: -2 }}
          className="rounded-[8px] bg-ink"
        />
      ) : null}
      <PressableScale
        onPress={inactive ? undefined : onPress}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy: loading }}
        accessibilityLabel={accessibilityLabel ?? title}
        activeScale={size === 'lg' ? 0.975 : 0.955}
        className={button({ variant: shownVariant, size })}>
        {loading ? (
          <ActivityIndicator color={spinnerColor} size="small" />
        ) : (
          <>
            {icon ? <View className="w-6 items-center">{icon}</View> : null}
            <Text className={label({ variant: shownVariant, size })}>{title}</Text>
          </>
        )}
      </PressableScale>
    </View>
  );

  return (
    <View className={cx(layout, className)}>
      <View className={inactive ? 'opacity-40' : ''}>{pressable}</View>
      {showReason ? (
        <Text className="mt-2 text-center text-caption text-ink-soft">
          {disabledReason}
        </Text>
      ) : null}
    </View>
  );
}

/** لون مؤشّر التحميل لكل نغمة، مطابقاً للون النص في `label` أعلاه. */
const SPINNER_TONE: Record<ButtonVariant, (palette: Palette) => string> = {
  primary: (palette) => palette.onCover,
  outline: (palette) => palette.ink,
  ghost: (palette) => palette.inkSoft,
};
