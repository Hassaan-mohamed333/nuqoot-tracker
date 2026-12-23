# فحص ما قبل الرفع (T59، والقسم ٣ حُدِّث في T87)

التاريخ: 2026-12-22 · الفرع: `plan/store-ready` · الأساس: الكوميت `83b5a5e`.

**الحالة:** ✅ متحقق بدليل · ❌ فيه مشكلة أو ناقص · ⏳ على صاحب التطبيق (لوحة أو حساب، ومحدش يقدر يتحقق منه من الكود) · ⚠️ اتحقق جزئياً.

## مصدر القائمة

المهمة بتقول «قائمة قبل الرفع في ملف المراجعة (أ · ب · د)». **الملف ده مش في الريبو**، ودوّرت عليه في فولدر المستخدم كله (`*.md`، `*.html`، `*.txt`) بعبارة «قبل أي بناء» وملقيتهوش. فالبنود تحت متجمّعة من مصادر موجودة فعلاً: مهام المرحلة ٧ في `.claude/plan/tasks.md` (T50–T58)، و`docs/play-data-safety.md` (الفجوات ج١–ج١٠)، و`docs/supabase-settings.md`، و`SECURITY.md` قسم ٥، و`docs/ops.md`، وصفحات Google اللي قريتها (لينكاتها جنب كل بند). **لو ملف المراجعة فيه بند مش هنا، يبقى ما اتفحصش.**

## ١. الأوامر التلاتة

| الأمر | النتيجة |
|---|---|
| `npm run typecheck` | ✅ خرج بـ0، من غير أخطاء |
| `npm test` | ✅ 583 من 583 نجحوا (T87)، 0 فشل (ومعاهم `check-secrets`) |
| `npm run export:web` | ✅ خرج بـ0، `Exported: dist` (11 حزمة JS، و`privacy.html` و`delete-account.html` في `dist/`) |

## ٢. المشي على الشاشات والسكرين شوت

**إزاي:** Chrome headless (موجود على الجهاز، ومتثبّتش حاجة) عن طريق DevTools Protocol، بسكربت في فولدر الـscratchpad. الصور والتقارير في `.claude/plan/logs/screens-T59/` (مش متتبّع): `<الشاشة>-390.png` على 390×844 و`<الشاشة>-320.png` على 320×693، ومعاهم `report-390-main.json` و`report-390-tail.json` و`report-320.json` (فحص الظلال والزوايا وأهداف اللمس والقصّ والكونسول وقت التشغيل).

- **شاشة الدخول** اتصوّرت من `dist` الحقيقي (البناء اللي فيه مفتاح Supabase). محدش دخل، ومفيش حساب اتعمل.
- **باقي الشاشات** اتصوّرت من بناء محلي في الـscratchpad اتعمل بـ`EXPO_NO_DOTENV=1` ومن غير متغيّرات Supabase، يعني الوضع المحلي (`src/lib/supabase.ts:46` ← `isSupabaseUnconfigured`). `.env` ما اتلمسش. اتأكدت إن البناء ده مافيهوش رابط Supabase بعد `--clear`. البيانات (جهتين وحركة ومناسبة وعنصر في الأرشيف) اتعملت من الواجهة نفسها في المتصفح.

| # | الشاشة | الصورة | الحالة |
|---|---|---|---|
| 1 | الدخول | `01-auth` · `01b-auth-bottom` | ✅ اتفتحت. الأزرار: دخول · حساب جديد · نسيت كلمة المرور · تسجيل الدخول · Google. مفيش زرار ضيف |
| 2 | الرئيسية | `02-home` · `02b-home-bottom` | ✅ |
| 3 | الجهات | `03-contacts` | ✅ |
| 4 | ملف الجهة | `04-contact-profile` | ✅ |
| 5 | إضافة جهة | `05-add-contact` | ✅ |
| 6 | المناسبات | `06-events` | ✅ |
| 7 | دفتر المناسبة | `07-event-ledger` | ✅ |
| 8 | المشاركون | `08-participants` | ✅ |
| 9 | حركة جديدة | `09-add-transaction` · `09b-add-transaction-bottom` | ✅ |
| 10 | إدخال ذكي | `10-smart-input` | ✅ (الشاشة بس. التحليل محتاج Supabase) |
| 11 | إيصال | `11-receipt` | ✅ (الشاشة بس. الكاميرا والقراءة محتاجين جهاز وSupabase) |
| 12 | الأرشيف | `12-archive` | ✅ |
| 13 | الملف الشخصي | `13-profile` · `13b-profile-mid` | ✅ |
| 14 | المساعد | `14-assistant` | ✅ (النافذة بس. الردّ من الطراز محتاج Supabase: `src/lib/gemini.ts:140`) |
| 15 | الخصوصية | `15-privacy-section` · `15b-policy-sheet` · `15c-privacy-page` | ✅ القسم في الملف الشخصي، وورقة السياسة، والصفحة `privacy.html` من `dist` |
| 16 | حذف الحساب | `16-delete-account-page` | ⚠️ صفحة الويب `delete-account.html` اتصوّرت. **اللوحة اللي جوه التطبيق ما اتصوّرتش**: بتظهر لما يبقى فيه جلسة بس (`src/screens/ProfileScreen.tsx:849` ← `authDisabled || !usesServerData()`)، وأنا مدخلتش بحساب. بتتأكد بإيد صاحب التطبيق (د-٥) |

