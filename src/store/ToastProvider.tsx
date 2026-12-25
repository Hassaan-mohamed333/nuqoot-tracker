import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/motion';
import { reportError } from '@/lib/alerts';
import { TAB_BAR_HEIGHT, tabBarMarginBottom } from '@/lib/tabBar';
import { toastDuration, type ToastOptions, type ToastState } from '@/utils/toast';

interface ToastApi {
  /** رسالة نجاح قصيرة، مع «تراجع» حيث يمكن عكس العملية. */
  show: (options: ToastOptions) => void;
}

const NOOP: ToastApi = { show: () => undefined };
const ToastContext = createContext<ToastApi>(NOOP);

/** خارج المزوّد يرجع دالة فارغة: شاشة تُختبر وحدها لا تنكسر. */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}

/**
 * رسالة واحدة في كل مرة تحلّ محلّ سابقتها، فوق شريط التبويب. تُعلن لقارئ
 * الشاشة (`polite`) ولا تسرق التركيز. الألوان من الرموز: حبر على ورق.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      counter.current += 1;
      setToast({ ...options, id: counter.current });
      timer.current = setTimeout(dismiss, toastDuration(Boolean(options.undo)));
    },
    [dismiss],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const runUndo = useCallback(async () => {
    const undo = toast?.undo;
    dismiss();
    if (!undo) return;
    try {
      await undo();
      show({ message: 'تم التراجع' });
    } catch (error) {
      reportError('تعذّر التراجع', error);
    }
  }, [dismiss, show, toast]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: tabBarMarginBottom(insets.bottom) + TAB_BAR_HEIGHT + 8,
          }}>
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            className="gap-3 min-h-[44px] flex-row items-center justify-between rounded-[8px] bg-ink px-4 py-3">
            <Text className="flex-1 text-right text-label font-sans-medium text-paper">
              {toast.message}
            </Text>
            {toast.undo ? (
              <PressableScale
                onPress={() => void runUndo()}
                accessibilityRole="button"
                accessibilityLabel="تراجع"
                activeScale={0.95}
                className="min-h-[44px] min-w-[44px] items-center justify-center px-2">
                <Text className="text-label font-sans-semibold text-cover">تراجع</Text>
              </PressableScale>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
