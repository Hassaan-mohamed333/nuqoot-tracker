import {
  KeyRound,
  LogIn,
  Mail,
  TriangleAlert,
  UserRound,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BrandLogo } from '@/components/brand/BrandLogo';
import { notify, reportError } from '@/lib/alerts';
import { APP_NAME } from '@/lib/brand';
import { Button, Field, SegmentedControl } from '@/components/ui';
import { GOOGLE_LOGO, palette } from '@/lib/palette';
import { SUPABASE_CONFIG_MESSAGES } from '@/lib/supabase';
import { userMessage } from '@/lib/supabaseError';
import { checkPassword, LIMITS } from '@/lib/validation';
import { useAuth } from '@/store/AuthProvider';

type Mode = 'signIn' | 'signUp';

/** إطار مشترك لشاشتَي الاسترجاع وكلمة المرور الجديدة. */
function RecoveryShell({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint: string;
  error: string | null;
  children: React.ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-paper">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center p-6">
          <View className="items-center">
            <BrandLogo width={200} label={APP_NAME} />
            <Text className="mt-4 text-center text-lg font-sans-semibold text-ink">
              {title}
            </Text>
            <Text className="mt-2 text-center text-caption text-ink-soft">
              {hint}
            </Text>
          </View>
          {error ? (
            <View className="gap-2 mt-6 flex-row-reverse items-center rounded-[8px] bg-debit/10 p-3">
              <TriangleAlert size={16} color={palette.debit} />
              <Text className="flex-1 text-right text-xs text-debit">
                {error}
              </Text>
            </View>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** «نسيت كلمة المرور»: يطلب البريد ويرسل الرابط. الردّ واحد دائماً. */
function ForgotPasswordView({ onBack }: { onBack: () => void }) {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(email.trim());

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(userMessage(caught));
      reportError('تعذّر إرسال رابط الاسترجاع', caught);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RecoveryShell
      title="نسيت كلمة المرور"
      hint="اكتب بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة."
      error={error}>
      {sent ? (
        // نفس الرسالة وُجد الحساب أم لم يوجد: التفريق تعدادٌ للمستخدمين.
        <Text className="mt-6 text-center text-sm leading-6 text-ink">
          إن كان هذا البريد مسجّلاً لدينا فقد أرسلنا إليه رابط الاسترجاع. افتح
          الرابط من هذا الجهاز.
        </Text>
      ) : (
        <>
          <Field
            className="mt-6"
            label="البريد الإلكتروني"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@example.com"
            icon={<Mail size={16} color={palette.inkSoft} />}
          />
          <Button
            title="إرسال الرابط"
            onPress={() => void submit()}
            disabled={!valid || busy}
            loading={busy}
            icon={<Mail size={18} color={palette.onCover} />}
            size="lg"
            className="mt-6"
          />
        </>
      )}
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        className="mt-5 items-center py-2">
        <Text className="text-sm font-sans-semibold text-ink-soft">
          العودة لتسجيل الدخول
        </Text>
      </Pressable>
    </RecoveryShell>
  );
}

/** كلمة المرور الجديدة بعد فتح رابط الاسترجاع. نفس checkPassword. */
function NewPasswordView() {
  const { updatePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = useMemo(() => checkPassword(password), [password]);

  async function submit() {
    if (!strength.ok || busy) return;
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      // انتهاء الاسترجاع يُظهر التطبيق عبر AppGate.
    } catch (caught) {
      setError(userMessage(caught));
      reportError('تعذّر حفظ كلمة المرور', caught);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RecoveryShell
      title="كلمة مرور جديدة"
      hint={`${LIMITS.passwordMin} محارف على الأقل، وثلاثة أنواع من: حروف صغيرة، كبيرة، أرقام، رموز.`}
      error={error}>
      <Field
        className="mt-6"
        label="كلمة المرور الجديدة"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        placeholder={`${LIMITS.passwordMin} محارف على الأقل`}
      />
      <Text className="mt-2 text-right text-caption leading-4 text-ink-soft">
        {password.length === 0
          ? ''
          : strength.ok
            ? 'كلمة مرور مقبولة.'
            : strength.issues[0].message}
      </Text>
      <Button
        title="حفظ كلمة المرور"
        onPress={() => void submit()}
        disabled={!strength.ok || busy}
        loading={busy}
        icon={<KeyRound size={18} color={palette.onCover} />}
        size="lg"
        className="mt-6"
      />
      <Pressable
        onPress={() => void signOut()}
        accessibilityRole="button"
        className="mt-5 items-center py-2">
        <Text className="text-sm font-sans-semibold text-ink-soft">إلغاء</Text>
      </Pressable>
    </RecoveryShell>
  );
}

/** شعار Google بألوانه الرسمية، مرسوم بـ SVG بدل صورة خارجية. */
function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill={GOOGLE_LOGO.red}
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill={GOOGLE_LOGO.blue}
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill={GOOGLE_LOGO.yellow}
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill={GOOGLE_LOGO.green}
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

/**
 * شاشة الدخول. الحساب ضروري لأن سياسات RLS تربط كل صف بـ auth.uid()،
 * فلا تُقرأ أو تُكتب أي بيانات قبل وجود جلسة.
 */
export function AuthScreen() {
  const {
    signInWithEmail,
    signUpWithEmail,
    signInAnonymously,
    signInWithGoogle,
    initError,
    configIssue,
    continueInDemoMode,
    recovering,
  } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  // يُعرض داخل الصفحة: أوثق من حوار المتصفّح الذي قد يُحجب.
  const [formError, setFormError] = useState<string | null>(null);

  // إعدادٌ معطوب يعني أن كل زرّ هنا سيردّ بخطأ من الخادم؛ نعطّلها ونترك
  // مخرجاً واحداً صالحاً بدل أن نُغري بمحاولات محكومٍ عليها بالفشل.
  const blocked = configIssue !== null;

  /**
   * قوّة كلمة المرور تُقاس في وضع الحساب الجديد فقط.
   *
   * فرضُها على تسجيل الدخول أيضاً كان سيقفل الباب في وجه حسابات أُنشئت
   * قبل رفع السياسة: كلمةُ مرورها القديمة صحيحة على الخادم، ومنعُها هنا
   * يمنع صاحبها من الدخول ليغيّرها.
   */
  const strength = useMemo(
    () => checkPassword(password, { email }),
    [password, email],
  );

  const emailLooksValid = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(email.trim());
  const isValid =
    !blocked &&
    emailLooksValid &&
    (mode === 'signUp' ? strength.ok : password.length > 0);

  async function handleEmailSubmit() {
    if (!isValid || busy) return;
    setBusy(true);
    try {
      setFormError(null);
      if (mode === 'signIn') {
        await signInWithEmail(email, password);
      } else {
        const needsConfirmation = await signUpWithEmail(email, password);
        if (needsConfirmation) {
          notify(
            'تأكيد البريد مطلوب',
            'أرسلنا رسالة تأكيد إلى بريدك. افتح الرابط ثم سجّل الدخول.',
          );
          setMode('signIn');
        }
      }
    } catch (error) {
      // `userMessage` لا `error.message`: الثانية تحمل نصّ الخادم كما هو
      // (إنجليزياً وأحياناً بتفصيل داخلي)، والأولى ترجمة مقصودة للعرض.
      setFormError(userMessage(error));
      reportError('تعذّر تسجيل الدخول', error);
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    if (busy || blocked) return;
    setBusy(true);
    try {
      setFormError(null);
      await signInWithGoogle();
    } catch (error) {
      // الإلغاء تصرّف طبيعي من المستخدم ولا يستحق تنبيهاً.
      const raw = error instanceof Error ? error.message : '';
      if (!raw.includes('أُلغي')) {
        setFormError(userMessage(error));
        reportError('تعذّر تسجيل الدخول بحساب Google', error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAnonymous() {
    if (busy || blocked) return;
    setBusy(true);
    try {
      await signInAnonymously();
    } catch (error) {
      reportError('تعذّر تسجيل الدخول', error);
    } finally {
      setBusy(false);
    }
  }

  if (recovering) return <NewPasswordView />;
  if (forgot) return <ForgotPasswordView onBack={() => setForgot(false)} />;

  return (
    <SafeAreaView className="flex-1 bg-paper">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center p-6">
          <View className="items-center">
            <BrandLogo width={240} label={APP_NAME} />
            <Text className="mt-3 text-center text-caption text-ink-soft">
              سجّل الدخول لحفظ نقوطك وواجباتك ومزامنتها بين أجهزتك.
            </Text>
          </View>

          {formError ? (
            <View className="gap-2 mt-6 flex-row-reverse items-center rounded-[8px] bg-debit/10 p-3">
              <TriangleAlert size={16} color={palette.debit} />
              <Text className="flex-1 text-right text-xs text-debit">
                {formError}
              </Text>
            </View>
          ) : null}

          {configIssue ? (
            <View className="mt-6 rounded-[8px] border border-cover-deep/40 bg-cover/10 p-4">
              <View className="gap-2 flex-row-reverse items-center">
                <TriangleAlert size={18} color={palette.warn} />
                <Text className="flex-1 text-right text-sm font-sans-semibold text-ink">
                  {SUPABASE_CONFIG_MESSAGES[configIssue].title}
                </Text>
              </View>
              <Text className="mt-2 text-right text-xs leading-5 text-ink-soft">
                {SUPABASE_CONFIG_MESSAGES[configIssue].detail}
              </Text>
              <Pressable
                onPress={continueInDemoMode}
                accessibilityRole="button"
                className="mt-3 flex-row-reverse items-center justify-center rounded-[8px] bg-cover py-3">
                <Text className="text-sm font-sans-semibold text-cover-fg">
                  المتابعة في الوضع التجريبي
                </Text>
              </Pressable>
              <Text className="mt-2 text-center text-caption text-ink-faint">
                الوضع التجريبي يحفظ كل شيء على هذا الجهاز فقط، بلا مزامنة.
              </Text>
            </View>
          ) : null}

          {initError ? (
            <View className="gap-2 mt-6 flex-row-reverse items-center rounded-[8px] bg-warn/10 p-3">
              <TriangleAlert size={16} color={palette.warn} />
              <Text className="flex-1 text-right text-xs text-ink-soft">
                {initError}
              </Text>
            </View>
          ) : null}

          <SegmentedControl
            className="mt-8"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'signIn', label: 'دخول' },
              { value: 'signUp', label: 'حساب جديد' },
            ]}
          />

          <Field
            className="mt-6"
            label="البريد الإلكتروني"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@example.com"
            icon={<Mail size={16} color={palette.inkSoft} />}
          />

          <Field
            className="mt-4"
            label="كلمة المرور"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            placeholder={
              mode === 'signUp'
                ? `${LIMITS.passwordMin} محارف على الأقل`
                : 'كلمة المرور'
            }
          />

          {mode === 'signIn' ? (
            <Pressable
              onPress={() => setForgot(true)}
              disabled={blocked}
              accessibilityRole="button"
              className="mt-2 self-end py-1">
              <Text className="text-xs font-sans-semibold text-ink-soft">
                نسيت كلمة المرور؟
              </Text>
            </Pressable>
          ) : null}

          {mode === 'signUp' ? (
            <View className="mt-2">
              <View className="gap-1 flex-row-reverse" accessibilityRole="progressbar">
                {[0, 1, 2, 3].map((step) => (
                  <View
                    key={step}
                    className={`h-1 flex-1 rounded-[8px] ${
                      password.length === 0
                        ? 'bg-rule'
                        : step < strength.score
                          ? 'bg-credit'
                          : 'bg-rule'
                    }`}
                  />
                ))}
              </View>
              <Text className="mt-2 text-right text-caption leading-4 text-ink-soft">
                {password.length === 0
                  ? `${LIMITS.passwordMin} محارف على الأقل، وثلاثة أنواع من: حروف صغيرة، كبيرة، أرقام، رموز.`
                  : strength.ok
                    ? 'كلمة مرور مقبولة.'
                    : strength.issues[0].message}
              </Text>
            </View>
          ) : null}

          <Button
            title={mode === 'signIn' ? 'تسجيل الدخول' : 'إنشاء الحساب'}
            onPress={() => void handleEmailSubmit()}
            disabled={!isValid || busy}
            loading={busy}
            disabledReason={
              !isValid
                ? 'أدخل بريداً صحيحاً وكلمة مرور مقبولة لإكمال الدخول'
                : undefined
            }
            icon={<LogIn size={18} color={palette.onCover} />}
            size="lg"
            className="mt-6"
          />

          <View className="my-5 flex-row items-center">
            <View className="h-px flex-1 bg-rule/60" />
            <Text className="mx-3 text-xs text-ink-faint">أو</Text>
            <View className="h-px flex-1 bg-rule/60" />
          </View>

          <Pressable
            onPress={() => void handleGoogle()}
            disabled={busy || blocked}
            accessibilityRole="button"
            accessibilityLabel="تسجيل الدخول بحساب Google"
            accessibilityState={{ disabled: blocked }}
            className={`gap-2 flex-row-reverse items-center justify-center rounded-[8px] border border-rule-strong bg-card py-3 ${
              blocked ? 'opacity-40' : ''
            }`}>
            <GoogleMark />
            <Text className="text-base font-sans-semibold text-ink">
              المتابعة بحساب Google
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void handleAnonymous()}
            disabled={busy || blocked}
            accessibilityRole="button"
            accessibilityState={{ disabled: blocked }}
            className={`gap-2 mt-2 flex-row-reverse items-center justify-center rounded-[8px] border border-rule-strong bg-card py-3 ${
              blocked ? 'opacity-40' : ''
            }`}>
            <UserRound size={18} color={palette.ink} />
            <Text className="text-base font-sans-semibold text-ink">
              متابعة كضيف
            </Text>
          </Pressable>

          <Text className="mt-3 text-center text-caption text-ink-soft">
            حساب الضيف يحفظ بياناتك على هذا الجهاز فقط. اربطه ببريد لاحقاً
            للمزامنة.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