## ٣. فحوص التصميم (T87، بعد T68–T86)

الفحص هنا **ساكن من الكود**: الأوامر التلاتة اتشغّلت فعلاً (typecheck خرج بـ0، وtest 583 من 583، وexport:web `Exported: dist`). **ما اتصوّرتش شاشات في T87** (لا 390×844 ولا 320)، فأي حكم بصري وأي قياس وقت التشغيل لسه على صاحب التطبيق. فحص T59 الوقتي (على الويب) كان عن الكود قبل T68، فمش دليل على الحالة الحالية.

| الفحص | الحالة | الدليل |
|---|---|---|
| مفيش ظلّ غير الـSheet | ✅ | `grep -rn 'shadow-' src` ← `src/components/ui/Sheet.tsx:59,124` بس |
| مفيش hex برّه `palette.ts` و`brand.ts` | ✅ | `grep -rnE '#[0-9A-Fa-f]{3,8}' src --include=*.tsx --include=*.ts` برّه الملفين = 0 سطر |
| `grep -rn "mr-\|ml-" src` صفر | ✅ | الأمر رجّع 0 سطر |
| الأصفر: علامة لا خلفية | ✅ | `grep -rn 'bg-cover' src`: تعبئة صريحة في `Button.tsx:14` · `Highlight.tsx:22` · `EventCard.tsx:37` (accentDate) · `RootNavigator.tsx:75` (خطّ التبويب) · `IconButton.tsx:12`؛ وكل الباقي tint من `/10` لـ`/40` (و`/15` في `TransactionCard.tsx:42`). في T87 اتعدّل موضعين كانوا تعبئة: نقطة الراديو `Selection.tsx:90` بقت `bg-ink`، وزرّ إرسال المساعد `AssistantModal.tsx:146` بقى `border-cover-deep bg-cover/40` |
| زوايا ≤ 12 غير الدواير | ✅ | `src/navigation/RootNavigator.tsx:109,120` بقت `borderRadius: 12` (كانت 36 و26). فيه `borderRadius` ديناميكي: `Avatar.tsx:51` (دايرة `size/2`)، و`motion/index.tsx:181,186` (شريط تقدّم)، و`motion/index.tsx:251` (`size*0.32` لمربّع صغير). الأخيرين ما اتقاسوش وقت التشغيل |
| كل مبلغ لوحده من `<Amount>` | ✅ | `formatAmount` اللي فاضل في `src/screens` كله جوه جُمل أو رسائل تأكيد (`ArchiveScreen.tsx:81` · `ContactProfileScreen.tsx:136` ← مستعمل في رسائل `:144-149,218,532,555` · `HomeScreen.tsx:102`، و`EventLedgerScreen.tsx` على نفس النمط). `formatNet` في `LedgerSummaryBar.tsx:41` لـ`accessibilityLabel` بس. ما اتفتحش كل موضع واحد واحد ما عدا اللي فوق |
| كل أيقونة 16/20/24 | ✅ | فحص `<Icon … size=…>` على سطر واحد: صفر مقاس برّه 16/20/24، ولا `size={18}` في `src`. الأيقونات المتعددة الأسطر ما اتفحصتش بفحص متعدد الأسطر في T87 (الفحص ده كان في T59) |
| أهداف اللمس 44 | ⚠️ | في الكود: `BillSplitSheet.tsx:168-172` حاوية `h-11 w-11` حوالين دايرة 32؛ والباقي `h-8`/`h-10` (`TransactionCard.tsx:50,54`، `HomeScreen.tsx:160`) عناصر عرض مش أزرار. القياس الفعلي ما اتعملش، وعلى Android محتاج جهاز. مفتاح البصمة وقياس الويب لسه على صاحب التطبيق |
| أصفر واحد في الشاشة (واتنين بالكتير) | ⚠️ | ما اتعدّتش شاشة شاشة بالعين. الكود: تعبئة الأصفر مقصورة على `Highlight` والزرّ الرئيسي وشيب `accentDate` وخطّ التبويب (السطر فوق) |
| الكونسول نضيف | ⚠️ | ما اتشغّلش وقت التشغيل في T87. `MOTION.easing = Easing.out(Easing.cubic)` (`src/components/motion/index.tsx:28`) لسه موجود، فتحذير Reanimated على الويب محتمل. على Android ما اتفحصش |
| مفيش نصّ عربي مقصوص | ⏳ | محتاج سكرين شوت 390×844 و320. T59 فحصها على كود قديم |
| سكرين شوت كل الشاشات الـ17 على 390 و320 | ⏳ | ما اتعملتش في T87. على صاحب التطبيق: `npm run web` وفتح الشاشات (معظمها محتاج حساب Supabase ومناسبة مشتركة). Chrome كان موجود على الجهاز في T59 |

