import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  SHARED_EVENT_TERMS_STORAGE_KEY,
  SHARED_EVENT_TERMS_VERSION,
  SUPPORT_EMAIL,
  acceptSharedEventTerms,
  buildReportMailto,
  hasAcceptedSharedEventTerms,
  type PolicyStore,
} from '../src/lib/policy.ts';

/**
 * تأكيدات ثابتة على المخطط وعلى الملفات المتتبَّعة.
 *
 * لا تتصل بقاعدة بيانات: بيئة التكامل المستمر لا تملك مشروع Supabase،
 * وفحص RLS الحقيقي يحتاج جلستَي مستخدمين (النصّ الجاهز في SECURITY.md).
 * ما تضمنه هذه الاختبارات هو ألّا يُضاف جدولٌ بلا RLS ولا سياسةٌ بلا شرط
 * ملكية — وهو الخطأ الذي يقع فعلاً عند إضافة ميزة جديدة على عجل.
 */

const ROOT = path.join(import.meta.dirname, '..');
const SCHEMA = readFileSync(
  path.join(ROOT, 'supabase', 'schema.sql'),
  'utf8',
).replace(/\r\n/g, '\n');

/** كل جدول في مخطط public. */
function declaredTables(): string[] {
  const matches = SCHEMA.matchAll(
    /create table if not exists public\.([a-z_]+)/g,
  );
  return [...new Set([...matches].map((match) => match[1]))];
}

interface Policy {
  name: string;
  table: string;
  body: string;
}

/**
 * السياسات الفعّالة بعد تشغيل الملف كاملاً بالترتيب.
 *
 * الملف يعيد تعريف بعض السياسات للتشديد، ويحذف أخرى حين تحلّ محلّها سياسات
 * العضوية؛ فنتتبّع الإنشاء والحذف معاً بدل قراءة كل create policy وكأنها حيّة.
 */
function livePolicies(): Policy[] {
  const live = new Map<string, Policy>();
  const pattern =
    /create policy "([a-z_]+)" on public\.([a-z_]+)([\s\S]*?);\n|drop policy if exists "([a-z_]+)" on public\.[a-z_]+;/g;
  for (const match of SCHEMA.matchAll(pattern)) {
    if (match[1]) {
      live.set(match[1], { name: match[1], table: match[2], body: match[3] });
    } else {
      live.delete(match[4]);
    }
  }
  return [...live.values()];
}

/** آخر تعريف لكل سياسة فعّالة. */
function policyBodies(): Map<string, string> {
  return new Map(livePolicies().map((policy) => [policy.name, policy.body]));
}

/** سياسات العضوية: تقيس الانتماء لمناسبة لا ملكية الصف. */
function isMembershipPolicy(name: string): boolean {
  return (
    name.includes('_member_') ||
    name === 'event_members_owner_update' ||
    name === 'event_members_remove'
  );
}

/** جداول بلا أي وصول من العميل: RLS مفعّل وبلا سياسات، والدخول بالدوال فقط. */
const NO_CLIENT_ACCESS = [
  'event_invites',
  'receipt_upload_counters',
  'join_attempts',
  'rate_limits',
];

/** جداول يضيف إليها العميل صفّه ولا يقرؤه: سياسة insert واحدة بلا using. */
const INSERT_ONLY: Record<string, string> = {
  ai_reports: 'ai_reports_insert_own',
};

