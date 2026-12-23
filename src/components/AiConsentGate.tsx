import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';

import { Button, Card, Sheet } from '@/components/ui';
import { logger } from '@/lib/logger';
import {
  AI_CONSENT_ACCEPT,
  AI_CONSENT_BODY,
  AI_CONSENT_DECLINE,
  AI_CONSENT_DECLINE_NOTE,
  AI_CONSENT_TITLE,
  acceptAiConsent,
  hasAcceptedAiConsent,
  type PolicyStore,
} from '@/lib/policy';

const store: PolicyStore = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
};

/**
 * بوّابة موافقة الذكاء الاصطناعي الخارجي، مرةً واحدة.
 *
 * `ensureConsent()` تُرجع true إن وافق (الآن أو من قبل) وfalse إن رفض.
 * الرفض لا يُخزَّن ولا يرمي: المنادي يكمل بمسار يدوي، وتُسأل مجدداً
 * عند المحاولة التالية. ارسم `gate` مرةً في الشاشة.
 */
export function useAiConsent() {
  const [visible, setVisible] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const settle = useCallback((ok: boolean) => {
    setVisible(false);
    resolver.current?.(ok);
    resolver.current = null;
  }, []);

  const ensureConsent = useCallback(async (): Promise<boolean> => {
    if (await hasAcceptedAiConsent(store)) return true;
    return new Promise<boolean>((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setVisible(true);
    });
  }, []);

  const handleAccept = useCallback(async () => {
    try {
      await acceptAiConsent(store);
    } catch (error) {
      // تخزين متعذّر: لا نحجب من وافق الآن، وسنسأله ثانيةً لاحقاً.
      logger.warn('policy', 'تعذّر حفظ موافقة الذكاء الاصطناعي', error);
    }
    settle(true);
  }, [settle]);

  const gate = (
    <Sheet visible={visible} onClose={() => settle(false)} title={AI_CONSENT_TITLE}>
      <Card variant="recess" animate={false}>
        <Text className="text-right text-body text-ink">{AI_CONSENT_BODY}</Text>
      </Card>
      <Text className="mt-2 text-right text-caption text-ink-soft">
        {AI_CONSENT_DECLINE_NOTE}
      </Text>
      <Button title={AI_CONSENT_ACCEPT} onPress={() => void handleAccept()} className="mt-4" />
      <Button
        title={AI_CONSENT_DECLINE}
        variant="ghost"
        onPress={() => settle(false)}
        className="mt-2"
      />
    </Sheet>
  );

  return { ensureConsent, gate };
}
