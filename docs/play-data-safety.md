# إقرارات البيانات — Google Play (Data safety) وApple (App Privacy)

التطبيق: «الكراسة الصفرا» · `com.hassaanmohamed.karrasa`
تاريخ الفحص: 2026-12-17 · على كود الفرع `plan/store-ready` بعد T53.

> الوثيقة دي مرجع للي هيملا الاستبيان. **مفيش حاجة اتملّت في Play Console ولا App Store Connect.** كل صفّ ليه دليل (ملف:سطر) أو مصدر رسمي قريته فعلاً. اللي ملقتش له دليل مكتوب «مفيش دليل في الكود».

## ١. مصادر السياسة (اتقرت فعلاً)

| المصدر | اللي أخدته منه |
|---|---|
| https://support.google.com/googleplay/android-developer/answer/10787469 | تصنيفات Google: Personal info (Name, Email address, User IDs, Phone number…) · Financial info (User payment info, Purchase history, Other financial info…) · Photos and videos · Audio files (Voice or sound recordings…) · Contacts · App activity (Other user-generated content…) · App info and performance (Crash logs, Diagnostics…) · Device or other IDs. «Collect» = إرسال البيانات من التطبيق خارج جهاز المستخدم. «Share» = نقلها لطرف ثالث، والطرف الثالث «أي جهة غير الطرف الأول أو مزوّدي الخدمة». مزوّد الخدمة = جهة بتعالج البيانات نيابةً عنك، ونقل البيانات ليه مش لازم يتصرّح كمشاركة. التشفير أثناء النقل يتصرّح بيه بس لو ينطبق على **كل** البيانات المجمّعة. سؤال الحذف: «هل التطبيق يوفّر طريقة للمستخدم يطلب بيها حذف بياناته؟» ومفيش آلية محدّدة إجبارية. |
| https://developer.apple.com/app-store/app-privacy-details/ | تصنيفات Apple: Contact Info (Name, Email Address, Phone Number…) · Financial Info (Other Financial Info…) · Contacts · User Content (Photos or Videos, Audio Data, Other User Content…) · Identifiers (User ID, Device ID) · Diagnostics (Crash Data…). «Collect» = إرسال البيانات خارج الجهاز بشكل يسمح لك أو لشركائك بالوصول ليها لفترة أطول من اللازم لخدمة الطلب لحظياً. لكل نوع: هل مرتبط بهوية المستخدم؟ هل بيُستخدم للتتبّع (Tracking)؟ والأغراض: Third-Party Advertising · Developer's Advertising or Marketing · Analytics · Product Personalization · App Functionality · Other Purposes. |
| https://aistudio.google.com/docs/terms (اتحوّلت من https://ai.google.dev/gemini-api/terms) | **Unpaid Services:** جوجل بتستخدم المحتوى المُرسَل والردود «لتوفير وتحسين وتطوير منتجات جوجل» وللتعلّم الآلي، ومراجعين بشر ممكن يقروا المدخلات والمخرجات. **Paid Services** (مشروع Cloud بحساب فوترة فعّال): جوجل «لا تستخدم prompts ولا الردود لتحسين منتجاتها»، وبتسجّل الـprompts والردود «لفترة محدودة» للأمان والالتزام القانوني، والمعالجة تحت Data Processing Addendum. وبتنصح ما تبعتش بيانات شخصية لـUnpaid. |

## ٢. تدفّق البيانات كما هو في الكود

