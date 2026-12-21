# مهام خطة «الكراسة الصفرا» — 59 مهمة

الملف ده نسخة منظّمة من القسمين ٢ و٣ في `PLAN.md`، بيقراها `scripts/plan-run.mjs`.
النسخة اللي بيقراها السكريبت فعلياً هي `tasks.json`؛ الملف ده للقراءة والمراجعة.

**الوكيل** = مين بينفّذ. **معايير القبول** = الحكم. **اختبار الخلاص** = سطر واحد تقرأه بسرعة.

## T01 · تثبيت expo-splash-screen

- المرحلة: ٠ — الأساسات
- الوكيل: `logic-implementer`
- الملفات: `package.json`, `package-lock.json`
- يعتمد على: —
- ينفع يتوازى مع: T03, T04
- الهدف: المكتبة ناقصة والبناء بيقع من غيرها
- **اختبار الخلاص:** npm ls expo-splash-screen يرجّع نسخة مثبتة. · npx expo install --check يعدّي. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] npm ls expo-splash-screen يرجّع نسخة مثبتة.
- [ ] npx expo install --check يعدّي.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T01: مكتبة السبلاش مش مثبتة والبناء بيقع من غيرها.

١. npx expo install expo-splash-screen
٢. تأكد إن الحزم دي موجودة، ولو ناقصة ثبّتها بنفس الأمر: expo-font, expo-secure-store, expo-local-authentication, @expo-google-fonts/alexandria, @expo-google-fonts/ibm-plex-sans-arabic, @expo-google-fonts/ibm-plex-mono.
٣. متغيّرش أي كود ومتعملش أي إعداد للسبلاش في المهمة دي، التثبيت بس.

معايير القبول:
- npm ls expo-splash-screen يرجّع نسخة مثبتة.
- npx expo install --check يعدّي.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T02 · اسم الحزمة النهائي

- المرحلة: ٠ — الأساسات
- الوكيل: `logic-implementer`
- الملفات: `app.json`
- يعتمد على: T01
- ينفع يتوازى مع: T03, T04
- الهدف: معرّف دائم قبل أول رفع، مايتغيّرش بعدها
- **اختبار الخلاص:** npx expo config --json يرجّع .android.package بالقيمة الجديدة. · grep -rn "com.anonymous" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.claude يرجّع صفر. · npm run typecheck يعدّي.
- **قرار محسوم:** com.hassaanmohamed.karrasa — قرار المستخدم في 17 ديسمبر 2026. القيمة الافتراضية المكتوبة في نصّ المهمة (com.hassaanmohamed.nuqoottracker) ملغية — استخدم karrasa.

معايير القبول:
- [ ] npx expo config --json يرجّع .android.package بالقيمة الجديدة.
- [ ] grep -rn "com.anonymous" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.claude يرجّع صفر.
- [ ] npx expo config --json يرجّع .ios.bundleIdentifier بنفس القيمة (com.hassaanmohamed.karrasa).
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T02: اسم الحزمة لسه com.anonymous.nuqoottracker، وده اسم بيتطبع على رابط المتجر للأبد.

قبل التنفيذ: اطبع القيمة الحالية وقولي القيمة المقترحة، واستنى تأكيدي. لو مفيش ردّ، استخدم com.hassaanmohamed.nuqoottracker.

١. غيّر android.package في app.json للقيمة المتفق عليها.
٢. grep -rn "com.anonymous" على المستودع كله وصلّح أي مرجع (README، أي إعداد).
٣. ضيف ios.bundleIdentifier في app.json بنفس القيمة. اسم الحزمة نفسه على Android و iOS الاتنين (قرار المستخدم).

معايير القبول:
- npx expo config --json يرجّع .android.package بالقيمة الجديدة.
- grep -rn "com.anonymous" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.claude يرجّع صفر.
- npm run typecheck يعدّي.
```

</details>

## T03 · اسم التطبيق «الكراسة الصفرا»

- المرحلة: ٠ — الأساسات
- الوكيل: `logic-implementer`
- الملفات: `app.json`, `public/manifest.json`, `public/index.html`, `src/lib/brand.ts`
- يعتمد على: —
- ينفع يتوازى مع: T02, T04
- الهدف: اسم واحد في كل سطح
- **اختبار الخلاص:** grep -rn "الصفراء" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist --exclude-dir=.claude يرجّع صفر. · grep -rn "الصفرا" يرجّع app.json و public/manifest.json و public/index.html. · npm run export:web يعدّي والاسم ظاهر في dist.

معايير القبول:
- [ ] grep -rn "الصفراء" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist --exclude-dir=.claude يرجّع صفر.
- [ ] grep -rn "الصفرا" يرجّع app.json و public/manifest.json و public/index.html.
- [ ] npm run export:web يعدّي والاسم ظاهر في dist.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T03: اسم التطبيق مكتوب بصيغتين. المعتمد: «الكراسة الصفرا» بدون همزة.

١. في app.json: name = "الكراسة الصفرا". سيب slug زي ما هو.
٢. في public/manifest.json: name و short_name بالاسم المعتمد.
٣. في public/index.html: <title> و apple-mobile-web-app-title و meta description.
٤. في src/lib/brand.ts (أو أي constant فيه الاسم): وحّد الاسم.
٥. شيل أي ظهور لـ«الكراسة الصفراء» بالهمزة من المستودع كله، بما فيه README و docs.

معايير القبول:
- grep -rn "الصفراء" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist --exclude-dir=.claude يرجّع صفر.
- grep -rn "الصفرا" يرجّع app.json و public/manifest.json و public/index.html.
- npm run export:web يعدّي والاسم ظاهر في dist.
```

</details>

## T04 · تقليل الأذونات

- المرحلة: ٠ — الأساسات
- الوكيل: `logic-implementer`
- الملفات: `app.json`
- يعتمد على: —
- ينفع يتوازى مع: T02, T03
- الهدف: شيل إذني جهات الاتصال غير المستخدمين
- **اختبار الخلاص:** npx expo config --json يرجّع android.blockedPermissions فيها android.permission.READ_CONTACTS و android.permission.WRITE_CONTACTS. (المشروع Expo مُدار: مفيش AndroidManifest.xml ولا مجلد android، فالفحص على app.json.) · استيراد جهة اتصال بيشتغل على أندرويد. · npm run typecheck يعدّي.

معايير القبول:
- [ ] npx expo config --json يرجّع android.blockedPermissions فيها android.permission.READ_CONTACTS و android.permission.WRITE_CONTACTS. (المشروع Expo مُدار: مفيش AndroidManifest.xml ولا مجلد android، فالفحص على app.json.)
- [ ] استيراد جهة اتصال بيشتغل على أندرويد.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T04: app.json بيعلن إذن جهات الاتصال، والكود بيستخدم منتقي النظام (src/lib/contactPicker.ts) ومش محتاج الإذن.

١. ضيف android.blockedPermissions: ["android.permission.READ_CONTACTS", "android.permission.WRITE_CONTACTS"] في app.json. متشيلش expo-contacts من package.json ولا من الكود (contactPicker.ts بيستورده).
٢. راجع كاميرا/صور/ميكروفون/موقع: كل إذن معلن لازم يكون مستخدم فعلاً في الكود. أي إذن مش مستخدم يتشال.
٣. اتأكد إن استيراد جهة اتصال لسه شغال بالمنتقي.
٤. متعملش prebuild ومتنشئش مجلد android: المشروع Expo مُدار. الفحص بيتم على app.json فقط.

معايير القبول:
- npx expo config --json يرجّع android.blockedPermissions فيها android.permission.READ_CONTACTS و android.permission.WRITE_CONTACTS. (المشروع Expo مُدار: مفيش AndroidManifest.xml ولا مجلد android، فالفحص على app.json.)
- استيراد جهة اتصال بيشتغل على أندرويد.
- npm run typecheck يعدّي.
```

</details>

## T05 · فرع وخط أساس

- المرحلة: ٠ — الأساسات
- الوكيل: `logic-implementer`
- الملفات: `docs/baseline.md`
- يعتمد على: T01
- الهدف: نعرف حالة البداية قبل أي تعديل
- **اختبار الخلاص:** الفرع موجود و docs/baseline.md فيه نتيجة الأوامر التلاتة. · أي فشل مكتوب بنصّه.

معايير القبول:
- [ ] الفرع موجود و docs/baseline.md فيه نتيجة الأوامر التلاتة.
- [ ] أي فشل مكتوب بنصّه.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T05: نبدأ من حالة معروفة.

١. git checkout -b plan/store-ready
٢. شغّل: npm run typecheck · npm test · npm run export:web
٣. اكتب docs/baseline.md فيه: نسخة Node، نسخة Expo، نتيجة الأوامر التلاتة (نجح/فشل + عدد الاختبارات)، وأي تحذير ظهر.
٤. متصلّحش أي حاجة فاشلة في المهمة دي. سجّلها بس.

معايير القبول:
- الفرع موجود و docs/baseline.md فيه نتيجة الأوامر التلاتة.
- أي فشل مكتوب بنصّه.
```

</details>

## T06 · الخطوط

- المرحلة: ١ — الرموز والخطوط
- الوكيل: `ui-implementer`
- الملفات: `App.tsx`, `src/lib/typography.ts`, `tailwind.config.js`, `src`
- يعتمد على: T05
- الهدف: ثلاث عائلات ومقياس طباعي واحد
- **اختبار الخلاص:** npm run typecheck و npm test يعدّوا. · grep -rn "font-bold\|font-semibold" src App.tsx يرجّع صفر. · التطبيق بيفتح على الويب والعناوين شكلها مختلف فعلاً. · متغيّرش ألوان ولا زوايا ولا مسافات. النصّ الكامل في nuqoot-claude-prompts.md الخطو…

معايير القبول:
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] grep -rn "font-bold\|font-semibold" src App.tsx يرجّع صفر.
- [ ] التطبيق بيفتح على الويب والعناوين شكلها مختلف فعلاً.
- [ ] متغيّرش ألوان ولا زوايا ولا مسافات. النصّ الكامل في nuqoot-claude-prompts.md الخطوة ١.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T06: التطبيق بخط النظام، وده أكبر سبب لشكله العام. نستبدله بثلاث عائلات.

١. npx expo install expo-font @expo-google-fonts/alexandria @expo-google-fonts/ibm-plex-sans-arabic @expo-google-fonts/ibm-plex-mono
٢. src/lib/typography.ts: أسماء العائلات كـ constants + مقياس واحد: display 32/44 · title 20/32 · subtitle 16/26 · body 15/26 · label 13/22 · caption 12/20 · amount-lg 28/36 · amount 15/22.
٣. App.tsx: حمّل الخطوط بـ useFonts، ومترسمش شجرة التطبيق غير لما تُحمَّل (شاشة فاضية بلون paper، مش spinner).
٤. tailwind.config.js fontFamily: display=Alexandria_700Bold · sans=IBMPlexSansArabic_400Regular · sans-medium=IBMPlexSansArabic_500Medium · sans-semibold=IBMPlexSansArabic_600SemiBold · mono=IBMPlexMono_600SemiBold · mono-regular=IBMPlexMono_400Regular.
٥. شيل كل font-bold و font-semibold من src و App.tsx واستبدلهم بالعائلة الصح. الوزن في React Native بيجي من العائلة، ووجود font-bold مع عائلة مخصّصة بيكسر الشكل على أندرويد.

معايير القبول:
- npm run typecheck و npm test يعدّوا.
- grep -rn "font-bold\|font-semibold" src App.tsx يرجّع صفر.
- التطبيق بيفتح على الويب والعناوين شكلها مختلف فعلاً.
- متغيّرش ألوان ولا زوايا ولا مسافات. النصّ الكامل في nuqoot-claude-prompts.md الخطوة ١.
```

</details>

## T07 · رموز الألوان

- المرحلة: ١ — الرموز والخطوط
- الوكيل: `ui-implementer`
- الملفات: `global.css`, `tailwind.config.js`, `src/lib/palette.ts`, `tests/theme.test.ts`, `src`, `public/manifest.json`, `App.tsx`
- يعتمد على: T06
- الهدف: لوحة الكراسة بدل ألوان Tailwind
- **اختبار الخلاص:** npm test يعدّي بما فيه اختبار التباين الجديد. · grep -rn "#[0-9A-Fa-f]\{6\}" src App.tsx يرجّع بس palette.ts و brand.ts. · التطبيق بيفتح ومفيش عنصر اختفى بسبب لون مطابق للخلفية. · متغيّرش خطوط ولا زوايا ولا مسافات.

٦. public/manifest.json: ضيف/حدّث theme_color = #FDDB01 (نفس cover). اللون الصح #FDDB01 مش #FACC15. App.tsx داخل نطاق الاستبدال في البند ٥.

معايير القبول:
- [ ] npm test يعدّي بما فيه اختبار التباين الجديد.
- [ ] grep -rn "#[0-9A-Fa-f]\{6\}" src App.tsx يرجّع بس palette.ts و brand.ts.
- [ ] التطبيق بيفتح ومفيش عنصر اختفى بسبب لون مطابق للخلفية.
- [ ] متغيّرش خطوط ولا زوايا ولا مسافات.
- [ ] public/manifest.json: theme_color = #FDDB01 (لون الغلاف)، واختبار ملف الويب في npm test يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T07: نستبدل ألوان Tailwind الافتراضية بلوحة «الكراسة الصفرا»: غلاف أصفر بلون الشعار، ورق كريمي، حبر داكن، هامش أحمر.

القيم (نفس صيغة rgb في global.css):
cover 253 219 1 · cover-deep 232 196 0 · on-cover 28 26 23 · paper 251 246 233 · card 255 253 247 · recess 244 236 217 · rule 227 217 194 · rule-strong 205 191 159 · ink 28 26 23 · ink-soft 91 85 75 · ink-faint 110 103 92 · margin 192 57 43 · credit 31 111 74 · debit 178 58 46 · warn 168 84 27

١. global.css: استبدل الرموز القديمة، وشيل primary/secondary/accent/success/danger/warning/hero/base/surface/glass/overlay بالكامل، وحدّث تعليقات الملف بالعربي.
٢. tailwind.config.js: مجموعات cover (DEFAULT/deep/fg) · paper · card · recess · rule (DEFAULT/strong) · ink (DEFAULT/soft/faint) · margin · credit · debit · warn.
٣. src/lib/palette.ts: نفس القيم نصّاً، مطابقة لـ global.css.
٤. tests/theme.test.ts: أزواج التباين الجديدة (ink على paper/card/recess، ink-soft، ink-faint، credit، debit، on-cover على cover) وتفشل لو أي زوج تحت 4.5:1.
٥. امشِ على src و App.tsx واستبدل حسب الدور: bg-base إلى bg-paper · bg-surface إلى bg-card · bg-surface-raised إلى bg-recess · border-line إلى border-rule-strong · text-ink-muted إلى text-ink-soft · text-ink-subtle إلى text-ink-faint · bg-primary+text-primary-fg إلى bg-cover+text-cover-fg · text-primary-strong إلى text-ink (الأصفر ممنوع نصّاً على الورق) · bg-hero+text-hero-fg إلى bg-cover+text-cover-fg · success إلى credit · danger إلى debit.

معايير القبول:
- npm test يعدّي بما فيه اختبار التباين الجديد.
- grep -rn "#[0-9A-Fa-f]\{6\}" src App.tsx يرجّع بس palette.ts و brand.ts.
- التطبيق بيفتح ومفيش عنصر اختفى بسبب لون مطابق للخلفية.
- متغيّرش خطوط ولا زوايا ولا مسافات.
```

