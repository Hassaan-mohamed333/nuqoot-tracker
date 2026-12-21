import assert from 'node:assert/strict';
import { register } from 'node:module';
import { beforeEach, describe, test } from 'node:test';

/**
 * تكرار الجهات ودمجها على المستودع نفسه (الوضع المحلي).
 *
 * التخزين والخادم ووحدات Expo بدائل في الذاكرة: المطلوب سلوك المستودع، وهي
 * لا تعمل تحت node.
 */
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

const { createContact, mergeContacts, setContactArchived, createTransaction } =
  await import('../src/lib/repository.ts');
const { summarize } = await import('../src/utils/ledger.ts');
const { store } = (await import(urls['@/lib/storage'])) as {
  store: Map<string, any>;
};

const isDuplicate = (error: any) =>
  error.name === 'ValidationError' && error.issues[0].code === 'duplicate';

beforeEach(() => store.clear());

describe('تكرار الجهات', () => {
  test('الرقم نفسه بصيغتين يُلتقط تكراراً', async () => {
    await createContact({ full_name: 'سامي', phone: '01012345678' });
    await assert.rejects(
      createContact({ full_name: 'سامي علي', phone: '+201012345678' }),
      isDuplicate,
    );
    assert.equal(store.get('contacts').length, 1);
  });

  test('allowDuplicate يتجاوز التنبيه', async () => {
    await createContact({ full_name: 'سامي', phone: '+201012345678' });
    await createContact({
      full_name: 'سامي',
      phone: '01012345678',
      allowDuplicate: true,
    });
    assert.equal(store.get('contacts').length, 2);
  });

  test('المؤرشفة وغياب الرقم لا يُعدّان تكراراً', async () => {
    const old = await createContact({ full_name: 'سامي', phone: '01012345678' });
    await setContactArchived(old.id, true);
    await createContact({ full_name: 'سامي', phone: '01012345678' });
    await createContact({ full_name: 'منى' });
    await createContact({ full_name: 'منى' });
    assert.equal(store.get('contacts').length, 4);
  });
});

describe('دمج جهتين', () => {
  test('تنتقل الحركات والمناسبات، والرصيد مجموعهما، والمصدر مؤرشف', async () => {
    const target = await createContact({ full_name: 'سامي' });
    const source = await createContact({ full_name: 'سامي علي' });
    const add = (contact_id: string, direction: 'IN' | 'OUT', amount: number) =>
      createTransaction({ contact_id, event_id: null, direction, amount });
    await add(target.id, 'OUT', 500);
    await add(source.id, 'OUT', 300);
    await add(source.id, 'IN', 100);
    store.set('events', [{ id: 'e1', host_contact_id: source.id }]);
    store.set('participants', [
      { id: 'p1', event_id: 'e1', contact_id: source.id },
      { id: 'p2', event_id: 'e2', contact_id: source.id },
      { id: 'p3', event_id: 'e2', contact_id: target.id },
    ]);

    const archived = await mergeContacts(source.id, target.id);

    assert.equal(archived.is_archived, true);
    const rows = store.get('transactions');
    assert.ok(rows.every((row: any) => row.contact_id === target.id));
    assert.equal(summarize(rows).net, 700);
    assert.equal(store.get('events')[0].host_contact_id, target.id);
    // e2 فيها الهدف أصلاً، فيبقى صفّ المصدر كما هو.
    assert.deepEqual(
      store.get('participants').map((row: any) => row.contact_id),
      [target.id, source.id, target.id],
    );
    assert.equal(store.get('contacts').length, 2);
  });

  test('الدمج في النفس أو مع مؤرشف مرفوض', async () => {
    const a = await createContact({ full_name: 'سامي' });
    const b = await createContact({ full_name: 'منى' });
    await assert.rejects(mergeContacts(a.id, a.id));
    await setContactArchived(b.id, true);
    await assert.rejects(mergeContacts(a.id, b.id), /مؤرشف/);
    await assert.rejects(mergeContacts(b.id, a.id), /مؤرشف/);
  });
});