1. **التطبيق ← Supabase** (خادمنا: Auth + Postgres + Storage + Edge Functions). Supabase **مزوّد استضافة بيعالج نيابةً عنّا** (نفس تعريف «service provider» أعلاه). العنوان لازم يكون `https` أو loopback للتطوير: `src/lib/supabaseConfig.ts:114`.
2. **Edge Function ← Google Gemini** (`https://generativelanguage.googleapis.com/v1beta/models`: `supabase/functions/_shared/gemini.ts:52`). مفتاح Gemini سرّ على الخادم (`gemini.ts:12`)، مش في التطبيق.
3. اللي بيتبعت لـGemini فعلاً:
   - **صورة الإيصال:** `src/lib/ai.ts:165` ← `scan-receipt` ← `generateJson` (`supabase/functions/scan-receipt/index.ts`).
   - **نص أو تسجيل صوتي + أسماء جهات الاتصال المذكورة في النص بس:** `src/lib/ai.ts` (`smartParse`) ← `parse-transaction/index.ts` (`audioBase64`، `text`، «أسماء جهات الاتصال المتاحة: …»). الأسماء المبعوتة = اللي ظهرت في النص المكتوب (حد أقصى ٥، `src/utils/contactMatch.ts`)؛ الصوت بيتبعت من غير أسماء. القائمة الكاملة بتفضل على الجهاز للتحليل المحلي.
   - **رسائل المساعد (آخر ٦ دورات بس) + أسماء جهات الاتصال المذكورة في الرسالة الحالية (حد أقصى ١٠) + المناسبة المفتوحة الآن (المعرّف والعنوان) + العملة:** `src/hooks/useAppAssistant.ts` و`src/utils/assistantContext.ts` و`src/lib/gemini.ts` ← `assistant/index.ts` (`parseOpenEvent`، `MAX_TURNS`، `MAX_CONTEXT_NAMES`). مفيش قائمة جهات كاملة ولا قائمة مناسبات بتتبعت.
4. **موافقة صريحة قبل الإرسال لـGemini:** نافذة `AiConsentGate` (`src/components/AiConsentGate.tsx`) بنصّ `AI_CONSENT_BODY` (`src/lib/policy.ts:179`)، ومسجّلة في `profiles.policy_versions` بنسخة `ai-consent-v2` (النص بيذكر الصوت وأسماء الجهات المذكورة في النص؛ أي مستخدم وافق على v1 بيتسأل تاني) (`policy.ts:176`). (جاية من T53.)
5. **مفيش SDK طرف ثالث للتحليلات أو الإعلانات أو الأعطال:** `package.json` مفيهوش Sentry ولا Firebase ولا Amplitude ولا أي مكتبة إعلانات، والبحث في `src` عن `Sentry` رجّع صفر. السجل المحلي `src/lib/logger.ts` بيخفي البريد والهاتف والتوكنات (`logger.ts:30-60`) ومفيهوش أي نداء شبكة.
6. **التخزين المحلي:** AsyncStorage للدفتر (`src/lib/storage.ts`)، وSecureStore لجلسة الدخول (`src/lib/secureStore.ts`) ولتفضيل قفل البصمة وعلامة «عُرض القفل» (`src/lib/secureFlag.ts`).
7. **قفل البصمة/الوجه:** تحقّق محلي على الجهاز عبر النظام (`expo-local-authentication`، `src/lib/biometrics.ts`). التطبيق بيستلم نتيجة نجاح/فشل بس: مفيش بصمة ولا صورة وجه ولا قالب بيومتري بيتقري أو يتخزّن أو يخرج من الجهاز، ومفيش نداء خادم في المسار ده. اللي بيتخزّن محلياً علامتين منطقيتين في SecureStore. الأذونات اللي الإضافة بتضيفها: `USE_BIOMETRIC`/`USE_FINGERPRINT` على Android و`NSFaceIDUsageDescription` على iOS (`app.json`).

## ٣. جدول Google Play — Data safety

«بيتجمع» = بيخرج من الجهاز لخادمنا. الصفوف دي بتنطبق على مستخدم مسجّل أو ضيف (الضيف له `auth.uid()` حقيقي، `supabase/schema.sql:172-174`)، وفي الوضع المحلي بس (Supabase مش مضبوط: `src/lib/supabase.ts`، `isSupabaseUnconfigured`) مفيش حاجة بتخرج من الجهاز، وده مش وضع الإنتاج المقصود (فجوة ج٥).