</details>

## T08 · الزوايا والظلال والمسافات

- المرحلة: ١ — الرموز والخطوط
- الوكيل: `ui-implementer`
- الملفات: `tailwind.config.js`, `src`, `DESIGN.md`
- يعتمد على: T07
- الهدف: إيقاع واحد، وبلا ظلال
- **اختبار الخلاص:** grep -rn "mr-\|ml-" src App.tsx يرجّع صفر. · grep -rn "shadow-card\|shadow-raised\|rounded-3xl\|rounded-card\|rounded-tile" src يرجّع صفر. · npm run typecheck و npm test يعدّوا. · مفيش صفّ اتلخبط اتجاهه في RTL.

معايير القبول:
- [ ] grep -rn "mr-\|ml-" src App.tsx يرجّع صفر.
- [ ] grep -rn "shadow-card\|shadow-raised\|rounded-3xl\|rounded-card\|rounded-tile" src يرجّع صفر.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] مفيش صفّ اتلخبط اتجاهه في RTL.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T08: نوحّد الأسطح ونشيل الظلال ونصلّح إيقاع RTL.

١. tailwind.config.js: borderRadius = none 0 · field 6 · card 8 · sheet 12 · full 999. شيل card/tile/xl/2xl/3xl المخصّصة. boxShadow: سيب float و sheet بس. أضف مقياس مسافات صريح: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40.
٢. استبدل mr-* و ml-* بـ gap-* على الأب. لو الأب مش flex حوّله لـ flex-row-reverse مع gap. العنصر الشرطي (أيقونة اختيارية) يتحلّ بحاوية بعرض ثابت مش بهامش.
٣. الإيقاع الرأسي: بين الأقسام 32 · بين عنوان القسم وأول صفّ 8 · بين البلوكات 16 · داخل الصفّ gap-2 أو gap-3. أي mt-1/mt-1.5/mt-3 يتقرّب لأقرب قيمة من المقياس.
٤. rounded-3xl و rounded-card و rounded-tile و rounded-[20px] و rounded-[26px] تتحوّل: الصفوف بلا زاوية · الحقول 6 · البطاقات 8 · الـSheet 12 · الأزرار الصغيرة 8 · الحبّة الكاملة للأزرار الدائرية 44×44 بس.
٥. شيل shadow-card و shadow-raised من كل مكان. الفصل بفرق اللون + حدّ 1px بلون rule-strong.
٦. حدّث قسم «الرموز» و«المكوّنات» في DESIGN.md بالأرقام الجديدة.

معايير القبول:
- grep -rn "mr-\|ml-" src App.tsx يرجّع صفر.
- grep -rn "shadow-card\|shadow-raised\|rounded-3xl\|rounded-card\|rounded-tile" src يرجّع صفر.
- npm run typecheck و npm test يعدّوا.
- مفيش صفّ اتلخبط اتجاهه في RTL.
```

</details>

## T09 · إعادة بناء المكوّنات المشتركة

- المرحلة: ٢ — المكوّنات
- الوكيل: `ui-implementer`
- الملفات: `src/components/ui/`, `src/screens/`, `src/components/`
- يعتمد على: T08
- الهدف: شكل واحد لكل مكوّن
- **اختبار الخلاص:** كل الشاشات بتفتح ومفيش زرّ فقد شكله. · npm run typecheck و npm test يعدّوا. · مفيش <View className="rounded-..."> جوه src/screens بيعمل شغل Card. · متغيّرش منطق أي زرّ، الشكل بس.

معايير القبول:
- [ ] كل الشاشات بتفتح ومفيش زرّ فقد شكله.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] مفيش <View className="rounded-..."> جوه src/screens بيعمل شغل Card.
- [ ] متغيّرش منطق أي زرّ، الشكل بس.
- [ ] المعيار بيعدّي على src كله (مش src/screens بس)، ومفيش مكان بيعمل شغل Card بإيده فاضل، واللي اتسمح بيه متسجّل في التقرير.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T09: كل مكوّن له شكل واحد، وممنوع أي شاشة تعيد بناءه.

Button: زاوية 8 · ارتفاعات 44/48/56 · حشو أفقي 16/20/24. primary = خلفية cover + حدّ 1px ink + لوح حبر مزحوم 2px تحت و2px يمين (View مطلق بلون ink، مش shadow) + نصّ cover-fg بخط sans-semibold. outline = شفاف + حدّ 1px rule-strong + نصّ ink. ghost = بلا خلفية ولا حدّ + نصّ ink-soft. شيل secondary/success/danger/contrast/glass/muted. Icon container بعرض ثابت + gap-2، وشيل <View className="ml-2"> نهائياً. disabledReason يفضل.
Card: زاوية 8 · خلفية card · حدّ 1px rule-strong · بلا ظلّ · حشو 16 · variant="recess" للبلوكات الغائرة.
Field: زاوية 6 · حدّ 1px rule-strong · خلفية card · ارتفاع 48 · التركيز حدّ 2px ink بدل هالة · الخطأ حدّ 2px debit + رسالة caption تحته مربوطة بـ accessibilityHint.
Sheet و Dialog: زاوية 12 من فوق · خلفية card · ظلّ sheet بس.
IconButton: 44×44 · زاوية 8 · حدّ 1px rule-strong.
Screen: خلفية paper · حشو أفقي 16 · مساحة سفلية 96 لشريط التبويب.
امسح كل مكان بيعمل شغل Card بإيده: أي <View className="..."> فيه rounded مع border أو bg-card أو bg-recess أو حشو وبيلفّ محتوى كبطاقة، في src/screens وفي src/components (غير ui). استبدله بـ<Card> أو <Card variant="recess">. اللي مش Card فعلاً (أفاتار، شارة، شريط تقدّم، فاصل، نقطة) يفضل زي ما هو، وسجّله في تقريرك بالملف والسطر وسبب إنه مش Card. افحص كمان className الموزّع على أكتر من سطر ومتعمدش على سطر واحد بس. لازم المعيار يعدّي على الريبو كله (src بالكامل) قبل ما تبلّغ نجاح. متبلّغش نجاح وفيه حاجة فاضلة.

معايير القبول:
- كل الشاشات بتفتح ومفيش زرّ فقد شكله.
- npm run typecheck و npm test يعدّوا.
- مفيش <View className="rounded-..."> جوه src/screens بيعمل شغل Card.
- متغيّرش منطق أي زرّ، الشكل بس.
- المعيار بيعدّي على src كله (مش src/screens بس)، ومفيش مكان بيعمل شغل Card بإيده فاضل، واللي اتسمح بيه متسجّل في التقرير.
```

</details>

## T10 · Icon · Amount · Paper · Stamp · SectionTitle

- المرحلة: ٢ — المكوّنات
- الوكيل: `ui-implementer`
- الملفات: `src/components/ui/`, `src/components/ui/index.ts`, `src/screens/`
- يعتمد على: T09
- الهدف: خمسة مكوّنات تمنع التراكب وتوحّد الأرقام
- **اختبار الخلاص:** كل مكوّن له مثال استخدام في شاشة واحدة على الأقل. · npm run typecheck يعدّي. · الأيقونة مش بتتضغط والنصّ العربي الطويل جنبها في زرّ. · متستعملهمش في كل الشاشات، ده شغل المهام الجاية.

معايير القبول:
- [ ] كل مكوّن له مثال استخدام في شاشة واحدة على الأقل.
- [ ] npm run typecheck يعدّي.
- [ ] الأيقونة مش بتتضغط والنصّ العربي الطويل جنبها في زرّ.
- [ ] متستعملهمش في كل الشاشات، ده شغل المهام الجاية.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T10: خمسة مكوّنات صغيرة تمنع التراكب وتوحّد الأرقام وتعمل شكل الدفتر.

١. src/components/ui/Icon.tsx: <Icon as={Plus} size={20} tone="ink" /> · tone = ink/ink-soft/ink-faint/cover-fg/credit/debit/margin · بيرسم حاوية width/height = size بـ shrink-0 items-center justify-center جواها أيقونة lucide بـ strokeWidth 1.75 · المقاسات المسموحة 16 و20 و24 بس، أي مقاس تاني تحذير في وضع التطوير.
٢. src/components/ui/Amount.tsx: <Amount value={-500} currency="ج.م" tone="debit" size="md" /> · Text بخط font-mono مع writingDirection:'ltr' و fontVariant:['tabular-nums'] · الإشارة (− أو +) والعملة بحجم أصغر · tone = ink/credit/debit/cover-fg. أي مبلغ في التطبيق يعدّي من هنا، وممنوع formatAmount جوه Text مباشرة بعد كده.
٣. src/components/ui/Paper.tsx: خلفية card · حدّ 1px rule-strong · زاوية 8 · حشو 0 · خاصية ruled بترسم خطّ الهامش الأحمر (2px بلون margin على يمين الحاوية بارتفاع كامل) وسطر متقطّع بين الصفوف · خاصية inkPlate للوح الحبر المزحوم.
٤. src/components/ui/Stamp.tsx: وسم مُدوّر ‎-9°‎ · حدّ 1.5px · زاوية 4 · font-display 11 · شفافية 85% · tone = debit (مدفوع) / credit (مستلم) / ink-soft (مؤرشف).
٥. src/components/ui/SectionTitle.tsx: عنوان font-display 20 بلون ink وبعده سطر 1px rule-strong بيمتدّ لآخر السطر.
٦. سجّل الخمسة في src/components/ui/index.ts.
الملفات المسموحة اتوسّعت لتشمل src/screens/ عشان كل مكوّن (Icon وAmount وPaper وStamp وSectionTitle) يبقى له مثال استخدام حقيقي في شاشة واحدة على الأقل، من غير تغيير أي منطق. شكل SectionTitle الجديد معتمد من صاحب التطبيق، فتغيّر شكل العناوين في الشاشات مقصود.

معايير القبول:
- كل مكوّن له مثال استخدام في شاشة واحدة على الأقل.
- npm run typecheck يعدّي.
- الأيقونة مش بتتضغط والنصّ العربي الطويل جنبها في زرّ.
- متستعملهمش في كل الشاشات، ده شغل المهام الجاية.
```

</details>

## T11 · الرئيسية

- المرحلة: ٣ — الشاشات
- الوكيل: `ui-implementer`
- الملفات: `src/screens/HomeScreen.tsx`, `src/components/LedgerSummaryBar.tsx`, `TransactionCard.tsx`, `EventCard.tsx`
- يعتمد على: T10
- الهدف: شكل «صفحة كراسة»
- **اختبار الخلاص:** مفيش ظلّ واحد في الشاشة، ومفيش mr-/ml- في الملف. · كل مبلغ بيمرّ من <Amount>. · الترويسة فيها علامة واحدة بعرض 32، واللوجوتايب الكامل مش موجود فيها. · سكرين شوت 390×844 قبل وبعد. · متغيّرش منطق الأرشفة ولا الفلترة.

معايير القبول:
- [ ] مفيش ظلّ واحد في الشاشة، ومفيش mr-/ml- في الملف.
- [ ] كل مبلغ بيمرّ من <Amount>.
- [ ] الترويسة فيها علامة واحدة بعرض 32، واللوجوتايب الكامل مش موجود فيها.
- [ ] سكرين شوت 390×844 قبل وبعد.
- [ ] متغيّرش منطق الأرشفة ولا الفلترة.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T11: src/screens/HomeScreen.tsx (+ LedgerSummaryBar.tsx و TransactionCard.tsx و EventCard.tsx لو محتاجين).

الترويسة: علامة مربّعة 32×32 (الحرف «ك» بخط display جوه مربّع cover لحد T17) + «الكراسة الصفرا» بخط display 20. على الشمال زرّ الأرشيف وزرّ الملف الشخصي 44×44 بزاوية 8 وحدّ 1px. شيل التحية «مساء الخير، حسان» من الترويسة (سطر caption تحتها لو محتاجها). تحتها سطر 2px بلون ink بعرض الشاشة.
بطاقة الرصيد: Paper بلون cover + لوح حبر 2px تحتها · «صافي رصيدك» caption بلون ink-soft · الرقم <Amount size="lg"> بخط mono بلون ink · الشريطين (دفعت/استلمت) خانتين بفاصل 1px بلا خلفيات ولا زوايا · الحالة (لك/عليك) Stamp صغير مش حبّة ملوّنة.
الإجراءات السريعة: شيل الدوائر الملوّنة. صفّ واحد جوه Paper بحدّ 1px، أربع خانات، كل خانة <Icon size={20}> فوق تسمية caption، والمسافة gap-3. «حركة» بس هي اللي أيقونتها cover-fg على مربّع cover 44×44، والباقي بلا خلفية.
الأقسام (مناسبات قادمة / آخر الحركات): SectionTitle لكل قسم · الصفوف جوه Paper ruled · كل صفّ: أيقونة أو Avatar 32 + الاسم font-sans-semibold 15 وسطر caption تحته + المبلغ <Amount> على الشمال · الحالة الفارغة نصّ واحد بلون ink-faint وزرّ ghost واحد، بلا بطاقة كبيرة ولا رسمة.

معايير القبول:
- مفيش ظلّ واحد في الشاشة، ومفيش mr-/ml- في الملف.
- كل مبلغ بيمرّ من <Amount>.
- الترويسة فيها علامة واحدة بعرض 32، واللوجوتايب الكامل مش موجود فيها.
- سكرين شوت 390×844 قبل وبعد.
- متغيّرش منطق الأرشفة ولا الفلترة.
```

</details>

## T12 · جهات الاتصال ومؤشر الحروف

- المرحلة: ٣ — الشاشات
- الوكيل: `ui-implementer`
- الملفات: `src/screens/ContactsListScreen.tsx`, `src/components/AlphabetIndex.tsx`, `ContactRow.tsx`
- يعتمد على: T10
- ينفع يتوازى مع: T13
- الهدف: الحروف مقروءة وقابلة للضغط (Q01)
- **اختبار الخلاص:** الحروف مقروءة وقابلة للضغط على عرض 390 و320. · سكرين شوت للمؤشر قبل وبعد. · مفيش mr-/ml- في الملفين. · npm run typecheck يعدّي.

معايير القبول:
- [ ] الحروف مقروءة وقابلة للضغط على عرض 390 و320.
- [ ] سكرين شوت للمؤشر قبل وبعد.
- [ ] مفيش mr-/ml- في الملفين.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T12: src/screens/ContactsListScreen.tsx و src/components/AlphabetIndex.tsx و ContactRow.tsx.

مؤشر الحروف (Q01): الحاوية دلوقتي عرضها 24 والحرف بيتقصّ لشرائح 3-4 بكسل. الحل: حاوية بعرض 32 و flex-none و items-center، كل حرف Pressable بارتفاع 18 على الأقل و hitSlop 8، والخط font-sans-semibold 12 بارتفاع سطر 18. الحرف المختار خلفية cover وزاوية 4. الحروف غير الموجودة تختفي (السلوك الحالي صح). لو الحروف أطول من الشاشة، الشريط ScrollView عمودي بلا مؤشّر.
القائمة: كل جهة صفّ جوه Paper ruled · Avatar 32 + الاسم font-sans-semibold + سطر caption (صلة القرابة أو الرقم) · المبلغ <Amount> على الشمال بلون credit أو debit · عنوان الحرف اللاصق خلفية paper وسطر 1px تحته و font-display 13 بلون ink-soft.
الشريط العلوي: «الجهات» بخط display · الشرائح (الكل/لك/عليك/متعادل) نصّ بخط 2px cover تحته لما تكون مختارة، مش حبّة صفراء · شيل بطاقة الرصيد المضغوطة من فوق القائمة أو حوّلها سطر caption واحد.

