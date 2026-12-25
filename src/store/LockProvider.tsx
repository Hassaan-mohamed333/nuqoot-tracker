import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { BiometricGate, LockCover } from '@/components/BiometricGate';
import { useBiometricLock, type BiometricLock } from '@/hooks/useBiometricLock';
import { confirmAction, reportError } from '@/lib/alerts';
import { APP_NAME } from '@/lib/brand';
import { logger } from '@/lib/logger';
import { forgetBiometrics } from '@/lib/biometrics';
import {
  BIOMETRIC_LOCK_KEY,
  biometricOfferKey,
  readSecureFlag,
  writeSecureFlag,
} from '@/lib/secureFlag';
import { useAuth } from '@/store/AuthProvider';

const LockContext = createContext<BiometricLock | null>(null);

/** القفل الحيوي للهاتف وحده. على الويب لا مزوّد ولا حاجب (انظر LockProvider). */
const NATIVE = Platform.OS !== 'web';

/**
 * حالة القفل الحيوي، ومكان الحاجب.
 *
 * المزوّد يعلو التطبيق كلّه: الحاجب يجب أن يغطّي كل شاشة وكل ورقة
 * مفتوحة، وشاشة الإعدادات تحتاج الحالة نفسها لتعرض المفتاح — فمصدرٌ
 * واحد لا نسختان تتباعدان.
 *
 * **الإقلاع البارد على الهاتف:** الشجرة لا تُركَّب حتى تصير الحالة
 * `unlocked` أوّل مرّة؛ قبلها يُرسم وجه الحاجب مكانها. فلا إطار يظهر فيه
 * المحتوى، ولا يُجلب الدفتر إلى الذاكرة قبل التحقّق. ومن لا قفل عنده
 * ينتظر قراءة التفضيل وحدها. بعد أوّل فتح تبقى الشجرة مركّبة، والقفل
 * العائد بعد غياب يحجبها بنافذة (`BiometricGate`) فلا تضيع حالتها.
 */
export function LockProvider({ children }: { children: React.ReactNode }) {
  // المنصّة قبل أي تفضيل مخزَّن: على الويب لا نقرأ علم القفل ولا نبني الحاجب.
  if (!NATIVE) return <WebPassThrough>{children}</WebPassThrough>;
  return <NativeLockProvider>{children}</NativeLockProvider>;
}

/**
 * الويب: لا قفل. السياق `null` فتختفي بطاقة الإعداد من صفحة الحساب، ويُمسح
 * أي علم قفل خزّنته نسخةٌ سابقة (والاعتماد WebAuthn المحفوظ معه) كي لا
 * يبقى أحد محبوساً بعلمٍ وُضع قبل هذا الإصلاح.
 */
function WebPassThrough({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void writeSecureFlag(BIOMETRIC_LOCK_KEY, false);
    forgetBiometrics();
  }, []);
  return <LockContext.Provider value={null}>{children}</LockContext.Provider>;
}

function NativeLockProvider({ children }: { children: React.ReactNode }) {
  const { session, authDisabled, freshLogin, userId, signOutThisDevice } = useAuth();
  const lock = useBiometricLock({ skipInitialLock: NATIVE && freshLogin });

  const [revealed, setRevealed] = useState(!NATIVE);
  if (!revealed && lock.status === 'unlocked') setRevealed(true);

  /**
   * مخرج كلمة المرور من الحاجب.
   *
   * خروجٌ من هذا الجهاز وحده (`scope: 'local'`): من نسي بصمته على هاتفه
   * لا يُطرد من حاسوبه. ومعه يُطفأ تفضيل القفل، فيعود بكلمة المرور إلى
   * تطبيق مفتوح لا إلى الحاجب نفسه.
   */
  const usePassword = useCallback(() => {
    void (async () => {
      const approved = await confirmAction({
        title: 'الدخول بكلمة المرور',
        message:
          'ستخرج من حسابك على هذا الجهاز وحده ثم تسجّل الدخول من جديد. بياناتك على الخادم كما هي.',
        confirmLabel: 'متابعة',
      });
      if (!approved) return;
      try {
        await signOutThisDevice();
        // لا تنقّل يدوي: `AppGate` يعرض شاشة الدخول فور اختفاء الجلسة.
      } catch (error) {
        reportError('تعذّر الخروج', error);
      }
    })();
  }, [signOutThisDevice]);

  // بلا حساب على الخادم (الوضع المحلي) لا شاشة دخول يُعاد إليها، والخروج
  // هناك يمسح الدفتر الوحيد. فلا مخرج كلمة مرور.
  const onUsePassword =
    NATIVE && session !== null && !authDisabled ? usePassword : undefined;

  /*
   * عرض القفل بعد الدخول التفاعلي، مرّة واحدة لكل حساب على هذا الجهاز.
   *
   * العلامة تُكتب قبل الحوار: من أغلق التطبيق والحوار مفتوح عُرض عليه،
   * ولا يُعاد عليه. ومن رفض يبقى رافضاً. أما من فعّل فتُمحى علامته:
   * القفل المفعَّل نفسه يمنع العرض، ولو أُطفئ بخروجٍ لاحق عُرض من جديد.
   *
   * والتفعيل بـ `lock.setEnabled(true)`، وهو مسار مفتاح صفحة الحساب
   * نفسه: لا يُحفظ التفضيل إلا بعد تحقّق ناجح بالبصمة.
   */
  const offerStarted = useRef(false);
  const { status, enabled, setEnabled } = lock;
  const available = lock.capability?.available === true;
  useEffect(() => {
    if (!NATIVE || !freshLogin || !userId || offerStarted.current) return;
    if (status !== 'unlocked' || !available || enabled) return;
    offerStarted.current = true;

    void (async () => {
      const key = biometricOfferKey(userId);
      try {
        if (await readSecureFlag(key)) return;
        await writeSecureFlag(key, true);

        const approved = await confirmAction({
          title: 'قفل بالبصمة',
          message: `هل تريد قفل ${APP_NAME} ببصمتك أو وجهك؟ يُطلب التحقّق عند فتح التطبيق، ويمكنك تغيير ذلك من صفحة الحساب.`,
          confirmLabel: 'تفعيل',
          cancelLabel: 'ليس الآن',
        });
        if (!approved) return;

        if (await setEnabled(true)) await writeSecureFlag(key, false);
      } catch (error) {
        // العرض مجاملة لا وظيفة: تعذّر التخزين لا يستحق حواراً.
        logger.warn('lock', 'تعذّر عرض القفل بعد الدخول', error);
      }
    })();
  }, [freshLogin, userId, status, available, enabled, setEnabled]);

  const covering = NATIVE && !revealed;

  return (
    <LockContext.Provider value={lock}>
      {covering ? (
        <LockCover lock={lock} onUsePassword={onUsePassword} />
      ) : (
        <>
          {children}
          <BiometricGate lock={lock} onUsePassword={onUsePassword} />
        </>
      )}
    </LockContext.Provider>
  );
}

/** حالة القفل، أو `null` خارج المزوّد (فلا تُعرض بطاقة الإعداد). */
export function useLock(): BiometricLock | null {
  return useContext(LockContext);
}
