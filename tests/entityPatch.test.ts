import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';

import { ValidationError } from '../src/lib/validation.ts';
import {
  eventLinkBlockReason,
  validateContactPatch,
  validateTransactionPatch,
} from '../src/lib/validateEntities.ts';

const ROOT = path.join(import.meta.dirname, '..');

/** بدائل في الذاكرة لما لا يعمل تحت node، ليُختبر المستودع نفسه محلياً. */
const STUBS: Record<string, string> = {
  'expo-crypto': 'export const randomUUID = () => "id";',
  '@/lib/files':
    'export const extensionForMime = () => ""; export const readLocalFile = async () => null;',
  '@/lib/storage': `
    export const store = new Map();
    export const STORAGE_KEYS = new Proxy({}, { get: (_, key) => key });
    export const readJson = async (key, fallback) => store.get(key) ?? fallback;
    export const writeJson = async (key, value) => { store.set(key, value); };
    export const dropStaleServerCache = async () => {};
    export const markServerSync = async () => {};
  `,
  '@/lib/supabase': `
    export const TABLES = {};
    export const usesServerData = () => false;
    export const isSupabaseReady = () => false;
    export const isSupabaseKeyError = () => false;
    export const markSupabaseKeyRejected = () => {};
    export const requireSupabase = () => { throw new Error('لا خادم'); };
  `,
  '@/lib/supabaseError':
    'export const logStepFailure = () => {}; export const logSupabaseFailure = () => {};',
  '@/lib/aiReports': 'export const recordAiReport = async () => {};',
  '@react-navigation/native': 'export const useFocusEffect = () => {};',
};

const urls = Object.fromEntries(
  Object.entries(STUBS).map(([name, code]) => [
    name,
    `data:text/javascript,${encodeURIComponent(code)}`,
  ]),
);

register(
  `data:text/javascript,${encodeURIComponent(`
    const urls = ${JSON.stringify(urls)};
    export const resolve = (specifier, context, next) =>
      urls[specifier]
        ? { url: urls[specifier], shortCircuit: true }
        : next(specifier, context);
  `)}`,
);

const { createContact, createTransaction, fetchContactLedger, updateTransaction } =
  await import('../src/lib/repository.ts');
const ledgerFns = await import('../src/hooks/useContactLedger.ts');
const { applyToLedger } = ledgerFns;
const { attachSummaries, summarize } = await import('../src/utils/ledger.ts');
const { store } = (await import(urls['@/lib/storage'])) as {
  store: Map<string, any>;
};

/**
 * التعديل الجزئي يختلف عن الإنشاء في قاعدة واحدة تُنسى بسهولة: الحقل
 * الغائب هنا يعني «لا تمسّه» لا «ناقص». هذه الاختبارات تثبّت الفرق، لأن
 * خلطه يعني إمّا رفض كل تعديل جزئي، أو مسح حقول لم يطلب أحد مسحها.
 */

describe('تعديل الحركة جزئياً', () => {
  test('الحقل الغائب لا يظهر في الحمولة', () => {
    const clean = validateTransactionPatch({ amount: 250 });
    assert.deepEqual(Object.keys(clean), ['amount']);
    assert.equal(clean.amount, 250);
  });

  test('يرفض الحمولة الفارغة بدل إرسال update بلا حقول', () => {
    // update بلا حقول يمسّ الصف بلا سبب ويعيده كأن شيئاً تغيّر.
    assert.throws(() => validateTransactionPatch({}), ValidationError);
  });

  test('يرفض المبالغ التي تقبلها Number ضمناً', () => {
    for (const amount of ['0x10', '1e5', -5, 0, 'خمسمئة']) {
      assert.throws(
        () => validateTransactionPatch({ amount: amount as number }),
        ValidationError,
        `يجب رفض ${JSON.stringify(amount)}`,
      );
    }
  });

  test('يرفض اتجاهاً خارج IN/OUT', () => {
    assert.throws(
      () => validateTransactionPatch({ direction: 'TRANSFER' as 'IN' }),
      ValidationError,
    );
  });

  test('يرفض تاريخاً غير صالح ويقبل ISO سليماً', () => {
    assert.throws(
      () => validateTransactionPatch({ occurred_at: 'غداً' }),
      ValidationError,
    );
    const iso = new Date('2024-05-01T10:00:00.000Z').toISOString();
    assert.equal(validateTransactionPatch({ occurred_at: iso }).occurred_at, iso);
  });

  test('null في event_id فكّ ارتباط لا خطأ', () => {
    const clean = validateTransactionPatch({ event_id: null });
    assert.equal(clean.event_id, null);
    assert.ok('event_id' in clean);
  });

  test('الملاحظة تُعقَّم قبل الحفظ', () => {
    // U+202E يقلب عرض ما بعده: ملاحظة تحمله تُقرأ غير ما هي مخزَّنة.
    const clean = validateTransactionPatch({ note: '  ‮دفعت   نقداً  ' });
    assert.equal(clean.note, 'دفعت نقداً');
  });
});