معايير القبول:
- الحروف مقروءة وقابلة للضغط على عرض 390 و320.
- سكرين شوت للمؤشر قبل وبعد.
- مفيش mr-/ml- في الملفين.
- npm run typecheck يعدّي.
```

</details>

## T13 · المناسبات

- المرحلة: ٣ — الشاشات
- الوكيل: `ui-implementer`
- الملفات: `src/screens/EventsScreen.tsx`, `src/components/EventCard.tsx`, `src/screens/EventLedgerScreen.tsx`
- يعتمد على: T10
- ينفع يتوازى مع: T12
- الهدف: كارت واحد لكل مناسبة
- **اختبار الخلاص:** كل كارت شكله واحد مهما كان طول الاسم (numberOfLines={1} مع min-w-0). · مفيش ظلّ ولا mr-/ml-. · npm run typecheck يعدّي. · متلمسش منطق تصنيف التاريخ، ليه مهمة لوحده (T23).

معايير القبول:
- [ ] كل كارت شكله واحد مهما كان طول الاسم (numberOfLines={1} مع min-w-0).
- [ ] مفيش ظلّ ولا mr-/ml-.
- [ ] npm run typecheck يعدّي.
- [ ] متلمسش منطق تصنيف التاريخ، ليه مهمة لوحده (T23).

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T13: src/screens/EventsScreen.tsx و src/components/EventCard.tsx و src/screens/EventLedgerScreen.tsx (الشكل بس).

الترويسة: «المناسبات» بخط display، وعلى الشمال زرّ إضافة مربّع cover 44×44 وزرّ الانضمام 44×44 بحدّ 1px.
التابات (قادمة/سابقة): نصّين جنب بعض، المختار خطّ 2px cover تحته بلون ink وغير المختار ink-faint. شيل أي حبّة أو خلفية.
EventCard: Paper بحدّ 1px rule-strong بلا ظلّ · اسم المناسبة font-sans-semibold 16 مع سطر caption (التاريخ والمكان) بلون ink-faint · المبلغ <Amount> على الشمال · الحالة Stamp صغير (قادمة/سابقة/مؤرشف) بدل الحبّة · بلا أيقونات زينة.
EventLedgerScreen: نفس نظام الصفوف المسطّرة، والمجاميع فوق في سطر واحد بخط mono بلا بطاقة.

معايير القبول:
- كل كارت شكله واحد مهما كان طول الاسم (numberOfLines={1} مع min-w-0).
- مفيش ظلّ ولا mr-/ml-.
- npm run typecheck يعدّي.
- متلمسش منطق تصنيف التاريخ، ليه مهمة لوحده (T23).
```

</details>

## T14 · النماذج

- المرحلة: ٣ — الشاشات
- الوكيل: `ui-implementer`
- الملفات: `src/screens/AddTransactionScreen.tsx`, `AddContactScreen.tsx`, `AddEventScreen.tsx`, `SmartInputScreen.tsx`, `ScanReceiptScreen.tsx`, `AddSharedExpenseScreen.tsx`, `src/components/TransactionEditSheet.tsx`, `src/screens/ContactsListScreen.tsx`
- يعتمد على: T12, T13
- ينفع يتوازى مع: T15
- الهدف: كل الإدخال بشكل واحد
- **اختبار الخلاص:** grep -rn "<TextInput" src/screens يرجّع صفر. · كل زرّ حفظ معطّل بيقول السبب (disabledReason). · npm run typecheck يعدّي. · سكرين شوت لـ«حركة جديدة» و«إدخال ذكي». · متغيّرش أي تحقّق من المدخلات، التحقّق ليه مهام T30 وT26.

معايير القبول:
- [ ] grep -rn "<TextInput" src/screens يرجّع صفر.
- [ ] كل زرّ حفظ معطّل بيقول السبب (disabledReason).
- [ ] npm run typecheck يعدّي.
- [ ] سكرين شوت لـ«حركة جديدة» و«إدخال ذكي».
- [ ] متغيّرش أي تحقّق من المدخلات، التحقّق ليه مهام T30 وT26.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T14: AddTransactionScreen · AddContactScreen · AddEventScreen · SmartInputScreen · ScanReceiptScreen · AddSharedExpenseScreen · TransactionEditSheet.

- كل حقل Field، ممنوع TextInput خام في أي شاشة.
- تسمية الحقل فوقه font-sans-medium 13 بلون ink-soft.
- حقول المبلغ: <Amount> للعرض، وحقل الإدخال font-mono 28 باتجاه ltr.
- الاختيار من قائمة قصيرة: شرائح بزاوية 8 وحدّ 1px، المختارة خلفية cover، وممنوع الحبّة الكاملة.
- زرّ الحفظ: واحد primary في الشاشة ثابت تحت المحتوى وفوقه سطر 1px. الباقي outline.
- كل شاشة فيها سطر واحد فوق بيقول إيه اللي هيتسجّل بلون ink-faint.
- أيقونة واحدة كحد أقصى في الشاشة، وبس لو ليها فعل.

معايير القبول:
- grep -rn "<TextInput" src/screens يرجّع صفر.
- كل زرّ حفظ معطّل بيقول السبب (disabledReason).
- npm run typecheck يعدّي.
- سكرين شوت لـ«حركة جديدة» و«إدخال ذكي».
- متغيّرش أي تحقّق من المدخلات، التحقّق ليه مهام T30 وT26.
```

</details>

## T15 · الملف الشخصي والدخول والأرشيف

- المرحلة: ٣ — الشاشات
- الوكيل: `ui-implementer`
- الملفات: `src/screens/ProfileScreen.tsx`, `AuthScreen.tsx`, `ArchiveScreen.tsx`, `JoinEventScreen.tsx`, `src/components/Assistant/AssistantModal.tsx`
- يعتمد على: T12, T13
- ينفع يتوازى مع: T14
- الهدف: نفس نظام الصفوف
- **اختبار الخلاص:** مفيش تراكب على عرض 320. · npm run typecheck و npm test يعدّوا. · سكرين شوت للملف الشخصي والأرشيف.

معايير القبول:
- [ ] مفيش تراكب على عرض 320.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] سكرين شوت للملف الشخصي والأرشيف.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T15: ProfileScreen · AuthScreen · ArchiveScreen · JoinEventScreen · src/components/Assistant/AssistantModal.tsx.

- الملف الشخصي: الصورة 88 (مش 112) بحدّ 2px cover، والاسم font-display 20 تحتها.
- كل صفّ إعدادات: Paper ruled · <Icon size={20}> على اليمين في حاوية بعرض ثابت · التسمية font-sans-medium · القيمة على الشمال بلون ink-faint · gap-2 بين الأيقونة والنصّ.
- Switch و SegmentedControl: زاوية 6، والمختار خلفية cover.
- الدخول: خلفية paper، اللوجوتايب الكامل بعرض 220 في النصّ، الحقول Field، وزرّ primary واحد. بلا زخرفة ولا تدرّج.
- الأرشيف: نفس نظام الصفوف، وكل صفّ فيه Stamp «مؤرشف» بلون ink-soft.
- المساعد: Sheet بزاوية 12، رسائل المستخدم خلفية recess والمساعد خلفية card، بلا ظلال ولا حبّات.

معايير القبول:
- مفيش تراكب على عرض 320.
- npm run typecheck و npm test يعدّوا.
- سكرين شوت للملف الشخصي والأرشيف.
```

</details>

## T16 · مسح الأيقونات

- المرحلة: ٤ — الأيقونات والسبلاش
- الوكيل: `ui-implementer`
- الملفات: `src`, `src/navigation/RootNavigator.tsx`
- يعتمد على: T14, T15
- الهدف: أيقونة واحدة بمقاسات 16/20/24
- **اختبار الخلاص:** grep -rn "from 'lucide-react-native'" src يرجّع Icon.tsx والملف اللي بيستورد الأيقونات المسمّاة بس. · grep -rn "size={1[248]}\|size={28}" src يرجّع صفر. · npm run typecheck يعدّي. · سكرين شوت لشريط التبويب.

معايير القبول:
- [ ] grep -rn "from 'lucide-react-native'" src يرجّع Icon.tsx والملف اللي بيستورد الأيقونات المسمّاة بس.
- [ ] grep -rn "size={1[248]}\|size={28}" src يرجّع صفر.
- [ ] npm run typecheck يعدّي.
- [ ] سكرين شوت لشريط التبويب.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T16: نوحّد كل أيقونات lucide.

- كل أيقونة تتحوّل لـ <Icon as={...} size={...} tone={...} />.
- المقاسات 16 (جوه سطر نصّ) · 20 (صفّ أو زرّ) · 24 (شريط التبويب والزرّ المركزي). أي 12/14/18/28 يتحوّل لأقرب واحد.
- السماكة 1.75 من <Icon> نفسه، والألوان من tone مش color={palette.x}.
- شيل أيقونات الزينة: جنب عنوان شاشة، أو جوه كارت، أو مكرّرة مع نصّ بيقول نفس المعنى. القاعدة: الأيقونة فعل، أو مش موجودة.
- في src/navigation/RootNavigator.tsx: مقاسات أيقونات التبويب 24 بسماكة 1.75، والتبويب النشط لونه ink مع خطّ 2px cover تحته، وشيل خلفية التبويب النشط.

معايير القبول:
- grep -rn "from 'lucide-react-native'" src يرجّع Icon.tsx والملف اللي بيستورد الأيقونات المسمّاة بس.
- grep -rn "size={1[248]}\|size={28}" src يرجّع صفر.
- npm run typecheck يعدّي.
- سكرين شوت لشريط التبويب.
```

</details>

## T17 · أيقونة التطبيق والسبلاش

- المرحلة: ٤ — الأيقونات والسبلاش
- الوكيل: `ui-implementer`
- الملفات: `assets/`, `app.json`, `public/`
- يعتمد على: T16
- الهدف: هوية على مستوى الجهاز، بارامتر اختياره
- **اختبار الخلاص:** افتح كل صورة أنتجتها وشوفها بعينك. الراجل كامل مش مقصوص من نصّ راسه، ومفيش أي جزء من اللوجوتايب ظاهر في الأيقونة. · الأيقونة باينة على خلفية داكنة وفاتحة. · npm run export:web يعدّي و scripts/expo.js ميشتكيش. · جدول في التقرير: كل أصل وم…
- **قرار محسوم:** SPLASH=cream · ICON=cream · لون الغلاف #FAF4E6 — قرار المستخدم في 17 ديسمبر 2026 (كريمي، مش أصفر). الأصول الجاهزة اتبعتت في شات التطبيق في ملف com.hassaanmohamed.karrasa-icon-splash.zip مع README بجدول المسارات؛ لو مش موجودة، أنتجها من assets/logo.png حسب نصّ المهمة.

معايير القبول:
- [ ] افتح كل صورة أنتجتها وشوفها بعينك. الراجل كامل مش مقصوص من نصّ راسه، ومفيش أي جزء من اللوجوتايب ظاهر في الأيقونة.
- [ ] الأيقونة باينة على خلفية داكنة وفاتحة.
- [ ] npm run export:web يعدّي و scripts/expo.js ميشتكيش.
- [ ] جدول في التقرير: كل أصل ومساره في المستودع وإيه اللي بيقراه.
- [ ] لو القصّة طلعت وحشة، وقّف وقوللي إنك محتاج صورة مربّعة من صاحب التطبيق بدل ما تسلّم أيقونة مقطوعة.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T17: هوية على مستوى الجهاز. أيقونة Expo الافتراضية لازم تختفي.

البارامترات (اسألني قبل التنفيذ ولو مفيش ردّ استخدم الافتراضي):
SPLASH = cream (افتراضي) | yellow | yellow-plate
ICON = yellow (افتراضي) | cream | yellow-disc

الأصول: الأصل الوحيد هو assets/logo.png (1231×779 بخلفية شفافة): الراجل الكارتوني ماسك كراسة على الشمال، واللوجوتايب العربي على اليمين. فيه أصول جاهزة متصدّرة في مجلد nuqoot-splash-v2 (splash-logo.png · splash-logo-cream-plate.png · icon-1024-yellow.png · icon-1024-cream.png · README.md فيه جداول المسارات). لو المجلد مش موجود عندك، اعمل الأصول بنفسك من logo.png:
- اقصص الراجل بالكارتونة بس (بدون اللوجوتايب) بالمربّع المحيط بالمحتوى المعتم (alpha bounding box) مش بالتخمين، وسيب حشو 12%.
- icon 1024×1024: خلفية #FDDB01 (أو #FAF4E6 لنسخة cream)، الراجل على ارتفاع ~72% من المربّع.
- android-icon-foreground 432×432: نفس الرسم جوه المنطقة الآمنة (الـ66% الوسطانية) والباقي شفاف.
- android-icon-background 432×432: اللون السادة (#FDDB01 أو #FAF4E6).
- android-icon-monochrome 432×432: الراجل أسود على شفاف.
- splash-icon 1024×1024 (للـcream: splash-logo.png اللوجو الكامل شفاف · للـyellow-plate: splash-logo-cream-plate.png).
- favicon 48×48 + public/icon-192.png و public/icon-512.png.
- لو ICON=yellow-disc: الراجل على دايرة كريمي وسط خلفية صفراء.

app.json:
- SPLASH=cream: plugins ← ["expo-splash-screen", { "image": "./assets/splash-logo.png", "imageWidth": 220, "resizeMode": "contain", "backgroundColor": "#FAF4E6" }]
- SPLASH=yellow: نفس البلوك بـ "image": "./assets/splash-logo.png" و "backgroundColor": "#FDDB01". اللوجو على الأصفر بيفقد تعبئته لأن لونه #FDDB01 نفسه، فبيبان خطوط بس. قوللي كده في التقرير.
- SPLASH=yellow-plate: "image": "./assets/splash-logo-cream-plate.png" و "backgroundColor": "#FDDB01".
- android.adaptiveIcon: { foregroundImage, backgroundColor حسب الاختيار, monochromeImage }.
- public/index.html: theme-color = لون الغلاف المختار.

معايير القبول:
- افتح كل صورة أنتجتها وشوفها بعينك. الراجل كامل مش مقصوص من نصّ راسه، ومفيش أي جزء من اللوجوتايب ظاهر في الأيقونة.
- الأيقونة باينة على خلفية داكنة وفاتحة.
- npm run export:web يعدّي و scripts/expo.js ميشتكيش.
- جدول في التقرير: كل أصل ومساره في المستودع وإيه اللي بيقراه.
- لو القصّة طلعت وحشة، وقّف وقوللي إنك محتاج صورة مربّعة من صاحب التطبيق بدل ما تسلّم أيقونة مقطوعة.
```

</details>

## T18 · F01 إجراءات الحساب حسب الحالة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/ContactProfileScreen.tsx`
- يعتمد على: T15
- ينفع يتوازى مع: T22, T26
- الهدف: مفيش «أرشفة» على مؤرشف
- **اختبار الخلاص:** حساب نشط: القائمة فيها أرشفة (وتسوية لو عليها رصيد) بس. · حساب مؤرشف: القائمة فيها استعادة بس، والشارة بتقول مؤرشف، وأزرار التسجيل معطّلة بسبب مكتوب. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] حساب نشط: القائمة فيها أرشفة (وتسوية لو عليها رصيد) بس.
- [ ] حساب مؤرشف: القائمة فيها استعادة بس، والشارة بتقول مؤرشف، وأزرار التسجيل معطّلة بسبب مكتوب.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T18: ملف الشخص المؤرشف بيعرض «استعادة» و«نقل الحساب إلى الأرشيف» في نفس القائمة.

