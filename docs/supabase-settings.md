# إعدادات Supabase خارج الكود

إعدادات في لوحة Supabase بتغيّر الأمان الفعلي، ومفيش في المستودع ما يثبت قيمتها. الجدول ده هو المرجع: القيمة المطلوبة، وإزاي تتأكد منها، وحالتها.

> **الحالة** بتتحدّث بعد قراءة القيمة من اللوحة نفسها. آخر مراجعة: **2026-12-25** على مشروع `bwvfovbxjmyjmlhwmbfg` (باقة Free)، والقيم المذكورة «تم» اتقرت من الصفحة بعد الحفظ وإعادة التحميل.

| # | البند | القيمة المطلوبة | إزاي تتحقق | الحالة |
|---|-------|------------------|-------------|--------|
| 1 | أقل طول لكلمة المرور | `10` (مطابق لـ `LIMITS.passwordMin` في `src/lib/validation.ts`) | Authentication ← Providers ← Email ← Minimum password length. اختبار عملي: `POST /auth/v1/signup` بكلمة من 9 محارف لازم يرجّع `weak_password`. | **تم** (2026-12-25): القيمة `10` اتقرت من اللوحة |
| 2 | Leaked password protection | مفعّلة | Authentication ← Attack Protection ← Leaked password protection. اختبار عملي: تسجيل بكلمة `password123` من خارج التطبيق لازم يترفض. | **مقفول بالباقة**: الخيار «Prevent use of leaked passwords» ظاهر `DISABLED` وعليه «Only available on Pro plan and above». يحتاج ترقية (مدفوعة). **مؤجَّل لحد ما المشروع ينتقل لباقة Pro** (قرار 2026-12-25). |
| 3 | CAPTCHA | مفعّلة **بعد** تركيب الودجة (T41) وضبط `EXPO_PUBLIC_SUPABASE_CAPTCHA_SITE_KEY`، مش قبلها | Authentication ← Attack Protection ← Enable Captcha protection. اختبار عملي: تسجيل بدون `captchaToken` لازم يرجّع `captcha_failed`. | **تم (مقفول)** (2026-12-25): «Enable Captcha protection» = DISABLED. يفضل كده لحد تركيب الودجة |
| 4 | Redirect URLs | قائمة بيضاء فقط: نطاق التطبيق الحقيقي + `nuqoot://auth/callback` + `http://localhost:8081`. **أي wildcard (`*`) ممنوع.** Site URL = النطاق الحقيقي | Authentication ← URL Configuration. راجع القائمة سطراً سطراً وتأكد مفيش `*` ولا نطاق مش بتاعك. (الـ scheme في `app.json` = `nuqoot`.) | **تم** (2026-12-25): Site URL = `https://hassaan-mohamed333.github.io/nuqoot-tracker/`. القائمة 4 عناوين، من غير `*`: `nuqoot://auth/callback`، `nuqoot://auth/reset` (اتضاف النهارده لاسترجاع كلمة المرور على الهاتف)، `http://localhost:8081`، و`https://hassaan-mohamed333.github.io/nuqoot-tracker/`. عنوان Expo Go المحلي (`exp://192.168.1.6:8082/...`) اتشال (2026-12-25) |
| 5 | Anonymous sign-ins | **القرار معلّق (T41)**، شوف الأسئلة تحت | Authentication ← Sign In / Providers ← Allow anonymous sign-ins. اختبار: `signInAnonymously` يرجّع `anonymous_provider_disabled` لو مقفول. | **تم**: الضيف مقفول (2026-12-25): «Allow anonymous sign-ins» = off. السؤال س١ اتحسم بخيار أ |
| 6 | تأكيد البريد | مفعّل (Confirm email) | Authentication ← Providers ← Email ← Confirm email. اختبار: حساب جديد ما يقدرش يسجّل دخول قبل ضغط رابط التأكيد. | **تم** (2026-12-25): «Confirm email» = on. ملاحظة: «Secure email change» كمان on، فتغيير البريد بيطلب تأكيد من العنوانين القديم والجديد |
| 7 | حدود دلو `receipts` | `file_size_limit` = 6 ميجا (`6 * 1024 * 1024`)، و`allowed_mime_types` = `image/jpeg, image/png, image/webp, image/heic`، والدلو خاص (`public = false`). مصدرها `supabase/schema.sql` | SQL Editor: `select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'receipts';` لازم يطابق القيم. لو لا، شغّل `supabase/schema.sql` (قابل لإعادة التشغيل) وأعد الفحص. | **تم** (2026-12-25): الحد `6291456` والأنواع الأربعة مطابقة. الدلو كان `public = true` (الـ schema بتستعمل `on conflict do nothing` فمحدّش صحّحه). اتغيّر بـ `update storage.buckets set public = false where id = 'receipts'` والفحص بعدها رجّع `false`. التطبيق بيقرا الإيصالات بروابط موقّعة (`getReceiptUrl`) فمفيش كسر |
| 8 | النسخ الاحتياطي اليومي | متاح ومفعّل، أو قرار مكتوب بغيابه | Project Settings ← Database ← Backups. الباقات المجانية ما فيهاش نسخ يومية قابلة للاستعادة، والـ PITR إضافة مدفوعة. سجّل الباقة الحالية وتاريخ آخر نسخة. | **مؤجَّل (Pro)**: الباقة Free و«Free Plan does not include project backups» (2026-12-25). Pro فيها 7 أيام نسخ يومية (مدفوعة). **مؤجَّل لحد ما المشروع ينتقل لباقة Pro** (قرار 2026-12-25). لحد وقتها: تصدير يدوي دوري للبيانات |