| نوع البيانات (تصنيف Google) | بيتجمع؟ | بيتشارك؟ | مع مين | مشفّر أثناء النقل؟ | الغرض | المستخدم يقدر يطلب الحذف؟ | الدليل |
|---|---|---|---|---|---|---|---|
| **الاسم** (Personal info ← Name) | نعم: اسم الملف الشخصي، وأسماء جهات الدفتر، وأسماء المشاركين | لا، حسب تعريف «مزوّد الخدمة»، بشرط ج١ | Supabase (استضافة). Gemini بيستلم **أسماء جهات الدفتر** كمعالج (`knownContacts`/`contactNames`). أعضاء المناسبة المشتركة بيشوفوا اسم بعض (`schema.sql:1087-1099`، وده داخل التطبيق مش مشاركة لطرف ثالث) | نعم (HTTPS، `supabaseConfig.ts:114`، و`gemini.ts:52`) | App functionality · Account management | نعم: داخل التطبيق + صفحة ويب | `schema.sql:7-17` (`contacts.full_name`)، `:410-421` (`profiles.full_name`)، `parse-transaction/index.ts:173`، `assistant/index.ts:356` |
| **البريد** (Personal info ← Email address) | نعم، لو سجّل ببريد أو جوجل. الضيف مفيش بريد | لا | Supabase Auth. جوجل كمزوّد دخول لو اختار «Google» (`AuthProvider.tsx:540-541`) | نعم | Account management · App functionality | نعم | `AuthProvider.tsx:469,480,540`، `delete-account/index.ts:166` (`user.email`) |
| **الهاتف** (Personal info ← Phone number) | نعم: رقم الملف الشخصي (اختياري، بتوثيق OTP)، وأرقام جهات الدفتر، ورقم جهة بيستوردها من الهاتف | لا. الرقم **مش** بيتبعت لـGemini: `contactNames` و`knownContacts` أسماء بس | Supabase | نعم | App functionality · Account management | نعم | `schema.sql:11` (`contacts.phone`)، `:452`، `phoneAuth.ts:200` (`verifyOtp`)، `contactPicker.ts:72-90` |
| **جهات الاتصال** (Contacts) | **جزئياً:** التطبيق **مش بيقرأ دفتر الهاتف**: بيفتح منتقي النظام والمستخدم بيختار جهة واحدة والتطبيق ياخد اسمها ورقمها بس (`contactPicker.ts:79-90`، `presentContactPickerAsync`). إذن `READ_CONTACTS` و`WRITE_CONTACTS` محجوبين في الأندرويد (`app.json:android.blockedPermissions`). الجهة اللي اختارها بتتخزّن كصف في دفتره (راجع الاسم والهاتف) | لا | Supabase | نعم | App functionality | نعم | `app.json` (blockedPermissions)، `contactPicker.ts:79`، `policy.ts:25` (`CONTACTS_CLAUSE`). **القرار** إذا كان ده يتصرّح تحت «Contacts» عند Google أو الاسم والهاتف بس: فجوة ج٦ |
| **الصور** (Photos and videos ← Photos) | نعم: صور الإيصالات (دلو `receipts` خاص، حد ٦MB، jpeg/png/webp/heic) وصورة الملف الشخصي (دلو `avatars`، **عام**: أي حد معاه الرابط يشوفها، حد ٢MB) | صور الإيصالات **بتتبعت لـGemini عند طلب المستخدم** (بعد الموافقة). الحكم «مشاركة أم لا» متوقف على ج١ | Supabase (تخزين). Google Gemini (قراءة آلية) | نعم | App functionality | نعم: الدلوين بيتمسحوا مع الحساب | `schema.sql:239-259` (receipts)، `:350-359` (حدود)، `:518-529` (avatars عام)، `repository.ts:170-215`، `delete-account/index.ts:31` (`BUCKETS`) |
| **التسجيل الصوتي** (Audio files ← Voice or sound recordings) — مش في قائمة المهمة لكن موجود في الكود | نعم لحظياً: التسجيل بيتبعت للخادم ومنه لـGemini. **مفيش دليل إنه بيتخزّن**: الدالة بتمرّره وتستلم النتيجة (`parse-transaction/index.ts:138-148`) ومفيش جدول ولا دلو للصوت في `schema.sql` | حسب ج١ | Gemini | نعم | App functionality | مفيش بيانات صوت محفوظة عندنا تتحذف | `SmartInputScreen.tsx:53,106`، `app.json` (`microphonePermission`)، `parse-transaction/index.ts:138` |
| **المعلومات المالية** (Financial info ← Other financial info) | نعم: الحركات والنقوط والديون والمصروفات والحصص (مبالغ وملاحظات يكتبها المستخدم). **مفيش** بيانات دفع أو بطاقة أو حساب بنكي: مفيش مكتبة دفع في `package.json`، والسياسة بتقول كده (`privacy.html:99-102`) | لا. الحركة بتتبعت لـGemini بس لو كتبها في الإدخال الذكي/المساعد، أو في الإيصال | Supabase. Gemini (نص الإدخال/الإيصال) | نعم | App functionality | نعم | `schema.sql:40-51` (`transactions`)، `:73-91` (المصروفات والحصص)، `package.json` |
| **معرّفات المستخدم** (Personal info ← User IDs) | نعم: معرّف الحساب `auth.uid()`، وسجل موافقات السياسة `policy_versions` | لا | Supabase | نعم | App functionality · Account management | نعم | `schema.sql:28` (`user_id … auth.users`)، `:456-457` (`policy_versions`) |
| **معرّفات الجهاز** (Device or other IDs) | **مفيش دليل في الكود:** `package.json` مفيهوش `expo-application` ولا `expo-device` ولا SDK بيجمّع معرّف جهاز. ملقتش نداء كود بيرسل معرّف جهاز. لو Supabase أو مكتبة تانية بتجمّع معرّف ضمنياً: ماقدرتش أتأكد لأن ده في كود الـSDK مش كودنا | — | — | — | — | — | `package.json`. الفحص الكامل لأي معرّف جهاز ضمني: فجوة ج٧ |
| **محتوى المستخدم** (App activity ← Other user-generated content) | نعم: ملاحظات الحركات (≤٥٠٠ حرف)، عناوين المناسبات وأماكنها وملاحظاتها، أوصاف المصروفات، ونص رسائل المساعد والإدخال الذكي | نص المساعد والإدخال الذكي **بيتبعت لـGemini عند الطلب** (بعد الموافقة). باقي المحتوى لا | Supabase. Gemini | نعم | App functionality | نعم | `schema.sql:12-13` (`notes`)، `:366-378` (حدود الطول)، `useAppAssistant.ts:696-700`، `ai.ts:122` |
| **سجلات الأعطال والتشخيص** (App info and performance) | **لا:** مفيش Sentry ولا أي أداة (T47 اتجرّبت وفشلت وما اتنفّذتش: `.claude/plan/failures.md`). السجل المحلي ما بيخرجش من الجهاز | لا | — | — | — | — | `package.json`، `src/lib/logger.ts`. لو T47 اتنفّذت بعدين: الإجابة دي لازم تتغيّر (فجوة ج٣) |
| **الموقع / الرسائل / الصحة / التقويم / سجل التصفح / الإعلانات** | لا. مفيش إذن ولا مكتبة ولا جدول لأي منهم | — | — | — | — | — | `app.json:plugins` (كاميرا، صور، جهات، ميكروفون، وتحقّق بيومتري محلي لا يُجمع منه شيء: بند ٢-٧)، `package.json` |