١. في src/screens/ContactProfileScreen.tsx: القائمة تُبنى من الحالة. مؤرشف ← «استعادة» (+ «حذف نهائي» لو موجود). نشط ← «تسوية وأرشفة» (لو canSettle) + «نقل إلى الأرشيف». ممنوع ظهور إجراء أرشفة على مؤرشف.
٢. الشيت يقرأ حالة الأرشفة من نفس المصدر اللي الشارة بتقرأ منه، مش من prop محلي.
٣. تصحيح مهم: الخطوة ١٨ في الملف القديم كانت بتقول «إضافة حركة تفضل شغالة على المؤرشف». القرار المعتمد عكسها: المؤرشف خارج الدفتر، فأزرار التسجيل عليه معطّلة برسالة سبب واضحة. نفّذ المعتمد.

معايير القبول:
- حساب نشط: القائمة فيها أرشفة (وتسوية لو عليها رصيد) بس.
- حساب مؤرشف: القائمة فيها استعادة بس، والشارة بتقول مؤرشف، وأزرار التسجيل معطّلة بسبب مكتوب.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T19 · F11 تسوية حقيقية قبل الأرشفة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/ContactProfileScreen.tsx`, `src/store/LedgerProvider.tsx`
- يعتمد على: T18
- ينفع يتوازى مع: T22
- الهدف: «تسوية» بتسجّل حركة عكسية
- **اختبار الخلاص:** حساب عليه 1000: التسوية بتنشئ حركة عكسية والرصيد بيبقى صفر، وبعدها الأرشفة. · حساب صفري: الأرشفة مباشرة. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] حساب عليه 1000: التسوية بتنشئ حركة عكسية والرصيد بيبقى صفر، وبعدها الأرشفة.
- [ ] حساب صفري: الأرشفة مباشرة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T19: «تسوية وأرشفة» اسم بيوعد بإجراء محاسبي ومش بينفّذه، والمسار الوحيد لرصيد غير صفري هو أرشفة صامتة.

١. «تسوية» = إنشاء حركة عكسية بقيمة الرصيد المتبقي (لو دائن ليك: حركة «استلمت»، لو عليك: حركة «دفعت») [تصحيح 2026-12-21 بقرار صاحب التطبيق: net = totalOut − totalIn، فالرصيد الموجب يتسوّى بـ«استلمت»] بوصف «تسوية وإغلاق الحساب»، مع شاشة تأكيد بتقول المبلغ صراحةً.
٢. التسوية بتتسجّل والحساب نشط، وبعدها الأرشفة خطوة اختيارية. ممنوع أي حركة على حساب مؤرشف.
٣. أعد تسمية الخيار الحالي لـ«أرشفة الحساب» بس، وشيل أي اسم بيوعد بتسوية مش موجودة.
٤. أي حساب برصيد غير صفري: زرّ الأرشفة يشرح إن الرصيد هيفضل معلّق، و«تسوية فقط» هي الخيار المقترح [تصحيح 2026-12-21 بقرار صاحب التطبيق: التسوية منفصلة عن الأرشفة].

معايير القبول:
- حساب عليه 1000: التسوية بتنشئ حركة عكسية والرصيد بيبقى صفر، وبعدها الأرشفة.
- حساب صفري: الأرشفة مباشرة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T20 · F02 المؤرشف مش خيار في النماذج

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/AddTransactionScreen.tsx`, `src/screens/AddEventScreen.tsx`
- يعتمد على: T18
- ينفع يتوازى مع: T24, T26
- الهدف: الحركة الجديدة بتقرأ النشطين بس
- **اختبار الخلاص:** جهة مؤرشفة مش ظاهرة في أي قائمة اختيار. · التطبيق مش بيقبل حركة على مؤرشف من أي مسار. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] جهة مؤرشفة مش ظاهرة في أي قائمة اختيار.
- [ ] التطبيق مش بيقبل حركة على مؤرشف من أي مسار.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T20: الجهات المؤرشفة بتظهر كخيارات في نموذج حركة جديدة وفي اختيار صاحب المناسبة.

١. src/screens/AddTransactionScreen.tsx: اقرأ contactsWithSummary (النشطين) بدل contacts.
٢. src/screens/AddEventScreen.tsx: نفس الشيء في اختيار صاحب المناسبة.
٣. لو المستخدم حاول يوصل لجهة مؤرشفة، رسالة واضحة: «الحساب مؤرشف، استعيده الأول عشان تسجّل عليه».
٤. راجع أي نموذج تاني بيختار جهة اتصال (المصروف الجماعي، المشاركون) وطبّق نفس القاعدة.

معايير القبول:
- جهة مؤرشفة مش ظاهرة في أي قائمة اختيار.
- التطبيق مش بيقبل حركة على مؤرشف من أي مسار.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T21 · F03 + F04 + قرار الأرشيف

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/store/LedgerProvider.tsx`, `ContactProfileScreen.tsx`, `ContactsListScreen.tsx`
- يعتمد على: T20
- ينفع يتوازى مع: T23
- الهدف: الأرشيف خارج الحساب بالكامل
- **اختبار الخلاص:** حساب مؤرشف عليه حركتين 700 و300: صافي الرصيد 0، «دفعت» 0، والحركتين مش في «آخر الحركات»، والعدّاد متسق. · استعادة الحساب ترجّع أرقامه فوراً. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] حساب مؤرشف عليه حركتين 700 و300: صافي الرصيد 0، «دفعت» 0، والحركتين مش في «آخر الحركات»، والعدّاد متسق.
- [ ] استعادة الحساب ترجّع أرقامه فوراً.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T21: قرار المستخدم: الحساب المؤرشف خارج الحساب بالكامل. حركاته لا تُجمع ولا تُخصم ولا تظهر في «آخر الحركات»، وأرقام الشاشات كلها لازم تتفق مع القاعدة دي.

١. src/store/LedgerProvider.tsx: transactions و totals يقرأوا نفس المجموعة (الجهات النشطة). عدّاد «آخر الحركات» بيتحسب من نفس المصدر.
٢. ContactProfileScreen: أزرار «إضافة حركة» و«تسجيل أول حركة» معطّلة على المؤرشف. الشارة تعرض حالة حقيقية: «مؤرشف» بدل «الحساب مسوّى» لما يكون عليه رصيد.
٣. ContactsListScreen: أي رقم في صفّ مؤرشف يتعلّم إنه من الأرشيف.
٤. راجع كل مكان بيجمع أرقام (الرئيسية، ملف الجهة، بطاقة المناسبة، دفتر المناسبة، المشاركون) وتأكد إن مفيش رقمين مختلفين لنفس الحاجة على شاشتين.

معايير القبول:
- حساب مؤرشف عليه حركتين 700 و300: صافي الرصيد 0، «دفعت» 0، والحركتين مش في «آخر الحركات»، والعدّاد متسق.
- استعادة الحساب ترجّع أرقامه فوراً.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T22 · F05 رقم واحد للمناسبة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/EventsScreen.tsx`, `src/screens/EventLedgerScreen.tsx`, `src/lib/ledger.ts`
- يعتمد على: T13
- ينفع يتوازى مع: T18, T26
- الهدف: البطاقة والدفتر يتفقوا
- **اختبار الخلاص:** رقم البطاقة = مجموع القسمين في الدفتر، في كل الحالات. · npm test يعدّي بما فيه الاختبار الجديد. · npm run typecheck يعدّي.

معايير القبول:
- [ ] رقم البطاقة = مجموع القسمين في الدفتر، في كل الحالات.
- [ ] npm test يعدّي بما فيه الاختبار الجديد.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T22: مناسبة واحدة بتعرض رقمين: البطاقة 700 والدفتر 0، لأن البطاقة بتقرأ الحركات الشخصية والدفتر بيقرأ المصاريف الجماعية.

الحل المعتمد (غير مدمّر): افصل القسمين بوضوح بدل ما تمنع الربط.
١. في src/screens/EventLedgerScreen.tsx: قسمين بعنوانين: «مصاريف جماعية» و«نقوط مسجّلة عليك في المناسبة». كل قسم بمجموعه.
٢. في src/screens/EventsScreen.tsx: كارت المناسبة يعرض الرقم الإجمالي مع سطر caption يقول إيه اللي جوّاه («مصاريف جماعية + نقوطك»).
٣. أضف في src/lib/ledger.ts دالة واحدة بترجّع تفصيل مجموع المناسبة (shared + personal)، واستعملها في الشاشتين، وممنوع أي حساب مجموع في مكان تالت.
٤. اختبار وحدة: مناسبة فيها مصروف جماعي 400 وحركة شخصية 700 ← البطاقة 1100، والدفتر يقول 400 و700.

معايير القبول:
- رقم البطاقة = مجموع القسمين في الدفتر، في كل الحالات.
- npm test يعدّي بما فيه الاختبار الجديد.
- npm run typecheck يعدّي.
```

</details>

## T23 · F06 مناسبة النهاردة «قادمة»

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/utils/ledger.ts`, `EventsScreen.tsx`, `HomeScreen.tsx`, `EventCard.tsx`, `AddEventScreen.tsx`, `tests/eventDate.test.ts`
- يعتمد على: T11, T13
- ينفع يتوازى مع: T21
- الهدف: المقارنة باليوم مش باللحظة
- **اختبار الخلاص:** npm test يعدّي بما فيه الاختبار الجديد. · مناسبة بتاريخ النهاردة تظهر في «قادمة» وفي الرئيسية. · سكرين شوت للتابين.

معايير القبول:
- [ ] npm test يعدّي بما فيه الاختبار الجديد.
- [ ] مناسبة بتاريخ النهاردة تظهر في «قادمة» وفي الرئيسية.
- [ ] سكرين شوت للتابين.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T23: أي مناسبة بتاريخها الافتراضي (النهاردة) بتظهر «سابقة» فور إنشائها، لأن التاريخ بيتخزّن كلحظة زمنية والمقارنة بالمللي ثانية.

١. في src/utils/ledger.ts أضف دالتين نقيّتين: startOfLocalDay(iso) بترجّع بداية اليوم المحلي، و isUpcoming(iso, now = Date.now()) بترجّع startOfLocalDay(iso) >= startOfLocalDay(now).
٢. استعمل isUpcoming في src/screens/EventsScreen.tsx و src/screens/HomeScreen.tsx و src/components/EventCard.tsx بدل المقارنة بالمللي ثانية.
٣. في AddEventScreen: خزّن event_date على الساعة 12:00 بالتوقيت المحلي لليوم المختار عبر toLocalNoon(date)، في الإنشاء والتعديل.
٤. tests/eventDate.test.ts: النهاردة 00:01 قادمة · النهاردة 23:59 قادمة · أمس 23:59 سابقة · بكرة 00:01 قادمة · تاريخ غير صالح سابقة بلا انفجار.
٥. المناسبات القديمة المحفوظة بلحظة زمنية لازم تتصنّف صح (المقارنة باليوم مش باللحظة).

معايير القبول:
- npm test يعدّي بما فيه الاختبار الجديد.
- مناسبة بتاريخ النهاردة تظهر في «قادمة» وفي الرئيسية.
- سكرين شوت للتابين.
```

</details>

## T24 · F07 حذف وأرشفة المناسبات

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/lib/repository.ts`, `src/store/LedgerProvider.tsx`, `AddEventScreen.tsx`, `EventLedgerScreen.tsx`, `ArchiveScreen.tsx`
- يعتمد على: T13
- ينفع يتوازى مع: T20
- الهدف: للمناسبة دورة حياة زي غيرها
- **اختبار الخلاص:** مناسبة أنشأتها بالخطأ بتتشال من قوائمي، والأرقام بتتحدّث. · مناسبة مؤرشفة مش بتظهر في «مناسبات قادمة». · npm run typecheck و npm test يعدّوا.
- **مستنية قرارك:** حذف المناسبة اللي عليها مصاريف: يمنع ويقترح الأرشفة، ولا يمسح كل حاجة؟

معايير القبول:
- [ ] مناسبة أنشأتها بالخطأ بتتشال من قوائمي، والأرقام بتتحدّث.
- [ ] مناسبة مؤرشفة مش بتظهر في «مناسبات قادمة».
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T24: المناسبات ملهاش دورة حياة: مفيش حذف ولا أرشفة، فأي خطأ في الإنشاء دائم ومعه مصاريف ومشاركون.

١. في src/lib/repository.ts: deleteEvent و archiveEvent و restoreEvent (الأرشفة لينة بـ archived_at).
٢. في src/store/LedgerProvider.tsx: expose الإجراءات التلاتة، والمناسبات المؤرشفة تخرج من قوائم «قادمة/سابقة» وتظهر في الأرشيف.
٣. في AddEventScreen (وضع التعديل): زرّ «حذف المناسبة» بتأكيد بيذكر عدد المصاريف وعدد المشاركين، وزرّ «أرشفة».
٤. في EventLedgerScreen: إجراء «حذف» و«أرشفة» في قائمة «⋯».
٥. ArchiveScreen: قسم للمناسبات المؤرشفة مع استعادة.
٦. الحذف النهائي يمسح المصاريف والمشاركين المرتبطين، أو يمنع الحذف لو فيه مصاريف ويقترح الأرشفة. اختار الأنسب واكتب السبب في التقرير.

معايير القبول:
- مناسبة أنشأتها بالخطأ بتتشال من قوائمي، والأرقام بتتحدّث.
- مناسبة مؤرشفة مش بتظهر في «مناسبات قادمة».
- npm run typecheck و npm test يعدّوا.
```

</details>

## T25 · F08 تكرار الجهات + دمج

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/AddContactScreen.tsx`, `src/lib/repository.ts`, `ContactProfileScreen.tsx`
- يعتمد على: T20
- ينفع يتوازى مع: T28
- الهدف: تنبيه عند التكرار ومسار دمج
- **اختبار الخلاص:** إضافة جهة مكرّرة بتوقف على تأكيد. · الدمج بينقل الحركات والرصيد بيبقى صح، والمصدر بيترشح للأرشيف. · npm test يعدّي.

معايير القبول:
- [ ] إضافة جهة مكرّرة بتوقف على تأكيد.
- [ ] الدمج بينقل الحركات والرصيد بيبقى صح، والمصدر بيترشح للأرشيف.
- [ ] npm test يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T25: نفس الشخص بيتضاف مرتين بلا تنبيه وبلا دمج، والرصيد بيتوزّع على نسختين.

١. src/screens/AddContactScreen.tsx: عند الحفظ، فحص تطابق على (اسم + رقم) أو (رقم لوحده) بين الجهات النشطة، ورسالة: «الاسم ده موجود بالفعل» مع زرارين: «افتح الملف» و«أضيف نسخة».
٢. src/lib/repository.ts: createContact بيفحص التكرار على مستوى المستودع كمان (مش الواجهة بس) ويرمي ValidationError بنوع duplicate قابل للتجاوز بعلامة allowDuplicate.
٣. «دمج جهتين» في ContactProfileScreen: نقل الحركات والمناسبات للجهة الهدف، ثم أرشفة المكرّرة (مش حذف نهائي)، مع تأكيد بيذكر عدد الحركات اللي هتتنقل.
٤. اختبار وحدة: نفس الرقم بصيغتين (01012345678 و +201012345678) بيتلقط كتكرار.

