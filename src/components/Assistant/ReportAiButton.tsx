import React, { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '@/components/ui';
import type { AiReportSurface } from '@/lib/aiReports';
import { reportError } from '@/lib/alerts';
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
    <Button
      title="أبلغ عن ردّ غير مناسب"
      variant="ghost"
      size="sm"
      block={false}
      loading={sending}
      onPress={() => void handlePress()}
    />
  );
}