ملاحظة نصّ: ورقة السياسة لسه بتقول «نقوط» (`src/lib/policy.ts:29`)، والاسم الظاهر «الكراسة الصفرا» (`app.json` ← `expo.name`). التفاصيل في ب٣.

## أ: قبل أي بناء

| # | البند | الحالة | الدليل / الخطوة |
|---|---|---|---|
| أ١ | typecheck وtest وexport:web بيعدّوا | ✅ | القسم ١ |
| أ٢ | مفيش أسرار في الريبو | ✅ | `npm test` بيشغّل `scripts/check-secrets.js` الأول، وعدّى |
| أ٣ | اسم التطبيق والحزمة | ✅ | `app.json`: `name = الكراسة الصفرا`، و`android.package` و`ios.bundleIdentifier` = `com.hassaanmohamed.karrasa` |
| أ٤ | الأيقونة والسبلاش الكريمي | ⚠️ | `app.json`: `adaptiveIcon.backgroundColor` و`expo-splash-screen.backgroundColor` = `#FAF4E6`. شكلهم في البناء الفعلي ما اتشافش (د-٥) |
| أ٥ | ثلاث بيئات EAS، وproduction بيطلّع AAB، وversionCode بيزيد | ✅ | `eas.json` ← `build.production.android.buildType = app-bundle`، `autoIncrement: true`، `cli.appVersionSource = remote` |
| أ٦ | targetSdk = 36 | ⚠️ | في الكود: `app.config.js:12` (`TARGET_SDK = '36'`). Google: «New apps and app updates must target Android 16 (API level 36) or higher» من 31 أغسطس 2026 ([صفحة Google](https://support.google.com/googleplay/android-developer/answer/11926878)). الرقم في لوج البناء الفعلي لسه ما اتشافش (أ١٠) |
| أ٧ | بناء production بيقف لو مفاتيح Supabase ناقصة | ✅ | `scripts/check-build-env.js`، مربوط في `package.json` ← `eas-build-pre-install` وفي `app.config.js:26` |
| أ٨ | الأذونات | ✅ | `app.json`: `blockedPermissions` فيها `READ_CONTACTS` و`WRITE_CONTACTS`. نصوص إذن الكاميرا والصور والميكروفون والجهات موجودة في الـplugins. و`allowBackup: false` |
| أ٩ | ربط المشروع بـEAS | ⏳ | مفيش `extra.eas.projectId` في `app.json` ولا في `app.config.js`، يعني `eas init` لسه ما اتعملش. الخطوات في `docs/ops.md` ← «خطوات على صاحب التطبيق» 1–2 |
| أ١٠ | مفاتيح Supabase في بيئة production على EAS، وبناء AAB فعلي | ⏳ | `docs/ops.md` الخطوات 3–5. جدول «سجل البناء» لسه فاضي |
| أ١١ | `supabase/schema.sql` اتشغّل على المشروع الحقيقي | ⏳ | مطلوب قبل نشر دوال الحافة (`docs/ops.md` ← T46)، وفيه `receipt_url` (T65) وحصّة الإيصالات (T41). مفيش طريقة من الكود أعرف بيها إنه اتشغّل |
| أ١٢ | إعدادات Supabase Auth: اقفل الدخول المجهول، أقل كلمة مرور 10، حماية كلمات المرور المسرّبة، تأكيد البريد، Redirect URLs من غير `*` | ⏳ | قرار T41: مفيش ضيف، والواجهة مافيهاش زرار ضيف (`01-auth`). لكن الـAPI بيقبل لو الإعداد مفتوح. الخطوات في `docs/ops.md` ← «إعدادات اللوحة قبل الرفع (T59)» و`docs/supabase-settings.md` البنود 1، 2، 4، 5، 6 |
| أ١٣ | Attack Protection وحدود الـAuth rate limits | ⏳ | `docs/ops.md` ← نفس القسم. CAPTCHA **متتفعّلش** طول ما مفيش ودجة (`setCaptchaProvider` مش متنادي) |
| أ١٤ | `ALLOWED_ORIGINS` لدوال الحافة | ⏳ | لو مش مضبوط، أي أصل مسموح (`SECURITY.md` §٥ بند 6، ج١٠ في `docs/play-data-safety.md`) |
| أ١٥ | متغيّرات البيئة على Render | ⏳ | **مفيش دليل في الكود على خدمة Render**: مفيش `render.yaml`، ومفيش ذكر لـRender في الملفات المتتبّعة. الويب بيتنشر على GitHub Pages (`.github/workflows/deploy-web.yml`). الخطوة العامة في `docs/ops.md`، وصاحب التطبيق يأكد الخدمة موجودة ولا لأ |
| أ١٦ | مراقبة الأعطال (T47 / Sentry) | ⏳ | اتأجّلت بقرار صاحب التطبيق لحد ما يبقى فيه DSN. مفيش Sentry في `package.json`. لما تتعمل: صف Crash logs في Data safety والسياسة يتحدّثوا (ج٣) |
| أ١٧ | خطة مفتاح Gemini (Paid ولا Unpaid) | ⏳ | بتحدّد إذا كان التصريح «مشاركة» ولا «معالج» (ج١ في `docs/play-data-safety.md`). المفتاح سرّ في Supabase، ومفيش في الكود ما يبيّن الخطة |
| أ١٨ | المكتبات وجمع معرّفات الجهاز (ج٧) | ⚠️ | دوّرت في كود Android (`.java`، `.kt`، `.gradle`) لكل الـ30 مكتبة native في `node_modules` على `AdvertisingIdClient` و`ads.identifier` و`Settings.Secure.ANDROID_ID` و`firebase`: **صفر**. ده مابيغطّيش المكتبات اللي بتنزل من Maven كـAAR جاهز، ولا كود JS. Google بتطلب التصريح بأي جمع بيعمله كود طرف تالت ([صفحة Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)) |
| أ١٩ | صفحتا الويب منشورتين | ❌ | `curl` بتاريخ اليوم: `…/nuqoot-tracker/privacy.html` ← **404**، و`…/nuqoot-tracker/delete-account.html` ← **404**، والجذر `…/nuqoot-tracker/` ← 200. الملفات موجودة في `public/` وبتطلع في `dist/`، لكن النشر بيتم من `main` بس (`deploy-web.yml` ← `branches: [main]`)، والفرع ده لسه ما اتدمجش |
| أ٢٠ | بريد التواصل في الصفحتين | ❌ | `CONTACT_EMAIL_TBD` لسه في `public/privacy.html:191` و`public/delete-account.html:105` (ج٤) |

## ب: داخل التطبيق

| # | البند | الحالة | الدليل |
|---|---|---|---|
| ب١ | كل الشاشات الـ16 بتفتح | ⚠️ | القسم ٢. لوحة حذف الحساب جوه التطبيق ما اتفتحتش (محتاجة جلسة) |
| ب٢ | موافقة على السياسة قبل الاستخدام | ✅ | أول شاشة في البناء المحلي: «سياسة الاستخدام» وزرار الموافقة مقفول لحد ما تعلّم المربع (`.claude/plan/logs/screens-T59/` ← `01a-auth-entry`) |
| ب٣ | اسم التطبيق في نصّ السياسة | ❌ | «نقوط» بدل «الكراسة الصفرا» (`src/lib/policy.ts:29`) |
| ب٤ | حذف الحساب من جوه التطبيق | ⚠️ | الكود موجود: `src/screens/ProfileScreen.tsx:480` بينادي الدالّة `delete-account` (`supabase/functions/delete-account/`)، واللوحة نفسها بخطوات تأكيد (`:849-960`). ما اتجرّبش على حساب حقيقي، ونقل المناسبات المشتركة وقت الحذف ما اتجرّبش على قاعدة حقيقية (ج٩) |
| ب٥ | لينك سياسة الخصوصية من جوه التطبيق | ❌ | `src/screens/ProfileScreen.tsx:75,820` بيفتح `PUBLIC_WEB_URL + privacy.html` (`src/lib/appLinks.ts:4`)، والرابط ده بيرجّع 404 دلوقتي (أ١٩) |
| ب٦ | موافقة قبل إرسال بيانات لـGemini | ✅ | `src/components/AiConsentGate.tsx:30` (`useAiConsent`)، والنص في `src/lib/policy.ts` (T53) |
| ب٧ | إبلاغ عن ردّ المساعد | ✅ | `src/components/Assistant/ReportAiButton.tsx:28` ← `reportAiResponse` (T56) |
| ب٨ | المناسبات المشتركة بالدعوة بس | ✅ | الانضمام بكود (`src/screens/JoinEventScreen.tsx:25`)، والكود الغلط بيرجّع رسالة موحّدة مع تأخير وقفل (`docs/ops.md` ← T46) |
| ب٩ | مفيش دخول كضيف | ✅ | `01-auth`: مفيش زرار ضيف. والإعداد في اللوحة بند أ١٢ |
| ب١٠ | عرض الإيصال المحفوظ | ✅ | T66 (`cb325b0`): زرار «عرض الإيصال» في ورقة تعديل الحركة. شكله على جهاز ما اتشافش |
| ب١١ | فحوص التصميم | ⚠️ | القسم ٣: فحوص الكود (ظلال، hex، هوامش، أصفر، زوايا، Amount، أيقونات) ✅ بعد T68–T86. السكرين شوت وأهداف اللمس وقت التشغيل والكونسول ما اتفحصوش في T87 |

## د: Play Console

الخطوات دي **ما اتعملتش**، وكلها على صاحب التطبيق.

| # | البند | الحالة | الدليل / المكان |
|---|---|---|---|
| د١ | رابط سياسة الخصوصية | ⏳❌ | Google: «A privacy policy is required to complete the Data safety form» ([صفحة Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)). الرابط في `app.json` ← `extra.privacyPolicyUrl` بيرجّع 404 دلوقتي (أ١٩) |
| د٢ | استبيان Data safety | ⏳ | App content ← Data safety ← Start. الإجابات جاهزة في `docs/play-data-safety.md` قسم ٣، ومستنية حسم ج١ (خطة Gemini) وج٦ (تصنيف الجهات) |
| د٣ | حذف الحساب في Data safety | ⏳❌ | Google: «a web link resource where users can request app account deletion» و«The weblink must be functional»، وبيتصرّح في أسئلة Data deletion في Data safety ([صفحة حذف الحساب](https://support.google.com/googleplay/android-developer/answer/13327111)). الصفحة فيها اسم التطبيق وطريقتين للحذف (`public/delete-account.html:78,83,99`)، لكنها 404 أونلاين وبريدها `CONTACT_EMAIL_TBD` |
| د٤ | بيانات الدخول للمراجع | ⏳ | App content ← Sign-in details ← Start declaration ← «+ Add new instructions» ([صفحة Google](https://support.google.com/googleplay/android-developer/answer/9859455)). الملاحظات جاهزة في `docs/review-notes.md`، والحساب نفسه لسه ما اتعملش (`docs/ops.md` ← T57) |
| د٥ | AAB على مسار الاختبار الداخلي وتجربته على جهاز | ⏳ | `docs/ops.md` خطوة 6: الدخول بحساب حقيقي، الأيقونة والسبلاش، لوحة حذف الحساب، وأهداف اللمس على Android |
| د٦ | targetSdk في البناء المرفوع | ⏳ | لما Play Console يقبل الـAAB هيبيّن الـtarget. في الكود 36 (أ٦) |
| د٧ | باقي بنود App content (التصنيف العمري، الجمهور المستهدف، الإعلانات، …) | ⏳ | **مفيش دليل في الكود ولا في الصفحات اللي قريتها**. ماقريتش صفحة Google لكل واحد منهم، فمش مفحوصين |

## الملخّص

- **الأوامر التلاتة:** ✅
- **بيمنع الرفع دلوقتي:** أ١٩/ب٥/د١/د٣ (صفحتا السياسة والحذف 404) · أ٢٠ (بريد التواصل) · أ٩–أ١١ (EAS والبناء وschema) · د٤ (حساب المراجعة).
- **تصميم:** مخالفات الكود اتقفلت في T68–T86. فاضل: سكرين شوت الشاشات، وقياس أهداف اللمس وقت التشغيل، وتحذير Reanimated على الويب (محتمل)، و«نقوط» في `policy.ts:29` (ب٣).
- **مفتوح بقرار صاحب التطبيق:** T47 (Sentry) · خطة Gemini (ج١) · تصنيف الجهات (ج٦).
