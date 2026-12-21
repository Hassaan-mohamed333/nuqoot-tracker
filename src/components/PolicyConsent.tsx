import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, CheckRow, Sheet } from '@/components/ui';
import { logger } from '@/lib/logger';
import { palette } from '@/lib/palette';
import {
  POLICY_ACCEPT_LABEL,
  POLICY_CTA,
  POLICY_INTRO,
  POLICY_SECTIONS,
  POLICY_TITLE,
  acceptPolicy,
  canAcceptPolicy,
  hasAcceptedPolicy,
  isScrolledToEnd,
  type PolicyStore,
} from '@/lib/policy';

/** على الويب AsyncStorage هو localStorage، فالمفتاح هناك حرفياً. */
const store: PolicyStore = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
};

/** نصّ السياسة وحده، يُستعمل في الشاشة الأولى وفي المراجعة. */
function PolicyText() {
  return (
    <>
      <Text className="text-right text-body text-ink-soft">{POLICY_INTRO}</Text>
      {POLICY_SECTIONS.map((section) => (
        <View key={section.title} className="mt-5">
          <Text className="text-right text-body font-sans-semibold text-ink">
            {section.title}
          </Text>
          <Text
            className="mt-1 text-right text-body text-ink-soft"
            style={{ lineHeight: 24 }}>
            {section.body}
          </Text>
        </View>
      ))}
    </>
  );
}

/** ملخّص الشاشة الأولى؛ النصّ الملزِم كامل خلف «التفاصيل». */
const POLICY_SUMMARY = [
  'نستخدم ما تُدخله من جهات وحركات ومناسبات وإيصالات.',
  'يُحفظ على جهازك، وقد يُزامَن مع حسابك إن سجّلت الدخول.',
];

/**
 * يحجب التطبيق كلّه حتى توافق صراحةً.
 *
 * لا زرّ إغلاق ولا رجوع: الخروج من الشاشة بلا موافقة يعيد عرضها لأنها
 * ليست نافذة فوق التطبيق بل بديل عنه ما دام المفتاح غائباً.
 */
export function PolicyGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'needed' | 'accepted'>(
    'loading',
  );

  useEffect(() => {
    let alive = true;
    void hasAcceptedPolicy(store).then((accepted) => {
      if (alive) setStatus(accepted ? 'accepted' : 'needed');
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleAccept = useCallback(async () => {
    try {
      await acceptPolicy(store);
    } catch (error) {
      // تخزين متعذّر: لا نحبس من وافق، لكن ستُعرض الشاشة ثانيةً لاحقاً.
      logger.warn('policy', 'تعذّر حفظ الموافقة', error);
    }
    setStatus('accepted');
  }, []);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }
  if (status === 'needed') {
    return <PolicyConsentScreen onAccept={handleAccept} />;
  }
  return <>{children}</>;
}

function PolicyConsentScreen({ onAccept }: { onAccept: () => void }) {
  const insets = useSafeAreaInsets();
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [checked, setChecked] = useState(false);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const markRead = useCallback(() => setScrolledToEnd(true), []);
  const enabled = canAcceptPolicy(scrolledToEnd, checked);

  return (
    <View
      className="flex-1 bg-paper"
      style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
      <ScrollView className="flex-1" contentContainerClassName="gap-2 px-4 pb-6">
        <Text className="text-right font-display text-title text-ink">{POLICY_TITLE}</Text>
        {POLICY_SUMMARY.map((line) => (
          <Text key={line} className="text-right text-body text-ink-soft">
            {line}
          </Text>
        ))}
        <Button
          title="التفاصيل"
          variant="ghost"
          size="sm"
          block={false}
          onPress={() => setDetailsVisible(true)}
        />
      </ScrollView>

      <PolicyReviewSheet
        visible={detailsVisible}
        onClose={() => setDetailsVisible(false)}
        onReadToEnd={markRead}
      />

      <View className="px-4 pt-2">
        <CheckRow
          label={POLICY_ACCEPT_LABEL}
          checked={checked}
          onToggle={() => setChecked((v) => !v)}
        />
        <Button
          title={POLICY_CTA}
          onPress={onAccept}
          disabled={!enabled}
          disabledReason="علّم الموافقة الأول"
          className="mt-2"
        />
      </View>
    </View>
  );
}

/**
 * نصّ السياسة كاملاً في ورقة تُغلق متى شئت: من «التفاصيل» في الشاشة الأولى
 * ومن الإعدادات. `onReadToEnd` يُنادى حين يبلغ التمرير نهاية النص.
 */
export function PolicyReviewSheet({
  visible,
  onClose,
  onReadToEnd,
}: {
  visible: boolean;
  onClose: () => void;
  onReadToEnd?: () => void;
}) {
  const viewportHeight = useRef(0);
  const contentHeight = useRef(0);

  // نصٌّ يتّسع له الإطار بلا تمرير يُعدّ مقروءاً.
  function check(offsetY: number) {
    if (
      contentHeight.current > 0 &&
      isScrolledToEnd({
        contentOffsetY: offsetY,
        viewportHeight: viewportHeight.current,
        contentHeight: contentHeight.current,
      })
    ) {
      onReadToEnd?.();
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={POLICY_TITLE}>
      <ScrollView
        style={{ maxHeight: 420 }}
        contentContainerClassName="pb-4"
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
          check(e.nativeEvent.contentOffset.y)
        }
        scrollEventThrottle={64}
        onLayout={(e: LayoutChangeEvent) => {
          viewportHeight.current = e.nativeEvent.layout.height;
          check(0);
        }}
        onContentSizeChange={(_, h) => {
          contentHeight.current = h;
          check(0);
        }}>
        <PolicyText />
      </ScrollView>
      <Button title="إغلاق" variant="outline" onPress={onClose} className="mt-2" />
    </Sheet>
  );
}