**أسئلة النموذج العامة:**

| السؤال | الإجابة | الدليل |
|---|---|---|
| هل التطبيق بيجمّع أو بيشارك أي بيانات؟ | نعم | الجدول فوق |
| هل كل البيانات مشفّرة أثناء النقل؟ | نعم: كل المسارات HTTPS (التطبيق ← Supabase ← Gemini). شرط: تصريح «نعم» مقبول بس لو ينطبق على كل البيانات بما فيها اللي بتجمّعها مكتبات، ومفيش SDK خارجي في `package.json` | `supabaseConfig.ts:114`، `gemini.ts:52` |
| هل فيه طريقة للمستخدم يطلب حذف بياناته؟ | نعم: من داخل التطبيق (الملف الشخصي ← الخصوصية ← حذف حسابي) + صفحة ويب | `ProfileScreen.tsx:468-474,869`، `supabase/functions/delete-account/index.ts`، `public/delete-account.html`، `app.json:extra.privacyPolicyUrl` |
| رابط سياسة الخصوصية | `https://karrasa-legal.onrender.com/privacy.html` (موجود في `app.json:extra.privacyPolicyUrl`). منشور على Render (karrasa-legal) | `app.json`، `public/privacy.html` |
| بيانات بتتجمّع إجبارياً أم اختيارياً؟ | الاسم/البريد/الهاتف: اختياري للضيف، مطلوب جزئياً للحساب. الإيصالات والصوت والنص للـGemini: اختيارية ومشروطة بموافقة | `AiConsentGate.tsx`، `AuthScreen.tsx:314,331` |
| هل بيتباع أو بيُستخدم للإعلانات؟ | لا | `privacy.html:111-112`، `package.json` (مفيش SDK إعلانات) |

