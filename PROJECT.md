# PROJECT.md — مرجع مشروع «الكراسة الصفرا»

> كُتب من الكود والخطة كما هما في ١٧ ديسمبر ٢٠٢٦ على فرع `plan/store-ready`. ما لم أتأكد منه كتبت بجانبه «غير واضح».
> يُحدَّث هذا الملف لما يتغيّر هيكل المشروع أو أي قرار من القرارات في القسم ٦.

## ١) المشروع

تطبيق عربي (RTL) لتتبّع **النقوط والواجبات**: مَن دفعت له، ومَن دفع لك، وفي أي مناسبة، مع رصيد صافٍ لكل جهة وللحساب كله.
المستخدم: فرد يسجّل نقوطه وواجباته الاجتماعية (أفراح، مناسبات) ويريد أن يعرف ما له وما عليه. وفيه أيضًا مناسبات مشتركة بين أعضاء (دعوات وتقسيم مصروف).

الصافي = مجموع `OUT` (دفعتُ) − مجموع `IN` (استلمتُ). المنطق في `src/utils/ledger.ts`.

## ٢) الميزات الموجودة فعلًا (من الكود الحالي)

- جهات اتصال مع فهرس أبجدي جانبي، وملف لكل جهة (رصيد، سجل حركات، مناسبات) — `ContactsListScreen`, `ContactProfileScreen`.
- حركات (دفعت/استلمت) وتعديلها — `AddTransactionScreen`, `TransactionEditSheet`.
- مناسبات (قادمة/سابقة) وإجماليها، ودفتر لكل مناسبة — `EventsScreen`, `EventLedgerScreen`.
- مناسبات مشتركة: أعضاء ودعوات وانضمام برابط — `EventMembersScreen`, `JoinEventScreen`, `src/lib/sharedEvents.ts`, `shareEvent.ts`.
- مصروف جماعي وتقسيم الفاتورة — `AddSharedExpenseScreen`, `BillSplitSheet`, `src/lib/billSplit.ts`, `src/utils/split.ts`.
- إدخال ذكي بالكتابة أو الصوت يحوّل الجملة إلى حركة مقترحة تُراجَع قبل الحفظ — `SmartInputScreen`.
- قارئ إيصالات (كاميرا أو صورة) يستخرج المبلغ والتاريخ والمتجر — `ScanReceiptScreen`.
- مساعد ذكي (نافذة عائمة) عبر دالة حافة — `src/components/Assistant`, `src/lib/gemini.ts`, `ai.ts`.
- أرشيف جهات ومناسبات — `ArchiveScreen`.
- الدخول: بريد وكلمة مرور، حساب Google، أو ضيف (Anonymous) — `AuthScreen`, `src/store/AuthProvider.tsx`. ربط رقم هاتف برمز SMS — `src/lib/phoneAuth.ts`، `PhoneLinkSheet`.
- قفل بيومتري للتطبيق — `BiometricGate`, `useBiometricLock`, `LockProvider`. قفل جهاز لا مصادقة خادم. على الهاتف (U5): الحالة ثلاثية (`unknown`/`locked`/`unlocked`) والشجرة لا تُركَّب قبل أول فتح، والبصمة تُطلب تلقائياً عند ظهور الحاجب، وزرّ «الدخول بكلمة المرور» يخرج من هذا الجهاز وحده (`signOutThisDevice`، `scope: 'local'`). أي خروج أو انتهاء جلسة يطفئ التفضيل، فبعد الخروج كلمة المرور لازمة. ويُعرض القفل مرة لكل حساب بعد الدخول التفاعلي. الويب على حاجب WebAuthn كما هو.
- موافقة على السياسة في أول تشغيل — `PolicyConsent`.
- يعمل بلا Supabase بتخزين محلي (AsyncStorage) — `src/lib/repository.ts` يختار بين المحلي والخادم (`usesServerData()`).

الأرجح أن شرط «بيانات تجريبية» في README قديم: `src/lib/legacySeed.ts` موجود لتنظيف بيانات تجريبية قديمة، ومجلد `src/data/seed.ts` الذي يذكره README غير موجود (غير واضح إن كان محذوفًا عمدًا).

## ٣) التقنيات

| الغرض | ما يُستعمل |
|---|---|
| الإطار | Expo SDK `~57.0.34`، React Native `0.86.3`، React `19.2.3`، TypeScript `~6.0.3` |
| التنقل | `@react-navigation` (native + bottom-tabs + native-stack). تبويبات: Home، Contacts، Add، Events، Assistant |
| التنسيق | NativeWind `^4.2.6` + Tailwind `^3.4.19`؛ رموز الألوان في `global.css` و`tailwind.config.js` و`src/lib/palette.ts` |
| الحالة | Context providers: `AuthProvider`, `LedgerProvider`, `LockProvider`, `ToastProvider` (رسائل النجاح مع «تراجع» للعكوس) في `src/store` (لا Redux ولا Zustand) |
| التخزين | `AsyncStorage` محليًا؛ Supabase للحسابات (Postgres + RLS + Storage للصور والإيصالات) |
| الخلفية | `@supabase/supabase-js`، ودوال حافة: `assistant`, `parse-transaction`, `scan-receipt`, `list-models` |
| الذكاء الاصطناعي | Gemini عبر دوال الحافة فقط (المفتاح سر خادم، لا يدخل التطبيق) |
| الأيقونات والخطوط | `lucide-react-native`؛ خطوط Google: Alexandria وIBM Plex Sans Arabic وIBM Plex Mono (T06) |
| أجهزة | contacts (منتقي النظام)، image-picker، audio، local-authentication، secure-store، file-system، image-manipulator |
| الويب | `react-native-web`؛ نشر على GitHub Pages تحت `/nuqoot-tracker` |

