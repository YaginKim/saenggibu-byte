// 실행: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { count, estimate } from './count.js';

test('종류별 바이트: 한글 3, 줄바꿈 2, 나머지 1', () => {
  assert.equal(count('가').bytes, 3);
  assert.equal(count('a1 !').bytes, 4);
  assert.equal(count('가\n나').bytes, 8);
  assert.equal(count('').bytes, 0);
});

test('섞인 글: 스프레드시트에서 확인한 34바이트', () => {
  const r = count("가나 다\nAbz 12+='\n(~*?)℃·");
  assert.equal(r.bytes, 34);
  assert.equal(r.chars, 22);
  assert.equal(r.solid, 18);
  assert.deepEqual(r.kinds, { hangul: 3, latin: 3, digit: 2, symbol: 8, wide: 2, space: 2, enter: 2 });
});

test('윈도우 줄바꿈은 한 번만 센다', () => {
  assert.equal(count('가\r\n나').bytes, 8);
});

test('제한을 처음 넘는 글자의 위치', () => {
  assert.equal(count('가나다', 6).cut, 2);
  assert.equal(count('가나다', 9).cut, 3);
  assert.equal(count('가나다', 7).cut, 2);
});

test('남은 글자 수 어림은 스프레드시트와 같다', () => {
  assert.deepEqual(estimate(count(''), 1000), { over: false, bytes: 1000, chars: 300 });
  assert.deepEqual(estimate(count('1'), 1000), { over: false, bytes: 999, chars: 299 });
  assert.deepEqual(estimate({ bytes: 1056, chars: 430, kinds: { hangul: 313, wide: 0 } }, 1000), { over: true, bytes: 56, chars: 17 });
});

test('제한과 딱 같으면 초과가 아니다', () => {
  assert.equal(estimate(count('가'), 3).over, false);
});