### ملاحظة مطابقة: جهات الاتصال والمناسبات
الإقرار لازم يطابق اللي الكود بيبعته فعلاً (حسب آخر تعديل):
- **جهات الاتصال:** أسماء جهات الدفتر **بتتجمّع** (بتروح Supabase كجزء من الدفتر)، وبتُستخدم لـ**App functionality**. وفي الإدخال الذكي والمساعد بتروح لـGemini **الأسماء اللي ذكرها المستخدم في رسالته بس** (حد أقصى ٥ للإدخال الذكي، ١٠ للمساعد)، بعد الموافقة. الأرقام والبريد مش بتتبعت للـGemini.
- **المناسبات (بيانات الـcalendar/occasion):** المناسبات (عنوان وتاريخ ومكان وملاحظات) **بتتجمّع** في Supabase وبتُستخدم لـ**App functionality**. للـGemini بيروح **معرّف وعنوان المناسبة المفتوحة الآن بس** في المساعد، مش القائمة. ده تقويم داخلي في التطبيق: التطبيق **مش بيقرأ تقويم الجهاز** (مفيش إذن ولا مكتبة)، فصف «التقويم» تحت يفضل «لا» بمعنى تقويم النظام.
- لو الكود اتغيّر وبقى يبعت أكتر من كده، الجدول والنص ده لازم يتحدّثوا معاه، وكمان `AI_CONSENT_BODY`.

### الغرض (تصنيفات Google) المقترحة لكل البنود
App functionality لكل الصفوف، وAccount management للاسم والبريد والهاتف ومعرّف المستخدم. **مفيش** Analytics ولا Advertising ولا Personalization ولا Fraud prevention: مفيش كود بيعمل ده. (Rate-limit وCAPTCHA موجودين لكن CAPTCHA غير مركّب فعلياً: `setCaptchaProvider` مش بيتنادى في أي مكان، فمفيش بيانات بتروح hCaptcha.)

## ٤. جدول Apple — App Privacy (نفس البيانات بصيغة Apple)

لكل صفّ: **Collected** = بيتجمّع حسب تعريف Apple · **Linked** = مرتبط بهوية المستخدم · **Tracking** = لا (Apple بتعرّف التتبّع بربط البيانات ببيانات طرف ثالث لإعلان مستهدف أو بيعها لسمسار بيانات، ومفيش كود بيعمل ده: `package.json` + `privacy.html:111`).

| تصنيف Apple | النوع | Collected | Linked to user | Tracking | الغرض (Apple) | الملاحظة والدليل |
|---|---|---|---|---|---|---|
| Contact Info | Name | نعم | نعم (صف تحت `user_id`، RLS: `schema.sql:178-184`) | لا | App Functionality | اسم الملف وأسماء الدفتر. أسماء الدفتر بتروح Gemini في الإدخال الذكي/المساعد |
| Contact Info | Email Address | نعم (لو سجّل بحساب) | نعم | لا | App Functionality | `AuthProvider.tsx:469,480,540` |
| Contact Info | Phone Number | نعم (اختياري) | نعم | لا | App Functionality | `schema.sql:11,452`، `phoneAuth.ts:200` |
| Contacts | Contacts | **غير محسوم:** التطبيق ياخد جهة واحدة يختارها المستخدم بمنتقي النظام ولا يقرأ الدفتر. هل ده «Contacts» عند Apple أو «Contact Info»: الصفحة اللي قريتها ما فيهاش تعريف تفصيلي للتصنيف (ج٦) | نعم لو اتصرّح | لا | App Functionality | `contactPicker.ts:79-90` |
| User Content | Photos or Videos | نعم (إيصالات وصورة شخصية) | نعم | لا | App Functionality | الإيصال بيروح Gemini بطلب المستخدم. `repository.ts:170-215` |
| User Content | Audio Data | نعم لحظياً (يتعالج ولا يتخزّن حسب الكود) | نعم | لا | App Functionality | `parse-transaction/index.ts:138`. ملحوظة: تعريف Apple للـCollect بيستثني بيانات بتتعالج لحظياً بس، لكن مفيش دليل عندي إن Google ما بتحتفظش بيها (راجع ج١)، فالأسلم تتصرّح |
| User Content | Other User Content | نعم (ملاحظات، عناوين مناسبات، رسائل المساعد) | نعم | لا | App Functionality | `schema.sql:12-13,34-35` |
| Financial Info | Other Financial Info | نعم (مبالغ ودفتر يكتبه المستخدم) | نعم | لا | App Functionality | مفيش Payment Info ولا Credit Info |
| Identifiers | User ID | نعم | نعم | لا | App Functionality | `auth.uid()` |
| Identifiers | Device ID | مفيش دليل في الكود (ج٧) | — | — | — | `package.json` |
| Diagnostics | Crash Data / Performance Data | لا (ج٣) | — | — | — | مفيش Sentry |
| Usage Data / Location / Browsing / Search / Purchases / Health | — | لا | — | — | — | مفيش كود |

