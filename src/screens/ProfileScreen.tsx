import * as ImagePicker from 'expo-image-picker';
import type { LucideIcon } from 'lucide-react-native';
import {
  CloudOff,
  Download,
  FileText,
  Fingerprint,
  KeyRound,
  LifeBuoy,
  LogIn,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  Share,
  Switch,
  Text,
  View,
} from 'react-native';
import { CredentialForms } from '@/components/CredentialForms';
import { canChangeCredentials } from '@/utils/credentialChange';

import { PressableScale } from '@/components/motion';
import { PhoneLinkSheet } from '@/components/PhoneLinkSheet';
import { PolicyReviewSheet } from '@/components/PolicyConsent';
import {
  Avatar,
  Button,
  DateField,
  Dialog,
  Field,
  Icon,
  Paper,
  Screen,
  SectionTitle,
  SegmentedControl,
} from '@/components/ui';
import type { IconTone } from '@/components/ui';
import {
  compressForUpload,
  toDataUri,
  type CompressedImage,
} from '@/lib/imageCompress';
import { formatPhone } from '@/lib/phoneAuth';
import { useLock } from '@/store/LockProvider';
import { useToast } from '@/store/ToastProvider';
import appConfig from '../../app.json';
import { buildProblemMailto } from '@/lib/problemReport';
import { DEFAULT_CURRENCY } from '@/utils/ledger';
import { confirmAction, notify, reportError } from '@/lib/alerts';
import { Card, fromDateInputValue, toDateInputValue } from '@/components/ui';
import { palette } from '@/lib/palette';
import {
  fetchUserProfile,
  resolveProfileId,
  updateUserProfile,
  uploadAvatar,
} from '@/lib/repository';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildExportCsv,
  buildExportJson,
  PRIVACY_POLICY_URL,
  syncPolicyAcceptance,
  type ExportInput,
} from '@/lib/policy';
import { fetchLedgerData } from '@/lib/repository';
import { requireSupabase, TABLES, usesServerData } from '@/lib/supabase';
import { userMessage } from '@/lib/supabaseError';
import { logger } from '@/lib/logger';
import { LIMITS } from '@/lib/validation';
import { useAuth } from '@/store/AuthProvider';
import type { UserProfileInput } from '@/types';


/** الحدّ الذي يقبله دلو avatars؛ مطابق لـ file_size_limit في المخطط. */
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const policyStore = {
  get: (key: string) => AsyncStorage.getItem(key),
  set: (key: string, value: string) => AsyncStorage.setItem(key, value),
};

/** يقرأ كل صفوف جدول يخصّ المستخدم، صفحةً صفحة (سقف PostgREST ألف صف). */
async function fetchAllOwned(table: string, userId: string) {
  const client = requireSupabase();
  const rows: Record<string, unknown>[] = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

async function collectExport(userId: string | null): Promise<ExportInput> {
  if (usesServerData() && userId) {
    const [contacts, events, transactions] = await Promise.all([
      fetchAllOwned(TABLES.contacts, userId),
      fetchAllOwned(TABLES.events, userId),
      fetchAllOwned(TABLES.transactions, userId),
    ]);
    return { userId, contacts, events, transactions };
  }
  const local = await fetchLedgerData();
  return {
    userId: null,
    contacts: local.contacts as unknown as Record<string, unknown>[],
    events: local.events as unknown as Record<string, unknown>[],
    transactions: local.transactions as unknown as Record<string, unknown>[],
  };
}

/** ويب: تنزيل ملف. جهاز: ورقة المشاركة (expo-sharing غير مثبّت). */
async function deliverExport(
  name: string,
  mime: string,
  content: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    const g = globalThis as unknown as {
      document: {
        createElement: (t: string) => {
          href: string;
          download: string;
          click: () => void;
        };
      };
      URL: { createObjectURL: (b: unknown) => string; revokeObjectURL: (u: string) => void };
      Blob: new (parts: string[], opts: { type: string }) => unknown;
    };
    // BOM كي يقرأ Excel العربية في CSV صحيحةً.
    const blob = new g.Blob(['\uFEFF', content], { type: `${mime};charset=utf-8` });
    const url = g.URL.createObjectURL(blob);
    const a = g.document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    g.URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ title: name, message: content });
}

/** العملات المتاحة. قصيرة عمداً، كقائمة الدول في منتقي الهاتف. */
const CURRENCIES = [
  { value: 'EGP', label: 'ج.م' },
  { value: 'SAR', label: 'ر.س' },
  { value: 'AED', label: 'د.إ' },
  { value: 'USD', label: '$' },
] as const;

/**
 * الملف الشخصي: الاسم، تاريخ الميلاد، والصورة.
 *
 * الصورة تُرفع عند الحفظ لا عند الاختيار: الرفع الفوري يترك في الدلو
 * ملفاً معلّقاً لكل مرّة يبدّل فيها المستخدم رأيه ثم يخرج بلا حفظ.
 */
