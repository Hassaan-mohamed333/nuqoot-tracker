-- بيانات حساب المراجعة (Google Play / App Store) — T57
--
-- الاستخدام (التفاصيل في docs/ops.md ← «حساب المراجعة»):
--   1) سجّل حساب المراجعة من التطبيق نفسه (إنشاء حساب بالبريد).
--   2) غيّر '<REVIEW_EMAIL>' تحت لبريد الحساب. متكتبش كلمة المرور هنا ولا في أي ملف.
--   3) شغّل الملف كله من Supabase Dashboard ← SQL Editor.
--
-- بيضيف لصاحب البريد: 3 جهات، 5 حركات، مناسبة قادمة بثلاث مشاركين، ومصروف
-- جماعي واحد عليه مسار إيصال.
--
-- إعادة التشغيل آمنة: المعرّفات ثابتة ومشتقّة من معرّف المستخدم (md5)، وكل
-- إدراج `on conflict do nothing`. الاستثناء الوحيد تاريخ المناسبة: بيتحدّث
-- لـ«بعد 21 يوم من النهارده» عشان تفضل قادمة لو اتشغّل الملف تاني قبل مراجعة جديدة.
-- مفيش حذف لأي صف تاني في الحساب.
--
-- user_id بيتكتب صريح: في SQL Editor مفيش جلسة، فـ auth.uid() فاضي والقيمة
-- الافتراضية للعمود مش هتنفع.

do $$
declare
  v_email text := '<REVIEW_EMAIL>';
  v_uid uuid;

  c1 uuid; c2 uuid; c3 uuid;
  ev uuid;
  p_self uuid; p1 uuid; p2 uuid;
  x1 uuid;
  t1 uuid;
  v_receipt_path text;
begin
  if v_email like '<%' then
    raise exception 'غيّر <REVIEW_EMAIL> لبريد حساب المراجعة قبل التشغيل.';
  end if;

  select u.id into v_uid
  from auth.users u
  where lower(u.email) = lower(trim(v_email));

  if v_uid is null then
    raise exception 'مفيش حساب بالبريد %. سجّله من التطبيق الأول.', v_email;
  end if;

  -- معرّفات ثابتة لكل مستخدم: نفس المدخل = نفس الصف عند إعادة التشغيل.
  c1    := md5(v_uid::text || ':review:contact:1')::uuid;
  c2    := md5(v_uid::text || ':review:contact:2')::uuid;
  c3    := md5(v_uid::text || ':review:contact:3')::uuid;
  ev    := md5(v_uid::text || ':review:event:1')::uuid;
  p_self:= md5(v_uid::text || ':review:participant:self')::uuid;
  p1    := md5(v_uid::text || ':review:participant:1')::uuid;
  p2    := md5(v_uid::text || ':review:participant:2')::uuid;
  x1    := md5(v_uid::text || ':review:expense:1')::uuid;
  t1    := md5(v_uid::text || ':review:tx:1')::uuid;

  -- نفس شكل المسار اللي بيولّده uploadReceipt في src/lib/repository.ts:
  -- `${user.id}/<اسم>.<امتداد>` داخل الدلو receipts.
  v_receipt_path := v_uid::text || '/review-receipt.jpg';

  -- ---------------- جهات الاتصال (3) ----------------
  -- أسماء وهمية. مفيش أرقام هاتف عشان محدش يتصل برقم حقيقي بالغلط.
  insert into public.contacts (id, user_id, full_name, relation, notes)
  values
    (c1, v_uid, 'أحمد سمير', 'صديق', 'صاحب الفرح الجاي'),
    (c2, v_uid, 'منى عادل', 'قريبة', null),
    (c3, v_uid, 'خالد فتحي', 'زميل عمل', null)
  on conflict do nothing;

  -- ---------------- الحركات (5) ----------------
  -- IN = استلمت، OUT = دفعت (schema.sql: transactions.direction).
  insert into public.transactions
    (id, user_id, contact_id, direction, amount, currency, occurred_at, note)
  values
    (t1, v_uid, c3, 'OUT', 1000, 'EGP', now() - interval '200 days', 'نقوط فرح خالد'),
    (md5(v_uid::text || ':review:tx:2')::uuid, v_uid, c1, 'IN', 300, 'EGP',
      now() - interval '120 days', 'نقوط خطوبتي'),
    (md5(v_uid::text || ':review:tx:3')::uuid, v_uid, c2, 'OUT', 500, 'EGP',
      now() - interval '60 days', 'نقوط سبوع ابنها'),
    (md5(v_uid::text || ':review:tx:4')::uuid, v_uid, c3, 'IN', 1000, 'EGP',
      now() - interval '30 days', 'نقوط نجاح ابني'),
    (md5(v_uid::text || ':review:tx:5')::uuid, v_uid, c1, 'OUT', 250, 'EGP',
      now() - interval '10 days', 'هدية تخرّج')
  on conflict do nothing;

  -- ---------------- المناسبة القادمة ----------------
  -- trigger events_add_owner بيضيف صاحب الحساب owner في event_members.
  insert into public.events
    (id, user_id, title, event_type, host_contact_id, event_date, location, notes)
  values
    (ev, v_uid, 'فرح أحمد سمير', 'wedding', c1,
      now() + interval '21 days', 'القاهرة', 'بيانات تجريبية لحساب المراجعة')
  on conflict (id) do update
    set event_date = excluded.event_date,
        archived_at = null;

  -- ---------------- المشاركين (3) ----------------
  -- صف «أنا» (contact_id و display_name فاضيين) + جهتين من الدفتر.
  -- trigger set_participant_shown_name بيملا shown_name و member_user_id.
  insert into public.event_participants (id, user_id, event_id, contact_id)
  values
    (p_self, v_uid, ev, null),
    (p1, v_uid, ev, c1),
    (p2, v_uid, ev, c2)
  on conflict do nothing;

  -- ---------------- المصروف الجماعي + الإيصال ----------------
  -- shared_expenses.receipt_url معرّف في schema.sql (alter ... receipt_url).
  insert into public.shared_expenses
    (id, user_id, event_id, payer_participant_id, description, amount, currency,
     occurred_at, receipt_url)
  values
    (x1, v_uid, ev, p_self, 'عربون قاعة الفرح', 1500, 'EGP',
      now() - interval '2 days', v_receipt_path)
  on conflict do nothing;

  insert into public.expense_shares (id, user_id, expense_id, participant_id, share_amount)
  values
    (md5(v_uid::text || ':review:share:self')::uuid, v_uid, x1, p_self, 500),
    (md5(v_uid::text || ':review:share:1')::uuid, v_uid, x1, p1, 500),
    (md5(v_uid::text || ':review:share:2')::uuid, v_uid, x1, p2, 500)
  on conflict do nothing;

  -- التطبيق بيكتب receipt_url على الحركة كمان (AddTransactionScreen.tsx)، لكن
  -- العمود ده مش معرّف في schema.sql. بنكتبه بس لو موجود فعلاً في القاعدة،
  -- عشان الملف ميفشلش على مشروع ماعندوش العمود.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'transactions'
      and column_name = 'receipt_url'
  ) then
    execute 'update public.transactions set receipt_url = $1 where id = $2 and receipt_url is null'
      using v_receipt_path, t1;
  end if;

  raise notice 'تم: حساب المراجعة % (%). مسار الإيصال: receipts/%', v_email, v_uid, v_receipt_path;
end $$;
