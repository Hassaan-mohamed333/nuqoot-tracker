import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { authThrottle } from '@/lib/authThrottle';
import { captchaToken } from '@/lib/captcha';
import { logger } from '@/lib/logger';
import type { RateLimitAction } from '@/lib/rateLimit';
import { clearLocalData } from '@/lib/storage';
import {
  isSupabaseKeyError,
  isSupabaseUnconfigured,
  markSupabaseKeyRejected,
  setSessionPresent,
  OAUTH_URL_PARAMS,
  requireSupabase,
  supabase,
  supabaseConfigIssue,
  type SupabaseConfigIssue,
} from '@/lib/supabase';
import { clearBiometricLock } from '@/lib/secureFlag';
import { logStepFailure, userMessage } from '@/lib/supabaseError';
import { checkEmail, checkPassword, ValidationError } from '@/lib/validation';
import { validateEmailChange, validatePasswordChange } from '@/utils/credentialChange';

// يُغلق نافذة المصادقة المنبثقة على الويب عند العودة.
WebBrowser.maybeCompleteAuthSession();

/**
 * وجهة العودة بعد موافقة Google.
 *
 * على الويب: أصل الصفحة نفسه، ليقرأ supabase-js الرمز من العنوان.
 * على المنصات الأصلية: رابط عميق بمخطط التطبيق (nuqoot://) — أو exp://
 * داخل Expo Go، وهو ما تتكفّل به createURL تلقائياً.
 */
function oauthRedirectTo(): string {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return '';
    // الأصل وحده يُسقط المسار: تطبيق يُقدَّم تحت مسار فرعي يعود إلى جذر
    // النطاق فيضيع. ولا نمرّر البحث ولا الجزء: يضيف إليهما supabase-js
    // معاملاته (`sb_flow_id`) بنفسه.
    return `${window.location.origin}${window.location.pathname}`;
  }
  return Linking.createURL('auth/callback');
}

/**
 * وجهة العودة من رابط استرجاع كلمة المرور.
 *
 * على الويب: نفس أصل الصفحة ومسارها كـ OAuth، فيعالجه `completeWebOAuth`
 * نفسه (الرمز `code` واحد في الحالتين). على الموبايل: nuqoot://auth/reset.
 * يجب إضافتها إلى Redirect URLs في Supabase.
 */
function resetRedirectTo(): string {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }
  return Linking.createURL('auth/reset');
}

/**
 * يمسح معاملات OAuth من شريط العنوان بعد معالجتها.
 *
 * بدون هذا يبقى `code` في العنوان، وهو أحادي الاستعمال: أي إعادة تحميل
 * تعيد محاولة تبديله فترجع 401، فتبدو المصادقة معطّلة وهي ليست كذلك.
 */
function clearOAuthParamsFromUrl(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let touched = false;
    for (const key of OAUTH_URL_PARAMS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        touched = true;
      }
    }
    if (!touched) return;
    window.history.replaceState({}, '', url.toString());
  } catch (error) {
    logStepFailure('تنظيف معاملات العنوان', error);
  }
}

/** نتيجة محاولة إكمال OAuth: رسالة للعرض، وهل كان السبب المفتاح نفسه. */
interface OAuthFailure {
  message: string;
  /** true عندما رفض الخادم المفتاح العام لا بيانات المستخدم. */
  keyRejected: boolean;
}

/**
 * يُكمل عودة OAuth على الويب: يُبدّل `code` بجلسة مرّة واحدة.
 *
 * يُرجع سبب الفشل بدل ابتلاعه، لأن الصمت هنا يعني شاشة دخول بلا تفسير.
 * ومعرّف التدفّق (`sb_flow_id`) يقرأه supabase-js من العنوان نفسه، فيجب
 * ألا يُنظَّف العنوان قبل التبديل.
 */
