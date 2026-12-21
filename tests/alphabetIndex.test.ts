import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  MIN_INDEX_LETTERS,
  shouldShowAlphabetIndex,
} from '../src/utils/alphabetIndex.ts';

const letters = (n: number) =>
  Array.from({ length: n }, (_, i) => String.fromCharCode(0x0627 + i));

describe('shouldShowAlphabetIndex', () => {
  test('الحدّ 5', () => assert.equal(MIN_INDEX_LETTERS, 5));
  for (const [n, expected] of [
    [0, false],
    [1, false],
    [4, false],
    [5, true],
    [10, true],
  ] as const) {
    test(`${n} حروف -> ${expected}`, () => {
      assert.equal(shouldShowAlphabetIndex(letters(n)), expected);
    });
  }
  test('التكرار لا يُحسب', () => {
    assert.equal(shouldShowAlphabetIndex(['خ', 'خ', 'خ', 'خ', 'خ']), false);
  });
});