export function ProfileScreen() {
  const {
    userId,
    user,
    authDisabled,
    signOut,
    signOutOthers,
    linkEmail,
    confirmEmailLink,
  } = useAuth();
  const toast = useToast();
  const lock = useLock();
  // في الوضع المحلي لا جلسة ولا معرّف مستخدم، والتطبيق كلّه يعمل هناك.
  const profileId = resolveProfileId(userId, authDisabled);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState<Date | null>(null);
  /** الرابط المحفوظ فعلاً على الخادم. */
  const [savedAvatar, setSavedAvatar] = useState<string | null>(null);
  /**
   * صورة اختيرت ولم تُرفع بعد — مضغوطةً وبايتاتها جاهزة.
   *
   * تُقرأ وتُضغط لحظة الاختيار لا لحظة الحفظ: عنوان blob: على الويب
   * يعيش ما دامت الصفحة، والقراءة المؤجَّلة تمرّ بـ fetch عليه فتخضع
   * لسياسة المحتوى. وإمساك البايتات مبكّراً يُخرج الرفع من كل ذلك.
   */
  const [pendingAvatar, setPendingAvatar] =
    useState<CompressedImage | null>(null);
  const [phoneSheet, setPhoneSheet] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [policySheet, setPolicySheet] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  /** الرقم الموثَّق، من الجلسة أو من ربطٍ تمّ للتوّ. */
  const [linkedPhone, setLinkedPhone] = useState<string | null>(null);
  // ربط البريد للضيف: الخطوة الأولى بريد وكلمة مرور، الثانية الرمز.
  const [linkEmailValue, setLinkEmailValue] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [linkStep, setLinkStep] = useState<'form' | 'code'>('form');
  const [linkBusy, setLinkBusy] = useState(false);
  const isGuest = !authDisabled && user?.is_anonymous === true;

  // حذف الحساب: Dialog تأكيد يفتحه زرّ قسم الحذف.
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteWord, setDeleteWord] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteOtp, setDeleteOtp] = useState('');
  const [deleteOtpSent, setDeleteOtpSent] = useState(false);
  const [deleteAck, setDeleteAck] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** من له كلمة مرور يؤكّد بها، ومن دخل بجوجل أو هاتف يؤكّد برمز. */
  const deleteMethod: 'guest' | 'password' | 'otp' = isGuest
    ? 'guest'
    : user?.identities?.some((identity) => identity.provider === 'email')
      ? 'password'
      : 'otp';

  const today = useMemo(() => new Date(), []);

  // `phone_confirmed_at` هو ما يثبت التوثيق: وجود الرقم وحده لا يكفي،
  // فالرقم المُرسَل إليه رمزٌ لم يُؤكَّد يظهر في الجلسة أيضاً.
  const verifiedPhone =
    linkedPhone ?? (user?.phone_confirmed_at ? (user.phone ?? null) : null);

  const load = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const profile = await fetchUserProfile(profileId);
      setFullName(profile.full_name ?? '');
      setBirthDate(
        profile.birth_date ? fromDateInputValue(profile.birth_date) : null,
      );
      setSavedAvatar(profile.avatar_url);
      setCurrency(profile.currency ?? DEFAULT_CURRENCY);
      if (profile.phone) setLinkedPhone(profile.phone);
      setPendingAvatar(null);
    } catch (error) {
      reportError('تعذّر تحميل الملف الشخصي', error);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    void load();
  }, [load]);

  // موافقةٌ تمّت قبل الدخول تُرفع الآن ليبقى دليلها على الخادم.
  useEffect(() => {
    if (profileId && usesServerData()) void syncPolicyAcceptance(policyStore);
  }, [profileId]);

  async function handleExport(format: 'json' | 'csv') {
    if (exporting) return;
    setExporting(true);
    try {
      const input = await collectExport(profileId);
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === 'json') {
        await deliverExport(
          `karrasa-export-${stamp}.json`,
          'application/json',
          buildExportJson(input),
        );
      } else {
        await deliverExport(
          `karrasa-export-${stamp}.csv`,
          'text/csv',
          buildExportCsv(input),
        );
      }
      toast.show({ message: 'جُهّز ملف بياناتك' });
    } catch (error) {
      reportError('تعذّر تصدير بياناتك', error);
    } finally {
      setExporting(false);
    }
  }

  const shownAvatar = pendingAvatar?.uri ?? savedAvatar;
  const nameValid = fullName.trim().length === 0 || fullName.trim().length >= 2;

  async function useAsset(asset: ImagePicker.ImagePickerAsset) {
    try {
      // الضغط أولاً: صورة هاتفٍ حديث بضعة ميغابايت وتُعرض في دائرة
      // قطرها ١١٢ بكسل. وبعده يندر أن يقترب شيء من سقف الدلو.
      const compressed = await compressForUpload(
        asset.uri,
        (asset as { file?: Blob }).file,
      );

      if (compressed.bytes.byteLength > MAX_AVATAR_BYTES) {
        notify('الصورة كبيرة', 'اختر صورة أصغر أو أقلّ تفصيلاً.');
        return;
      }

      setPendingAvatar(compressed);
    } catch (error) {
      reportError('تعذّرت قراءة الصورة', error);
    }
  }

  async function pickFromLibrary() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        // مربّع: الصورة تُعرض في دائرة، والقصّ المسبق يمنع اقتطاعاً
        // عشوائياً للوجه عند العرض.
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) await useAsset(result.assets[0]);
    } catch (error) {
      reportError('تعذّر فتح معرض الصور', error);
    }
  }

  async function capture() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        notify('إذن مطلوب', 'فعّل إذن الكاميرا لالتقاط صورة.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) await useAsset(result.assets[0]);
    } catch (error) {
      reportError('تعذّر فتح الكاميرا', error);
    }
  }

  /**
   * يرفع الصورة إن وُجدت، ولا يُسقط الحفظ إن فشل الرفع.
   *
   * الرفع أكثر ما يفشل في هذه الشاشة: حجم، أو نوع يرفضه الدلو، أو شبكة
   * تنقطع في منتصف الملف. وكان فشله يمنع حفظ الاسم وتاريخ الميلاد
   * معهما — فيخسر المستخدم ما كتبه من أجل صورة. الآن يُحفظ النصّ،
   * ويُقال له إن الصورة وحدها لم تُرفع.
   */
  async function resolveAvatarUrl(): Promise<{
    url: string | null;
    uploadError: unknown;
  }> {
    if (!pendingAvatar) return { url: savedAvatar, uploadError: null };

    // بلا خادم لا رفع: نحتفظ بمسار الصورة على الجهاز، فتظهر الصورة في
    // الوضع المحلي بدل أن يفشل الحفظ كله من أجلها.
    if (!usesServerData()) {
      // عنوان `data:` لا `blob:`: الثاني يموت مع إعادة تحميل الصفحة،
      // فتعود الصورة مربّعاً مكسوراً في المرّة التالية.
      return {
        url: toDataUri(pendingAvatar.bytes, pendingAvatar.mimeType),
        uploadError: null,
      };
    }

    try {
      const url = await uploadAvatar(pendingAvatar.uri, {
        bytes: pendingAvatar.bytes,
        mimeType: pendingAvatar.mimeType,
      });
      return { url, uploadError: null };
    } catch (error) {
      logger.error('profile', 'فشل رفع الصورة الرمزية', error);
      // نُبقي الرابط المحفوظ سابقاً: الفشل لا يمحو صورةً كانت تعمل.
      return { url: savedAvatar, uploadError: error };
    }
  }

  /**
   * الخروج — أو الدخول في الوضع المحلي.
   *
   * موضعه هنا لا في الترويسة: زرُّ خروجٍ بجانب زرّ «إضافة حركة» يُضغط
   * بالخطأ، وثمنُه جلسةٌ تُفقد ونسخةٌ محليّة تُمسح. وفي صفحة الحساب
   * يُبحث عنه قصداً.
   */
  async function handleAuthAction() {
    if (signingOut) return;

    if (authDisabled) {
      // لا جلسة لتُنهى: `signOut` يمسح النسخة المحلية ويعيد شاشة الدخول
      // إن كان الخادم مُعدّاً، وهو ما يريده من ضغط «تسجيل الدخول».
      await signOut().catch((error) =>
        reportError('تعذّر فتح شاشة الدخول', error),
      );
      return;
    }

    const approved = await confirmAction({
      title: 'تسجيل الخروج',
      message:
        'ستُحذف النسخة المحفوظة على هذا الجهاز، وتبقى بياناتك على الخادم.',
      confirmLabel: 'خروج',
      destructive: true,
    });
    if (!approved) return;

    setSigningOut(true);
    try {
      await signOut();
      // لا تنقّل يدوي: `AppGate` يعرض شاشة الدخول فور اختفاء الجلسة.
    } catch (error) {
      reportError('تعذّر تسجيل الخروج', error);
    } finally {
      setSigningOut(false);
    }
  }

  function resetDeletePanel() {
    setDeleteOpen(false);
    setDeleteWord('');
    setDeletePassword('');
    setDeleteOtp('');
    setDeleteOtpSent(false);
    setDeleteAck(false);
  }

  /** يرسل رمز التأكيد لمن لا كلمة مرور له. */
  async function handleSendDeleteOtp() {
    if (deleting) return;
    setDeleting(true);
    try {
      const target = user?.email
        ? { email: user.email }
        : user?.phone
          ? { phone: user.phone }
          : null;
      if (!target) throw new Error('لا بريد ولا رقم مربوط لإرسال الرمز إليه.');
      const { error } = await requireSupabase().auth.signInWithOtp({
        ...target,
        options: { shouldCreateUser: false },
      });
      if (error) throw error;
      setDeleteOtpSent(true);
    } catch (error) {
      reportError('تعذّر إرسال الرمز', error);
    } finally {
      setDeleting(false);
    }
  }

  /** رسالة الخادم الحقيقية من استجابة الدالة، لا «non-2xx» العامة. */
  async function deleteErrorMessage(error: unknown): Promise<string> {
    const context = (error as { context?: { json?: () => Promise<unknown> } } | null)
      ?.context;
    if (context && typeof context.json === 'function') {
      try {
        const body = (await context.json()) as { error?: string };
        if (body?.error) return body.error;
      } catch {
        // ليس JSON: نسقط إلى الرسالة العامة.
      }
    }
    return userMessage(error);
  }

  async function handleDeleteAccount() {
    if (deleting) return;
    setDeleting(true);
    try {
      const { data, error } = await requireSupabase().functions.invoke<{
        deleted?: boolean;
      }>('delete-account', {
        body: {
          confirmWord: deleteWord,
          acknowledged: deleteAck,
          password: deleteMethod === 'password' ? deletePassword : undefined,
          otp: deleteMethod === 'otp' ? deleteOtp : undefined,
        },
      });
      if (error) throw new Error(await deleteErrorMessage(error));
      if (!data?.deleted) throw new Error('لم يتأكد حذف الحساب. أعد المحاولة.');
    } catch (error) {
      reportError('تعذّر حذف الحساب', error);
      setDeleting(false);
      return;
    }

    // الحساب ذهب من الخادم: خروج كامل ومسح كل ما على الجهاز، لا مفاتيح
    // التطبيق المعروفة وحدها. `AsyncStorage.clear()` يمسح الدفتر المحلي
    // والموافقات؛ أما الجلسة وتفضيل القفل فعلى الهاتف في SecureStore ولا
    // يطالهما، و`signOut` هو ما يمسحهما (على الويب الكل في `localStorage`).
    try {
      await signOut();
    } catch (error) {
      logger.error('profile', 'تعذّر الخروج بعد حذف الحساب', error);
    }
    await AsyncStorage.clear().catch((error) =>
      logger.error('profile', 'تعذّر مسح التخزين المحلي', error),
    );
    // `AppGate` يعرض شاشة الدخول فور اختفاء الجلسة.
  }

  const deleteReady =
    deleteMethod === 'guest'
      ? deleteAck
      : deleteWord.trim() === 'حذف' &&
        (deleteMethod === 'password'
          ? deletePassword.length > 0
          : deleteOtpSent && deleteOtp.trim().length > 0);

  /** يطرد كل الأجهزة الأخرى ويُبقي هذا الجهاز داخلاً. */
  async function handleSignOutOthers() {
    if (signingOutOthers) return;
    const approved = await confirmAction({
      title: 'الخروج من كل الأجهزة الأخرى',
      message:
        'ستنتهي جلسات حسابك على كل جهاز غير هذا الجهاز، ويبقى هذا الجهاز داخلاً.',
      confirmLabel: 'اطرد الأجهزة الأخرى',
      destructive: true,
    });
    if (!approved) return;

    setSigningOutOthers(true);
    try {
      await signOutOthers();
      toast.show({ message: 'خرجت الأجهزة الأخرى من حسابك' });
    } catch (error) {
      reportError('تعذّر الخروج من الأجهزة الأخرى', error);
    } finally {
      setSigningOutOthers(false);
    }
  }

  async function handleLinkEmail() {
    if (linkBusy) return;
    setLinkBusy(true);
    try {
      await linkEmail(linkEmailValue, linkPassword);
      setLinkPassword('');
      setLinkStep('code');
    } catch (error) {
      reportError('تعذّر ربط البريد', error);
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleConfirmLink() {
    if (linkBusy || linkCode.trim().length === 0) return;
    setLinkBusy(true);
    try {
      await confirmEmailLink(linkEmailValue, linkCode);
      setLinkCode('');
      setLinkStep('form');
      notify('تم الربط', 'صار حسابك مربوطاً ببريدك بنفس دفترك. ادخل به من أي جهاز.');
    } catch (error) {
      reportError('تعذّر تأكيد الرمز', error);
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleSave() {
    if (!profileId || saving || !nameValid) return;
    setSaving(true);
    try {
      const { url, uploadError } = await resolveAvatarUrl();

      const patch: UserProfileInput = {
        full_name: fullName.trim() || null,
        birth_date: birthDate ? toDateInputValue(birthDate) : null,
        avatar_url: url,
        currency,
        // الرقم الموثَّق يُنسخ إلى الملف ليُقرأ بلا نداء على الجلسة.
        phone: verifiedPhone,
      };

      const saved = await updateUserProfile(profileId, patch);
      setSavedAvatar(saved.avatar_url);
      if (!uploadError) setPendingAvatar(null);

      if (uploadError) {
        notify(
          'حُفظت بياناتك، والصورة لا',
          `الاسم وتاريخ الميلاد محفوظان. أمّا الصورة فلم تُرفع: ${userMessage(
            uploadError,
          )}`,
        );
      } else {
        toast.show({ message: 'حُفظت بيانات ملفك الشخصي' });
      }
    } catch (error) {
      reportError('تعذّر حفظ التغييرات', error);
    } finally {
      setSaving(false);
    }
  }

  if (!profileId) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center">
          <Text className="text-center text-sm text-ink-soft">
            سجّل الدخول لعرض ملفك الشخصي.
          </Text>
        </View>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={palette.ink} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title="حفظ التغييرات"
          onPress={() => void handleSave()}
          loading={saving}
          disabled={!nameValid}
          disabledReason="الاسم حرفان على الأقل لإكمال الحفظ"
          size="lg"
        />
      }>
      {authDisabled ? (
        <Card variant="recess" animate={false} className="gap-2 mb-4 flex-row items-center">
          <Icon as={CloudOff} size={16} tone="warn" />
          <Text className="flex-1 text-right text-xs text-ink-soft">
            وضع محلي: بياناتك محفوظة على هذا الجهاز ولا تُرفع الصورة إلى الخادم.
          </Text>
        </Card>
      ) : null}

      <View className="items-center">
        {/* البديل أيقونةٌ لا حرف: الدائرة هنا كبيرة وموضعُها موضع
            الصورة، فحرفٌ وحده فيها يبدو نصّاً تائهاً لا صورةً غائبة. */}
        <Avatar
          url={shownAvatar}
          size={88}
          fallback="icon"
          accessibilityLabel="صورة الملف الشخصي"
          className="border-2 border-rule-strong bg-recess"
        />

        {fullName.trim().length > 0 ? (
          <Text
            numberOfLines={1}
            className="mt-3 max-w-full text-center font-display text-title text-ink">
            {fullName.trim()}
          </Text>
        ) : null}

        {user?.email ? (
          <Text className="mt-1 text-center text-caption text-ink-faint">
            {user.email}
          </Text>
        ) : null}

        {pendingAvatar ? (
          <Text className="mt-2 text-center text-caption text-ink-soft">
            صورة جديدة — تُرفع عند الحفظ.
          </Text>
        ) : null}

        <View className="mt-3 gap-2 flex-row items-center">
          <PressableScale
            onPress={() => void pickFromLibrary()}
            accessibilityRole="button"
            accessibilityLabel="اختيار صورة من الجهاز"
            activeScale={0.95}
            className="gap-2 min-h-[44px] flex-row items-center rounded-[8px] border border-rule-strong bg-card px-4">
            <Text className="text-sm font-sans-semibold text-ink">
              اختيار صورة
            </Text>
          </PressableScale>

          {/* الكاميرا على الهاتف وحده: على الويب يفتح المنتقي نفسه نافذة
              الملفات، فزرّ «التقاط» هناك يعِد بما لا يفعله. */}
          {Platform.OS === 'web' ? null : (
            <PressableScale
              onPress={() => void capture()}
              accessibilityRole="button"
              accessibilityLabel="التقاط صورة بالكاميرا"
              activeScale={0.95}
              className="gap-2 min-h-[44px] flex-row items-center rounded-[8px] border border-rule-strong bg-card px-4">
              <Text className="text-sm font-sans-semibold text-ink">التقاط</Text>
            </PressableScale>
          )}
        </View>
      </View>

      <SectionTitle className="mt-6">الحساب</SectionTitle>

      <Paper ruled>
        <View className="gap-4 px-3 py-4">
          <Field
            label="الاسم الكامل"
            value={fullName}
            onChangeText={setFullName}
            placeholder="اكتب اسمك"
            maxLength={LIMITS.name}
            error={nameValid ? null : 'الاسم حرفان على الأقل.'}
          />

          <DateField
            label="تاريخ الميلاد"
            value={birthDate}
            onChange={setBirthDate}
            maximumDate={today}
            placeholder="لم يُحدَّد"
            hint="اختياري — يُستخدم لتذكيرك بمناسباتك."
            accessibilityLabel="اختيار تاريخ الميلاد"
          />

          <View>
            <Text className="mb-2 text-right font-sans-medium text-label text-ink-soft">
              العملة الافتراضية
            </Text>
            <SegmentedControl
              options={CURRENCIES}
              value={currency}
              onChange={setCurrency}
            />
            <Text className="mt-2 text-right text-caption text-ink-soft">
              تُقترح في كل حركة جديدة، ويمكن تغييرها لكل حركة.
            </Text>
          </View>
        </View>

        <SettingRow
          key="account"
          icon={Mail}
          label="الحساب"
          value={user?.email ?? (authDisabled ? 'وضع محلي بلا حساب' : 'حساب ضيف')}>
          {isGuest ? (
            <>
              <Text className="text-right text-sm font-sans-semibold text-ink">
                اربط بريدك
              </Text>
              <Text className="text-right text-caption text-ink-soft">
                حسابك الآن ضيف على هذا الجهاز. اربطه ببريد وكلمة مرور لتدخل
                بنفس الدفتر من أي جهاز.
              </Text>
              {linkStep === 'form' ? (
                <>
                  <Field
                    label="البريد الإلكتروني"
                    value={linkEmailValue}
                    onChangeText={setLinkEmailValue}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    placeholder="name@example.com"
                  />
                  <Field
                    label="كلمة المرور"
                    value={linkPassword}
                    onChangeText={setLinkPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="new-password"
                  />
                  <Button
                    title="أرسل رمز التأكيد"
                    variant="outline"
                    size="sm"
                    onPress={() => void handleLinkEmail()}
                    loading={linkBusy}
                    disabled={
                      linkEmailValue.trim().length === 0 ||
                      linkPassword.length === 0
                    }
                    disabledReason="اكتب البريد وكلمة المرور لإرسال الرمز"
                  />
                </>
              ) : (
                <>
                  <Text className="text-right text-caption text-ink-soft">
                    أرسلنا رمزاً إلى بريدك. اكتبه هنا لإكمال الربط.
                  </Text>
                  <Field
                    label="رمز التأكيد"
                    value={linkCode}
                    onChangeText={setLinkCode}
                    autoCapitalize="none"
                    keyboardType="number-pad"
                  />
                  <Button
                    title="تأكيد الربط"
                    variant="outline"
                    size="sm"
                    onPress={() => void handleConfirmLink()}
                    loading={linkBusy}
                    disabled={linkCode.trim().length === 0}
                    disabledReason="اكتب رمز التأكيد لإكمال الربط"
                  />
                </>
              )}
            </>
          ) : null}
        </SettingRow>

        {canChangeCredentials(user) ? (
          <SettingRow
            key="credentials"
            icon={KeyRound}
            label="البريد وكلمة المرور">
            <CredentialForms />
          </SettingRow>
        ) : null}

        <SettingRow
          key="auth"
          icon={authDisabled ? LogIn : LogOut}
          label={authDisabled ? 'تسجيل الدخول' : 'تسجيل الخروج'}
          onPress={() => void handleAuthAction()}
          disabled={signingOut}
          accessibilityLabel={authDisabled ? 'تسجيل الدخول' : 'تسجيل الخروج'}
          trailing={
            signingOut ? (
              <ActivityIndicator color={palette.ink} size="small" />
            ) : undefined
          }
        />
      </Paper>

      <SectionTitle className="mt-8">الأمان</SectionTitle>

      <Paper ruled>
        {/* ---- رقم الهاتف ---- */}
        <SettingRow
          key="phone"
          icon={Phone}
          label="رقم الهاتف"
          value={verifiedPhone ? formatPhone(verifiedPhone) : 'لم يُربط'}>
          <Text
            className={`text-right text-caption ${
              verifiedPhone ? 'text-credit' : 'text-ink-soft'
            }`}>
            {verifiedPhone
              ? 'رقم موثَّق.'
              : 'الربط يسهّل استعادة حسابك.'}
          </Text>
          <Button
            title={verifiedPhone ? 'تغيير الرقم' : 'ربط رقم'}
            variant="outline"
            size="sm"
            onPress={() => setPhoneSheet(true)}
            // الربط يمرّ برسالة SMS من الخادم، فلا معنى له بلا جلسة.
            disabled={!usesServerData()}
            disabledReason={
              usesServerData() ? undefined : 'يحتاج تسجيل الدخول واتصالاً بالخادم.'
            }
          />
        </SettingRow>

        {/* ---- القفل الحيوي ---- */}
        {Platform.OS !== 'web' && lock ? (
          <SettingRow
            key="lock"
            icon={Fingerprint}
            label="قفل بالبصمة"
            trailing={
              lock.checking ? (
                <ActivityIndicator color={palette.ink} size="small" />
              ) : (
                // المفتاح يبقى 40×20؛ مساحة اللمس حوله 44×44.
                <PressableScale
                  onPress={() => void lock.setEnabled(!lock.enabled)}
                  disabled={!lock.capability?.available}
                  accessibilityRole="switch"
                  accessibilityLabel="تفعيل القفل بالبصمة"
                  accessibilityState={{
                    checked: lock.enabled,
                    disabled: !lock.capability?.available,
                  }}
                  activeScale={0.95}
                  className="h-11 w-11 items-center justify-center">
                  <View pointerEvents="none">
                    <Switch
                      value={lock.enabled}
                      disabled={!lock.capability?.available}
                      trackColor={{ false: palette.ruleStrong, true: palette.cover }}
                      thumbColor={palette.card}
                    />
                  </View>
                </PressableScale>
              )
            }>
            <Text className="text-right text-caption text-ink-soft">
              {lock.capability?.available
                ? 'يُطلب التحقّق عند فتح التطبيق بعد غياب قصير.'
                : (lock.capability?.reason ?? 'جارٍ فحص إمكانات الجهاز…')}
            </Text>
            {lock.lastError ? (
              <Text className="text-right text-caption text-debit">
                {lock.lastError}
              </Text>
            ) : null}
          </SettingRow>
        ) : null}

        {authDisabled ? null : (
          <SettingRow key="others" icon={LogOut} label="الأجهزة الأخرى">
            <Button
              title="اخرج من كل الأجهزة الأخرى"
              variant="outline"
              size="sm"
              onPress={() => void handleSignOutOthers()}
              loading={signingOutOthers}
            />
          </SettingRow>
        )}
      </Paper>

      <SectionTitle className="mt-8">الخصوصية</SectionTitle>

      <Paper ruled>
        <SettingRow
          key="policy"
          icon={FileText}
          label="مراجعة سياسة الاستخدام"
          onPress={() => setPolicySheet(true)}
          accessibilityLabel="مراجعة سياسة الاستخدام"
        />
        <SettingRow
          key="privacy"
          icon={ShieldCheck}
          label="سياسة الخصوصية"
          accessibilityRole="link"
          accessibilityLabel="سياسة الخصوصية"
          onPress={() => {
            void Linking.openURL(PRIVACY_POLICY_URL).catch((error) =>
              reportError('تعذّر فتح سياسة الخصوصية', error),
            );
          }}
        />
        <SettingRow
          key="report-problem"
          icon={LifeBuoy}
          label="بلّغ عن مشكلة"
          accessibilityRole="link"
          accessibilityLabel="بلّغ عن مشكلة"
          onPress={() => {
            void Linking.openURL(
              buildProblemMailto({
                appVersion: appConfig.expo.version,
                platform: Platform.OS,
                osVersion: Platform.Version,
              }),
            ).catch((error) => reportError('تعذّر فتح البريد', error));
          }}
        />
        <SettingRow key="export" icon={Download} label="تصدير بياناتي">
          <Text className="text-right text-caption text-ink-soft">
            الحركات وجهات الاتصال والمناسبات التي أضفتَها أنت.
          </Text>
          <View className="gap-2 flex-row">
            <Button
              title="JSON"
              variant="outline"
              size="sm"
              onPress={() => void handleExport('json')}
              loading={exporting}
              className="flex-1"
            />
            <Button
              title="CSV"
              variant="outline"
              size="sm"
              onPress={() => void handleExport('csv')}
              loading={exporting}
              className="flex-1"
            />
          </View>
        </SettingRow>
      </Paper>

      {authDisabled || !usesServerData() ? null : (
        <>
          <SectionTitle className="mt-8">الحذف</SectionTitle>

          <Paper ruled>
            <SettingRow
              key="delete"
              icon={Trash2}
              label="حذف حسابي"
              tone="debit">
              <Text className="text-right text-caption text-ink-soft">
                حذف الحساب وبياناته نهائياً من الخادم.
              </Text>
              <Button
                title="حذف حسابي"
                variant="outline"
                size="sm"
                onPress={() => setDeleteOpen(true)}
              />
            </SettingRow>
          </Paper>
        </>
      )}

      <PolicyReviewSheet
        visible={policySheet}
        onClose={() => setPolicySheet(false)}
      />

      <Dialog
        visible={deleteOpen}
        onClose={() => {
          if (!deleting) resetDeletePanel();
        }}
        title="حذف حسابي">
        <ScrollView style={{ maxHeight: 420 }} contentContainerClassName="gap-3">
          <Text className="text-right text-caption text-ink-soft">
            سيُحذف نهائياً: حسابك وملفك الشخصي وصورتك، وكل حركاتك وجهات
            اتصالك ودفترك، وكل صور الإيصالات التي رفعتها، والمناسبات
            التي لا عضو فيها غيرك. لا يمكن التراجع.
          </Text>
          <Text className="text-right text-caption text-ink-soft">
            سيبقى عند أعضاء المناسبات المشتركة الأخرى: المناسبة نفسها
            (تنتقل ملكيتها إلى عضو آخر)، والمصروفات والحصص التي أنشأتها
            فيها، وتظهر باسمك كاسم حرّ بلا حساب. وإيصالاتك المرفقة
            بتلك المصروفات تُحذف معك.
          </Text>

          {deleteMethod === 'guest' ? (
            <>
              <Text className="text-right text-caption text-debit">
                تحذير: هذا حساب ضيف بلا بريد ولا كلمة مرور، فلا سبيل
                لاسترجاع الدفتر بعد حذفه.
              </Text>
              <PressableScale
                onPress={() => setDeleteAck((value) => !value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: deleteAck }}
                accessibilityLabel="أفهم أن الدفتر لن يُسترجع"
                activeScale={0.985}
                className="min-h-[44px] flex-row items-center rounded-[8px] border border-rule-strong p-3">
                <Text className="flex-1 text-right text-sm text-ink">
                  {deleteAck ? '✓ ' : '☐ '}أفهم أن الدفتر لن يُسترجع
                </Text>
              </PressableScale>
            </>
          ) : (
            <>
              <Field
                label="اكتب كلمة «حذف» للتأكيد"
                value={deleteWord}
                onChangeText={setDeleteWord}
                autoCapitalize="none"
              />
              {deleteMethod === 'password' ? (
                <Field
                  label="كلمة المرور"
                  value={deletePassword}
                  onChangeText={setDeletePassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="current-password"
                />
              ) : (
                <>
                  <Button
                    title={deleteOtpSent ? 'أعد إرسال الرمز' : 'أرسل رمز التأكيد'}
                    variant="outline"
                    size="sm"
                    onPress={() => void handleSendDeleteOtp()}
                    loading={deleting}
                  />
                  {deleteOtpSent ? (
                    <Field
                      label="رمز التأكيد"
                      value={deleteOtp}
                      onChangeText={setDeleteOtp}
                      autoCapitalize="none"
                      keyboardType="number-pad"
                    />
                  ) : null}
                </>
              )}
            </>
          )}

          <View className="gap-2 flex-row">
            <Button
              title="احذف حسابي نهائياً"
              variant="outline"
              size="sm"
              onPress={() => void handleDeleteAccount()}
              loading={deleting}
              disabled={!deleteReady || deleting}
              disabledReason={
                deleteReady ? undefined : 'أكمل خطوات التأكيد لإتمام الحذف'
              }
              className="flex-1"
            />
            <Button
              title="تراجع"
              variant="ghost"
              size="sm"
              onPress={resetDeletePanel}
              disabled={deleting}
              className="flex-1"
            />
          </View>
        </ScrollView>
      </Dialog>

      <PhoneLinkSheet
        visible={phoneSheet}
        onClose={() => setPhoneSheet(false)}
        currentPhone={verifiedPhone}
        onLinked={(phone) => {
          setLinkedPhone(phone);
          // يُكتب في الملف فوراً لا عند الحفظ التالي: من ربط رقمه ثم
          // أغلق الشاشة كان يفقده حتى تحقّقٍ ثانٍ.
          if (profileId) {
            void updateUserProfile(profileId, { phone }).catch((error) => {
              logger.error('profile', 'تعذّر حفظ الرقم في الملف', error);
            });
          }
        }}
      />
    </Screen>
  );
}

/**
 * صفّ إعدادات على ورقة مسطّرة: أيقونة 20 في حاوية بعرض ثابت، التسمية،
 * والقيمة على الجهة الأخرى بلون ink-faint. ما تحت الصفّ (أزرار، حقول)
 * أبناؤه، فلا يُعاد بناء الصفّ في كل قسم.
 */
function SettingRow({
  icon,
  label,
  value,
  tone = 'ink',
  trailing,
  onPress,
  disabled = false,
  accessibilityRole = 'button',
  accessibilityLabel,
  children,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  /** `debit` للفعل الخطر: أيقونته وتسميته بلون الدين. */
  tone?: 'ink' | 'debit';
  trailing?: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityRole?: 'button' | 'link';
  accessibilityLabel?: string;
  children?: React.ReactNode;
}) {
  const iconTone: IconTone = tone === 'debit' ? 'debit' : 'ink-soft';

  const head = (
    <View className="min-h-[44px] flex-row items-center gap-2">
      <View className="w-6 items-center">
        <Icon as={icon} size={20} tone={iconTone} />
      </View>
      <Text
        numberOfLines={1}
        className={`min-w-0 flex-1 text-right font-sans-medium text-body ${
          tone === 'debit' ? 'text-debit' : 'text-ink'
        }`}>
        {label}
      </Text>
      {trailing ??
        (value ? (
          <Text
            numberOfLines={1}
            className="max-w-[50%] shrink text-left text-caption text-ink-faint">
            {value}
          </Text>
        ) : null)}
    </View>
  );

  return (
    <View className="px-3 py-1">
      {onPress ? (
        <PressableScale
          onPress={onPress}
          disabled={disabled}
          accessibilityRole={accessibilityRole}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ disabled }}
          activeScale={0.985}>
          {head}
        </PressableScale>
      ) : (
        head
      )}
      {children ? <View className="gap-2 pb-3">{children}</View> : null}
    </View>
  );
}
