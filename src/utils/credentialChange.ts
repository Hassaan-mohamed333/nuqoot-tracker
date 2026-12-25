import { checkEmail, checkPassword, ValidationError, type ValidationIssue } from '@/lib/validation';

/** ما نحتاجه من مستخدم Supabase: لا نستورد النوع كلّه. */
interface UserLike {
  email?: string | null;
  is_anonymous?: boolean;
  app_metadata?: { provider?: string; providers?: string[] } | null;
}

/**
 * هل يملك هذا الحساب كلمة مرور يمكن تغييرها؟
 *
 * حساب Google وحده لا كلمة مرور له: التحقّق بـ«كلمة المرور الحالية» يفشل
 * دائماً، وتغيير بريده يفكّ ارتباطه بالمزوّد. فلا تُعرض له النماذج.
 */
export function canChangeCredentials(user: UserLike | null | undefined): boolean {
  if (!user || user.is_anonymous || !user.email) return false;
  const providers = user.app_metadata?.providers ?? [user.app_metadata?.provider];
  return providers.includes('email');
}

function fail(field: string, code: string, message: string): never {
  const entry: ValidationIssue = { field, code, message };
  throw new ValidationError([entry]);
}

/** يتحقّق محلياً من طلب تغيير البريد ويعيد العنوان المطبَّع. */
export function validateEmailChange(
  currentPassword: string,
  newEmail: string,
  currentEmail: string,
): string {
  if (!currentPassword) fail('current_password', 'required', 'اكتب كلمة المرور الحالية.');
  const address = checkEmail(newEmail);
  if (!address.ok) throw new ValidationError(address.issues);
  if (address.value === currentEmail.trim().toLowerCase()) {
    fail('email', 'unchanged', 'هذا هو بريدك الحالي بالفعل.');
  }
  return address.value;
}

/** يتحقّق محلياً من طلب تغيير كلمة المرور. */
export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  email: string,
): void {
  if (!currentPassword) fail('current_password', 'required', 'اكتب كلمة المرور الحالية.');
  if (newPassword === currentPassword) {
    fail('password', 'unchanged', 'كلمة المرور الجديدة مطابقة للحالية.');
  }
  const strength = checkPassword(newPassword, { email });
  if (!strength.ok) throw new ValidationError(strength.issues);
}
