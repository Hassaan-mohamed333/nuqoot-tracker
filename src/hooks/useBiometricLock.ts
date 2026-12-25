import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import {
  enrollBiometrics,
  forgetBiometrics,
  inspectBiometrics,
  promptBiometrics,
  type BiometricCapability,
} from '@/lib/biometrics';
import { BIOMETRIC_LOCK_KEY, readSecureFlag, writeSecureFlag } from '@/lib/secureFlag';

/**
 * حالة الحاجب، ثلاثية لا ثنائية.
 *
 * `unknown`: لم يُقرأ التفضيل بعد. كانت الحالة تبدأ «مفتوح» فتُرسم الشجرة
 * مكشوفة حتى ينتهي الفحص ثم يظهر الحاجب فوقها. الآن يُحجب المحتوى إلى أن
 * يُعرف الجواب.
 */
export type LockStatus = 'unknown' | 'locked' | 'unlocked';

export interface BiometricLock {
  /** null أثناء الفحص الأوّل. */
  capability: BiometricCapability | null;
  enabled: boolean;
  status: LockStatus;
  /** true حين يطلب الحاجب التحقّق (`status === 'locked'`). */
  locked: boolean;
  /** true أثناء نداء منتقي النظام. */
  checking: boolean;
  lastError: string | null;
  /** يفعّل القفل أو يطفئه، بعد تحقّق ناجح عند التفعيل. */
  setEnabled: (next: boolean) => Promise<boolean>;
  /** يطلب التحقّق لفكّ القفل الحالي. */
  unlock: () => Promise<void>;
}

export interface BiometricLockOptions {
  /**
   * دخول تفاعلي تمّ للتوّ في هذا التشغيل: صاحبه أثبت هويّته بكلمة المرور
   * قبل لحظة، فلا يُطلب منه القفل فوراً. القفل يبقى مفعَّلاً ويعود بعد
   * الغياب كعادته.
   */
  skipInitialLock?: boolean;
}

/** بعد هذه المدّة في الخلفية يعود القفل. */
const RELOCK_AFTER_MS = 30_000;

/**
 * قفل التطبيق الحيوي: التفضيل، والحالة، وإعادة القفل عند العودة.
 *
 * مهلة قبل إعادة القفل عمداً: تبديل التطبيق لنسخ رقم أو قراءة رسالة
 * فعلٌ متكرّر، وطلب البصمة بعد ثانيتين من الغياب يجعل الميزة عبئاً
 * يُطفئه المستخدم. نصف دقيقة تكفي لذلك ولا تكفي لمن التقط الهاتف.
 */
export function useBiometricLock(options: BiometricLockOptions = {}): BiometricLock {
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [enabled, setEnabledState] = useState(false);
  // الويب كما كان: يبدأ مفتوحاً ويُقفل بعد الفحص. الهاتف يبدأ محجوباً.
  const [status, setStatus] = useState<LockStatus>(
    Platform.OS === 'web' ? 'unlocked' : 'unknown',
  );
  const [checking, setChecking] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  /** لحظة دخول الخلفية، لقياس الغياب. */
  const leftAt = useRef<number | null>(null);
  /** يمنع نداءين متوازيين لمنتقي النظام. */
  const busy = useRef(false);
  /** يُقرأ مرّة عند التركيب: ما يتغيّر بعده لا يخصّ الفحص الأوّل. */
  const skipInitialLock = useRef(options.skipInitialLock === true);

  useEffect(() => {
    // الويب: لا قراءة لعلم القفل ولا فحص عتاد. القفل للهاتف وحده.
    if (Platform.OS === 'web') return;

    let cancelled = false;

    void (async () => {
      const inspecting = inspectBiometrics();
      const stored = await readSecureFlag(BIOMETRIC_LOCK_KEY);
      if (cancelled) return;

      // من لم يفعّل القفل لا ينتظر فحص العتاد: الحجب عنده بطول قراءة
      // التفضيل وحدها.
      if (!stored) setStatus('unlocked');

      const found = await inspecting;
      if (cancelled) return;

      setCapability(found);
      // تفضيلٌ مفعَّل على جهازٍ لم يعد يدعم القفل لا يُقفل التطبيق:
      // مسحُ البصمة من إعدادات النظام كان سيحبس صاحبه خارج دفتره.
      const active = stored && found.available;
      setEnabledState(active);
      setStatus(active && !skipInitialLock.current ? 'locked' : 'unlocked');
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const result = await promptBiometrics();
      if (result.ok) {
        // منتقي النظام نفسه يُخرج التطبيق من `active`؛ غيابٌ سببه المنتقي
        // لا يُحسب غياباً.
        leftAt.current = null;
        setStatus('unlocked');
        setLastError(null);
      } else {
        setLastError(result.message);
      }
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, []);

  /*
   * الطلب التلقائي: مرّة واحدة عند كل ظهور للحاجب، فلا يحتاج صاحب الجهاز
   * ضغطةً ليرى منتقي البصمة. لو ألغى أو فشل تبقى الحالة `locked` فلا
   * يُعاد الطلب من تلقائه، والزرّ يعيده.
   *
   * الهاتف وحده: WebAuthn في المتصفّح تشترط لمسة مستخدم، والويب لا يتغيّر.
   */
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (status === 'locked') void unlock();
  }, [status, unlock]);

  const setEnabled = useCallback(async (next: boolean): Promise<boolean> => {
    if (busy.current) return false;

    if (!next) {
      setEnabledState(false);
      setStatus('unlocked');
      setLastError(null);
      forgetBiometrics();
      await writeSecureFlag(BIOMETRIC_LOCK_KEY, false);
      return true;
    }

    busy.current = true;
    setChecking(true);
    try {
      // التفعيل يمرّ بتحقّق: من لا يستطيع فتح القفل الآن لن يستطيع
      // فتحه بعد إغلاق التطبيق، وتفعيلُه له حبسٌ مؤجَّل.
      const result = await enrollBiometrics();
      if (!result.ok) {
        setLastError(result.message);
        return false;
      }
      leftAt.current = null;
      setEnabledState(true);
      setStatus('unlocked');
      setLastError(null);
      await writeSecureFlag(BIOMETRIC_LOCK_KEY, true);
      return true;
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus) => {
        // منتقي النظام مفتوح: تغيّر الحالة منه لا من مغادرة المستخدم.
        // بدون هذا يُعاد القفل فور نجاح تحقّقٍ طال أكثر من المهلة.
        if (Platform.OS !== 'web' && busy.current) {
          leftAt.current = null;
          return;
        }

        if (state === 'active') {
          const away = leftAt.current;
          leftAt.current = null;
          if (away !== null && Date.now() - away >= RELOCK_AFTER_MS) {
            setLastError(null);
            setStatus('locked');
          }
          return;
        }
        // `inactive` في iOS يقع عند سحب مركز التحكّم أيضاً، فنقيس من
        // أوّل خروج ولا نعيد ضبط العدّاد مع كل تغيّر.
        if (leftAt.current === null) leftAt.current = Date.now();
      },
    );

    return () => subscription.remove();
  }, [enabled]);

  return {
    capability,
    enabled,
    status,
    locked: status === 'locked',
    checking,
    lastError,
    setEnabled,
    unlock,
  };
}