describe('أمن الصفوف في المخطط', () => {
  test('كل جدول يفعّل RLS', () => {
    for (const table of declaredTables()) {
      assert.ok(
        SCHEMA.includes(`alter table public.${table} enable row level security`),
        `الجدول ${table} بلا RLS`,
      );
    }
  });

  test('كل جدول له سياسة ملكية أو عضوية', () => {
    const live = livePolicies();
    for (const table of declaredTables()) {
      const own = live.filter((policy) => policy.table === table);
      if (NO_CLIENT_ACCESS.includes(table)) {
        assert.equal(
          own.length,
          0,
          `الجدول ${table} للدوال فقط ولا يجوز أن تكون له سياسات عميل`,
        );
        continue;
      }
      if (INSERT_ONLY[table]) {
        assert.deepEqual(
          own.map((policy) => policy.name),
          [INSERT_ONLY[table]],
          `الجدول ${table} للإضافة فقط`,
        );
        continue;
      }
      assert.ok(
        own.some(
          (policy) =>
            policy.name === `${table}_owner` || isMembershipPolicy(policy.name),
        ),
        `الجدول ${table} بلا سياسة ملكية ولا عضوية`,
      );
    }
  });

  /**
   * عمود المالك في كل جدول.
   *
   * `profiles` صفّ واحد لكل مستخدم ومفتاحه هو معرّفه في auth.users، فلا
   * عمود user_id فيه — الملكية تُقارن بالمفتاح الأساسي نفسه، وهو قيد
   * أقوى لا أضعف: يستحيل وجود صفّين لشخص واحد أصلاً.
   */
  const OWNER_COLUMN: Record<string, string> = { profiles_owner: 'id' };

  test('كل سياسة تقيّد القراءة والكتابة بالمالك أو بالعضوية', () => {
    for (const [name, body] of policyBodies()) {
      const flat = body.replace(/\s+/g, ' ');
      const command = /for (select|insert|update|delete|all)/.exec(body)?.[1];
      const writes = command === 'insert' || command === 'update' || command === 'all';

      if (isMembershipPolicy(name)) {
        assert.ok(
          flat.includes('is_event_member('),
          `سياسة العضوية ${name} لا تستدعي is_event_member`,
        );
        if (writes) {
          assert.ok(
            flat.includes('with check'),
            `السياسة ${name} بلا with check — يمكن الكتابة لمناسبة غيرك`,
          );
        }
        continue;
      }

      if (Object.values(INSERT_ONLY).includes(name)) {
        assert.equal(command, 'insert', `السياسة ${name} ليست للإضافة فقط`);
        assert.ok(
          flat.includes('with check (auth.uid() = user_id)'),
          `السياسة ${name} لا تتحقّق من المالك عند الكتابة`,
        );
        continue;
      }

      const column = OWNER_COLUMN[name] ?? 'user_id';
      assert.ok(
        body.includes(`using (auth.uid() = ${column})`),
        `السياسة ${name} لا تقيّد القراءة بالمالك`,
      );
      assert.ok(
        body.includes('with check'),
        `السياسة ${name} بلا with check — يمكن الكتابة لحساب غيرك`,
      );
      assert.ok(
        flat.includes(`with check ( auth.uid() = ${column}`) ||
          flat.includes(`with check (auth.uid() = ${column}`),
        `السياسة ${name} لا تتحقّق من المالك عند الكتابة`,
      );
    }
  });

  test('الجداول المرتبطة تتحقّق من ملكية ما تشير إليه', () => {
    // فحص المفتاح الأجنبي لا يمرّ عبر RLS، فبدون هذا يمكن ربط صفّك
    // بمناسبة أو مصروف يملكه غيرك.
    const bodies = policyBodies();
    for (const name of ['transactions_owner', 'events_owner']) {
      const body = bodies.get(name) ?? '';
      assert.notEqual(body, '', `السياسة ${name} غير موجودة`);
      assert.ok(
        body.includes('exists (') && body.includes('user_id = auth.uid()'),
        `السياسة ${name} لا تتحقّق من ملكية المراجع`,
      );
    }
    // في المناسبات المشتركة المرجع يُفحص بالانتماء إلى المناسبة نفسها.
    for (const name of [
      'event_participants_member_insert',
      'shared_expenses_member_insert',
      'expense_shares_member_insert',
    ]) {
      const body = (bodies.get(name) ?? '').replace(/\s+/g, ' ');
      assert.notEqual(body, '', `السياسة ${name} غير موجودة`);
      assert.ok(
        body.includes('is_event_member(') && body.includes('auth.uid() = user_id'),
        `السياسة ${name} لا تختم المنشئ ولا تتحقّق من العضوية`,
      );
    }
  });
});

