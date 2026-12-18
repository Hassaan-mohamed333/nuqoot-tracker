import React from 'react';

import { PressableScale } from '@/components/motion';
import { sv } from '@/lib/variants';

const iconButton = sv({
  base: 'h-[44px] w-[44px] items-center justify-center rounded-[8px] border border-rule-strong',
  variants: {
    variant: {
      surface: 'bg-card',
      /** للإجراء الرئيسي. */
      primary: 'bg-cover',
    },
  },
  defaultVariants: { variant: 'surface' },
});

interface IconButtonProps {
  /** الأيقونة ملوّنة من المستدعي، لأن اللون يتبع النغمة والسمة معاً. */
  children: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel: string;
  variant?: 'surface' | 'primary';
  disabled?: boolean;
  className?: string;
}

/**
 * زرّ أيقونة: مربّع 44×44 بزاوية 8.
 *
 * جُمّع هنا حتى لا يُعاد بناؤه في كل شاشة بقياس مختلف.
 */
export function IconButton({
  children,
  onPress,
  accessibilityLabel,
  variant = 'surface',
  disabled = false,
  className,
}: IconButtonProps) {
  return (
    <PressableScale
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      activeScale={0.9}
      className={iconButton({
        variant,
        className: disabled ? `opacity-40 ${className ?? ''}` : className,
      })}>
      {children}
    </PressableScale>
  );
}
