# التشغيل: بناء Android للإنتاج

## اللي في الكود

| البند | الدليل |
|---|---|
| ثلاث بيئات `development` · `preview` · `production`، وكل واحدة مربوطة ببيئة EAS بنفس الاسم | `eas.json` ← `build.*.environment` |
| `production` بيطلّع AAB | `eas.json` ← `build.production.android.buildType = app-bundle` |
| `development` و`preview` بيطلّعوا APK للتثبيت المباشر. `development` مش development client لأن `expo-dev-client` مش في `package.json` | `eas.json` · [توثيق eas.json](https://docs.expo.dev/eas/json/) |
| `versionCode` بيتدار على EAS وبيزيد مع كل بناء production | `eas.json` ← `cli.appVersionSource = remote` و`autoIncrement` · [توثيق الإصدارات](https://docs.expo.dev/build-reference/app-versions/) |
| رقم النسخة `1.0.0` | `app.json` ← `expo.version` |
| `targetSdkVersion = 36` بيتكتب في `android/gradle.properties` وقت prebuild | `app.config.js` ← `TARGET_SDK` و`withTargetSdk` |
| بناء production بيقف لو مفتاح Supabase ناقص أو فاضي | `scripts/check-build-env.js`، ومربوط في `package.json` ← `eas-build-pre-install` وفي `app.config.js` |
| من غير المفتاحين التطبيق بيشتغل محلي | `src/lib/supabase.ts` ← `isSupabaseUnconfigured` |
| `.env` مستبعد من git. مفيش `.easignore`، فمتعتمدش على `.env` في بناء EAS | `.gitignore` ← `.env*` |

Google Play بيشترط API 36 للتطبيقات الجديدة والتحديثات من 31 أغسطس 2026 ([صفحة السياسة](https://support.google.com/googleplay/android-developer/answer/11926878)).

الفحص بيتأكد إن القيمتين موجودين بس، **مش** إنهم صح. التأكد من الدخول على Supabase الحقيقي خطوة ٦.

## خطوات على صاحب التطبيق (لسه ما اتعملتش)

استخدم `npx eas-cli@latest`. متعتمدش على `npx eas` لو `eas-cli` مش متثبّتة: حزمة `eas` على npm حاجة تانية خالص (محرّك قوالب).

1. سجّل الدخول: `npx eas-cli@latest login`
2. اربط المشروع: `npx eas-cli@latest init`، وبعدها راجع `git diff app.json` واعمل كوميت للتغيير.
3. ضيف المفتاحين في بيئة production، من الطرفية أو من إعدادات المشروع على expo.dev ([التوثيق](https://docs.expo.dev/eas/environment-variables/manage/)):
   ```
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value <URL> --environment production --visibility sensitive
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <ANON_KEY> --environment production --visibility sensitive
   ```
   - اختار `sensitive` مش `secret`: متغيّرات `EXPO_PUBLIC_*` بتتدمج جوه التطبيق ([التوثيق](https://docs.expo.dev/eas/environment-variables/)).
   - المفتاح المطلوب هو anon/publishable بس. **ممنوع** `service_role`.
   - لو هتبني `preview` أو `development` وعايزهم على Supabase، ضيف المفتاحين في بيئتهم كمان.
4. تأكد من البيئة: `npx eas-cli@latest env:list --environment production`
5. ابنِ: `npx eas-cli@latest build --platform android --profile production`
   - في لوج البناء دوّر على سطر `targetSdk:` وتأكد إنه 36.
   - سجّل النتيجة في الجدول اللي تحت.
6. ثبّت النسخة على موبايل (مثلاً من مسار الاختبار الداخلي في Play Console، لأن AAB مابيتثبّتش مباشرة) وتأكد من:
   - تسجيل الدخول بحساب حقيقي، والحساب يظهر في لوحة Supabase ← Authentication ← Users.
   - الأيقونة والسبلاش هم الكريمي.

## أمان إنشاء الحسابات والإيصالات (T41)

قرار صاحب التطبيق: مفيش دخول كضيف، ومفيش مزوّد CAPTCHA في التطبيق (`setCaptchaProvider` متساب من غير استدعاء).

خطوات اللوحة على صاحب التطبيق (الكود مابيغيّرش اللوحة):
1. Authentication ← Sign In / Providers ← **اقفل Allow anonymous sign-ins** (الكود شال الزرّ، لكن الـAPI العام لسه يقبل لو متساب مفتوح).
2. **متفعّلش CAPTCHA** في Attack Protection طول ما مفيش ودجة في التطبيق، وإلا الدخول بالبريد هيفشل بـ `captcha_failed`.
3. Authentication ← Rate Limits: راجع حدود التسجيل والدخول وإرسال البريد.
4. شغّل `supabase/schema.sql` على المشروع: بيضيف الجدول `receipt_upload_counters` والدالّة `consume_receipt_quota()` وسياسة `receipts_insert_own` الجديدة.
5. بند T59 قبل الرفع: «فعّل Attack Protection وحدود الـAuth rate limits من اللوحة» (لما يتركّب CAPTCHA بعدين، الترتيب: الودجة ثم مفتاح الموقع ثم نشر النسخة ثم التفعيل). الخطوات بالتفصيل في «إعدادات اللوحة قبل الرفع (T59)» تحت.

الحدّ اليومي للإيصالات: 30 رفعة لكل مستخدم في اليوم (UTC)، متحقَّق منه في قاعدة البيانات. التعديل: غيّر الرقم في `consume_receipt_quota` وأعد تشغيل الملف.

## تحديد المعدّل في قاعدة البيانات (T46)

**الترتيب إلزامي:** شغّل `supabase/schema.sql` **قبل** نشر دوال الحافة. دوال الحافة بتنادي `check_rate_limit` في كل طلب، ولو الدالّة مش موجودة بترجّع 503 (`RATE_CHECK_FAILED`) بدل ما تسمح.

- حدّ الدوال: 12 طلب في الدقيقة لكل مستخدم ولكل دالّة، والرقم مكتوب داخل `check_rate_limit`. التجاوز = HTTP 429 برسالة عربية.
- الانضمام بكود: من الفشل الخامس تأخير متزايد، وعند 20 فشل قفل ساعة (HTTP 429). الكود الغلط بيرجّع `null` والعميل بيعرض «الدعوة غير صالحة» الموحّدة.

## حساب المراجعة (T57)

المراجع في Google Play و App Store لازم يلاقي حساب فيه بيانات، مش تطبيق فاضي. الكود مابيعملش الحساب: ده على صاحب التطبيق (مفيش Supabase CLI ولا مفتاح service في التشغيل ده). **لسه ما اتعملش.**

1. **اختار بريد وكلمة مرور** للحساب. كلمة المرور: 10 حروف على الأقل وتلات أنواع من (صغيرة، كبيرة، أرقام، رموز) (`src/lib/validation.ts` ← `checkPassword`، `LIMITS.passwordMin = 10`). احفظها في مدير كلمات المرور بتاعك بس. **متكتبهاش في أي ملف في الريبو.**
2. **سجّل الحساب من التطبيق نفسه**: شاشة الدخول ← «إنشاء حساب» ← البريد وكلمة المرور ← «إنشاء الحساب». لو المشروع بيطلب تأكيد البريد (`signUpWithEmail` بيرجّع إن مفيش جلسة)، أكّد من الرسالة اللي توصل البريد.
   - تأكّد إن الحساب ظهر في Supabase Dashboard ← Authentication ← Users.
3. **شغّل البيانات**: افتح `supabase/seed-review-account.sql`، انسخه في Supabase Dashboard ← SQL Editor، وغيّر `'<REVIEW_EMAIL>'` لبريد الحساب **جوه المحرّر بس** (متحفظش التعديل في الريبو)، وشغّل.
   - المتوقّع: رسالة `تم: حساب المراجعة …` في النتيجة. لو ظهر «مفيش حساب بالبريد» يبقى خطوة ٢ ما خلصتش.
   - بيضيف: 3 جهات، 5 حركات، مناسبة «فرح أحمد سمير» بعد 21 يوم بتلات مشاركين، ومصروف جماعي «عربون قاعة الفرح» عليه مسار إيصال.
   - إعادة التشغيل آمنة، ومش بتكرّر حاجة. قبل كل مراجعة جديدة شغّله تاني عشان المناسبة ترجع «قادمة».
   - لازم يكون `supabase/schema.sql` متشغّل الأول (الجداول والـtriggers).
4. **(اختياري) صورة الإيصال**: Supabase Dashboard ← Storage ← `receipts` ← اعمل فولدر باسم معرّف الحساب (من Authentication ← Users) وارفع أي صورة إيصال تجريبية باسم `review-receipt.jpg`. من غيرها المسار في الصف بيشاور على ملف مش موجود. ملحوظة: مفيش شاشة حالياً بتعرض الإيصال المحفوظ (`getReceiptUrl` مش متنادي في أي شاشة)، فده مش هيبان للمراجع لحد ما تتقفل الفجوة دي.
5. **جرّب من جهاز جديد**: ثبّت النسخة على موبايل مادخلش بالحساب ده قبل كده (أو امسح بيانات التطبيق)، وافق على السياسة، وادخل بالبريد وكلمة المرور، واتأكد إنك شايف: الجهات التلاتة في «الجهات»، الحركات في الرئيسية وفي صفحة كل جهة، والمناسبة في «المناسبات ← قادمة» وفيها المشاركين والمصروف. **ده معيار القبول، وبيتأكد منه صاحب التطبيق.**
6. **الصق الملاحظات**: انسخ الجزء بين الخطين في `docs/review-notes.md`، وحط البريد وكلمة المرور الحقيقيين **في النموذج بس**:
   - Play Console ← التطبيق ← Monitor and improve ← Policy and programs ← App content ← Sign-in details ← Start declaration (أو Manage) ← «+ Add new instructions» ([صفحة Google](https://support.google.com/googleplay/android-developer/answer/9859455)).
   - App Store Connect ← خانة «Notes for Review» ([إرشادات Apple](https://developer.apple.com/app-store/review/guidelines/) بند 2.3.1(a)، وبند 2.1(a) بيطلب بيانات حساب تجريبي لو التطبيق فيه دخول). اسم خانة البريد وكلمة المرور بالظبط مش مكتوب في الصفحة اللي قريتها، فدوّر عليها في نفس شاشة مراجعة النسخة.
7. **متغيّرش كلمة المرور ولا تحذف الحساب** وفيه مراجعة شغالة. لو غيّرتها، حدّثها في النموذجين. وخلّي مشروع Supabase شغال طول المراجعة (Apple 2.1(a): «turn on your back-end service»).

## إعدادات اللوحة قبل الرفع (T59)

الكود مابيغيّرش أي إعداد في اللوحات. البنود دي **لسه ما اتعملتش**، وكلها على صاحب التطبيق. حالتها في `docs/pre-upload-check.md` (أ١١–أ١٥، أ١٩، أ٢٠).

### لوحة Supabase ← Authentication

1. **Sign In / Providers ← Allow anonymous sign-ins: اقفلها.** قرار T41 إن مفيش ضيف، والواجهة مافيهاش زرار ضيف. لكن طول ما الإعداد مفتوح، الـAPI العام بيقبل `signInAnonymously`. للتأكد: النداء لازم يرجّع `anonymous_provider_disabled` (`docs/supabase-settings.md` بند 5).
2. **Providers ← Email:** خلّي Minimum password length = `10` (زي `LIMITS.passwordMin` في `src/lib/validation.ts`)، وفعّل Confirm email (`docs/supabase-settings.md` البنود 1 و6).
3. **Attack Protection:** فعّل Leaked password protection. **متفعّلش CAPTCHA** طول ما مفيش ودجة في التطبيق (`setCaptchaProvider` مش متنادي)، وإلا الدخول هيفشل بـ`captcha_failed` (`docs/supabase-settings.md` البنود 2 و3).
4. **Rate Limits:** راجع حدود التسجيل والدخول وإرسال البريد واكتب القيم اللي اخترتها في `docs/supabase-settings.md`. الكود مافيهوش قيمة مطلوبة للحدود دي، فالقرار عندك.
5. **URL Configuration:** Redirect URLs من غير `*`، وSite URL = النطاق الحقيقي (`docs/supabase-settings.md` بند 4).

### لوحة Supabase ← Edge Functions ← Secrets

6. اضبط `ALLOWED_ORIGINS` على أصولك الحقيقية. لو مش مضبوط، أي أصل مسموح (`SECURITY.md` §٥ بند 6).

### SQL Editor

7. شغّل `supabase/schema.sql` **قبل** نشر دوال الحافة (القسم «تحديد المعدّل» فوق).

### Render

8. **مفيش دليل في الكود على خدمة على Render**: مفيش `render.yaml`، ومفيش ذكر لـRender في الملفات المتتبّعة. لو عندك خدمة هناك: Dashboard ← الخدمة ← **Environment** ← Environment Variables ← Add variable، وبعدين اختار من قائمة الحفظ «Save, rebuild, and deploy» (أو «Save only» من غير نشر) ([توثيق Render](https://render.com/docs/configure-environment-variables)). أسماء المتغيّرات المطلوبة مش معروفة من الكود. **متحطّش `service_role` في أي خدمة بيوصلها عميل.**

### صفحتا الويب (السياسة والحذف)

9. الصفحتان منشورتان على Render (Static Site باسم `karrasa-legal`، فرع `plan/store-ready`، مجلد النشر `public`):
   - سياسة الخصوصية: https://karrasa-legal.onrender.com/privacy.html
   - حذف الحساب: https://karrasa-legal.onrender.com/delete-account.html
   استعمل الرابطين في Play Console (Privacy policy / Data safety ← Account deletion URL) وفي App Store Connect. ثابتان في `src/lib/policy.ts` و`app.json:extra.privacyPolicyUrl`.
10. بريد التواصل في الصفحتين: Hassaanmohamed333@gmail.com (اتغيّر خلاص).

### مراقبة الأعطال (T47)

11. متأجّلة بقرارك لحد ما يبقى فيه DSN لـSentry. لما تتعمل: صف Crash logs في Data safety والسياسة يتحدّثوا (ج٣ في `docs/play-data-safety.md`).

## سجل البناء

| التاريخ | النسخة | versionCode | targetSdk من اللوج | دخل على Supabase الحقيقي؟ |
|---|---|---|---|---|
| لسه | | | | |