describe('تصحيح الجهة والمناسبة', () => {
  test('contact_id يمرّ، وفراغه أو null مرفوض', () => {
    assert.deepEqual(validateTransactionPatch({ contact_id: 'c2' }), {
      contact_id: 'c2',
    });
    for (const contact_id of ['', null]) {
      assert.throws(
        () => validateTransactionPatch({ contact_id: contact_id as string }),
        ValidationError,
      );
    }
  });

  test('تغيير الجهة ينقل المبلغ من رصيد لرصيد', async () => {
    store.clear();
    const wrong = await createContact({ full_name: 'سامي' });
    const right = await createContact({ full_name: 'منى' });
    const row = await createTransaction({
      contact_id: wrong.id,
      event_id: null,
      direction: 'OUT',
      amount: 500,
    });

    await updateTransaction(row.id, { contact_id: right.id, event_id: 'e1' });

    const saved = store.get('transactions')[0];
    assert.equal(saved.event_id, 'e1');
    const nets = Object.fromEntries(
      attachSummaries([wrong, right], store.get('transactions')).map((c) => [
        c.id,
        c.summary.net,
      ]),
    );
    assert.equal(nets[wrong.id], 0);
    assert.equal(nets[right.id], 500);
  });

  test('رصيد ملف الشخص ينقص بعد نقل الحركة عنه', async () => {
    store.clear();
    const wrong = await createContact({ full_name: 'سامي' });
    const right = await createContact({ full_name: 'منى' });
    const base = { event_id: null, direction: 'OUT' as const };
    await createTransaction({ ...base, contact_id: wrong.id, amount: 100 });
    const row = await createTransaction({
      ...base,
      contact_id: wrong.id,
      amount: 500,
    });
    const profile = await fetchContactLedger(wrong.id);
    assert.equal(summarize(profile.transactions).net, 600);

    // تعديل بلا نقل يبقى في الدفتر بقيمته الجديدة.
    const edited = await updateTransaction(row.id, { amount: 300 });
    const afterEdit = applyToLedger(profile, wrong.id, edited);
    assert.equal(summarize(afterEdit.transactions).net, 400);

    const moved = await updateTransaction(row.id, { contact_id: right.id });
    const afterMove = applyToLedger(afterEdit, wrong.id, moved);
    assert.equal(summarize(afterMove.transactions).net, 100);
    // ما في الشاشة يطابق ما يُجلب من جديد، للجهتين.
    assert.deepEqual(
      afterMove.transactions,
      (await fetchContactLedger(wrong.id)).transactions,
    );
    assert.equal(
      summarize((await fetchContactLedger(right.id)).transactions).net,
      300,
    );
  });

  test('سبب منع الربط بالمناسبة واضح، والمسموحة بلا سبب', () => {
    const none = new Set<string>();
    const mine = { user_id: 'u1', host_contact_id: null };
    assert.equal(eventLinkBlockReason(mine, 'u1', none), null);
    assert.equal(
      eventLinkBlockReason({ user_id: null, host_contact_id: null }, 'u1', none),
      null,
    );
    assert.match(
      eventLinkBlockReason({ ...mine, user_id: 'u2' }, 'u1', none) ?? '',
      /مشتركة/,
    );
    assert.match(
      eventLinkBlockReason({ ...mine, host_contact_id: 'c1' }, 'u1', new Set(['c1'])) ?? '',
      /مؤرشف/,
    );
  });
});

