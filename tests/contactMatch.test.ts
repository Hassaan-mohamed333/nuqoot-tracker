import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { MAX_SENT_NAMES, namesMentionedIn } from '../src/utils/contactMatch.ts';

const CONTACTS = [
  'أحمد حسّان',
  'سارة محمود',
  'محمد علي',
  'منى إبراهيم',
  'خالد بن سالم',
  'ياسر',
];

describe('الأسماء التي تغادر الجهاز', () => {
  test('الاسم الأول وحده يكفي، حتى بحرف جرّ ملتصق', () => {
    assert.deepEqual(
      namesMentionedIn('دفعت 750 جنيه لأحمد نقوط الفرح', CONTACTS),
      ['أحمد حسّان'],
    );
  });

  test('اسم واحد من ستة: لا تُرسَل القائمة كلها', () => {
    const sent = namesMentionedIn('استلمت 1200 من سارة', CONTACTS);
    assert.deepEqual(sent, ['سارة محمود']);
    assert.ok(sent.length < CONTACTS.length);
  });

  test('الهمزة والتشكيل والتاء المربوطة لا تمنع المطابقة', () => {
    assert.deepEqual(namesMentionedIn('اعطيت احمد 50', CONTACTS), ['أحمد حسّان']);
    assert.deepEqual(namesMentionedIn('أخذت من سَارَه', CONTACTS), ['سارة محمود']);
  });

  test('نصّ بلا اسم: لا يخرج أي اسم', () => {
    assert.deepEqual(namesMentionedIn('دفعت 300 جنيه كهرباء', CONTACTS), []);
    assert.deepEqual(namesMentionedIn('', CONTACTS), []);
  });

  test('كلمة قصيرة مشتركة لا تجرّ اسماً ليس مذكوراً', () => {
    // «بن» حرفان: لا تكفي وحدها، فخالد بن سالم لا يخرج بسببها.
    assert.deepEqual(namesMentionedIn('أعطيت بن 40', CONTACTS), []);
  });

  test('الاسم القصير كاملاً يطابق', () => {
    assert.deepEqual(namesMentionedIn('ياسر أخذ 20', CONTACTS), ['ياسر']);
  });

  test('سقف على العدد', () => {
    const many = Array.from({ length: 20 }, (_, i) => `سامي${i === 0 ? '' : ' ' + i}`);
    assert.equal(namesMentionedIn('دفعت لسامي', many).length, MAX_SENT_NAMES);
  });
});