معايير القبول:
- إضافة جهة مكرّرة بتوقف على تأكيد.
- الدمج بينقل الحركات والرصيد بيبقى صح، والمصدر بيترشح للأرشيف.
- npm test يعدّي.
```

</details>

## T26 · F09 حقل التاريخ في نموذج الحركة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/AddTransactionScreen.tsx`
- يعتمد على: T14
- ينفع يتوازى مع: T18, T22
- الهدف: تسجيل نقوط أمس في خطوة واحدة
- **اختبار الخلاص:** تسجيل نقوط أمس بيتم في خطوة واحدة، والحركة بتظهر في مكانها الزمني. · npm run typecheck و npm test يعدّوا. · سكرين شوت للنموذج وفيه الحقل.

معايير القبول:
- [ ] تسجيل نقوط أمس بيتم في خطوة واحدة، والحركة بتظهر في مكانها الزمني.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] سكرين شوت للنموذج وفيه الحقل.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T26: نموذج الحركة بلا حقل تاريخ، فتسجيل نقوط أمس محتاج حفظ ثم تعديل.

١. في src/screens/AddTransactionScreen.tsx أضف DateField بنفس المكوّن المستخدم في المناسبات، افتراضه اليوم.
٢. التاريخ المحفوظ = اليوم المختار على الساعة 12:00 محلياً (نفس toLocalNoon من T23).
٣. الحركة تظهر في ترتيبها الزمني الصح في «آخر الحركات».
٤. احترم قاعدة «الأيام»: حركة بتاريخ اليوم تتحسب في نفس اليوم مهما كان الوقت.

معايير القبول:
- تسجيل نقوط أمس بيتم في خطوة واحدة، والحركة بتظهر في مكانها الزمني.
- npm run typecheck و npm test يعدّوا.
- سكرين شوت للنموذج وفيه الحقل.
```

</details>

## T27 · F10 تعديل الجهة والمناسبة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/components/TransactionEditSheet.tsx`
- يعتمد على: T26
- ينفع يتوازى مع: T29
- الهدف: تصحيح الاختيار بعد الحفظ
- **اختبار الخلاص:** تغيير الجهة من الورقة بينقل المبلغ من رصيد لرصيد، والأرقام في الشاشتين بتتفق. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] تغيير الجهة من الورقة بينقل المبلغ من رصيد لرصيد، والأرقام في الشاشتين بتتفق.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T27: ورقة تعديل الحركة مش بتغيّر جهة الاتصال ولا المناسبة، والخطأ الأكثر شيوعاً (اختيار الشخص الغلط) مالوش تصحيح.

١. في src/components/TransactionEditSheet.tsx أضف اختيار جهة الاتصال (من النشطين بس) واختيار المناسبة، بنفس مكوّنات نموذج الإنشاء.
٢. وسّع TransactionPatch والـrepository ليقبل contact_id و event_id مع إعادة حساب رصيد الجهتين.
٣. لو الحركة مرتبطة بمناسبة مشتركة وفيها قيود صلاحيات، اعرض سبب واضح بدل ما تخفي الحقل بصمت.

معايير القبول:
- تغيير الجهة من الورقة بينقل المبلغ من رصيد لرصيد، والأرقام في الشاشتين بتتفق.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T28 · F12 المصروف الجماعي

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/AddSharedExpenseScreen.tsx`, `src/components/ui/Screen.tsx`
- يعتمد على: T14
- ينفع يتوازى مع: T25
- الهدف: الكل محدَّد افتراضياً والفوتر مايغطّيش
- **اختبار الخلاص:** مناسبة بمشاركين 2: فتح المصروف الجماعي بيبقى الكل محدَّد، والحفظ بيمشي بضغطة. · آخر صفّ في القائمة قابل للضغط على 390 و320 عرض. · npm run typecheck يعدّي.

معايير القبول:
- [ ] مناسبة بمشاركين 2: فتح المصروف الجماعي بيبقى الكل محدَّد، والحفظ بيمشي بضغطة.
- [ ] آخر صفّ في القائمة قابل للضغط على 390 و320 عرض.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T28: «طريقة القسمة: بالتساوي» والكل مش محدَّد في «على من تُقسم؟»، وزرّ الحفظ الثابت بيغطّي آخر صفّ في القائمة.

١. في src/screens/AddSharedExpenseScreen.tsx: اختيار «بالتساوي» بيحدّد كل المشاركين افتراضياً، والمستخدم يقدر يشيل واحد.
٢. الحفظ مرفوض بس لو مفيش ولا مشارك محدَّد، والرسالة تحت القائمة مش في فوتر.
٣. الفوتر الثابت: في src/components/ui/Screen.tsx أضف مساحة سفلية مساوية لارتفاع الفوتر (safe area + ارتفاع الزرّ)، بحيث آخر صفّ يبقى قابل للضغط والتمرير.
٤. راجع كل شاشة فيها فوتر ثابت (النماذج، الـSheet) وطبّق نفس الحشوة.

معايير القبول:
- مناسبة بمشاركين 2: فتح المصروف الجماعي بيبقى الكل محدَّد، والحفظ بيمشي بضغطة.
- آخر صفّ في القائمة قابل للضغط على 390 و320 عرض.
- npm run typecheck يعدّي.
```

</details>

## T29 · F13 عدّاد المشاركين

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/EventParticipantsScreen.tsx`, `src/hooks/useEventLedger.ts`
- يعتمد على: T13
- ينفع يتوازى مع: T27
- الهدف: رقم واحد في الشاشتين
- **اختبار الخلاص:** الشاشتين بيعرضوا نفس الرقم في كل الحالات. · npm run typecheck و npm test يعدّوا.
- **مستنية قرارك:** حفظ «أنا» تلقائياً في المناسبة، ولا توضيح «لم يُحفظ بعد»؟

معايير القبول:
- [ ] الشاشتين بيعرضوا نفس الرقم في كل الحالات.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T29: شاشة المشاركين بتقول «المجموع: 1 مشارك» والدفتر بيقول «0 مشارك» و«حدّد المشاركين أولاً»، فالمستخدم فاكر إنه خلص.

١. في src/screens/EventParticipantsScreen.tsx: وضّح الفرق: «محدَّد: 1» و«محفوظ: 0» مع سطر «التغييرات لم تُحفظ» وزرار الحفظ باين.
٢. أو الأفضل: احفظ «أنا» تلقائياً عند إنشاء المناسبة، وخلي الدفتر يعرض 1 مشارك فوراً. اختار الأنسب لواحد من الاتنين واكتب السبب في التقرير.
٣. src/hooks/useEventLedger.ts: عدّاد المشاركين من مصدر واحد يقرأه الشاشتين.

معايير القبول:
- الشاشتين بيعرضوا نفس الرقم في كل الحالات.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T30 · F14 رقم الهاتف

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/lib/validateEntities.ts`, `AddContactScreen.tsx`, `src/components/ContactEditSheet.tsx`
- يعتمد على: T14
- ينفع يتوازى مع: T31
- الهدف: تحقّق حقيقي وخطأ تحت الحقل
- **اختبار الخلاص:** كتابة «abc» أو «123» وضغط حفظ: رسالة تحت الحقل، مفيش alert ولا نافذة. · npm test يعدّي. · سكرين شوت للحقل وفيه الخطأ.

معايير القبول:
- [ ] كتابة «abc» أو «123» وضغط حفظ: رسالة تحت الحقل، مفيش alert ولا نافذة.
- [ ] npm test يعدّي.
- [ ] سكرين شوت للحقل وفيه الخطأ.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T30: رقم زي «123» بيتقبل، والخطأ بيطلع في نافذة alert بتوقف الصفحة.

١. src/lib/validateEntities.ts: checkPhone يرفض أي رقم أقل من 7 أرقام بعد التعقيم، برسالة عربية واضحة.
٢. src/screens/AddContactScreen.tsx: تحقّق قبل الحفظ، والخطأ يظهر تحت الحقل (Field) من غير أي alert. لو المستودع رمى ValidationError، اقرأ error.issues ووزّعها على الحقول.
٣. الخطأ يظهر بعد الخروج من الحقل (onBlur) مش وهو بيكتب.
٤. نفس المعالجة في src/components/ContactEditSheet.tsx.
٥. reportError يفضل للأخطاء اللي مش تحقّق (شبكة، صلاحيات) بس.

معايير القبول:
- كتابة «abc» أو «123» وضغط حفظ: رسالة تحت الحقل، مفيش alert ولا نافذة.
- npm test يعدّي.
- سكرين شوت للحقل وفيه الخطأ.
```

</details>

## T31 · F15 جدار السياسة

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `الشاشة اللي بتعرض السياسة`
- يعتمد على: T15
- ينفع يتوازى مع: T30
- الهدف: أول تشغيل بيبدأ بقيمة
- **اختبار الخلاص:** التثبيت النظيف بيوصل للدفتر في أقل من 10 ثواني، والموافقة لسه مطلوبة ومسجّلة. · npm run typecheck يعدّي. · سكرين شوت للشاشة الجديدة.

معايير القبول:
- [ ] التثبيت النظيف بيوصل للدفتر في أقل من 10 ثواني، والموافقة لسه مطلوبة ومسجّلة.
- [ ] npm run typecheck يعدّي.
- [ ] سكرين شوت للشاشة الجديدة.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T31: أول تشغيل بيبدأ بصفحة سياسة بطول شاشة ونصف ومربّع موافقة وزرّ معطّل، قبل أي قيمة.

١. اختصر الشاشة لسطرين + لينك «التفاصيل» بيفتح النصّ الكامل.
٢. الزرّ المعطّل يقول اللي ناقص («علّم الموافقة الأول») بدل نصّ رمادي تحت الشاشة.
٣. متغيّرش نصّ السياسة نفسه ولا منطق الموافقة ولا التخزين المحلي (تسجيل نسخة السياسة على السيرفر في T40).

معايير القبول:
- التثبيت النظيف بيوصل للدفتر في أقل من 10 ثواني، والموافقة لسه مطلوبة ومسجّلة.
- npm run typecheck يعدّي.
- سكرين شوت للشاشة الجديدة.
```

</details>

## T32 · F16 إجراء الإضافة المكرّر

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/HomeScreen.tsx`, `src/navigation/RootNavigator.tsx`
- يعتمد على: T11
- ينفع يتوازى مع: T33
- الهدف: إجراء أساسي واحد
- **اختبار الخلاص:** إجراء إضافة واحد ظاهر في الرئيسية. · مفيش طريقين لنفس الشاشة على نفس الشاشة. · npm run typecheck يعدّي.
- **مستنية قرارك:** الزرّ المركزي ولا «حركة» في الإجراءات السريعة؟

معايير القبول:
- [ ] إجراء إضافة واحد ظاهر في الرئيسية.
- [ ] مفيش طريقين لنفس الشاشة على نفس الشاشة.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T32: زرّ «+» في منتصف شريط التبويب و«حركة» في الإجراءات السريعة بيفتحوا نفس الشاشة.

القرار الافتراضي: يفضل زرّ التبويب المركزي (متاح من كل شاشة) وتتشال خانة «حركة» من الإجراءات السريعة، ويفضل الصفّ بثلاث خانات (جهة · مناسبة · إيصال). لو عايز العكس قوللي.
١. نفّذ الافتراضي في src/screens/HomeScreen.tsx و src/navigation/RootNavigator.tsx.
٢. اتأكد إن الإجراء الأساسي لسه متاح بضغطة واحدة من كل شاشة، ومساحة لمسه 44×44.

معايير القبول:
- إجراء إضافة واحد ظاهر في الرئيسية.
- مفيش طريقين لنفس الشاشة على نفس الشاشة.
- npm run typecheck يعدّي.
```

</details>

## T33 · F17 + F18 الأرشيف في القوائم والبحث

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/components/ContactRow.tsx`, `src/screens/ContactsListScreen.tsx`
- يعتمد على: T21
- ينفع يتوازى مع: T32
- الهدف: الأرشيف باين ومسمّى
- **اختبار الخلاص:** البحث «خالد» مع فلتر الكل بيدلّ على الأرشيف. · الصفّ المؤرشف مشتبه بيه بصرياً. · npm run typecheck يعدّي.

معايير القبول:
- [ ] البحث «خالد» مع فلتر الكل بيدلّ على الأرشيف.
- [ ] الصفّ المؤرشف مشتبه بيه بصرياً.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T33: صفّ المؤرشف شكله زي النشط تماماً، والبحث بيرجّع «لا نتائج» والمؤرشف موجود في الأرشيف.

١. src/components/ContactRow.tsx: صفّ مؤرشف فيه Stamp «مؤرشف» وتاريخ الأرشفة، والاسم والأرقام بلون ink-soft.
٢. src/screens/ContactsListScreen.tsx: لما البحث في فلتر «الكل» ميرجّعش نتائج نشطة وفيه نتائج في الأرشيف، اعرض سطر: «لا نتائج نشطة، فيه N في الأرشيف» مع زرار بينقلك لفلتر المؤرشفة.
٣. نتائج الأرشيف ما تدخلش في أي مجموع، وده لازم يبان.

معايير القبول:
- البحث «خالد» مع فلتر الكل بيدلّ على الأرشيف.
- الصفّ المؤرشف مشتبه بيه بصرياً.
- npm run typecheck يعدّي.
```

</details>

## T34 · Q02 تراكب الأيقونات

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src (كل مواضع mr/ml)`
- يعتمد على: T16
- ينفع يتوازى مع: T35
- الهدف: مفيش أيقونة فوق كلام
- **اختبار الخلاص:** سكرين شوت للأربع أماكن على عرض 320: مفيش تراكب ولا قصّ. · النصّ الطويل بيلتفّ أو بيتقصّ بـ ellipsis، مش بيعدّي على الأيقونة. · npm run typecheck يعدّي.

معايير القبول:
- [ ] سكرين شوت للأربع أماكن على عرض 320: مفيش تراكب ولا قصّ.
- [ ] النصّ الطويل بيلتفّ أو بيتقصّ بـ ellipsis، مش بيعدّي على الأيقونة.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T34: في صفوف RTL الأيقونة بتقعد فوق أول حرف من النصّ، لأن حاوية الأيقونة كانت <View className="ml-2"> بلا عرض ثابت والأيقونة SVG بتنضغط.

١. امشِ على المواضع دي وصلّحها كلها بنفس النمط: <Icon> في حاوية بعرض ثابت + gap على الأب + min-w-0 على النصّ اللي بيطول:
   src/screens/ProfileScreen.tsx (سطر الهاتف، صفّ البصمة، صفّ الخروج) · src/components/ReceiptAttach.tsx (أزرار الإيصال) · src/screens/SmartInputScreen.tsx (زرّ التحليل) · أي <Icon> جوه flex-row-reverse ومعه mr-/ml-.
٢. امسح آخر خيط: grep -rn "mr-\|ml-" src يرجّع صفر.

معايير القبول:
- سكرين شوت للأربع أماكن على عرض 320: مفيش تراكب ولا قصّ.
- النصّ الطويل بيلتفّ أو بيتقصّ بـ ellipsis، مش بيعدّي على الأيقونة.
- npm run typecheck يعدّي.
```

</details>

## T35 · Q03 + Q04 + Q05

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `public/index.html`, `public/manifest.json`, `scripts/expo.js`, `src/navigation/RootNavigator.tsx`
- يعتمد على: T16
- ينفع يتوازى مع: T34
- الهدف: CSP ومانيفست وcolor-scheme
- **اختبار الخلاص:** npm run web: «مناسبة جديدة» بتفتح. · npm run export:web: dist/index.html فيه وسم الـCSP، والكونسول نضيف عند التحميل. · المانيفست بيتحمّل من أي مسار استضافة. · npm run typecheck و npm test يعدّوا. · قولي نصّ خطأ color-scheme اللي لقيته وإ…

