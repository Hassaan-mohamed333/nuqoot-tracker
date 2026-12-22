import React from 'react';
import { Text, View } from 'react-native';

import { AnimatedCheck, PressableScale } from '@/components/motion';
import { palette } from '@/lib/palette';

interface CheckRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  /** نص ثانوي على يسار الصف: مبلغ الحصة مثلاً. */
  trailing?: React.ReactNode;
  /** وصف صغير تحت الاسم. */
  caption?: string;
  disabled?: boolean;
}

/** صف اختيار بمربّع متحرّك: لتحديد المشاركين في مصروف مشترك. */
export function CheckRow({
  label,
  checked,
  onToggle,
  trailing,
  caption,
  disabled = false,
}: CheckRowProps) {

  return (
    <PressableScale
      onPress={disabled ? undefined : onToggle}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
      activeScale={0.985}
      className={`gap-3 mb-1 flex-row items-center rounded-none px-3 py-3 ${
        checked ? 'bg-cover/10' : 'bg-transparent'
      } ${disabled ? 'opacity-40' : ''}`}>
      <AnimatedCheck
        checked={checked}
        activeColor={palette.cover}
        inactiveColor={palette.ruleStrong}
        markColor={palette.onCover}
      />
      <View className="flex-1">
        <Text className="text-right text-body font-sans-semibold text-ink">
          {label}
        </Text>
        {caption ? (
          <Text className="text-right text-caption text-ink-soft">
            {caption}
          </Text>
        ) : null}
      </View>
      {trailing}
    </PressableScale>
  );
}

interface RadioRowProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  caption?: string;
  trailing?: React.ReactNode;
}

/** صف اختيار مفرد: لاختيار الدافع أو جهة الاتصال. */
export function RadioRow({
  label,
  selected,
  onSelect,
  caption,
  trailing,
}: RadioRowProps) {
  return (
    <PressableScale
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      activeScale={0.985}
      className={`gap-3 mb-1 flex-row items-center rounded-none px-3 py-3 ${
        selected ? 'bg-cover/10' : 'bg-transparent'
      }`}>
      <View
        className={`h-5 w-5 items-center justify-center rounded-full border-2 ${
          selected ? 'border-cover-deep' : 'border-rule-strong'
        }`}>
        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-cover" /> : null}
      </View>
      <View className="flex-1">
        <Text className="text-right text-body font-sans-semibold text-ink">
          {label}
        </Text>
        {caption ? (
          <Text className="text-right text-caption text-ink-soft">
            {caption}
          </Text>
        ) : null}
      </View>
      {trailing}
    </PressableScale>
  );
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}

/** مبدّل شرائح: لطريقة القسمة واتجاه الحركة. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <View
      className={`flex-row rounded-[6px] bg-recess p-1 ${
        className ?? ''
      }`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            activeScale={0.97}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-[6px] ${
              active ? 'bg-cover/40' : 'bg-transparent'
            }`}>
            <Text
              className={`text-xs font-sans-semibold ${
                active ? 'text-cover-fg' : 'text-ink-soft'
              }`}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
