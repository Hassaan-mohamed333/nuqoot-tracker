/**
 * يُكمّل app.json بما يتغيّر حسب البيئة.
 *
 * `EXPO_BASE_URL` يضبط مسار النشر الفرعي (GitHub Pages يخدم التطبيق تحت
 * /nuqoot-tracker). لا يوضع في app.json لأن سيرفر التطوير يحترمه أيضاً،
 * فيتحوّل localhost:8081 إلى مسار فرعي ويفسد عودة OAuth.
 */
const { withGradleProperties } = require('expo/config-plugins');
const { missingBuildEnv, buildEnvError } = require('./scripts/check-build-env');

/** Google Play بيشترط API 36؛ بنثبّته بدل ما نعتمد على افتراضي React Native. */
const TARGET_SDK = '36';

const withTargetSdk = (config) =>
  withGradleProperties(config, (mod) => {
    const key = 'android.targetSdkVersion';
    mod.modResults = [
      ...mod.modResults.filter((item) => item.key !== key),
      { type: 'property', key, value: TARGET_SDK },
    ];
    return mod;
  });

module.exports = ({ config }) => {
  // EAS_BUILD_PROFILE موجود على سيرفر البناء بس، فالتشغيل المحلي مابيتأثرش.
  if (process.env.EAS_BUILD_PROFILE === 'production') {
    const missing = missingBuildEnv();
    if (missing.length > 0) throw new Error(buildEnvError(missing));
  }

  return withTargetSdk({
    ...config,
    experiments: {
      ...config.experiments,
      ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
    },
  });
};
