import React from 'react';
import { View } from 'react-native';

/**
 * هايلايت العلامة الصفراء: شريط `cover` مرسوم خلف المحتوى، لا تعبئة له.
 *
 * الأصفر علامة لا خلفية (DESIGN.md): يُرسم تحت الرقم أو الكلمة كما يفعل
 * قلم التظليل، والمحتوى فوقه بحبر. الشريط بلا أثر على التخطيط (مطلق).
 */
export function Highlight({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={className} style={{ alignSelf: 'flex-start' }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: -2, right: -2, bottom: 4, height: 10 }}
        className="rounded-none bg-cover"
      />
      {children}
    </View>
  );
}