معايير القبول:
- [ ] npm run web: «مناسبة جديدة» بتفتح.
- [ ] npm run export:web: dist/index.html فيه وسم الـCSP، والكونسول نضيف عند التحميل.
- [ ] المانيفست بيتحمّل من أي مسار استضافة.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] قولي نصّ خطأ color-scheme اللي لقيته وإيه اللي صلّحته.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T35: ثلاث مشاكل في نفس الملفات.

١. مانيفست PWA: public/index.html فيه مسار ثابت /nuqoot-tracker/ للمانيفست و og:image. خلّيهم نسبيين (manifest.json و favicon.ico). وفي public/manifest.json: start_url و scope = "./"، وأضف أيقونات 192 و512 (purpose any و maskable). اتأكد إن verifyWebBuild في scripts/expo.js لسه بيعدّي.
٢. color-scheme: شغّل npm run export:web وافتح dist وانسخ نصّ الخطأ بالحرف من الكونسول قبل أي إصلاح. الحل الأرجح: theme فاتح صريح لـ NavigationContainer في src/navigation/RootNavigator.tsx مع dark: false، و userInterfaceStyle: "light" في app.json. متشيلش الـStatusBar.
٣. CSP: انقل وسم الـCSP من public/index.html لخطوة بعد التصدير في scripts/expo.js (احقن نفس الوسم في dist/index.html بعد نجاح expo export). النتيجة: وضع التطوير بلا CSP وشاشة «مناسبة جديدة» بتفتح، والبناء المنشور بنفس السياسة.

معايير القبول:
- npm run web: «مناسبة جديدة» بتفتح.
- npm run export:web: dist/index.html فيه وسم الـCSP، والكونسول نضيف عند التحميل.
- المانيفست بيتحمّل من أي مسار استضافة.
- npm run typecheck و npm test يعدّوا.
- قولي نصّ خطأ color-scheme اللي لقيته وإيه اللي صلّحته.
```

</details>

## T36 · الرئيسية تفتح على العملية

- المرحلة: ٥ — المنطق والمسارات
- الوكيل: `logic-implementer`
- الملفات: `src/screens/HomeScreen.tsx`
- يعتمد على: T11, T32
- ينفع يتوازى مع: T34, T35
- الهدف: كل صفّ يودّي لصاحبه
- **اختبار الخلاص:** ضغطة واحدة على أي صفّ بتوصل للشاشة الصح. · مفيش ضغطة بتعمل حاجتين. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] ضغطة واحدة على أي صفّ بتوصل للشاشة الصح.
- [ ] مفيش ضغطة بتعمل حاجتين.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T36: كل بند في الرئيسية يودّي لصاحبه.

١. كارت المناسبة في «مناسبات قادمة» ← دفتر المناسبة.
٢. صفّ الحركة في «آخر الحركات» ← شاشة تعديل الحركة (ولو مش قابلة للتعديل، ملف الجهة).
٣. صفّ الجهة ← ملف الجهة.
٤. أزرار «تعديل» و«أرشفة» على الصفّ تفضل شغالة، وتمنع انتشار الضغطة (stopPropagation) عشان مايحصلش إجراءين.
٥. حالة ضغط واضحة (تمييز خفيف) ومساحة لمس 44×44 على الأقل.

معايير القبول:
- ضغطة واحدة على أي صفّ بتوصل للشاشة الصح.
- مفيش ضغطة بتعمل حاجتين.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T37 · S01 تشفير الجلسة على الجهاز

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/lib/supabase.ts`, `app.json`, `src/lib/secureStore.ts`
- يعتمد على: T05
- ينفع يتوازى مع: T39, T45
- الهدف: رمز التجديد مش في AsyncStorage عادي
- **اختبار الخلاص:** grep -rn "AsyncStorage" src/lib/supabase.ts يرجّع بس مسار الويب. · الجلسة بتفضل شغالة بعد إعادة التشغيل، والخروج بيمسحها. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] grep -rn "AsyncStorage" src/lib/supabase.ts يرجّع بس مسار الويب.
- [ ] الجلسة بتفضل شغالة بعد إعادة التشغيل، والخروج بيمسحها.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T37: جلسة Supabase (رمز الوصول + رمز التجديد) في AsyncStorage عادي، والنسخ الاحتياطي الأندرويدي مفعّل. جهاز مسروق = الدفتر كله.

١. src/lib/supabase.ts: استبدل محوّل التخزين بمحوّل بيلفّ expo-secure-store (setItemAsync/getItemAsync/removeItemAsync) للرموز، مع رجوع آمن على الويب لـ AsyncStorage. SecureStore بيرفض القيم الأكبر من 2 كيلو على أندرويد، فخزّن الرموز في SecureStore وباقي الجلسة في AsyncStorage لو احتاجت.
٢. app.json: "android": { "allowBackup": false }.
٣. منع لقطات الشاشة على شاشة الرصيد ودفتر المناسبة عبر expo-screen-capture (أندرويد FLAG_SECURE)، ويتشال عند الخروج من الشاشة.
٤. اختبر: خروج، دخول، إعادة تشغيل التطبيق، والجلسة بتتبني من جديد بلا فقد.

معايير القبول:
- grep -rn "AsyncStorage" src/lib/supabase.ts يرجّع بس مسار الويب.
- الجلسة بتفضل شغالة بعد إعادة التشغيل، والخروج بيمسحها.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T38 · S09 بيانات الجهاز عند الراحة

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/lib/repository.ts`, `src/lib/storage.ts`
- يعتمد على: T37
- ينفع يتوازى مع: T39
- الهدف: الدفتر مش نصّ صريح
- **اختبار الخلاص:** فحص ملفات التطبيق على جهاز/محاكي: مفيش أسماء ولا مبالغ مقروءة نصّاً. · التطبيق بيفتح والداتا موجودة بعد إعادة التشغيل. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] فحص ملفات التطبيق على جهاز/محاكي: مفيش أسماء ولا مبالغ مقروءة نصّاً.
- [ ] التطبيق بيفتح والداتا موجودة بعد إعادة التشغيل.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T38: الدفتر كامل (أسماء وأرقام ومبالغ) نصّ صريح في AsyncStorage.

١. اختر أنسب حل واكتب سببه: تشفير قاعدة الجهاز (SQLCipher عبر expo-sqlite) أو تشفير الحقول الحسّاسة بمفتاح في SecureStore.
٢. لو الحل التقيل مش عملي دلوقتي، الحل الأدنى المقبول: إسقاط الكاش المحلي بعد مدة (مثلاً 7 أيام) أو عند الخروج، مع إعادة الجلب من السيرفر.
٣. متكسرش الوضع المحلي (التطبيق بيشتغل بلا Supabase في التطوير).

معايير القبول:
- فحص ملفات التطبيق على جهاز/محاكي: مفيش أسماء ولا مبالغ مقروءة نصّاً.
- التطبيق بيفتح والداتا موجودة بعد إعادة التشغيل.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T39 · S02 استرجاع الحساب وربط الضيف

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/screens/AuthScreen.tsx`, `src/store/AuthProvider.tsx`, `src/screens/ProfileScreen.tsx`, `src/lib/rateLimit.ts`
- يعتمد على: T37
- ينفع يتوازى مع: T40
- الهدف: مفيش دفتر يضيع
- **اختبار الخلاص:** ضيف بيربط بريده ويدخل من جهاز تاني بنفس الدفتر. · استرجاع كلمة المرور بيمشي لآخره على الويب وعلى الموبايل. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] ضيف بيربط بريده ويدخل من جهاز تاني بنفس الدفتر.
- [ ] استرجاع كلمة المرور بيمشي لآخره على الويب وعلى الموبايل.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T39: مفيش استرجاع كلمة مرور، وحساب الضيف مالوش أي طريق لحساب حقيقي. حساب يتقفل = دفتر يضيع.

١. شاشة «نسيت كلمة المرور» + resetPasswordForEmail مع redirectTo على nuqoot://auth/reset ومسار ويب، ومعالجة الرمز بـ PKCE زي OAuth الموجود.
٢. شاشة كلمة مرور جديدة تنادي updateUser({ password }) بنفس checkPassword.
٣. في الملف الشخصي: «اربط بريدك» للضيف عبر updateUser({ email }) ثم verifyOtp({ type: 'email_change' }). الحساب بيفضل نفسه بنفس user_id فمافيش نقل بيانات.
٤. استعمل سياسة passwordReset الموجودة في src/lib/rateLimit.ts (معرَّفة ومالهاش مستخدم).

معايير القبول:
- ضيف بيربط بريده ويدخل من جهاز تاني بنفس الدفتر.
- استرجاع كلمة المرور بيمشي لآخره على الويب وعلى الموبايل.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T40 · S03 تصدير البيانات ونسخة السياسة

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `supabase/schema.sql`, `src/screens/ProfileScreen.tsx`, `src/lib/policy.ts`
- يعتمد على: T39
- ينفع يتوازى مع: T41
- الهدف: المستخدم ياخد بياناته وفيه دليل موافقة
- **اختبار الخلاص:** التصدير بيرجّع ملف بكل الحركات والجهات والمناسبات. · صفّ profiles فيه نسخة السياسة وتاريخها بعد الموافقة. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] التصدير بيرجّع ملف بكل الحركات والجهات والمناسبات.
- [ ] صفّ profiles فيه نسخة السياسة وتاريخها بعد الموافقة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T40: مفيش تصدير بيانات، والموافقة على السياسة محلية بس فمفيش دليل على السيرفر. (حذف الحساب في T50، متعملهوش هنا.)

١. «تصدير بياناتي» في شاشة الخصوصية: JSON وCSV للحركات وجهات الاتصال والمناسبات، مع مشاركة الملف أو تنزيله.
٢. عمود policy_versions في profiles بيتسجّل عند الموافقة بالنسخة والتاريخ، وبينادى عند الموافقة في src/lib/policy.ts.
٣. الملف الناتج فيه كل بيانات المستخدم ومفيش بيانات عضو تاني من مناسبة مشتركة.

معايير القبول:
- التصدير بيرجّع ملف بكل الحركات والجهات والمناسبات.
- صفّ profiles فيه نسخة السياسة وتاريخها بعد الموافقة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T41 · S04 إنشاء الحسابات والإيصالات

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `supabase/functions/`, `src/lib/captcha.ts`, `src/store/AuthProvider.tsx`
- يعتمد على: T40
- ينفع يتوازى مع: T46
- الهدف: سكربتات الضيف مش ببلاش
- **اختبار الخلاص:** سكربت مش قادر يعمل حسابات بلا حدّ. · المستخدم اللي عدّى الحدّ بياخد رسالة واضحة. · npm run typecheck و npm test يعدّوا.
- **مستنية قرارك:** الدخول كضيف: يتقفل ولا يفضل مع CAPTCHA؟

معايير القبول:
- [ ] سكربت مش قادر يعمل حسابات بلا حدّ.
- [ ] المستخدم اللي عدّى الحدّ بياخد رسالة واضحة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T41: الدخول كضيف مبني في التطبيق بلا أي تحقّق بشري، وكل حساب ضيف يقدر يرفع إيصالات لحد 6 ميجا.

١. حدّد القرار: لو الدخول كضيف مش ضروري، اقفله من اللوحة وشيل الزرّ من التطبيق (أسرع وأرخص). لو هيفضل، ركّب CAPTCHA عبر WebView + setCaptchaProvider مرة عند الإقلاع وفعّل Attack Protection.
٢. حدّ يومي لعدد رفع الإيصالات لكل مستخدم، متحقَّق في دالة الحافة (عدّاد في جدول) مش في التطبيق.
٣. لو CAPTCHA اتفعّل في اللوحة قبل تركيب الودجة، التطبيق بيرمي خطأ، فتأكد إن الحالتين متسقتين.

معايير القبول:
- سكربت مش قادر يعمل حسابات بلا حدّ.
- المستخدم اللي عدّى الحدّ بياخد رسالة واضحة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T42 · S05 ترويسات أمان الويب

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `public/_headers أو مستضيف بديل`, `SECURITY.md`
- يعتمد على: T35
- ينفع يتوازى مع: T43
- الهدف: الترويسات اللي CSP مش بتقدر تعملها
- **اختبار الخلاص:** الملف موجود وصالح للمستضيف، والخطوات مكتوبة. · SECURITY.md مبيقولش حاجة مستحيلة على الاستضافة الحالية. · npm run export:web يعدّي.
- **مستنية قرارك:** الاستضافة: تفضل GitHub Pages دلوقتي ولا ننتقل لمستضيف بيدعم الترويسات؟

معايير القبول:
- [ ] الملف موجود وصالح للمستضيف، والخطوات مكتوبة.
- [ ] SECURITY.md مبيقولش حاجة مستحيلة على الاستضافة الحالية.
- [ ] npm run export:web يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T42: CSP موجودة كوسم meta بس، وframe-ancestors وHSTS وnosniff مش ممكنة من الوسم، والنشر على GitHub Pages مش بيدعم ترويسات HTTP.

١. جهّز ملف الترويسات للمستضيف الجديد: public/_headers (Cloudflare Pages) أو netlify.toml، فيه: Strict-Transport-Security · X-Content-Type-Options: nosniff · Content-Security-Policy مع frame-ancestors 'none' · Referrer-Policy · Permissions-Policy.
٢. متغيّرش الاستضافة دلوقتي من غير قراري. المطلوب في المهمة دي الملف + خطوات النقل في docs/hosting.md (إيه اللي بيتغيّر، وإيه اللي بيتكسر في deploy-web.yml).
٣. حدّث SECURITY.md: الترويسات مش قابلة للتحقيق على GitHub Pages، والمسار المقترح.

معايير القبول:
- الملف موجود وصالح للمستضيف، والخطوات مكتوبة.
- SECURITY.md مبيقولش حاجة مستحيلة على الاستضافة الحالية.
- npm run export:web يعدّي.
```

</details>

## T43 · S06 إدارة الجلسات والأجهزة

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/screens/ProfileScreen.tsx`, `src/store/AuthProvider.tsx`
- يعتمد على: T39
- ينفع يتوازى مع: T42
- الهدف: المستخدم يقدر يطرد الدخيل
- **اختبار الخلاص:** الخروج من كل الأجهزة بيطرد الجلسات التانية فعلاً (اختبر بجهازين). · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] الخروج من كل الأجهزة بيطرد الجلسات التانية فعلاً (اختبر بجهازين).
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T43: مفيش إشارة لدخول جديد ولا طريقة لطرد الدخيل.

١. زرّ «اخرج من كل الأجهزة» في الملف الشخصي: supabase.auth.signOut({ scope: 'others' }).
٢. إشعار بريد عند جلسة جديدة (Auth Hook في Supabase) + خطوة إعدادها في docs/supabase-settings.md.
٣. MFA اختياري (TOTP) عبر supabase.auth.mfa لمسارات البريد، ومكتوب إنه اختياري. لو هيطول، اعمل 1 و2 وسجّل MFA كبند مؤجل في التقرير.
٤. خلي القفل الحيوي مقترَح بعد أول حركة بدل ما يفضل مطفي بصمت.

