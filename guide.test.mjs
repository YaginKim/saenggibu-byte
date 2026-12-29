import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, SECTIONS } from './guide-data.js';

const numbers = (node, key) => {
  if (typeof node === 'string') return (/#(\d+)$/.exec(node) || []).slice(1).map(Number);
  if (key === 'form') return node.map((f) => f[2]).filter(Boolean);
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => numbers(v, k));
  return [];
};
for (const s of SECTIONS) {
  for (const { nav } of s.blocks.filter((b) => b.nav)) {
    test(`${s.title}: ${nav.path.at(-1)} 그림의 번호와 순서`, () => {
      assert.deepEqual(numbers(nav.screen).sort((a, b) => a - b), nav.steps.map((_, i) => i + 1));
    });
  }
}
test('학년 표시와 굵게 표시가 바르다', () => {
  const ids = GRADES.map(([id]) => id);
  const walk = (v, k) => {
    if (typeof v === 'string') assert.equal(v.split('**').length % 2, 1, v);
    else if (k === 'for') assert.ok(v.every((g) => ids.includes(g)));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([key, x]) => walk(x, key));
  };
  walk(SECTIONS);
});
