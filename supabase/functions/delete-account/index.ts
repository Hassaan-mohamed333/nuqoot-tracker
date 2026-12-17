import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  ApiError,
  enforceUserRateLimit,
  errorResponse,
  handleOptions,
  jsonResponse,
  originOf,
  readJsonBody,
  requireUser,
  toErrorResponse,
} from '../_shared/gemini.ts';

/**
 * يحذف حساب المستخدم الحالي نهائياً.
 *
 * الترتيب مقصود:
 *   1) requireUser: المنادي مستخدم حقيقي.
 *   2) تأكيد: كلمة «حذف» + (كلمة المرور | رمز OTP)، أو إقرار صريح للضيف.
 *   3) مسح ملفات المستخدم من الدلاء: `on delete cascade` لا يلمس التخزين،
 *      فلو حُذف الحساب أولاً لبقيت الإيصالات يتيمة بلا مالك. والمسح قبل
 *      الحذف يجعل الفشل قابلاً للإعادة: الحساب باقٍ فيعيد المستخدم المحاولة.
 *   4) auth.admin.deleteUser: يُطلق الـ trigger `users_transfer_events`
 *      الذي ينقل المناسبات المشتركة إلى أعضائها الآخرين قبل سقوط الصفوف.
 *
 * مفتاح الخدمة يعيش هنا فقط ولا يصل العميل أبداً.
 */

const CONFIRM_WORD = 'حذف';
const BUCKETS = ['receipts', 'avatars'] as const;
const PAGE = 100;

interface RequestBody {
  confirmWord?: unknown;
  /** ضيف: إقرار بأن الدفتر لن يُسترجع. */
  acknowledged?: unknown;
  password?: unknown;
  otp?: unknown;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function env(name: string): string {
  const value = Deno.env.get(name) ?? '';
  if (!value) {
    throw new ApiError('SERVER_MISCONFIGURED', 'الخادم غير مضبوط بالكامل.', 500);
  }
  return value;
}

/** يمسح كل ملفات مجلد المستخدم في دلو؛ يرمي عند أي فشل قبل حذف الحساب. */
async function purgeFolder(
  admin: ReturnType<typeof createClient>,
  bucket: string,
  userId: string,
): Promise<void> {
  // المسح يُزيح القائمة، فنقرأ من البداية في كل دورة حتى تفرغ.
  for (let round = 0; round < 1000; round++) {
    const { data, error } = await admin.storage
      .from(bucket)
      .list(userId, { limit: PAGE, offset: 0 });
    if (error) {
      console.error(`[delete-account] list ${bucket}:`, error);
      throw new ApiError('STORAGE_FAILED', 'تعذّر مسح ملفاتك. لم يُحذف حسابك، أعد المحاولة.', 502);
    }

    // المجلدات الفرعية تظهر بلا id؛ الدلاء هنا مسطّحة فلا نتوقّعها.
    const paths = (data ?? [])
      .filter((entry) => entry.id !== null)
      .map((entry) => `${userId}/${entry.name}`);
    if (paths.length === 0) return;

    const removed = await admin.storage.from(bucket).remove(paths);
    if (removed.error) {
      console.error(`[delete-account] remove ${bucket}:`, removed.error);
      throw new ApiError('STORAGE_FAILED', 'تعذّر مسح ملفاتك. لم يُحذف حسابك، أعد المحاولة.', 502);
    }
  }
  throw new ApiError('STORAGE_FAILED', 'ملفات كثيرة؛ أعد المحاولة.', 502);
}

Deno.serve(async (request: Request): Promise<Response> => {
  const origin = originOf(request);

  if (request.method === 'OPTIONS') return handleOptions(origin);

  if (request.method !== 'POST') {
    return errorResponse(
      'METHOD_NOT_ALLOWED',
      `الطريقة ${request.method} غير مدعومة؛ استخدم POST.`,
      405,
      undefined,
      origin,
    );
  }

  try {
    const userId = await requireUser(request);
    // يحدّ تخمين كلمة المرور من جلسة مسروقة.
    enforceUserRateLimit(userId);

    const body = await readJsonBody<RequestBody>(request);

    const projectUrl = env('SUPABASE_URL');
    const anonKey = env('SUPABASE_ANON_KEY');
    const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');

    const admin = createClient(projectUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: found, error: lookupError } =
      await admin.auth.admin.getUserById(userId);
    if (lookupError || !found?.user) {
      throw new ApiError('UNAUTHENTICATED', 'جلسة غير صالحة.', 401);
    }
    const user = found.user;

    // ---- التأكيد ----
    if (user.is_anonymous) {
      if (body.acknowledged !== true) {
        throw new ApiError(
          'CONFIRMATION_REQUIRED',
          'أقرّ بأن الدفتر لن يُسترجع لتتابع.',
          400,
        );
      }
    } else {
      if (str(body.confirmWord) !== CONFIRM_WORD) {
        throw new ApiError(
          'CONFIRMATION_REQUIRED',
          `اكتب كلمة «${CONFIRM_WORD}» للتأكيد.`,
          400,
        );
      }

      // عميل منفصل لا يحفظ جلسة: التحقق لا يجوز أن يغيّر شيئاً.
      const verifier = createClient(projectUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const hasPassword = (user.identities ?? []).some(
        (identity) => identity.provider === 'email',
      );

      if (hasPassword) {
        const password = typeof body.password === 'string' ? body.password : '';
        if (!user.email || !password) {
          throw new ApiError('CONFIRMATION_REQUIRED', 'اكتب كلمة المرور للتأكيد.', 400);
        }
        const { error } = await verifier.auth.signInWithPassword({
          email: user.email,
          password,
        });
        if (error) {
          throw new ApiError('WRONG_CREDENTIAL', 'كلمة المرور غير صحيحة.', 403);
        }
      } else {
        // دخول بجوجل أو رقم هاتف: لا كلمة مرور، فالتأكيد برمز يصل صاحب الحساب.
        const token = str(body.otp);
        if (!token) {
          throw new ApiError('CONFIRMATION_REQUIRED', 'اكتب رمز التأكيد المرسل إليك.', 400);
        }
        const { error } = user.email
          ? await verifier.auth.verifyOtp({ email: user.email, token, type: 'email' })
          : user.phone
            ? await verifier.auth.verifyOtp({ phone: user.phone, token, type: 'sms' })
            : { error: new Error('no channel') };
        if (error) {
          throw new ApiError('WRONG_CREDENTIAL', 'الرمز غير صحيح أو منتهٍ.', 403);
        }
      }
    }

    // ---- المسح ثم الحذف ----
    for (const bucket of BUCKETS) {
      await purgeFolder(admin, bucket, userId);
    }

    // حذف فعلي لا ناعم: الحذف الناعم لا يُطلق الـ trigger ولا يُسقط الصفوف.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false);
    if (deleteError) {
      console.error('[delete-account] deleteUser:', deleteError);
      throw new ApiError('DELETE_FAILED', 'تعذّر حذف الحساب. أعد المحاولة.', 500);
    }

    return jsonResponse({ deleted: true }, 200, origin);
  } catch (error) {
    return toErrorResponse(error, origin);
  }
});