describe('تخزين الإيصالات', () => {
  test('الدلو خاص لا عام', () => {
    assert.ok(
      /insert into storage\.buckets[\s\S]*?values \('receipts', 'receipts', false\)/.test(
        SCHEMA,
      ),
      'دلو الإيصالات ليس خاصاً',
    );
  });

  test('سياسات التخزين تحصر كل مستخدم في مجلده', () => {
    for (const action of ['read', 'insert', 'delete']) {
      const policy = new RegExp(
        `create policy "receipts_${action}_own"[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\] = auth\\.uid\\(\\)::text`,
      );
      assert.ok(policy.test(SCHEMA), `سياسة receipts_${action}_own غير محكمة`);
    }
  });

  test('الدلو محدود الحجم والأنواع', () => {
    assert.ok(SCHEMA.includes('file_size_limit'), 'لا سقف لحجم الرفع');
    assert.ok(SCHEMA.includes('allowed_mime_types'), 'لا قائمة أنواع مسموحة');
    assert.ok(
      !/allowed_mime_types[\s\S]{0,120}text\/html/.test(SCHEMA),
      'HTML مسموح في دلو الإيصالات',
    );
  });
});

describe('الأسرار في المستودع', () => {
  test('لا سرّ في الملفات المتتبَّعة', () => {
    // الفحص نفسه المستعمل في npm test؛ فشلُه هنا يعني تسريباً وشيكاً.
    execFileSync('node', [path.join(ROOT, 'scripts', 'check-secrets.js')], {
      cwd: ROOT,
      stdio: 'pipe',
    });
  });

  test('كل صور .env متجاهَلة عدا النموذج', () => {
    const ignore = readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    assert.ok(ignore.includes('.env*'), '.gitignore لا يغطي كل صور .env');
    assert.ok(ignore.includes('!.env.example'), 'النموذج مستثنى بالخطأ');
  });

  test('النموذج يوثّق كل متغيّرات العميل', () => {
    const example = readFileSync(path.join(ROOT, '.env.example'), 'utf8');
    for (const name of [
      'EXPO_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY',
      'EXPO_PUBLIC_SUPABASE_CAPTCHA_SITE_KEY',
      'GEMINI_API_KEY',
      'ALLOWED_ORIGINS',
    ]) {
      assert.ok(example.includes(name), `${name} غير موثّق في .env.example`);
    }
  });
});

