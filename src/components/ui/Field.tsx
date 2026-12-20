import React, { useState } from 'react';
import type { TextInputProps } from 'react-native';
import { Platform, Text, TextInput, View } from 'react-native';

import { palette } from '@/lib/palette';

interface FieldProps extends Omit<TextInputProps, 'className' | 'style'> {
  label?: string;
  /** نص مساعد أسفل الحقل، يُستبدل برسالة الخطأ عند وجودها. */
  hint?: string;
  error?: string | null;
  /** أيقونة داخل الحقل، على يمين النص. */
  icon?: React.ReactNode;
  /** عنصر بعد النص داخل الحقل: زرّ مسح مثلاً. */
  trailing?: React.ReactNode;
  /** حقل المبلغ: خط أعرض وأثقل. */
  emphasis?: boolean;
  /** أصناف الحاوية الخارجية (تباعد، عرض). */
  className?: string;
  /**
   * أصناف حقل الإدخال نفسه، للون النص خاصة.
   *
   * لون النص لا يرث من الحاوية في React Native، فوضع `text-credit` على
   * `className` لا يلوّن المكتوب.
   */
  inputClassName?: string;
}

/**
 * حقل نصّي معنون: ارتفاع 48، وحدّ 1px يصير 2px حبراً عند التركيز و2px
 * بلون debit عند الخطأ. ينقص الحشو 1px مع سماكة الحدّ فلا يقفز المحتوى.
 */
export function Field({
  label,
  hint,
  error,
  icon,
  trailing,
  emphasis = false,
  className,
  inputClassName,
  onFocus,
  onBlur,
  ...rest
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const multiline = Boolean(rest.multiline);

  const frame = error
    ? 'border-2 border-debit px-[15px]'
    : focused
      ? 'border-2 border-ink px-[15px]'
      : 'border border-rule-strong px-4';

  return (
    <View className={className}>
      {label ? (
        <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
          {label}
        </Text>
      ) : null}

      <View
        className={`flex-row items-center gap-2 rounded-field bg-card ${
          multiline ? 'min-h-[48px]' : 'h-[48px]'
        } ${frame}`}>
        {icon ? <View>{icon}</View> : null}
        <TextInput
          {...rest}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          accessibilityHint={error ?? rest.accessibilityHint}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={palette.inkFaint}
          // الويب يرسم إطار تركيز افتراضياً داخل الإطار الذي نرسمه، فيظهر
          // حدّان متداخلان (خاصة في حقل المبلغ الكبير). الإطار لنا وحدنا.
          style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined}
          className={`min-w-0 flex-1 text-right ${multiline ? 'py-3' : 'self-stretch py-0'} ${
            emphasis ? 'text-xl font-mono' : 'text-base'
          } ${inputClassName ?? 'text-ink'}`}
        />
        {trailing}
      </View>

      {error ? (
        <Text className="mt-2 text-right text-caption text-debit">
          {error}
        </Text>
      ) : hint ? (
        <Text className="mt-2 text-right text-caption text-ink-soft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