معايير القبول:
- الخروج من كل الأجهزة بيطرد الجلسات التانية فعلاً (اختبر بجهازين).
- npm run typecheck و npm test يعدّوا.
```

</details>

## T44 · S07 سجل تدقيق المناسبات

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `supabase/schema.sql`, `src/screens/EventLedgerScreen.tsx`
- يعتمد على: T24
- ينفع يتوازى مع: T45
- الهدف: فلوس مشتركة بأثر
- **اختبار الخلاص:** حذف مصروف بيظهر في السجل بمن عمله وإمتى. · عضو مش في المناسبة مش قادر يقرأ السجل (اختبر بـ RLS). · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] حذف مصروف بيظهر في السجل بمن عمله وإمتى.
- [ ] عضو مش في المناسبة مش قادر يقرأ السجل (اختبر بـ RLS).
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T44: حذف المصروف الجماعي نهائي بلا أثر، وتغيير الدور مش بيتسجّل. فلوس مشتركة بتختفي بلا مين عمل إيه.

١. supabase/schema.sql: archived_at و deleted_by على shared_expenses، وحذف لين بدل النهائي.
٢. جدول event_activity(id, event_id, user_id, action, entity, entity_id, at) بيكتب بـ trigger على المصروفات والأدوار والمشاركين، مع RLS (أعضاء المناسبة بس).
٣. شاشة «سجل المناسبة» في دفتر المناسبة بتقرأ الجدول.
٤. اكتب migration جديد بدل تعديل التاريخ القديم، وسجّل خطوات تشغيله في docs.

معايير القبول:
- حذف مصروف بيظهر في السجل بمن عمله وإمتى.
- عضو مش في المناسبة مش قادر يقرأ السجل (اختبر بـ RLS).
- npm run typecheck و npm test يعدّوا.
```

</details>

## T45 · S08 CI والاعتماديات

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `.github/workflows/deploy-web.yml`, `.github/dependabot.yml`, `SECURITY.md`
- يعتمد على: T05
- ينفع يتوازى مع: T37, T44
- الهدف: الاختبارات والفحص بيشتغلوا مع كل push
- **اختبار الخلاص:** push بيشغّل الاختبارات، وفشل الاختبار بيفشّل الـworkflow. · SECURITY.md فيه الأرقام الحقيقية. · تقرير فيه تنبيهات فضلت وليه.

معايير القبول:
- [ ] push بيشغّل الاختبارات، وفشل الاختبار بيفشّل الـworkflow.
- [ ] SECURITY.md فيه الأرقام الحقيقية.
- [ ] تقرير فيه تنبيهات فضلت وليه.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T45: npm test وفحص الأسرار مش بيشتغلوا مع كل push، ومفيش Dependabot، وnpm audit فيه 2 critical و10 high.

١. .github/workflows/deploy-web.yml: أضف خطوة npm test قبل التصدير.
٢. .github/dependabot.yml أسبوعي لـ npm و github-actions.
٣. خطوة npm audit --audit-level=high (continue-on-error للتنبيهات اللي مش بتوقف البناء)، وصلّح الـcritical اللي ينفع يتصلّح بأمر ترقية.
٤. حدّث جدول التنبيهات في SECURITY.md بالأرقام الحقيقية بدل 14 متوسط.

معايير القبول:
- push بيشغّل الاختبارات، وفشل الاختبار بيفشّل الـworkflow.
- SECURITY.md فيه الأرقام الحقيقية.
- تقرير فيه تنبيهات فضلت وليه.
```

</details>

## T46 · S10 تحديد المعدّل

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `supabase/schema.sql`, `supabase/functions/_shared/gemini.ts`
- يعتمد على: T41
- ينفع يتوازى مع: T47
- الهدف: الحدّ في قاعدة البيانات مش في الذاكرة
- **اختبار الخلاص:** تعدّي الحدّ بيرجّع 429 برسالة عربية مفهومة. · 20 محاولة انضمام فاشلة بتتقفل مؤقتاً. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] تعدّي الحدّ بيرجّع 429 برسالة عربية مفهومة.
- [ ] 20 محاولة انضمام فاشلة بتتقفل مؤقتاً.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T46: حدّ الـ12 طلب في الدقيقة في ذاكرة العزل، وjoin_event_by_code بلا حدّ محاولات.

١. جدول rate_limits في قاعدة البيانات، ودالة بتعدّ وترجّع مسموح/ممنوع، وتستعملها دوال الحافة بدل الذاكرة.
٢. عدّاد محاولات فاشلة لكل user_id في join_event_by_code مع تأخير متزايد.
٣. متغيّرش رسالة الخطأ الموحّدة للكود الغلط (عشان مايتعرفش الكود موجود ولا لأ).

معايير القبول:
- تعدّي الحدّ بيرجّع 429 برسالة عربية مفهومة.
- 20 محاولة انضمام فاشلة بتتقفل مؤقتاً.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T47 · S11 مراقبة الأخطاء

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/lib/logger.ts`, `App.tsx`, `package.json`, `src/lib/sentry.ts`, `package-lock.json`, `app.json`, `docs/ops.md`, `docs/supabase-settings.md`, `public/privacy.html`, `.env.example`, `public/index.html`, `.github/workflows/deploy-web.yml`
- يعتمد على: T37
- ينفع يتوازى مع: T46
- الهدف: نعرف قبل المستخدم
- **اختبار الخلاص:** خطأ مقصود في الإنتاج بيوصل لـSentry بلا بيانات شخصية. · الإعداد مكتوب في docs/supabase-settings.md أو docs/ops.md. · npm run typecheck يعدّي.

معايير القبول:
- [ ] خطأ مقصود في الإنتاج بيوصل لـSentry بلا بيانات شخصية.
- [ ] الإعداد مكتوب في docs/supabase-settings.md أو docs/ops.md.
- [ ] npm run typecheck يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T47: مفيش مراقبة أخطاء ولا تنبيه على موجة فشل أو استهلاك غير طبيعي.

١. Sentry (خطة مجانية) مع تعطيل PII: متبعتش بريد ولا هاتف ولا مبالغ، وفلتر قبل الإرسال.
٢. تنبيه على 429 من دوال الحافة وارتفاع استهلاك مفتاح Gemini.
٣. الأخطاء في التطوير ماتتبعتش.
الملفات المسموحة اتوسّعت لكل اللي الشغل محتاجه: ملف التهيئة src/lib/sentry.ts، package-lock.json (من تثبيت الحزمة)، app.json (plugin/إعداد Sentry لو لازم)، docs/ops.md (الإعداد والتنبيهات)، public/privacy.html (إضافة Sentry كمعالج للأخطاء بلا بيانات شخصية)، و.env.example (اسم EXPO_PUBLIC_SENTRY_DSN بلا قيمة). متلمسش .env ولا أي مفتاح. الـDSN بيجي من متغيّر بيئة EXPO_PUBLIC_SENTRY_DSN، ولو مش موجود Sentry بيتعطّل بصمت. اكتب في docs/ops.md اللي لازم صاحب التطبيق يعمله بإيده (إنشاء مشروع Sentry وإضافة الـDSN).
الملفات المسموحة اتوسّعت: public/index.html (إضافة نطاق Sentry في connect-src) و.github/workflows/deploy-web.yml (تمرير EXPO_PUBLIC_SENTRY_DSN من Secrets). المهمة blocked لحد ما صاحب التطبيق يدّي الـDSN.

معايير القبول:
- خطأ مقصود في الإنتاج بيوصل لـSentry بلا بيانات شخصية.
- الإعداد مكتوب في docs/supabase-settings.md أو docs/ops.md.
- npm run typecheck يعدّي.
```

</details>

## T48 · S12 فحص لوحة Supabase

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `docs/supabase-settings.md`
- يعتمد على: T39
- الهدف: الإعدادات اللي مش في الكود
- **اختبار الخلاص:** الملف موجود وكل بند فيه قيمة مطلوبة وإزاي تتحقق. · البنود اللي محتاجة قراري مكتوبة كسؤال.

معايير القبول:
- [ ] الملف موجود وكل بند فيه قيمة مطلوبة وإزاي تتحقق.
- [ ] البنود اللي محتاجة قراري مكتوبة كسؤال.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T48: إعدادات مش في الكود وبتغيّر الأمان الفعلي، ومفيش دليل على قيمتها.

اعمل docs/supabase-settings.md فيه جدول: البند · القيمة المطلوبة · إزاي تتحقق · الحالة (اتظبط / لسه). البنود:
1. أقل طول لكلمة المرور = 10 (مطابق للتطبيق).
2. Leaked password protection مفعّلة.
3. CAPTCHA: مفعّلة بس بعد تركيب الودجة (T41).
4. Redirect URLs محصورة: نطاقك + nuqoot://auth/callback + http://localhost:8081. أي wildcard ممنوع.
5. Anonymous sign-ins: القرار من T41.
6. تأكيد البريد مفعّل.
7. دلو receipts: الحدود في schema.sql مطبّقة فعلاً.
8. النسخ الاحتياطي اليومي متاح ولا لأ.

معايير القبول:
- الملف موجود وكل بند فيه قيمة مطلوبة وإزاي تتحقق.
- البنود اللي محتاجة قراري مكتوبة كسؤال.
```

</details>

## T49 · S13 تعداد البريد

- المرحلة: ٦ — الأمان
- الوكيل: `security-reviewer`
- الملفات: `src/lib/supabaseError.ts`
- يعتمد على: T39
- ينفع يتوازى مع: T48
- الهدف: رسالة واحدة لكل حالة
- **اختبار الخلاص:** تسجيل ببريد موجود وببريد جديد بيرجّع نفس النصّ. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] تسجيل ببريد موجود وببريد جديد بيرجّع نفس النصّ.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T49: رسالة «هذا البريد مسجَّل بالفعل» بتقول لأي حد مين عنده حساب.

١. في src/lib/supabaseError.ts: خلي ردّ التسجيل موحّد «بعتنالك رسالة تأكيد على بريدك» لكل الحالات.
٢. فعّل خيار إخفاء «المستخدم موجود» في Supabase لو متاح، وسجّله في docs/supabase-settings.md.
٣. اتأكد إن مسار «نسيت كلمة المرور» بيردّ بنفس الرسالة الموحّدة.

معايير القبول:
- تسجيل ببريد موجود وببريد جديد بيرجّع نفس النصّ.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T50 · M01 حذف الحساب

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `logic-implementer`
- الملفات: `supabase/functions/delete-account/`, `supabase/schema.sql`, `src/screens/ProfileScreen.tsx`
- يعتمد على: T40
- ينفع يتوازى مع: T51, T52
- الهدف: حساب يُنشأ لازم يُحذف من جوه التطبيق
- **اختبار الخلاص:** حذف حساب تجريبي: الصفوف راحت، والإيصالات اتمسحت من الدلو، والدخول بيه بيفشل. · حساب ضيف بيتحذف من نفس الشاشة. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] حذف حساب تجريبي: الصفوف راحت، والإيصالات اتمسحت من الدلو، والدخول بيه بيفشل.
- [ ] حساب ضيف بيتحذف من نفس الشاشة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T50: التطبيق بيعمل حسابات (بريد، جوجل، ضيف) ومفيش أي طريقة لحذفها. ده أكبر سبب رفض متوقع، وعند جوجل مطلوب مسارين: داخلي ورابط ويب.

١. دالة حافة جديدة supabase/functions/delete-account: requireUser ثم تأكيد بكلمة المرور أو رمز OTP ثم auth.admin.deleteUser بمفتاح الخدمة.
٢. الـtrigger الموجود users_transfer_events بينقل المناسبات لأعضاء تانيين، فتأكد إنه بيشتغل، وامسح إيصالات المستخدم من الدلو (on delete cascade مش بتمسح التخزين).
٣. شاشة تأكيد في الملف الشخصي ← الخصوصية ← «حذف حسابي»: المستخدم بيكتب كلمة «حذف» للتأكيد، والشاشة بتقول بالحرف إيه اللي هيتحذف وإيه اللي هيفضل عند أعضاء المناسبات التانية.
٤. الحساب الضيف بيتحذف بنفس المسار (تأكيد مختلف، بلا كلمة مرور، مع تحذير إن الدفتر مش هيتسترجع).
٥. بعد الحذف: خروج كامل ومسح كل التخزين المحلي.

معايير القبول:
- حذف حساب تجريبي: الصفوف راحت، والإيصالات اتمسحت من الدلو، والدخول بيه بيفشل.
- حساب ضيف بيتحذف من نفس الشاشة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T51 · M02 صفحة حذف على الويب

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `ui-implementer`
- الملفات: `public/delete-account.html`
- يعتمد على: T50
- ينفع يتوازى مع: T52
- الهدف: لينك حذف عام لمتجر جوجل
- **اختبار الخلاص:** الصفحة بتفتح على مسار نسبي بعد npm run export:web. · مفيش أي بيانات شخصية مطلوبة أكتر من بريد التواصل.

معايير القبول:
- [ ] الصفحة بتفتح على مسار نسبي بعد npm run export:web.
- [ ] مفيش أي بيانات شخصية مطلوبة أكتر من بريد التواصل.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T51: جوجل بيطلب رابط ويب لحذف البيانات، ومفيش واحد.

١. public/delete-account.html: صفحة عربية بسيطة تشرح إيه اللي بيتحذف، وإمتى، وإزاي تطلب الحذف (نموذج بريد أو خطوات داخل التطبيق)، وبتقول مدة التنفيذ.
٢. الصفحة بنفس شكل باقي صفحات الويب (نفس الألوان والخطوط)، ومربوطة من صفحة الخصوصية.
٣. لينك الصفحة يتكتب في docs/pre-upload-check.md عشان يتحط في Play Console.

معايير القبول:
- الصفحة بتفتح على مسار نسبي بعد npm run export:web.
- مفيش أي بيانات شخصية مطلوبة أكتر من بريد التواصل.
```

</details>

## T52 · M03 سياسة خصوصية منشورة

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `ui-implementer`
- الملفات: `public/privacy.html`, `app.json`, `src/screens/ProfileScreen.tsx`
- يعتمد على: T40
- ينفع يتوازى مع: T51
- الهدف: صفحة + لينك في التطبيق والمتجر
- **اختبار الخلاص:** الصفحة بتفتح بعد التصدير، واللينك شغال من داخل التطبيق. · النصّ بيغطّي البنود السبعة فوق. · npm run export:web يعدّي.

معايير القبول:
- [ ] الصفحة بتفتح بعد التصدير، واللينك شغال من داخل التطبيق.
- [ ] النصّ بيغطّي البنود السبعة فوق.
- [ ] npm run export:web يعدّي.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T52: مفيش سياسة خصوصية منشورة ولا لينك لها، وده أسرع رفض لأنه بيتفحص آلياً.

١. public/privacy.html من المسودة الموجودة في القسم ١٠.٨ من ملف المراجعة (الفراغات اللي بين أقواس تتعبّى: بريد التواصل، تاريخ السريان).
٢. السياسة لازم تذكر: البيانات المجمّعة (اسم، بريد، هاتف، جهات اتصال، صور إيصالات، معلومات مالية، معرّفات) · إن صور الإيصالات بتتبعت لـGoogle Gemini للقراءة الآلية · مدة الاحتفاظ · إزاي تسحب موافقتك · إزاي تحذف حسابك (لينك T51) · إن المناسبات خاصة بالمدعوين ومفيش بروفايلات عامة.
٣. في التطبيق: شاشة الخصوصية فيها لينك «سياسة الخصوصية» بيفتح الصفحة المنشورة مش نص محلي.
٤. app.json: privacyPolicyUrl أو ما يعادله لو مدعوم، واللينك في docs/pre-upload-check.md لحقل Play Console.

معايير القبول:
- الصفحة بتفتح بعد التصدير، واللينك شغال من داخل التطبيق.
- النصّ بيغطّي البنود السبعة فوق.
- npm run export:web يعدّي.
```

