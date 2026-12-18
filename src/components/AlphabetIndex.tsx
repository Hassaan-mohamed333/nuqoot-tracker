import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface AlphabetIndexProps {
  /** الحروف المتاحة فعلياً في القائمة. */
  activeLetters: string[];
  /** كل الحروف المعروضة في الشريط بالترتيب. */
  letters: string[];
  selectedLetter?: string | null;
  onSelectLetter: (letter: string) => void;
}

/**
 * الفهرس الأبجدي الجانبي (A-Z / ا-ي) للقفز السريع داخل قائمة جهات الاتصال.
 * الحروف غير الموجودة في القائمة لا تظهر.
 */
export function AlphabetIndex({
  activeLetters,
  letters,
  selectedLetter,
  onSelectLetter,
}: AlphabetIndexProps) {
  const insets = useSafeAreaInsets();
  const active = new Set(activeLetters);
  // الحروف الموجودة فعلاً فقط: عمود من أربعين حرفاً أغلبها باهت كان يطول
  // على الشاشة ويزاحم الكروت، ولا يُقفز إلى الباهت أصلاً.
  const visibleLetters = letters.filter((letter) => active.has(letter));

  return (
    // الحشوة السفلية بقدر شريط التبويب العائم، حتى لا تختبئ آخر الحروف تحته.
    <View
      className="w-8 flex-none items-center"
      style={{ paddingBottom: Math.max(insets.bottom, 12) + 76 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow items-center justify-center py-2">
        {visibleLetters.map((letter) => {
          const isSelected = selectedLetter === letter;

          return (
            <Pressable
              key={letter}
              onPress={() => onSelectLetter(letter)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`الانتقال إلى حرف ${letter}`}
              accessibilityState={{ selected: isSelected }}
              className={`min-h-[18px] w-8 items-center rounded-[4px] ${
                isSelected ? 'bg-cover' : ''
              }`}>
              <Text
                className={`font-sans-semibold text-[12px] leading-[18px] ${
                  isSelected ? 'text-cover-fg' : 'text-ink'
                }`}>
                {letter}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