describe('تعديل جهة الاتصال جزئياً', () => {
  test('تعديل الاسم وحده لا يمسّ بقية الحقول', () => {
    const clean = validateContactPatch({ full_name: '  سامي   عبدالله ' });
    assert.deepEqual(Object.keys(clean), ['full_name']);
    assert.equal(clean.full_name, 'سامي عبدالله');
  });

  test('يرفض اسماً أقصر من حرفين', () => {
    assert.throws(
      () => validateContactPatch({ full_name: 'ا' }),
      ValidationError,
    );
    assert.throws(() => validateContactPatch({ full_name: '' }), ValidationError);
  });

  test('null يمسح الحقل الاختياري عن قصد', () => {
    const clean = validateContactPatch({ phone: null, relation: null });
    assert.equal(clean.phone, null);
    assert.equal(clean.relation, null);
  });

  test('يرفض الحمولة الفارغة', () => {
    assert.throws(() => validateContactPatch({}), ValidationError);
  });
});

describe('حذف جهة الاتصال يطابق المفاتيح الأجنبية', () => {
  const SCHEMA = readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8');
  const REPO = readFileSync(path.join(ROOT, 'src', 'lib', 'repository.ts'), 'utf8');

  /** ما يتفرّع من deleteContact وحدها، بلا بقيّة الملف. */
  const CASCADE = REPO.slice(REPO.indexOf('export async function deleteContact'));

  test('كل جدول يشير إلى contacts يُعالَج في النسخة المحلية', () => {
    // التخزين المحلي لا يعرف مفاتيح أجنبية: ما لا يُحذف هنا يدوياً يبقى
    // صفاً يتيماً يُحسب في الإجماليات بلا صاحب.
    const referencing = [
      ...SCHEMA.matchAll(
        /^\s+([a-z_]*contact_id) uuid[^\n]*references public\.contacts \(id\) on delete (cascade|set null)/gm,
      ),
    ];
    assert.ok(referencing.length >= 5, 'لم تُقرأ مفاتيح contacts من المخطط');

    for (const key of new Set(referencing.map((match) => match[1]))) {
      assert.ok(
        CASCADE.includes(key),
        `العمود ${key} يشير إلى contacts ولا يعالجه deleteContact محلياً`,
      );
    }
  });

  test('يعالج الجداول الستّة كلها', () => {
    for (const key of [
      'STORAGE_KEYS.contacts',
      'STORAGE_KEYS.transactions',
      'STORAGE_KEYS.events',
      'STORAGE_KEYS.participants',
      'STORAGE_KEYS.sharedExpenses',
      'STORAGE_KEYS.expenseShares',
    ]) {
      assert.ok(CASCADE.includes(key), `${key} غير مشمول في الحذف المحلي`);
    }
  });
});

describe('دفتر الشخص: دوال التطبيق النقية', () => {
  const { dropFromLedger, applyContactToLedger, applyToLedger } = ledgerFns;
  const tx = (id: string, contact_id: string, amount: number) =>
    ({ id, contact_id, amount, direction: 'OUT' }) as never;
  const ledger = {
    contact: { id: 'c1', full_name: 'سامي' },
    transactions: [tx('t1', 'c1', 100), tx('t2', 'c1', 500)],
    events: [],
    offline: false,
  } as never as Parameters<typeof dropFromLedger>[0];

  test('الحذف يُسقط الحركة فقط ويترك صاحب الدفتر', () => {
    const next = dropFromLedger(ledger, 't1');
    assert.deepEqual(next.transactions.map((r) => r.id), ['t2']);
    assert.equal(next.contact, ledger.contact);
  });

  test('تعديل بيانات الصاحب لا يغيّر الحركات', () => {
    const next = applyContactToLedger(ledger, { id: 'c1', full_name: 'سامي علي' } as never);
    assert.equal(next.contact?.full_name, 'سامي علي');
    assert.equal(next.transactions, ledger.transactions);
  });

  test('استبدال الحركة لا يمسّ الصاحب، والنقل لغيره يُسقطها', () => {
    const edited = applyToLedger(ledger, 'c1', tx('t2', 'c1', 300));
    assert.equal(edited.contact, ledger.contact);
    assert.equal(edited.transactions.find((r) => r.id === 't2')?.amount, 300);
    const moved = applyToLedger(ledger, 'c1', tx('t2', 'c2', 500));
    assert.deepEqual(moved.transactions.map((r) => r.id), ['t1']);
  });
});

describe('roundMoney', () => {
  test('يقرّب لخانتين ويبتلع فتات الفاصلة العائمة', async () => {
    const { roundMoney } = await import('../src/utils/ledger.ts');
    assert.equal(roundMoney(0.1 + 0.2), 0.3);
    assert.equal(roundMoney(100), 100);
    assert.equal(roundMoney(12.3456), 12.35);
  });
});
