#!/usr/bin/env node
/**
 * يفشّل بناء production لو مفاتيح Supabase ناقصة، بدل ما يطلع تطبيق شغّال
 * على الوضع المحلي (src/lib/supabase.ts → isSupabaseUnconfigured).
 *
 * بيقرا من البيئة بس، ومش بيقرا .env. وبلا أي مكتبة، لأن hook
 * eas-build-pre-install بيشتغل قبل تثبيت المكتبات.
 */
const REQUIRED = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];

function missingBuildEnv(env = process.env) {
  return REQUIRED.filter((name) => !(env[name] ?? '').trim());
}

function buildEnvError(missing) {
  return (
    `بناء production متوقّف: متغيّرات ناقصة أو فاضية: ${missing.join(', ')}. ` +
    'ضيفها في بيئة production على EAS (الخطوات في docs/ops.md).'
  );
}

module.exports = { missingBuildEnv, buildEnvError };

if (require.main === module) {
  const profile = process.env.EAS_BUILD_PROFILE;
  // الـhook بيشتغل في كل بروفايل، والإلزام على production بس.
  // من غير EAS_BUILD_PROFILE (تشغيل يدوي) الفحص بيتعمل.
  if (profile && profile !== 'production') {
    console.log(`check-build-env: بروفايل ${profile}، مفيش إلزام.`);
  } else {
    const missing = missingBuildEnv();
    if (missing.length > 0) {
      console.error(buildEnvError(missing));
      process.exit(1);
    }
    console.log('check-build-env: مفتاحين Supabase موجودين.');
  }
}