describe('المناسبات المشتركة', () => {
  const FUNCTIONS = [
    'event_role',
    'is_event_member',
    'add_event_owner',
    'set_participant_shown_name',
    'transfer_events_before_user_delete',
    'create_event_invite',
    'join_event_by_code',
    'revoke_event_invites',
    'event_member_names',
  ];

  /** متن دالة: من create or replace function إلى $$; الختامية. */
  function functionBody(name: string): string {
    const start = SCHEMA.indexOf(`create or replace function public.${name}(`);
    assert.notEqual(start, -1, `الدالة ${name} غير معرَّفة`);
    const end = SCHEMA.indexOf('$$;', SCHEMA.indexOf('as $$', start));
    return SCHEMA.slice(start, end);
  }

  test('كل دالة security definer بمسار بحث مثبَّت', () => {
    for (const name of FUNCTIONS) {
      const body = functionBody(name);
      assert.ok(body.includes('security definer'), `${name} ليست security definer`);
      assert.ok(
        /set search_path = /.test(body),
        `${name} بلا search_path مثبَّت: تُختطف بكائن بالاسم نفسه`,
      );
    }
  });

  test('الدوال القابلة للاستدعاء مسحوبة من anon', () => {
    const callable = FUNCTIONS.filter(
      (name) =>
        !['add_event_owner', 'set_participant_shown_name'].includes(name),
    );
    for (const name of callable) {
      const pattern = new RegExp(
        `revoke all on function public\\.${name}\\([^)]*\\)\\s+from public, anon`,
      );
      assert.ok(pattern.test(SCHEMA), `${name} قابلة للاستدعاء من anon`);
    }
  });

  test('الجداول الجديدة تفعّل RLS', () => {
    for (const table of ['event_members', 'event_invites']) {
      assert.ok(
        SCHEMA.includes(`alter table public.${table} enable row level security`),
        `الجدول ${table} بلا RLS`,
      );
    }
  });

  test('لا إدراج مباشر في event_members: الانضمام بالكود وحده', () => {
    const inserts = livePolicies().filter(
      (policy) =>
        policy.table === 'event_members' && /for insert/.test(policy.body),
    );
    assert.deepEqual(inserts, [], 'سياسة insert تفتح الانضمام بلا دعوة');
  });

  test('مالك واحد لكل مناسبة بقيد فريد', () => {
    assert.ok(
      /create unique index if not exists event_members_one_owner_uniq[\s\S]*?where role = 'owner'/.test(
        SCHEMA,
      ),
      'لا قيد يمنع تعدد المالكين',
    );
  });

  test('الدعوة تُخزَّن مُبصَّمة لا خاماً', () => {
    assert.ok(SCHEMA.includes('code_hash text not null unique'), 'لا بصمة للكود');
    const body = functionBody('create_event_invite');
    assert.ok(
      body.includes("encode(digest(v_code, 'sha256'), 'hex')"),
      'الكود لا يُبصَّم قبل التخزين',
    );
  });

  test('جهات الاتصال والحركات الشخصية لا تُفتح للأعضاء', () => {
    for (const policy of livePolicies()) {
      if (policy.table === 'contacts' || policy.table === 'transactions') {
        assert.ok(
          !policy.body.includes('is_event_member('),
          `${policy.name} تكشف بيانات شخصية لأعضاء المناسبة`,
        );
      }
    }
  });

  test('الكتابة في الدفتر الجماعي تتطلب دور editor على الأقل', () => {
    for (const policy of livePolicies()) {
      if (!policy.name.includes('_member_')) continue;
      if (/for (insert|update|delete)/.test(policy.body)) {
        assert.ok(
          policy.body.includes("'editor'") || policy.body.includes("'owner'"),
          `${policy.name} تسمح لـ viewer بالكتابة`,
        );
      }
    }
  });

  test('حذف حساب المالك ينقل المناسبة إلى محرّر لا يحذفها', () => {
    assert.ok(
      /create trigger users_transfer_events\s+before delete on auth\.users/.test(
        SCHEMA,
      ),
      'لا trigger ينقل المناسبات قبل حذف الحساب',
    );
    const body = functionBody('transfer_events_before_user_delete');
    assert.ok(
      body.includes("(m.role = 'editor') desc"),
      'المحرّر لا يُفضَّل على غيره عند النقل',
    );
    assert.ok(
      body.includes('update public.events set user_id = v_target'),
      'ملكية المناسبة لا تنتقل',
    );
    // الحذف قبل الترقية، وإلا اصطدم القيد الفريد (مالكان معاً).
    assert.ok(
      body.indexOf('delete from public.event_members') <
        body.indexOf("set role = 'owner'"),
      'ترقية المالك الجديد قبل إزالة القديم تخرق قيد المالك الواحد',
    );
  });

  test('اسم المشارك يضبطه الخادم لا العميل', () => {
    assert.ok(
      /create trigger event_participants_shown_name\s+before insert or update/.test(
        SCHEMA,
      ),
      'اسم المشارك المعروض لا يضبطه trigger',
    );
  });

  /**
   * RLS (T55): مستخدم ثالث مسجَّل، ليس مالك المناسبة ولا عضواً فيها، يقرأ
   * صفر صفوف من المناسبة ومن دفترها.
   *
   * الاختبار ثابت كبقية الملف (لا قاعدة بيانات في التكامل المستمر). يثبت
   * أن كل سياسة قراءة حيّة على جداول المناسبة واحدةٌ من شروط معروفة،
   * كلّها خاطئة للغريب:
   *   - `auth.uid() = user_id`: الغريب ليس صاحب الصف.
   *   - `is_event_member(...)`: event_role يقرأ صفّه في event_members
   *     بـ auth.uid()، ولا صفّ له، فالدور null والنتيجة false.
   * أي سياسة قراءة جديدة أو معدَّلة على هذه الجداول تُسقط الاختبار حتى
   * تُراجَع وتُضاف هنا عن قصد.
   *
   * التحقّق الحيّ يدوياً (SQL Editor، ثلاثة حسابات A مالك، B عضو، C غريب):
   *   set local role authenticated;
   *   set local request.jwt.claims = '{"sub":"<uuid C>","role":"authenticated"}';
   *   select count(*) from public.events where id = '<event>';            -- 0
   *   select count(*) from public.event_members where event_id = '<event>'; -- 0
   *   select count(*) from public.event_participants where event_id = '<event>'; -- 0
   *   select count(*) from public.shared_expenses where event_id = '<event>'; -- 0
   *   select count(*) from public.expense_shares s join public.shared_expenses e
   *     on e.id = s.expense_id where e.event_id = '<event>';               -- 0
   *   select count(*) from public.event_activity where event_id = '<event>'; -- 0
   *   select count(*) from public.event_member_names('<event>');            -- 0
   */
  describe('مستخدم ثالث ليس عضواً لا يقرأ المناسبة ولا دفترها', () => {
    /** نصّ using (...) بعد موازنة الأقواس، بمسافات موحَّدة. */
    function usingClause(body: string): string {
      const start = body.indexOf('using (');
      if (start === -1) return '';
      let depth = 0;
      for (let i = start + 'using '.length; i < body.length; i += 1) {
        if (body[i] === '(') depth += 1;
        else if (body[i] === ')') {
          depth -= 1;
          if (depth === 0) {
            return body
              .slice(start + 'using ('.length, i)
              .replace(/\s+/g, ' ')
              .replace(/\( /g, '(')
              .replace(/ \)/g, ')')
              .trim();
          }
        }
      }
      return '';
    }

    const STRANGER_FALSE: Record<string, string[]> = {
      events: ['auth.uid() = user_id', 'public.is_event_member(id)'],
      event_members: ['public.is_event_member(event_id)'],
      event_participants: ['public.is_event_member(event_id)'],
      shared_expenses: ['archived_at is null and public.is_event_member(event_id)'],
      expense_shares: [
        'exists (select 1 from public.shared_expenses e where e.id = expense_id and public.is_event_member(e.event_id))',
      ],
      event_activity: ['public.is_event_member(event_id)'],
    };

    for (const [table, allowed] of Object.entries(STRANGER_FALSE)) {
      test(`${table}: كل سياسة قراءة تُغلق على الغريب`, () => {
        const readable = livePolicies().filter(
          (policy) =>
            policy.table === table && /for (select|all)\b/.test(policy.body),
        );
        assert.ok(readable.length > 0, `${table} بلا سياسة قراءة أصلاً`);
        for (const policy of readable) {
          assert.ok(
            !/\bto (anon|public)\b/.test(policy.body),
            `${policy.name} مفتوحة لغير المسجَّلين`,
          );
          const clause = usingClause(policy.body);
          assert.ok(
            allowed.includes(clause),
            `${policy.name} تقرأ بشرط غير مراجَع للغريب: ${clause}`,
          );
        }
      });
    }

    test('is_event_member خاطئة لمن لا صفّ له في event_members', () => {
      const role = functionBody('event_role').replace(/\s+/g, ' ');
      assert.ok(
        role.includes('where m.event_id = p_event and m.user_id = auth.uid()'),
        'event_role لا يقيّد الدور بالمستخدم الحالي',
      );
      const member = functionBody('is_event_member').replace(/\s+/g, ' ');
      assert.ok(member.includes('else 0'), 'الدور الفارغ لا يُحسب صفراً');
      assert.ok(member.includes('else 1'), 'أدنى دور مطلوب ليس viewer');
      assert.ok(
        /select coalesce\([\s\S]*,\s*false\s*\)/.test(member),
        'is_event_member لا تعيد false عند الشكّ',
      );
    });

    test('أسماء الأعضاء لا تُعاد لغير عضو', () => {
      assert.ok(
        functionBody('event_member_names').includes('and public.is_event_member(p_event)'),
        'event_member_names تكشف الأعضاء لغريب',
      );
    });
  });
});