## ٤) هيكل المجلدات

| المسار | ما يفعله |
|---|---|
| `App.tsx`, `index.ts` | نقطة الدخول |
| `src/screens` | شاشات التطبيق (١٧ شاشة) |
| `src/components` | مكوّنات مشتركة، و`ui/` أساسيات (Button, Card, Sheet…)، و`Assistant/`, `brand/`, `motion/` |
| `src/navigation` | `RootNavigator`, `AppGate` (يقرر ما يُعرض حسب الجلسة), `LazyScreen` |
| `src/store` | مزوّدات الحالة (Auth, Ledger, Lock) |
| `src/lib` | الخدمات: `repository` (محلي/Supabase), `supabase`, التحقق (`validation*`), الأمان (`rateLimit`, `authThrottle`, `captcha`), الذكاء (`gemini`, `ai`, `assistantTools`), الألوان والخطوط (`palette`, `typography`) |
| `src/utils` | منطق خالص: `ledger`, `split`, `parseTransactionText`, `phoneFormat`, `eventInvite` |
| `src/hooks`, `src/types` | خطافات وأنواع |
| `supabase/` | `schema.sql` (الجداول وRLS), `avatars-bucket.sql`, `functions/` (دوال الحافة + README) |
| `tests/` | ٢٤ ملف اختبار بـ `node --test` (منطق وأمان ومخطط وتصميم) |
| `scripts/` | `expo.js` (مُشغّل ينظّف بيئة الصدفة), `env-tools.js`, `check-secrets.js`, `check-supabase.js`, `plan-run.mjs` (مشغّل خطة الوكلاء) |
| `public/` | قالب ويب: `index.html`, `manifest.json`, أيقونات الويب |
| `assets/` | أيقونات التطبيق وSplash وlogo |
| `docs/` | `baseline.md` (نتائج الأوامر عند بدء الخطة) |
| `.claude/` | `agents/` (وكلاء الخطة), `plan/` (`tasks.json`, `tasks.md`; وملفات الحالة والسجلات محليّة وغير متتبَّعة) |
| `.github/workflows` | `deploy-web.yml`: عند الدفع على `main` يشغّل typecheck ثم يصدّر الويب وينشر |
| ملفات الجذر | `DESIGN.md` (دليل التصميم), `SECURITY.md` (مراجعة أمنية), `AGENTS.md`, `CLAUDE.md`, `README-claude-agents.md` |
| `dist/`, `graphify-out/`, `nuqoot-redesign.html` | مُنتَج بناء، مخرجات أداة، ولوحة تصميم مرجعية |

## ٥) التشغيل والاختبار

```bash
npm install
cp .env.example .env     # واملأ EXPO_PUBLIC_SUPABASE_URL و EXPO_PUBLIC_SUPABASE_ANON_KEY
npm start                # أو npm run web / android / ios
npm run typecheck
npm test                 # يشغّل check-secrets ثم node --test على tests/*.test.ts
npm run export:web       # تصدير الويب إلى dist
```

- شغّل دائمًا عبر `npm start` لا `npx expo start`: السكربت `scripts/expo.js` يحذف قيم البيئة النموذجية قبل الإقلاع ليُقرأ `.env`.
- الويب يُخدَم تحت `/nuqoot-tracker` (من `experiments.baseUrl` في `app.json`)؛ افتح `http://localhost:8081/nuqoot-tracker/` وليس الجذر.
- بدون Supabase يعمل التطبيق محليًا.
- حالة خط الأساس وقت T05: typecheck ناجح، و٤٥٠/٤٥٠ اختبار، وexport:web ناجح (`docs/baseline.md`).

## ٦) القرارات المتخذة

