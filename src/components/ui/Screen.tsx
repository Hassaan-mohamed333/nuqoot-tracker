import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenProps {
  children: React.ReactNode;
  /** يلفّ المحتوى في ScrollView. أوقفه للشاشات ذات القوائم الافتراضية. */
  scroll?: boolean;
  /** شريط ثابت أسفل الشاشة (زرّ حفظ أو ملخّص رصيد). */
  footer?: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

/**
 * حاوية الشاشة: خلفية الهوية، مساحة آمنة، وتفادي لوحة المفاتيح.
 *
 * تجمع الترتيب المتكرّر في كل شاشة حتى لا تتفرّق الحشوة والخلفية بين
 * الشاشات مع الوقت.
 */
export function Screen({
  children,
  scroll = true,
  footer,
  className,
  contentClassName,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  /*
   * الفوتر الثابت يطفو فوق المحتوى، فحشوة أسفل المحتوى تساوي ارتفاعه المقيس:
   * الزرّ وسبب تعطيله والمساحة الآمنة. 128 قيمة أولى قبل القياس.
   */
  const [footerHeight, setFooterHeight] = useState(128);
  const bottomClass = footer ? '' : 'pb-[96px]';
  const bottomStyle = footer ? { paddingBottom: footerHeight } : undefined;

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName={`px-4 pt-4 ${bottomClass} ${
        contentClassName ?? ''
      }`}
      contentContainerStyle={bottomStyle}>
      {children}
    </ScrollView>
  ) : (
    <View
      className={`flex-1 px-4 pt-4 ${bottomClass} ${contentClassName ?? ''}`}
      style={bottomStyle}>
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      className={`flex-1 bg-paper ${className ?? ''}`}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {body}

      {footer ? (
        <View
          onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
          style={{ paddingBottom: insets.bottom + 12 }}
          className="absolute inset-x-0 bottom-0 border-t border-rule-strong bg-card px-4 pt-3">
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