## بنود تانية اتراجعت في 2026-12-25

| البند | الحالة |
|-------|--------|
| دالة `delete-account` | **منشورة**: ظاهرة في Edge Functions (آخر تحديث قبل 3 أيام) وملفّها `supabase/functions/delete-account/index.ts` ما اتغيّرش من وقتها. اختبار فعلي بحساب تجريبي لسه ما حصلش |
| Custom SMTP | **مفتوح**: Authentication ← Emails ← SMTP Settings، «Enable custom SMTP» مش مفعّل. محتاج حساب Resend أو Brevo وعنوان مرسِل تتحكّم فيه. لحد ده بريد Supabase المدمج هو اللي بيبعت، وحدّه قليل جداً |
| «Require current password when updating» | off في اللوحة. التطبيق بيطلب كلمة المرور الحالية من عنده في شاشة الحساب، فسيبناها |

## أسئلة محتاجة قرارك

**س١ (بند 5): الدخول كضيف يتقفل ولا يفضل مع CAPTCHA؟** (سؤال T41 لسه من غير رد في `.claude/plan/questions.md`)
- الخيار أ: يتقفل. أأمن، ومفيش سكربتات ضيف بتملّى المشروع حسابات. التطبيق أصلاً بيعرض «الدخول كضيف غير مفعّل» عند `anonymous_provider_disabled`، فمفيش كسر، بس الضيف يختفي كميزة.
- الخيار ب: يفضل مع CAPTCHA. ميزة الضيف شغّالة، لكن لازم الودجة تتركّب قبل التفعيل (بند 3)، وإلا `signInAnonymously` يفشل بـ `captcha_failed`.
- الخيار ج: يفضل من غير CAPTCHA. **مش مُوصى بيه**: أي سكربت يقدر ينشئ حسابات بلا حد.
- ليه محتاج قرارك: القرار بيمس تجربة المستخدم والتكلفة، ومش قرار أمني بحت.

**س٢ (بند 3): تركيب ودجة CAPTCHA** محتاج `react-native-webview` (اعتمادية جديدة). تركّبها وتفعّل CAPTCHA، ولا تأجّل التفعيل؟ لحد القرار البند يفضل «لسه» والتفعيل في اللوحة ممنوع (التسجيل هيتكسر من غير ودجة).

**س٣ (بند 8): الباقة الحالية فيها نسخ احتياطي يومي؟** لو لا، نرقّي الباقة، ولا نقبل الخطر ونعمل تصدير يدوي دوري؟ التطبيق بيحمل بيانات مالية، فغياب النسخ خطر على الاستعادة بعد حذف أو عطل.

## ملاحظات

- لا يوجد وصول للوحة من الكود، فالوثيقة دي ما بتدّعيش إن أي بند اتظبط فعلاً.
- أي قيمة بتتغيّر في اللوحة لازم تتحدّث هنا في نفس اليوم.
- بنود إضافية خارج النطاق (`ALLOWED_ORIGINS` لدوال الحافة، ترويسات استضافة الويب) موجودة في `SECURITY.md` قسم ٥.