describe('حجب الأعضاء (T55)', () => {
  test('الحجب خاص بصاحبه: سياسة ملكية واحدة ولا يحجب نفسه', () => {
    const own = livePolicies().filter((policy) => policy.table === 'user_blocks');
    assert.deepEqual(own.map((policy) => policy.name), ['user_blocks_owner']);
    const flat = own[0].body.replace(/\s+/g, ' ');
    assert.ok(flat.includes('blocked_user_id <> auth.uid()'), 'يمكن حجب النفس');
    assert.ok(
      SCHEMA.includes('check (user_id <> blocked_user_id)'),
      'لا قيد جدول يمنع حجب النفس',
    );
  });

  test('المحجوب لا ينضمّ إلى مناسبة جديدة لمن حجبه', () => {
    const start = SCHEMA.indexOf('create or replace function public.join_event_by_code(');
    const body = SCHEMA.slice(start, SCHEMA.indexOf('$$;', SCHEMA.indexOf('as $$', start)));
    const check = body.indexOf('from public.user_blocks b');
    assert.notEqual(check, -1, 'join_event_by_code لا تفحص الحجب');
    assert.ok(
      body.includes('b.blocked_user_id = auth.uid()') &&
        body.includes('join public.events e on e.user_id = b.user_id'),
      'الفحص لا يربط الحجب بصاحب المناسبة والمنضمّ',
    );
    assert.ok(
      check < body.indexOf('insert into public.event_members'),
      'الحجب يُفحص بعد إضافة العضو',
    );
  });
});

