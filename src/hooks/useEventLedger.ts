import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';

import { fetchEventLedger, type EventLedger } from '@/lib/repository';
import { logStepFailure, userMessage } from '@/lib/supabaseError';

interface UseEventLedgerResult {
  data: EventLedger | null;
  /** عدد المشاركين المحفوظين: المصدر الواحد للعدّاد في شاشات المناسبة. */
  participantCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/** يجلب دفتر المناسبة الجماعي، ويعيد الجلب عند كل عودة إلى الشاشة. */
export function useEventLedger(eventId: string): UseEventLedgerResult {
  const [data, setData] = useState<EventLedger | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchEventLedger(eventId));
      setError(null);
    } catch (caught) {
      logStepFailure('تحميل دفتر المناسبة', caught);
      setError(userMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const participantCount = data?.participants.length ?? 0;

  return { data, participantCount, loading, error, refresh };
}