async function completeWebOAuth(
  client: NonNullable<typeof supabase>,
): Promise<OAuthFailure | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;

  const params = new URL(window.location.href).searchParams;
  const code = params.get('code');
  const providerError =
    params.get('error_description') ?? params.get('error') ?? null;

  if (!code && !providerError) return null;

  try {
    if (providerError) {
      logger.warn('auth', 'المزوّد أعاد خطأ أثناء العودة.');
      return { message: providerError, keyRejected: false };
    }
    if (!code) return null;

    logger.debug('auth', 'تبديل رمز OAuth بجلسة…');
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) {
      logStepFailure('تبديل رمز OAuth بجلسة', error);
      return {
        message: userMessage(error),
        keyRejected: isSupabaseKeyError(error),
      };
    }

    logger.debug('auth', 'تمّ التبديل، الجلسة جاهزة.');
    return null;
  } catch (error) {
    logStepFailure('تبديل رمز OAuth بجلسة', error);
    return {
      message: userMessage(error),
      keyRejected: isSupabaseKeyError(error),
    };
  } finally {
    // ينظَّف في الحالتين: الرمز استُهلك على الخادم حتى لو فشلنا بعده.
    clearOAuthParamsFromUrl();
  }
}

/**
 * أقصى انتظار لاستعادة الجلسة عند الإقلاع.
 *
 * أقصر من مهلة الشبكة في العميل عمداً: حتى لو تعثّر الطلب نعرض شاشة
 * الدخول بدل إبقاء المستخدم أمام شاشة تحميل. إن عادت الجلسة بعد ذلك
 * يلتقطها onAuthStateChange فينتقل التطبيق إلى الداخل تلقائياً.
 */
const SESSION_RESTORE_TIMEOUT_MS = 8000;

/**
 * أقصى انتظار لتبديل رمز OAuth بجلسة.
 *
 * أقصر بكثير من مهلة الشبكة العامة (45 ثانية): تلك وُضعت لدوال الحافة
 * البطيئة، وتطبيقها هنا يعني شاشة إقلاع معلّقة قرابة الدقيقة أمام من عاد
 * للتوّ من Google.
 */
const OAUTH_EXCHANGE_TIMEOUT_MS = 15000;

/** هل ما زال العنوان يحمل رمز OAuth؟ (بعد نجاح التبديل يُنظَّف). */
function hasPendingOAuthCode(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  return new URL(window.location.href).searchParams.has('code');
}