describe('شروط المناسبات المشتركة والإبلاغ (T55)', () => {
  function memoryStore() {
    const data = new Map<string, string>();
    const store: PolicyStore = {
      get: async (k) => data.get(k) ?? null,
      set: async (k, v) => void data.set(k, v),
    };
    return { store, data };
  }

  test('تُقبل مرة واحدة وتُسجَّل نسختها', async () => {
    const { store, data } = memoryStore();
    const recorded: string[] = [];
    assert.equal(await hasAcceptedSharedEventTerms(store), false);
    await acceptSharedEventTerms(store, new Date('2026-12-22T00:00:00Z'), async (v) => {
      recorded.push(v);
    });
    assert.equal(await hasAcceptedSharedEventTerms(store), true);
    assert.deepEqual(recorded, [SHARED_EVENT_TERMS_VERSION]);
    assert.ok(data.has(SHARED_EVENT_TERMS_STORAGE_KEY));
  });

  test('نسخة أقدم أو قيمة تالفة = لم يوافق', async () => {
    const { store, data } = memoryStore();
    data.set(SHARED_EVENT_TERMS_STORAGE_KEY, JSON.stringify({ accepted: true, version: 'old' }));
    assert.equal(await hasAcceptedSharedEventTerms(store), false);
    data.set(SHARED_EVENT_TERMS_STORAGE_KEY, '{bad');
    assert.equal(await hasAcceptedSharedEventTerms(store), false);
  });

  test('رابط البلاغ: بريد الدعم واسم المناسبة والعضو ومعرّفها، بلا مبالغ', () => {
    const url = buildReportMailto({
      eventId: '11111111-2222-3333-4444-555555555555',
      eventTitle: 'فرح أحمد',
      memberName: 'سارة',
    });
    assert.ok(url.startsWith(`mailto:${SUPPORT_EMAIL}?subject=`));
    const params = new URLSearchParams(url.slice(url.indexOf('?') + 1));
    assert.equal(params.get('subject'), 'بلاغ عن عضو «سارة» في مناسبة «فرح أحمد»');
    assert.ok(params.get('body')?.includes('11111111-2222-3333-4444-555555555555'));
    assert.ok(!/\d+(\.\d+)?\s*(EGP|ج)/.test(params.get('body') ?? ''));

    const eventOnly = new URLSearchParams(
      buildReportMailto({ eventId: 'x', eventTitle: 'رحلة' }).split('?')[1],
    );
    assert.equal(eventOnly.get('subject'), 'بلاغ عن محتوى في مناسبة «رحلة»');
  });

  test('بريد الدعم معرَّف في مكان واحد', () => {
    const needle = SUPPORT_EMAIL.toLowerCase();
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (readFileSync(full, 'utf8').toLowerCase().includes(needle)) {
          hits.push(path.relative(ROOT, full).replace(/\\/g, '/'));
        }
      }
    };
    walk(path.join(ROOT, 'src'));
    assert.deepEqual(hits, ['src/lib/policy.ts']);
  });
});