</details>

## T53 · M04 تصريح Gemini وموافقته

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `logic-implementer`
- الملفات: `src/components/AiConsentGate.tsx`, `src/screens/ScanReceiptScreen.tsx`, `src/components/Assistant/AssistantModal.tsx`, `src/lib/policy.ts`
- يعتمد على: T52
- ينفع يتوازى مع: T55
- الهدف: إفصاح وموافقة قبل أول إرسال
- **اختبار الخلاص:** أول فحص إيصال بيوقف على الموافقة، وبعدها مبيتكررش. · الرفض مش بيكسر أي شاشة. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] أول فحص إيصال بيوقف على الموافقة، وبعدها مبيتكررش.
- [ ] الرفض مش بيكسر أي شاشة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T53: صور الإيصالات ونصّ المستخدم بيتبعتوا لطرف تالت (Gemini) بلا تصريح ولا موافقة. آبل بتسمّي «third-party AI» بالاسم، وجودل بتطبّق نفس المبدأ.

١. src/components/AiConsentGate.tsx: نافذة موافقة مرة واحدة، بتقول بالحرف إن الصورة أو النصّ هيتبعت لخدمة ذكاء اصطناعي خارجية للتحليل، وإنك تقدر ترفض وتكمّل يدوياً.
٢. النافذة بتظهر قبل أول فحص إيصال (ScanReceiptScreen) وقبل أول أمر للمساعد، ومنفصلة عن موافقة الاستخدام العامة.
٣. الموافقة متخزّنة مع نسختها وتاريخها (نفس آلية policy_versions من T40).
٤. الرفض = التطبيق يفضل شغال، ومسار الإدخال اليدوي بيشتغل.

معايير القبول:
- أول فحص إيصال بيوقف على الموافقة، وبعدها مبيتكررش.
- الرفض مش بيكسر أي شاشة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T54 · M05 استبيان Data safety

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `store-readiness-checker`
- الملفات: `docs/play-data-safety.md`
- يعتمد على: T53
- ينفع يتوازى مع: T57
- الهدف: إقرار مطابق للواقع
- **اختبار الخلاص:** كل صفّ في الجدول له دليل من الكود أو من السياسة. · مفيش بند مكتوب «مش متأكد» بلا سبب.

معايير القبول:
- [ ] كل صفّ في الجدول له دليل من الكود أو من السياسة.
- [ ] مفيش بند مكتوب «مش متأكد» بلا سبب.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T54: إقرارات البيانات مطلوبة قبل النشر، ومش ممكن تتعبّى بصدق دلوقتي.

١. docs/play-data-safety.md: جدول لكل نوع بيانات (الاسم · البريد · الهاتف · جهات الاتصال · الصور · المعلومات المالية · معرّفات المستخدم · محتوى المستخدم) و: هل بيتجمع؟ هل بيتشارك؟ مع مين (Google Gemini كمعالج)؟ مشفّر أثناء النقل؟ الغرض؟ هل المستخدم يقدر يطلب الحذف؟
٢. نفس الجدول بصيغة تصلح لـApp Privacy في مرحلة أبل.
٣. أي بند لسه مش مطابق للكود يتكتب كفجوة مع رقم المهمة اللي بتقفلها.

معايير القبول:
- كل صفّ في الجدول له دليل من الكود أو من السياسة.
- مفيش بند مكتوب «مش متأكد» بلا سبب.
```

</details>

## T55 · M06 المناسبات المشتركة

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `logic-implementer`
- الملفات: `supabase/schema.sql`, `src/screens/EventLedgerScreen.tsx`, `src/screens/EventParticipantsScreen.tsx`
- يعتمد على: T44
- ينفع يتوازى مع: T53, T56
- الهدف: إبلاغ وحجب وشروط استخدام
- **اختبار الخلاص:** مستخدم تالت مش عضو مش قادر يقرأ المناسبة (اختبار RLS موثّق). · الإزالة والإبلاغ شغالين من الواجهة. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] مستخدم تالت مش عضو مش قادر يقرأ المناسبة (اختبار RLS موثّق).
- [ ] الإزالة والإبلاغ شغالين من الواجهة.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T55: المناسبة المشتركة محتوى مستخدمين: الأعضاء بيشوفوا أسماء بعض ومبالغهم، ومفيش إبلاغ ولا حجب ولا شروط. الفكرة نفسها مش هتتغيّر، ده تخفيف.

١. شروط استخدام قصيرة تُقبل مرة واحدة قبل أول مشاركة في مناسبة (نصّ في src/lib/policy.ts بنسخة جديدة): المناسبة خاصة بالمدعوين، واللي بيضيف فاتورة بيشاركها معاهم.
٢. زرّ «إزالة عضو» في شاشة المشاركين (owner بس)، بيشيل العضو من المناسبة ومن رؤية مصاريفها.
٣. لينك «أبلغ عن محتوى أو عضو» في دفتر المناسبة، بيفتح بريد الدعم بعنوان جاهز فيه معرّف المناسبة (بلا تفاصيل مالية).
٤. تأكد من RLS: عضو مش مدعو مش قادر يقرأ المناسبة ولا مصاريفها. اكتب الاختبار اللي بيثبت ده.
٥. «حجب عضو»: العضو المحجوب مايشوفش مناسباتك المشتركة الجديدة.

معايير القبول:
- مستخدم تالت مش عضو مش قادر يقرأ المناسبة (اختبار RLS موثّق).
- الإزالة والإبلاغ شغالين من الواجهة.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T56 · M07 إبلاغ عن ردّ المساعد

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `logic-implementer`
- الملفات: `src/components/Assistant/AssistantModal.tsx`, `src/components/Assistant/`, `src/screens/ScanReceiptScreen.tsx`, `src/lib/aiReports.ts`, `src/lib/repository.ts`, `supabase/schema.sql`, `tests/`
- يعتمد على: T53
- ينفع يتوازى مع: T55
- الهدف: زر إبلاغ عن محتوى AI
- **اختبار الخلاص:** زرّ الإبلاغ ظاهر بعد كل ردّ، والبلاغ بيتسجّل. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] زرّ الإبلاغ ظاهر بعد كل ردّ، والبلاغ بيتسجّل.
- [ ] npm run typecheck و npm test يعدّوا.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T56: جوجل بتطلب خاصية إبلاغ داخل التطبيق للمحتوى المولَّد بالذكاء الاصطناعي.

١. زرّ «أبلغ عن ردّ غير مناسب» في نافذة المساعد ونتيجة فحص الإيصال.
٢. الضغط بيسجّل بلاغ (جدول صغير: user_id, surface, text_hash, created_at، بلا تخزين نصّ كامل) وبيقول للمستخدم إن البلاغ اتسجّل.
٣. متضيفش شات ولا ردّ آلي، مجرد تسجيل.
الملفات المسموحة اتوسّعت لكل اللي الشغل محتاجه: واجهة المساعد وشاشة فحص الإيصال (زرّ الإبلاغ)، src/lib/aiReports.ts (دالة التسجيل)، src/lib/repository.ts لو لازم، supabase/schema.sql (جدول ai_reports بسياسة RLS تخلّي المستخدم يضيف بلاغه بس) وtests/ لاختبار الدالة. متعملش مجلد supabase/migrations ومتشغّلش أي أمر على قاعدة البيانات (لا push ولا db). كتابة الجدول في schema.sql بس، وصاحب التطبيق هو اللي يطبّقه. اكتب في تقريرك إن الجدول لسه ما اتطبّقش.

معايير القبول:
- زرّ الإبلاغ ظاهر بعد كل ردّ، والبلاغ بيتسجّل.
- npm run typecheck و npm test يعدّوا.
```

</details>

## T57 · M09 حساب المراجعة والملاحظات

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `store-readiness-checker`
- الملفات: `docs/review-notes.md`
- يعتمد على: T52
- ينفع يتوازى مع: T54
- الهدف: المراجع يلاقي تطبيق فيه بيانات
- **اختبار الخلاص:** الحساب بيدخل وبيشوف البيانات من جهاز جديد. · الملاحظات جاهزة للّزق في Play Console و App Store Connect. · مفيش كلمة مرور حقيقية في المستودع، الملف في docs ومتجاهَل أو مكتوب في مكان آمن.

معايير القبول:
- [ ] الحساب بيدخل وبيشوف البيانات من جهاز جديد.
- [ ] الملاحظات جاهزة للّزق في Play Console و App Store Connect.
- [ ] مفيش كلمة مرور حقيقية في المستودع، الملف في docs ومتجاهَل أو مكتوب في مكان آمن.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T57: المراجع لازم يلاقي تطبيق فيه بيانات، مش نسخة محلية فاضية.

١. أنشئ حساب مراجعة على مشروع Supabase الحقيقي، وفيه: 3 جهات، 5 حركات، مناسبة قادمة بمشاركين، إيصال واحد.
٢. docs/review-notes.md بالإنجليزي: بيانات الحساب (بريد وكلمة مرور)، وشرح إن التطبيق سجل نقوط شخصي بين أشخاص يعرفون بعضهم، وإن المبالغ مش مدفوعات ولا تحويلات، وإن المساعد والإيصالات محتاجين إنترنت، وإن المناسبات بدعوة فقط وبلا محتوى عام.
٣. اكتب ملاحظة إن واجهة التطبيق عربية، وإن الشاشات الرئيسية كذا وكذا.

معايير القبول:
- الحساب بيدخل وبيشوف البيانات من جهاز جديد.
- الملاحظات جاهزة للّزق في Play Console و App Store Connect.
- مفيش كلمة مرور حقيقية في المستودع، الملف في docs ومتجاهَل أو مكتوب في مكان آمن.
```

</details>

## T58 · M14 eas.json وبناء الإنتاج

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `store-readiness-checker`
- الملفات: `eas.json`, `app.json`, `android/gradle.properties`, `scripts/check-build-env.js`, `package.json`, `app.config.js`, `docs/ops.md`
- يعتمد على: T02, T17
- الهدف: بناء منضبط بمفاتيح صحيحة وtargetSdk 36
- **اختبار الخلاص:** npx eas build --platform android --profile production بيطلع AAB. · التطبيق المثبّت بيدخل على Supabase الحقيقي مش الوضع المحلي. · targetSdk = 36 موثّق في التقرير. · npm run typecheck و npm test يعدّوا.

معايير القبول:
- [ ] npx eas build --platform android --profile production بيطلع AAB.
- [ ] التطبيق المثبّت بيدخل على Supabase الحقيقي مش الوضع المحلي.
- [ ] targetSdk = 36 موثّق في التقرير.
- [ ] npm run typecheck و npm test يعدّوا.
- [ ] scripts/check-build-env.js بيفشل (exit 1) لما أي مفتاح Supabase ناقص، وبيعدّي لما الاتنين موجودين، وهو مربوط ببناء production.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T58: مفيش eas.json، ومفيش مسار بناء منضبط، والبناء ممكن يطلع بلا مفاتيح Supabase فيفضل محلي أمام المراجع.

١. eas init ثم eas.json بثلاث بيئات: development · preview · production.
٢. production بيحمل EXPO_PUBLIC_SUPABASE_URL و EXPO_PUBLIC_SUPABASE_ANON_KEY من أسرار EAS، مع تحقق في وقت البناء إنهم موجودين (سكربت بيفشل البناء لو ناقصين).
٣. تأكد targetSdkVersion = 36 في android/gradle.properties بعد prebuild (إلزامي للتطبيقات الجديدة من 31 أغسطس 2026).
٤. ابنِ AAB للـproduction، وسجّل رقم النسخة و versionCode.
٥. تأكد إن الأيقونة والسبلاش من T17 هم اللي في البناء.
ضيف فحص وقت البناء يفشّل بناء production: سكربت scripts/check-build-env.js بيقرا EXPO_PUBLIC_SUPABASE_URL و EXPO_PUBLIC_SUPABASE_ANON_KEY من البيئة، ويطلع بـexit code 1 ورسالة واضحة لو أي واحد ناقص أو فاضي. لازم يتشغّل فعلاً في أي بناء production، مش يدوي بس: اربطه في app.config.js (يرمي خطأ لما EAS_BUILD_PROFILE = production والمفاتيح ناقصة) وفي eas.json عبر hook (مثلاً eas-build-pre-install في package.json scripts). أثبت الفحص بتشغيله بدون المفاتيح والتأكد إنه بيفشل، وبالمفاتيح (قيم وهمية في سطر الأمر، مش من .env) والتأكد إنه بيعدّي. متلمسش .env ولا أي مفتاح. المشروع Expo مُدار: مفيش android/gradle.properties، فـtargetSdk بيتضبط ويتفحص عبر app.json (expo-build-properties) ومن expo config. eas login و eas init وبناء AAB فعلي بإيد صاحب التطبيق وبيتسجّلوا كفحوص يدوية.

معايير القبول:
- npx eas build --platform android --profile production بيطلع AAB.
- التطبيق المثبّت بيدخل على Supabase الحقيقي مش الوضع المحلي.
- targetSdk = 36 موثّق في التقرير.
- npm run typecheck و npm test يعدّوا.
- scripts/check-build-env.js بيفشل (exit 1) لما أي مفتاح Supabase ناقص، وبيعدّي لما الاتنين موجودين، وهو مربوط ببناء production.
```

</details>

## T59 · فحص ما قبل الرفع

- المرحلة: ٧ — جاهزية Google Play
- الوكيل: `store-readiness-checker`
- الملفات: `docs/pre-upload-check.md`
- يعتمد على: T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, T49, T50, T51, T52, T53, T54, T55, T56, T57, T58
- الهدف: نتأكد إن كل حاجة فوق واقفة
- **اختبار الخلاص:** التقرير بيغطّي كل بند بحالته. · كل الأوامر التلاتة ناجحة. · مفيش push ومفيش PR.

معايير القبول:
- [ ] التقرير بيغطّي كل بند بحالته.
- [ ] كل الأوامر التلاتة ناجحة.
- [ ] مفيش push ومفيش PR.

<details><summary>نصّ المهمة كامل</summary>

```
المهمة T59: مراجعة نهائية قبل الرفع.

١. npm run typecheck · npm test · npm run export:web. التلاتة لازم يعدّوا.
٢. امشِ على كل شاشة في البناء: الدخول · الرئيسية · الجهات · ملف الجهة · إضافة جهة · المناسبات · دفتر المناسبة · المشاركون · حركة جديدة · إدخال ذكي · إيصال · الأرشيف · الملف الشخصي · المساعد · الخصوصية · حذف الحساب.
٣. سكرين شوت لكل شاشة على 390×844، وعلى 320 عرض كمان.
٤. اتأكد من: مفيش ظلّ غير الـSheet وشريط التبويب · مفيش زاوية أكبر من 12 غير الأزرار الدائرية · grep -rn "mr-\|ml-" src يرجّع صفر · مفيش hex برّاه palette.ts وbrand.ts · كل مبلغ من <Amount> · كل أيقونة <Icon> بمقاس 16/20/24 · الكونسول نضيف · أهداف اللمس 44×44 · مفيش نصّ عربي مقصوص.
٥. اكتب docs/pre-upload-check.md: كل بند من قائمة «قبل الرفع» في ملف المراجعة (أ: قبل أي بناء · ب: داخل التطبيق · د: Play Console) وحالته ودليله.
٦. حدّث DESIGN.md بالكامل وشيل قسم «ما لم يُطبَّق بعد».

معايير القبول:
- التقرير بيغطّي كل بند بحالته.
- كل الأوامر التلاتة ناجحة.
- مفيش push ومفيش PR.
```

</details>