/** يعيد null إذا تجاوز الوعد المهلة، بدل أن يبقى معلّقاً. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** معرّف المستخدم الحالي، وهو ما تعتمد عليه سياسات RLS. */
  userId: string | null;
  /** true أثناء استعادة الجلسة المحفوظة عند الإقلاع. */
  loading: boolean;
  /** رسالة تظهر عندما تفشل استعادة الجلسة أو تتجاوز المهلة. */
  initError: string | null;
  /** يتخطى انتظار الاستعادة يدوياً (زر «متابعة» في شاشة الإقلاع). */
  continueWithoutSession: () => void;
  /**
   * خلل في إعداد الاتصال، إن وُجد.
   *
   * غير `initError`: هذا عطب دائم في الإعداد لا تعثّر عابر، ولا يُصلحه
   * تكرار المحاولة. وجودُه يعني أن أزرار الدخول كلها ستفشل.
   */
  configIssue: SupabaseConfigIssue | null;
  /** ينتقل إلى الوضع المحلي التجريبي رغم عطب الإعداد. */
  continueInDemoMode: () => void;
  /**
   * true عندما يعمل التطبيق بلا Supabase (وضع محلي)، فلا حاجة لتسجيل الدخول.
   */
  authDisabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** يعيد true إذا لزم تأكيد البريد قبل إنشاء الجلسة. */
  signUpWithEmail: (email: string, password: string) => Promise<boolean>;
  /** دخول عبر Google. يرمي خطأً واضحاً عند الإلغاء أو الفشل. */
  signInWithGoogle: () => Promise<void>;
  /** خروج من هذا الجهاز وحده؛ الجلسات الأخرى تبقى (`signOutOthers` تطردها). */
  signOut: () => Promise<void>;
  /**
   * خروجٌ من هذا الجهاز وحده (`scope: 'local'`): الجلسات على الأجهزة
   * الأخرى تبقى. لمخرج كلمة المرور في حاجب القفل (وزرّ الخروج العام صار محلياً أيضاً).
   */
  signOutThisDevice: () => Promise<void>;
  /**
   * true إن بدأت هذه الجلسة بدخول تفاعلي في هذا التشغيل (كلمة مرور، حساب
   * Google، أو كلمة مرور جديدة بعد الاسترجاع) لا باستعادة جلسة محفوظة.
   * يقرأها قفل البصمة: من أثبت هويّته للتوّ لا يُطلب منه القفل فوراً.
   */
  freshLogin: boolean;
  /**
   * يُبطل كل الجلسات الأخرى لهذا الحساب ويُبقي جلسة هذا الجهاز.
   * يرمي عند فشل الخادم: الصمت هنا يوهم المستخدم أن الدخيل طُرد.
   */
  signOutOthers: () => Promise<void>;
  /**
   * true بعد فتح رابط الاسترجاع: الجلسة مخفيّة عن التطبيق حتى تُحفظ كلمة
   * مرور جديدة، فتعرض البوابة شاشة الدخول بنموذج كلمة المرور الجديدة.
   */
  recovering: boolean;
  /** يرسل رابط الاسترجاع. الردّ واحد سواء وُجد البريد أم لا (لا تعداد). */
  requestPasswordReset: (email: string) => Promise<void>;
  /** يحفظ كلمة المرور الجديدة ويُنهي حالة الاسترجاع. */
  updatePassword: (password: string) => Promise<void>;
  /** ضيف يربط بريداً وكلمة مرور: يُرسل رمز تأكيد إلى البريد. */
  linkEmail: (email: string, password: string) => Promise<void>;
  /** يؤكّد رمز البريد؛ الحساب يبقى بنفس user_id فلا نقل بيانات. */
  confirmEmailLink: (email: string, token: string) => Promise<void>;
  /** مستخدم مسجَّل يغيّر كلمة مروره: يُتحقَّق من الحالية أولاً. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /**
   * يطلب تغيير البريد: يُتحقَّق من كلمة المرور الحالية، ثم يُرسَل رابط
   * تأكيد. البريد لا يتغيّر قبل الضغط عليه. يعيد العنوان الجديد المطبَّع.
   */
  changeEmail: (currentPassword: string, newEmail: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * يدير جلسة Supabase: يستعيدها عند الإقلاع، ويتابع تغيّراتها، ويوفّر
 * دوال الدخول والخروج. الجلسة محفوظة في AsyncStorage عبر إعداد العميل.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [freshLogin, setFreshLogin] = useState(false);
  /**
   * true أثناء محاولة دخول تفاعلية. يُرفع قبل النداء لا بعده: حدث
   * SIGNED_IN يصل داخل النداء نفسه، فيُقرأ العلَم هناك وتُضبط `freshLogin`
   * في الدفعة نفسها مع الجلسة، قبل أن تُركَّب الشجرة ويُفحص القفل.
   */
  const interactiveSignIn = useRef(false);
  /** رموز الاسترجاع المعالَجة: الرمز أحادي الاستعمال والرابط قد يصل مرّتين. */
  const handledResetCodes = useRef(new Set<string>());

  /*
   * حضور الجلسة يُنشر إلى طبقة الاتصال.
   *
   * المستودع يقرّر بها أيكتب على الخادم أم على الجهاز: RLS تربط كل صفّ
   * بـ `auth.uid()`، فبلا جلسة يردّ الخادم صفراً من الصفوف على كل
   * تحديث — وهو ما كان يُرى «تعذّرت الأرشفة» في وضع التجربة.
   */
  useEffect(() => {
    setSessionPresent(session !== null && !recovering);
  }, [session, recovering]);
  // بلا عميل لا شيء يُستعاد: نبدأ جاهزين بدل وميض شاشة إقلاع.
  const [loading, setLoading] = useState(supabase !== null);
  const [initError, setInitError] = useState<string | null>(null);
  const [configIssue, setConfigIssue] = useState<SupabaseConfigIssue | null>(
    () => supabaseConfigIssue(),
  );
  const [demoMode, setDemoMode] = useState(false);

  const continueWithoutSession = useCallback(() => setLoading(false), []);
  const continueInDemoMode = useCallback(() => setDemoMode(true), []);

  /**
   * يُسقط الاتصال عندما يكون سبب الفشل المفتاحَ نفسه.
   *
   * يُعيد true ليعرف المستدعي أنه لا داعي لرسالة خطأ ثانية: لافتة
   * الإعداد تشرح العطب وتعرض المخرج.
   */
  const registerKeyRejection = useCallback((error: unknown): boolean => {
    if (!isSupabaseKeyError(error)) return false;
    markSupabaseKeyRejected();
    setConfigIssue('rejected-key');
    return true;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const client = supabase;
    let active = true;

    // الاشتراك أولاً: لو تأخّر getSession أو تجاوز المهلة، يصل حدث
    // INITIAL_SESSION لاحقاً فيستأنف التطبيق من تلقاء نفسه.
    const { data: subscription } = client.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!active) return;
        // علَم متزامن فقط: لا نداء على Supabase داخل هذه الدالة (قفل داخلي).
        if (event === 'PASSWORD_RECOVERY') setRecovering(true);
        if (event === 'SIGNED_IN' && interactiveSignIn.current) {
          setFreshLogin(true);
        }
        if (event === 'SIGNED_OUT') {
          setRecovering(false);
          setFreshLogin(false);
          // الجلسة انتهت (خروج، أو إبطال من جهاز آخر، أو رمز تجديد مرفوض):
          // تفضيل القفل لا يُورَّث للحساب التالي. ليس نداءً على Supabase.
          void clearBiometricLock();
        }
        setSession(nextSession);
        setInitError(null);
        setLoading(false);
      },
    );

    async function restoreSession() {
      try {
        // قبل أي شيء: إن كنّا عائدين للتوّ من المزوّد فالجلسة تُبنى من
        // الرمز، وقراءةُ جلسة قديمة قبله بلا معنى.
        const oauthFailure = await withTimeout(
          completeWebOAuth(client),
          OAUTH_EXCHANGE_TIMEOUT_MS,
        );
        if (!active) return;
        if (oauthFailure === null && hasPendingOAuthCode()) {
          // null من withTimeout تعني تجاوز المهلة لا نجاحاً؛ نميّزها ببقاء
          // الرمز في العنوان، إذ ينظّفه completeWebOAuth عند انتهائه.
          setInitError('تأخّر إكمال تسجيل الدخول. حاول مرّة أخرى.');
        } else if (oauthFailure) {
          if (oauthFailure.keyRejected) {
            // المفتاح نفسه مرفوض: قراءة الجلسة بعده ستفشل كذلك، واللافتة
            // تشرح العطب وتعرض المخرج المحلي. لا داعي لرسالة ثانية.
            markSupabaseKeyRejected();
            setConfigIssue('rejected-key');
            return;
          }
          setInitError(`تعذّر إكمال تسجيل الدخول: ${oauthFailure.message}`);
        }

        const result = await withTimeout(
          client.auth.getSession(),
          SESSION_RESTORE_TIMEOUT_MS,
        );
        if (!active) return;

        if (result === null) {
          setInitError('تعذّر التحقق من الجلسة في الوقت المتاح.');
          return;
        }
        if (result.error) throw result.error;

        setSession(result.data.session);
      } catch (error) {
        if (!active) return;
        logStepFailure('استعادة الجلسة', error);
        if (!registerKeyRejection(error)) {
          setInitError(
            `تعذّر استعادة جلستك السابقة: ${userMessage(error)}`,
          );
        }
      } finally {
        // مهما حدث — نجاح أو خطأ أو مهلة — لا تبقى شاشة الإقلاع معلّقة.
        if (active) setLoading(false);
      }
    }

    void restoreSession();

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [registerKeyRejection]);

  /**
   * الموبايل: رابط nuqoot://auth/reset?code=… يُبدَّل بجلسة (PKCE)، فيُطلق
   * supabase-js حدث PASSWORD_RECOVERY. الويب يعالجه completeWebOAuth.
   */
  useEffect(() => {
    if (Platform.OS === 'web' || !supabase) return;
    const client = supabase;
    let active = true;

    async function handleUrl(url: string | null) {
      if (!url || !url.includes('auth/reset')) return;
      const params = Linking.parse(url).queryParams ?? {};
      const pick = (key: string) =>
        typeof params[key] === 'string' ? (params[key] as string) : null;
      const code = pick('code');
      const linkError = pick('error_description') ?? pick('error');

      if (linkError) {
        logger.warn('auth', 'رابط الاسترجاع عاد بخطأ.');
        if (active) setInitError('رابط الاسترجاع منتهٍ أو غير صالح. اطلب رابطاً جديداً.');
        return;
      }
      if (!code || handledResetCodes.current.has(code)) return;
      handledResetCodes.current.add(code);

      try {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) throw error;
      } catch (error) {
        logStepFailure('تبديل رمز الاسترجاع بجلسة', error);
        if (active) {
          setInitError(`تعذّر فتح رابط الاسترجاع: ${userMessage(error)}`);
        }
      }
    }

    void Linking.getInitialURL().then(handleUrl, () => undefined);
    const sub = Linking.addEventListener('url', ({ url }) => void handleUrl(url));
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  /** يرمي الخطأ بعد تسجيل رفض المفتاح، إن كان هذا سببه. */
  const failAuth = useCallback(
    (error: unknown): never => {
      registerKeyRejection(error);
      throw error instanceof Error ? error : new Error(String(error));
    },
    [registerKeyRejection],
  );

  /**
   * يمرّر المحاولة على حاجز المعدّل.
   *
   * الفشل يُسجَّل والنجاح يمسح السجل، فلا يُعاقَب من أخطأ مرّة ثم دخل.
   * الرمي بـ ValidationError لأن رسالته موجَّهة للمستخدم أصلاً وتمرّ من
   * userMessage كما هي.
   */
  const guarded = useCallback(
    async <T,>(
      action: RateLimitAction,
      identity: string | undefined,
      run: () => Promise<T>,
    ): Promise<T> => {
      const verdict = await authThrottle.check(action, identity);
      if (!verdict.allowed) {
        throw new ValidationError([
          {
            field: 'rate_limit',
            code: 'too_many_attempts',
            message: verdict.message ?? 'محاولات كثيرة. انتظر قليلاً.',
          },
        ]);
      }

      try {
        const result = await run();
        await authThrottle.recordSuccess(action, identity);
        return result;
      } catch (error) {
        const next = await authThrottle.recordFailure(action, identity);
        if (!next.allowed) logger.warn('auth', `تجاوز حدّ المحاولات: ${action}`);
        throw error;
      }
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      // التحقّق قبل الشبكة: صيغة بريد خاطئة لا تستحق طلباً، ورسالتها
      // المحلية أوضح من ردّ الخادم العام.
      const address = checkEmail(email);
      if (!address.ok) throw new ValidationError(address.issues);

      await guarded('signIn', address.value, async () => {
        const token = await captchaToken();
        interactiveSignIn.current = true;
        try {
          const { error } = await requireSupabase().auth.signInWithPassword({
            email: address.value,
            password,
            options: { captchaToken: token },
          });
          if (error) failAuth(error);
        } finally {
          interactiveSignIn.current = false;
        }
      });
    },
    [failAuth, guarded],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const address = checkEmail(email);
      if (!address.ok) throw new ValidationError(address.issues);

      // سياسة كلمة المرور تُفرض هنا لا في الشاشة وحدها: الشاشة بابٌ واحد،
      // وهذا هو الممرّ الذي تمرّ منه كل الأبواب.
      const strength = checkPassword(password, { email: address.value });
      if (!strength.ok) throw new ValidationError(strength.issues);

      return guarded('signUp', address.value, async () => {
        const token = await captchaToken();
        interactiveSignIn.current = true;
        try {
          const { data, error } = await requireSupabase().auth.signUp({
            email: address.value,
            password,
            options: { captchaToken: token },
          });
          if (error) failAuth(error);
          // بلا جلسة يعني أن المشروع يطلب تأكيد البريد أولاً.
          return data.session === null;
        } finally {
          interactiveSignIn.current = false;
        }
      });
    },
    [failAuth, guarded],
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      // بلا إعداد Supabase لا يوجد مزوّد أصلاً؛ نُبلغ بدل الصمت.
      throw new Error('Supabase غير مُعدّ، فلا يمكن تسجيل الدخول بحساب Google.');
    }

    const gate = await authThrottle.check('oauth');
    if (!gate.allowed) {
      throw new ValidationError([
        {
          field: 'rate_limit',
          code: 'too_many_attempts',
          message: gate.message ?? 'محاولات كثيرة. انتظر قليلاً.',
        },
      ]);
    }

    /**
     * يسمّي الخطوة الفاشلة. خطأ مثل «undefined is not a function» لا يدلّ على
     * موضعه، وعلى الموبايل لا يوجد سجلّ أمام المستخدم: فيصل الاسم إلى الشاشة.
     */
    const step = async <T,>(name: string, run: () => T | Promise<T>): Promise<T> => {
      try {
        return await run();
      } catch (caught) {
        logger.error('auth', `فشلت خطوة Google: ${name}`, caught);
        const reason = caught instanceof Error ? caught.message : String(caught);
        throw new Error(`${name}: ${reason}`);
      }
    };

    const redirectTo = await step('تجهيز عنوان العودة', oauthRedirectTo);
    // وجهة العودة وحدها في السجل: هي أول ما يجب مطابقته مع قائمة
    // Redirect URLs، وهي عنوانٌ عامّ لا سرّ فيه.
    logger.debug('auth', `google sign-in, redirectTo = ${redirectTo}`);

    const { data, error } = await step('طلب رابط Google من Supabase', () => supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        /*
         * الانتقال بأيدينا على المنصّات كلها.
         *
         * بترك التوجيه لـ supabase-js على الويب كان ينتقل هو، ثم ينتقل
         * هذا الملف مرّة ثانية إلى العنوان نفسه: انتقالان متتاليان قد
         * يُجهض أوّلهما. واحدةٌ صريحة أوضح وأضمن.
         */
        skipBrowserRedirect: true,
      },
    }));

    if (error) {
      logger.error('auth', 'signInWithOAuth رفض الطلب', error);
      await authThrottle.recordFailure('oauth');
      failAuth(error);
    }

    // الأصل وحده لا العنوان كاملاً: عنوان المزوّد يحمل تحدّي PKCE وحالة
    // الطلب، ولا داعي لبقائهما في سجلّ المتصفّح.
    logger.debug(
      'auth',
      `provider = ${data?.url ? data.url.split('/').slice(0, 3).join('/') : '(none)'}`,
    );

    if (Platform.OS === 'web') {
      if (!data?.url) {
        throw new Error('لم يُرجع Supabase رابط مصادقة Google.');
      }
      if (typeof window === 'undefined') {
        throw new Error('لا توجد نافذة متصفّح لبدء المصادقة.');
      }
      // المُحقّق كُتب في localStorage قبل هذا السطر (signInWithOAuth ينتظر
      // الكتابة)، فالانتقال الآن آمن.
      window.location.assign(data.url);
      return;
    }

    if (!data?.url) {
      throw new Error('لم يُرجع Supabase رابط مصادقة.');
    }

    const authUrl = data.url;
    const result = await step('فتح نافذة Google', () =>
      WebBrowser.openAuthSessionAsync(authUrl, redirectTo),
    );

    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('أُلغي تسجيل الدخول.');
    }
    if (result.type !== 'success' || !result.url) {
      throw new Error('لم تكتمل المصادقة.');
    }

    // PKCE: العنوان العائد يحمل code نُبدّله بجلسة.
    const returned = result.url;
    const { code, oauthError } = await step('قراءة الرد من Google', () => {
      const params = Linking.parse(returned).queryParams ?? {};
      const pick = (key: string) =>
        typeof params[key] === 'string' ? (params[key] as string) : null;
      return {
        code: pick('code'),
        oauthError: pick('error_description') ?? pick('error'),
      };
    });

    if (oauthError) throw new Error(oauthError);
    if (!code) {
      throw new Error('لم يصل رمز المصادقة من Google.');
    }

    interactiveSignIn.current = true;
    const { error: exchangeError } = await step('تبديل الرمز بجلسة', () =>
      supabase!.auth.exchangeCodeForSession(code),
    ).finally(() => {
      interactiveSignIn.current = false;
    });
    if (exchangeError) {
      logStepFailure('تبديل رمز OAuth بجلسة', exchangeError);
      failAuth(exchangeError);
    }
    // onAuthStateChange يلتقط الجلسة الجديدة ويحدّث الحالة.
  }, [failAuth]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const address = checkEmail(email);
      if (!address.ok) throw new ValidationError(address.issues);

      // كل طلب يُحسب (لا guarded): النجاح هنا يعني رسالة أُرسلت، ومسحُ
      // السجلّ عنده كان سيُبطل الحدّ. الحدّ يُفحص قبل الإرسال ويُسجَّل بعده.
      const gate = await authThrottle.check('passwordReset', address.value);
      if (!gate.allowed) {
        throw new ValidationError([
          {
            field: 'rate_limit',
            code: 'too_many_attempts',
            message: gate.message ?? 'محاولات كثيرة. انتظر قليلاً.',
          },
        ]);
      }
      await authThrottle.recordFailure('passwordReset', address.value);

      const { error } = await requireSupabase().auth.resetPasswordForEmail(
        address.value,
        {
          redirectTo: resetRedirectTo(),
          captchaToken: await captchaToken(),
        },
      );
      if (error) failAuth(error);
    },
    [failAuth],
  );

  const updatePassword = useCallback(
    async (password: string) => {
      const strength = checkPassword(password, {
        email: session?.user.email ?? undefined,
      });
      if (!strength.ok) throw new ValidationError(strength.issues);

      const { error } = await requireSupabase().auth.updateUser({ password });
      if (error) failAuth(error);
      setRecovering(false);
      // كلمة مرور جديدة عبر رابط البريد إثباتُ هويّة كالدخول نفسه.
      setFreshLogin(true);
    },
    [failAuth, session],
  );

  const linkEmail = useCallback(
    async (email: string, password: string) => {
      const address = checkEmail(email);
      if (!address.ok) throw new ValidationError(address.issues);
      const strength = checkPassword(password, { email: address.value });
      if (!strength.ok) throw new ValidationError(strength.issues);

      // نفس المستخدم ونفس user_id: لا نقل بيانات. كلمة المرور تُحفظ معه
      // ليدخل بها من جهاز آخر بعد تأكيد البريد.
      const { error } = await requireSupabase().auth.updateUser({
        email: address.value,
        password,
      });
      if (error) failAuth(error);
    },
    [failAuth],
  );

  const confirmEmailLink = useCallback(
    async (email: string, token: string) => {
      const address = checkEmail(email);
      if (!address.ok) throw new ValidationError(address.issues);
      const { error } = await requireSupabase().auth.verifyOtp({
        email: address.value,
        token: token.trim(),
        type: 'email_change',
      });
      if (error) failAuth(error);
      // onAuthStateChange يلتقط المستخدم المحدَّث.
    },
    [failAuth],
  );

  /**
   * إعادة التحقّق بكلمة المرور الحالية قبل تعديل بيانات الدخول: جهازٌ
   * متروك مفتوحاً لا يكفي لسرقة الحساب. تمرّ بحارس المحاولات نفسه.
   * `interactiveSignIn` يبقى false: ليست دخولاً جديداً فلا تُصفَّر البصمة.
   */
  const confirmCurrentPassword = useCallback(
    async (currentPassword: string) => {
      const email = session?.user.email;
      if (!email) {
        throw new ValidationError([
          { field: 'email', code: 'required', message: 'لا بريد مرتبط بهذا الحساب.' },
        ]);
      }
      await guarded('signIn', email, async () => {
        const { error } = await requireSupabase().auth.signInWithPassword({
          email,
          password: currentPassword,
          options: { captchaToken: await captchaToken() },
        });
        if (error) failAuth(error);
      });
    },
    [failAuth, guarded, session],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      validatePasswordChange(currentPassword, newPassword, session?.user.email ?? '');
      await confirmCurrentPassword(currentPassword);
      const { error } = await requireSupabase().auth.updateUser({
        password: newPassword,
      });
      if (error) failAuth(error);
    },
    [confirmCurrentPassword, failAuth, session],
  );

  const changeEmail = useCallback(
    async (currentPassword: string, newEmail: string) => {
      const address = validateEmailChange(
        currentPassword,
        newEmail,
        session?.user.email ?? '',
      );
      await confirmCurrentPassword(currentPassword);
      const { error } = await requireSupabase().auth.updateUser(
        { email: address },
        { emailRedirectTo: oauthRedirectTo() },
      );
      if (error) failAuth(error);
      return address;
    },
    [confirmCurrentPassword, failAuth, session],
  );

  /** ما يتبع أي خروج من هذا الجهاز، أيّاً كان نطاقه على الخادم. */
  const finishSignOut = useCallback(async () => {
    // بعد الخروج الصريح كلمة المرور لازمة: البصمة لفتح تطبيق مقفل بجلسة
    // قائمة، لا للعودة بعد خروج. والتفضيل لا يُورَّث للحساب التالي.
    await clearBiometricLock();
    // النسخة المحلية تخصّ الحساب السابق، فلا يجوز أن يراها الحساب التالي.
    await clearLocalData();
    setRecovering(false);
    setFreshLogin(false);
    setSession(null);
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;

    // خروج من هذا الجهاز وحده (`local`): جلسات الأجهزة الأخرى تبقى. طرد
    // الأجهزة الأخرى له زرّه («الأجهزة الأخرى» ← `signOutOthers`).
    // `local` لا يحتاج الخادم أصلاً، فلا احتياط لتعذّر الشبكة كما كان.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);

    await finishSignOut();
  }, [finishSignOut]);

  const signOutThisDevice = useCallback(async () => {
    if (!supabase) return;

    // `local` لا يمسّ الخادم: يمحو جلسة هذا الجهاز وحدها، وتبقى جلسات
    // الأجهزة الأخرى. الخروج العام (`signOut`) لا يتغيّر.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    await finishSignOut();
  }, [finishSignOut]);

  const signOutOthers = useCallback(async () => {
    // لا احتياط محلي هنا (بخلاف signOut): الطرد يحدث على الخادم أو لا يحدث.
    const { error } = await requireSupabase().auth.signOut({ scope: 'others' });
    if (error) failAuth(error);
  }, [failAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      // أثناء الاسترجاع تُخفى الجلسة: البوابة تعرض نموذج كلمة المرور الجديدة
      // بدل التطبيق، فلا يدخل أحد بمجرد فتح الرابط قبل أن يُنهي الخطوة.
      session: recovering ? null : session,
      user: recovering ? null : (session?.user ?? null),
      userId: recovering ? null : (session?.user.id ?? null),
      loading,
      initError,
      continueWithoutSession,
      configIssue,
      continueInDemoMode,
      // الإعداد الغائب تماماً وضعٌ محلي مقصود؛ أما المعطوب فيمرّ على شاشة
      // الدخول أولاً ليرى المستخدم سبب العطب قبل أن يختار الوضع التجريبي.
      authDisabled: isSupabaseUnconfigured || demoMode,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      signOutThisDevice,
      freshLogin,
      signOutOthers,
      recovering,
      requestPasswordReset,
      updatePassword,
      linkEmail,
      confirmEmailLink,
      changePassword,
      changeEmail,
    }),
    [
      session,
      recovering,
      requestPasswordReset,
      updatePassword,
      linkEmail,
      confirmEmailLink,
      changePassword,
      changeEmail,
      loading,
      initError,
      continueWithoutSession,
      configIssue,
      continueInDemoMode,
      demoMode,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      signOutThisDevice,
      freshLogin,
      signOutOthers,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth يجب أن يُستخدم داخل AuthProvider');
  }
  return context;
}