| القرار | القيمة |
|---|---|
| اسم التطبيق الظاهر | «الكراسة الصفرا» (بدون همزة) |
| اسم الحزمة | `com.hassaanmohamed.karrasa` على Android (`android.package`) وiOS (`ios.bundleIdentifier`) |
| الأيقونة والسبلاش | الكريمي، لون الغلاف `#FAF4E6`؛ مجموعة `com.hassaanmohamed.karrasa-icon-splash` هي النهائية ولا تُستبدل |
| `userInterfaceStyle` | `"light"` — وضع فاتح فقط، ولا `darkMode` في Tailwind |
| plugins في `app.json` | `expo-splash-screen`, `expo-image-picker`, `expo-contacts`, `expo-audio`, `expo-local-authentication` (نص Face ID بالعربية، ومعه `ios.infoPlist.NSFaceIDUsageDescription` بالنص نفسه), `expo-web-browser`, `expo-font`, `expo-secure-store` |
| الجهات | منتقي النظام (`contactPicker.ts`) دون إذن جهات الاتصال؛ `expo-contacts` يبقى في الاعتماديات |
| الإعداد | `app.config.js` يقرأ `app.json` ويضيف `baseUrl` من `EXPO_BASE_URL`؛ أي plugin يُضاف في `app.json` |
| اللوحة (T07، وحُدِّثت في T68) | غلاف `#FDDB01`، ورق `#FAF4E6` (الأرضية الكريمية)، بطاقة `#FFFDF7`، حبر `#1C1A17`؛ المصدر `global.css` و`src/lib/palette.ts`، وشارة الشعار تقرأ منها. الأصفر علامة في أربعة مواضع فقط (`DESIGN.md` القاعدة ٢) |

قرارات مفتوحة تنتظر صاحب التطبيق (حسب الخطة): T24 حذف مناسبة عليها مصاريف، T29 حفظ «أنا» تلقائيًا، T32 الزر المركزي، T41 الدخول كضيف، T42 استضافة الويب.

## ٧) الوضع الحالي

الخطة: ٥٩ مهمة، **خلص منها ٢٥**: T01–T09 وT17 وT37–T40 وT43 وT45 وT48–T54 وT56 وT58. **فشلت ٢**: T10 (ملفاتها مفيهاش الشاشات والمعيار بيطلب استخدام فيها) وT47 (CSP وworkflow النشر برّه ملفاتها). **blocked ٣٠** وأغلبها وراء T10. **مستنية قرار صاحب التطبيق ٢**: T41 وT57. التفاصيل في `.claude/plan/failures.md` و`questions.md` (محليّة).

بناء الإنتاج: `eas.json` بثلاث بيئات، و`scripts/check-build-env.js` بيفشّل بناء production لو مفاتيح Supabase ناقصة؛ `eas login`/`eas init` وبناء AAB لسه ما اتعملوش. جدول `ai_reports` (بلاغات ردود الذكاء الاصطناعي) متكتوب في `supabase/schema.sql` ولسه ما اتطبّقش على القاعدة.
المنتظرة قرار صاحب التطبيق: T24 وT29 وT32 وT41 وT42.
آخر ما تمّ: خطة التصميم (T68–T87): الورق والعلامة الواحدة ثم إعادة تنسيق كل الشاشات (الرئيسية، الجهات، ملف الجهة، المناسبات، الدفتر، المشاركون، الأعضاء، الانضمام، حركة جديدة، المصروف الجماعي، الإدخال الذكي، الإيصال، الملف الشخصي، الدخول، الأرشيف، المساعد)، وT87 فحص الإقفال وتحديث `DESIGN.md` و`docs/pre-upload-check.md`. السكرين شوت على الشاشات لسه على صاحب التطبيق.
الفرع `plan/store-ready` محلي، لم يُدفع إلى `origin`.
المصدر الدقيق للحالة: `node scripts/plan-run.mjs --status`.

## ٨) ما يجب أن يعرفه أي شخص جديد قبل لمس الكود

- اقرأ `CLAUDE.md` و`DESIGN.md` أولًا؛ و`AGENTS.md` يقول إن إصدار Expo تغيّر: اقرأ docs الإصدار 57 قبل كتابة كود.
- مشروع Expo **مُدار**: لا مجلد `android/` ولا `ios/`، ولا `AndroidManifest.xml` ولا `Info.plist`. أي فحص native يكون على `app.json`/`app.config.js`.
- لا تغيّر الأيقونة ولا السبلاش ولا اسم الحزمة.
- لا تلمس `.env` ولا أي مفتاح. متغيّرات `EXPO_PUBLIC_*` تُحزَم داخل التطبيق فلا يوضع فيها سر. مفتاح Gemini سر خادم فقط.
- الأمان يقوم على سياسات RLS في `supabase/schema.sql`، لا على إخفاء المفتاح العام (انظر `SECURITY.md`).
- `DESIGN.md` حُدِّث من الكود بعد T06 وT07؛ وما لم يُنفَّذ بعد في قسم «مخطط» منه.
- مشغّل الخطة `scripts/plan-run.mjs` يعمل `git add -A` عند كل commit: لا تترك ملفات عشوائية غير متجاهَلة في الشجرة.
- لا `git push` إلا بطلب صريح. فرع `main` يُنشر تلقائيًا للويب عند الدفع.
- ملاحظة: المشروع الموقوف على Supabase (Project is paused) قد يكون هو مشروع هذا التطبيق، فيفشل الدخول بـ Google؛ غير مؤكد (لم أقارن الـ project ref).
