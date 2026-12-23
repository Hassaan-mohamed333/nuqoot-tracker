import React, { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { PressableScale } from '@/components/motion';
import type { AiReportSurface } from '@/lib/aiReports';
import { reportError } from '@/lib/alerts';
import { palette } from '@/lib/palette';
import { reportAiResponse } from '@/lib/repository';

/**
 * «أبلغ عن ردّ غير مناسب» تحت كل محتوى مولَّد.
 *
 * بعد نجاح التسجيل يحلّ التأكيد محلّ الزرّ: سطرٌ في مكانه لا حوار فوق
 * ورقة المساعد، ولا بلاغ مكرَّر بضغطة ثانية.
 */
export function ReportAiButton({
  surface,
  text,
}: {
  surface: AiReportSurface;
  text: string;
}) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handlePress() {
    setSending(true);
    try {
      await reportAiResponse(surface, text);
      setSent(true);
    } catch (error) {
      reportError('تعذّر تسجيل البلاغ', error);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <Text
        accessibilityLiveRegion="polite"
        className="mt-2 text-right text-caption text-ink-soft">
        اتسجّل البلاغ.
      </Text>
    );
  }

  return (
    <PressableScale
      onPress={sending ? undefined : () => void handlePress()}
      disabled={sending}
      accessibilityRole="button"
      accessibilityLabel="أبلغ عن ردّ غير مناسب"
      accessibilityState={{ disabled: sending, busy: sending }}
      activeScale={0.955}
      className="mt-2 min-h-[44px] items-center justify-center self-start rounded-[8px] border border-rule-strong px-4 py-2">
      {sending ? (
        <ActivityIndicator size="small" color={palette.ink} />
      ) : (
        <Text className="text-center text-caption font-sans-semibold text-ink">
          أبلغ عن ردّ غير مناسب
        </Text>
      )}
    </PressableScale>
  );
}