أسئلة Apple الإضافية (دليلها من الكود):
- **Sign in with Apple:** مش مستخدم. الدخول: بريد/كلمة سر، Google، ضيف (`AuthScreen.tsx:288,314,331`). **مفيش دليل في الكود** على متطلب Apple بتاع تقديم «Sign in with Apple» مع تسجيل الدخول بجهة خارجية، ولم أقرأ صفحة Apple الخاصة بيه، فالبند ده لسه مفتوح (ج٨).
- **حذف الحساب داخل التطبيق:** موجود (`ProfileScreen.tsx:468`).
- **مشاركة مع طرف ثالث AI:** نصّ موافقة صريح موجود (`policy.ts:179`).

## ٥. الفجوات (بند ← المهمة اللي بتقفله)

| # | الفجوة | الدليل | بتتقفل بـ |
|---|---|---|---|
| ج١ | **Gemini «مشاركة» أم «معالج»؟** الجواب بيتوقف على خطة مفتاح Gemini: Paid (مشروع Cloud بفوترة) أو Unpaid. على Unpaid جوجل بتستخدم المحتوى لتطوير منتجاتها ومراجعين بشر ممكن يقروه (من الشروط اللي قريتها)، وساعتها «معالج» مش دقيقة والصور والصوت والنصوص والأسماء لازم تتصرّح كـ**مشاركة**. مفيش في الكود ما يدل على نوع الخطة: المفتاح سرّ في Supabase (`gemini.ts:12`) وماليش وصول ليه | `gemini.ts:12`، شروط جوجل أعلاه | **لا مهمة تقفلها.** على صاحب التطبيق (بند ٦-١). وبعدها يتعدّل الجدول |
| ج٢ | سياسة الخصوصية بتقول إن الإيصال مش بنخزّنه «بغرض القراءة»، لكنها ما بتذكرش إن جوجل نفسها ممكن تحتفظ بالـprompts لفترة محدودة (Paid) أو تستخدمها (Unpaid) | `privacy.html:140-143` مقابل شروط جوجل | **لا مهمة مفتوحة.** T52 خلصت. محتاجة مهمة جديدة أو قرار منك بعد حسم ج١ |
| ج٣ | مراقبة الأعطال: T47 فشلت. لو اتنفّذت لاحقاً لازم صف Diagnostics/Crash logs يتغيّر لـ«بيتجمع» والسياسة تتحدّث | `.claude/plan/failures.md` | T47 (لو اتعادت) ثم إعادة فتح T54 |
| ج٤ | بريد التواصل في السياسة وصفحة الحذف لسه `CONTACT_EMAIL_TBD` (٢ ملفات). Google بتطلب جهة تواصل صالحة، وآلية الحذف بالبريد معتمدة عليه | `public/privacy.html:191`، `public/delete-account.html` | **لا مهمة.** على صاحب التطبيق (بند ٦-٣) |
| ج٥ | بناء الإنتاج ممكن يطلع من غير مفاتيح Supabase فيشتغل محلي، وساعتها الجدول كله (التجميع) مش مطابق للي المراجع هيشوفه | `src/lib/supabase.ts` (`isSupabaseUnconfigured`)، T58 في `tasks.md` | T58 |
| ج٦ | هل اختيار جهة من الهاتف يتصرّح تحت «Contacts» عند Google وApple، أم تحت الاسم والهاتف فقط؟ الصفحات اللي قريتها ما فيهاش تعريف تفصيلي للتصنيف، وما فتحتش صفحة تعريفات تانية | `contactPicker.ts:79-90` | **لا مهمة.** قرارك (بند ٧). الأسلم: تصرّح بيهم الاتنين |
| ج٧ | معرّفات الجهاز: ما عنديش طريقة أتحقق من اللي مكتبات Supabase/Expo بتجمّعه ضمنياً، لأنه في كود المكتبات مش كودنا، وماقريتش وثائقها | `package.json` | T59 (فحص ما قبل الرفع): يضيف فحص كل SDK وارد ← لو لقى جمع ضمني يعدّل الصف |
| ج٨ | متطلب Apple لـ«Sign in with Apple» مع دخول Google: ما قريتش صفحته | `AuthScreen.tsx:314` | **لا مهمة، والمرحلة بتاعة Apple لسه.** قراءة صفحة Apple الرسمية عند بدايتها |
| ج٩ | حذف الحساب: الـtrigger اللي بينقل المناسبات المشتركة لأعضاء تانيين ما اتجرّبش على قاعدة بيانات حقيقية (من تقرير T50)، والمناسبات المشتركة بتفضل عند الأعضاء الآخرين بعد الحذف (بيانات بتتحفظ بعد الحذف: لازم تتذكر في الاستبيان كاستثناء) | `schema.sql:1176-1287`، سجل T50 في `git log` | T59 + اختبار على Supabase حقيقي (على صاحب التطبيق، بند ٦-٤) |
| ج١٠ | الاستبيان بيطلب «هل البيانات مشفّرة أثناء النقل»: الجواب «نعم» لمساري Supabase وGemini، لكن عمليات CORS على الدوال مفتوحة (`*`) لحد ما `ALLOWED_ORIGINS` تتضبط. ده مش بيأثر على التشفير لكنه حاجة تتأكد قبل النشر | `gemini.ts:102-111,139-146` | T59 |

