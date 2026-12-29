import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, fixAll } from './spell.js';

const fixes = {
  '친구를 도울수있음.': '친구를 도울 수 있음.', '혼자 할 수있음.': '혼자 할 수 있음.', '갈수 없음.': '갈 수 없음.',
  '잘 됬음.': '잘 됐음.', '몇일 동안 연습함.': '며칠 동안 연습함.', '역활을 맡음.': '역할을 맡음.',
  '친구 두명과 함께함.': '친구 두 명과 함께함.', '세번째 활동임.': '세 번째 활동임.', '날 마다 연습함.': '날마다 연습함.',
  '의견을  말함.': '의견을 말함.', '발표함.친구를 도움.': '발표함. 친구를 도움.', '연필 , 지우개를 씀.': '연필, 지우개를 씀.',
  '끝까지 함..': '끝까지 함.', '안되서 다시 함.': '안돼서 다시 함.', '수업에 참여하고 활동을 할려고 함.': '수업에 참여하고 활동을 하려고 함.',
};
for (const [bad, good] of Object.entries(fixes)) test(`고침: ${bad}`, () => assert.equal(fixAll(bad), good));

const clean = [
  '실수 있는 부분을 스스로 고침.', '실수있는 부분을 고침.', '필수 있는 활동에 참여함.', '도울 수 있음.', '바르게 함.',
  '학급자치회 회장(2025.03.01.-2026.02.28.)을 역임함.'.replace('-', ''), '스트레스를 해소함.(2학기)재난안전교육에 참여함.',
  '친구의 의견을 경청하였는데 어려움을 보이지 않음.', '돼지 저금통을 만듦.', '드러나는 변화가 있음.', '키가 150cm임.', 'PPT를 만들어 발표함.',
  '한번 해 보겠다는 의지를 보임.', '두 명이 함께함.', '세계 지도를 살펴봄.', '한시적으로 운영한 활동에 참여함.', "'할 수 있다'라고 말함.",
];
for (const s of clean) test(`그대로 둠: ${s}`, () => assert.deepEqual(check(s).map((f) => s.slice(f.start, f.end)), []));

const rule = (s) => check(s).filter((f) => f.kind === '입력 규칙').map((f) => s.slice(f.start, f.end));
test('입력 규칙: 종결, 따옴표, 영문, 특수문자, 금지어, 온점', () => {
  assert.deepEqual(rule('열심히 참여했다.'), ['했다']);
  assert.deepEqual(rule('“좋아요”라고 말함.'), ['“', '”']);
  assert.deepEqual(rule('A를 배움.'), ['A']);
  assert.deepEqual(rule('독서·토론을 함.'), ['·']);
  assert.deepEqual(rule('바리스타 자격증을 땀.'), ['자격증']);
  assert.deepEqual(rule('끝까지 노력하는 모습을 보임'), ['임']);
});
test('확실하지 않은 것은 모두 고치기에서 빠짐', () => {
  const s = '감정을 조절하는데 어려움을 보임.';
  assert.equal(fixAll(s), s);
  assert.equal(check(s)[0].fix, '는 데');
});
