import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { searchContacts } from '../src/utils/contactSearch.ts';

const rows = [
  { full_name: 'أحمد حسّان', phone: '01012345678', relation: 'صديق' },
  { full_name: 'فاطمة علي', phone: null, relation: 'قريبة' },
  { full_name: 'إبراهيم', phone: null, relation: null },
  { full_name: 'آمنة', phone: null, relation: null },
];
const names = (q: string) => searchContacts(rows, q).map((r) => r.full_name);

describe('بحث جهات الاتصال يتجاهل الهمزات والتاء المربوطة', () => {
  test('«احمد» تجد «أحمد»', () => assert.deepEqual(names('احمد'), ['أحمد حسّان']));
  test('«ابراهيم» تجد «إبراهيم» والعكس', () => {
    assert.deepEqual(names('ابراهيم'), ['إبراهيم']);
    assert.deepEqual(names('إبراهيم'), ['إبراهيم']);
  });
  test('«امنه» تجد «آمنة» (مدّة وتاء مربوطة)', () => assert.deepEqual(names('امنه'), ['آمنة']));
  test('«فاطمه» تجد «فاطمة» و«فاطمة» تجد نفسها', () => {
    assert.deepEqual(names('فاطمه'), ['فاطمة علي']);
    assert.deepEqual(names('فاطمة'), ['فاطمة علي']);
  });
  test('التشكيل لا يمنع المطابقة', () => assert.deepEqual(names('حسَّان'), ['أحمد حسّان']));
  test('الصلة تُبحث بالتوحيد نفسه: «قريبه»', () => assert.deepEqual(names('قريبه'), ['فاطمة علي']));
  test('الهاتف كما كُتب، والفارغ يرجّع الكل', () => {
    assert.deepEqual(names('0101'), ['أحمد حسّان']);
    assert.equal(names('  ').length, 4);
  });
});