## ٦. على صاحب التطبيق في Play Console / لوحة Supabase / Google Cloud

الخطوات دي **ما اتعملتش**. محتاجة دخول على لوحاتك:

1. **حسم ج١ (Google Cloud / AI Studio):** افتح لوحة مشروع مفتاح Gemini وتأكد: هل المشروع مربوط بحساب فوترة فعّال (Paid) أم Unpaid. بعدها:
   - Paid ← تصرّح بـ Gemini كمزوّد خدمة (مش مشاركة)، وتضيف في السياسة (ج٢) إن جوجل بتحتفظ بالـprompts لفترة محدودة.
   - Unpaid ← صرّح الصور والصوت والنصوص وأسماء الدفتر كـ**مشاركة** مع Google، أو حوّل المفتاح لـPaid قبل النشر.
2. **Play Console ← Policy and programs ← App content ← Data safety:** املا الاستبيان من الجدول في القسم ٣ بعد حسم ج١ وج٦. وفي نفس القسم: رابط سياسة الخصوصية، وفي «Data deletion» رابط `delete-account.html` المنشور.
3. **استبدال `CONTACT_EMAIL_TBD`** ببريد دعم حقيقي في `public/privacy.html` و`public/delete-account.html`، وإعادة النشر (ج٤).
4. **لوحة Supabase:** جرّب حذف حساب تجريبي عنده مناسبة مشتركة وإيصالات، وتأكد من الجداول والدلوين (ج٩). ومن **Edge Functions ← Secrets** تأكد من ضبط `ALLOWED_ORIGINS` (ج١٠).
5. افتح رابط السياسة الحي (`app.json:extra.privacyPolicyUrl`) وتأكد إنه بيفتح بلا تسجيل دخول.

## ٧. محتاج قرارك

- هل الاسم والهاتف اللي بيتاخدوا من منتقي جهات الهاتف يتصرّح عنهم تحت **Contacts** (على Play وApple) ولا تحت الاسم والهاتف بس؟ (ج٦) — أنا مخترتش.
