// 생기부 작성 요령 화면. 내용은 guide-data.js 에만 있습니다.
import { EDITION, GRADES, SECTIONS } from './guide-data.js';

const ICONS = {
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  no: 'M7 7l10 10M17 7L7 17',
  next: 'M9 6l6 6-6 6',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
function el(tag, cls, ...kids) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return node;
}
/** '**굵게**' 표시를 나눕니다. */
const rich = (s) => s.split('**').map((part, i) => (i % 2 ? el('strong', '', part) : part)).filter((p) => p !== '');
const unmark = (s) => (s.startsWith('!') ? [true, s.slice(1)] : [false, s]);
const fits = (list, grade) => !grade || !list || list.includes(grade);

function items(list, kind, ctx) {
  const ul = el('ul', `rules ${kind}`);
  for (const raw of list) {
    const item = typeof raw === 'string' ? { t: raw } : raw;
    if (!fits(item.for, ctx.grade)) { ctx.hidden++; continue; }
    const [key, t] = unmark(item.t);
    ul.append(el('li', key ? 'key' : '', icon(kind === 'dont' ? 'no' : 'ok'),
      el('p', '', kind === 'dont' && el('span', 'sr', '하지 않기: '), key && el('span', 'tag', '중요'), item.for && !ctx.grade && el('span', 'grade', label(item.for)), ...rich(t))));
  }
  return ul.children.length ? ul : null;
}
function label(list) {
  const names = { 'm1,h1': '1학년', 'm3,h3': '3학년', 'm2,m3,h2,h3': '2·3학년', 'm1,m2,m3': '중학교', 'h1,h2,h3': '고등학교' };
  return names[list.join()] || list.map((g) => GRADES.find(([id]) => id === g)[1]).join('·');
}
function table({ head, rows }, ctx) {
  const body = el('tbody');
  for (const raw of rows) {
    const row = Array.isArray(raw) ? { r: raw } : raw;
    if (!fits(row.for, ctx.grade)) { ctx.hidden++; continue; }
    const [key, first] = unmark(row.r[0]);
    const th = el('th', '', ...rich(first));
    th.scope = 'row';
    body.append(el('tr', key ? 'key' : '', th, row.r.slice(1).map((c, i) => {
      const td = el('td', '', ...rich(c));
      td.dataset.head = head[i + 1];
      if (!c) td.classList.add('blank');
      return td;
    })));
  }
  return el('table', 'facts', el('thead', '', el('tr', '', head.map((t) => { const th = el('th', '', t); th.scope = 'col'; return th; }))), body);
}

// ---- 나이스 화면 그림: 캡처 대신 배치만 다시 그린 것이라 이름이 들어가지 않습니다. ----
function spot(raw, tag = 'span', cls = '') {
  const m = /^(.*?)#(\d+)$/s.exec(raw);
  const t = m ? m[1] : raw;
  const inner = t === '[ ]' || t === '[x]' ? el('i', t === '[x]' ? 'box on' : 'box') : t === '__' ? el('i', 'field') : t === '_' ? el('i', 'field short') : t;
  return el(tag, `${cls}${m ? ' hit' : ''}`.trim(), inner, m && el('b', 'n', m[2]));
}
function screenRow(row) {
  if (row.flow) return el('div', 's-flow', row.flow.map((v) => spot(v)));
  if (row.tabs) return el('div', 's-tabs', row.tabs.map((v) => spot(v)));
  if (row.filter) return el('div', 's-filter', row.filter.map(([k, v]) => el('span', 's-pair', spot(k), el('i', 'pick', v))), row.search && spot(row.search, 'span', 's-btn'));
  if (row.btns) return el('div', 's-btns', row.btns.map((v) => spot(v, 'span', 's-btn')));
  if (row.table) return el('table', 's-table', el('thead', '', el('tr', '', row.table.cols.map((c) => spot(c, 'th')))), el('tbody', '', row.table.rows.map((r) => el('tr', '', r.map((c) => spot(c, 'td'))))));
  if (row.form) return el('div', 's-form', row.form.map(([k, v, n]) => el('div', '', spot(n ? `${k}#${n}` : k), el('i', 'pick', v))));
  if (row.checks) return el('div', 's-checks', row.checks.map((v, i) => el('span', '', el('i', i ? 'box' : 'box on'), spot(v))));
  if (row.split) return el('div', 's-split', row.split.map(screenRow));
  return '';
}
function screen(s) {
  const view = el('div', 'screen',
    s.top && el('div', 's-top', s.top.map((v) => spot(v))),
    el('div', 's-body',
      s.side && el('div', 's-side', s.side.map(([group, list]) => [spot(group, 'div', 's-group'), ...list.map((v) => spot(v, 'div'))])),
      el('div', 's-main', el('div', 's-title', s.title), s.rows.map(screenRow),
        s.pop && el('div', 's-pop', el('div', 's-title', s.pop.title), s.pop.table && screenRow({ table: s.pop.table }), s.pop.split && screenRow({ split: s.pop.split }), s.pop.btn && screenRow({ btns: [s.pop.btn] })))));
  const box = el('div', 'screen-scroll', view);
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `나이스 ${s.title} 화면 그림. 누르는 순서는 아래 목록에 있습니다.`);
  box.tabIndex = 0;
  return box;
}

const BLOCKS = {
  h: (v) => el('h3', '', v),
  note: (v) => el('p', 'note', ...rich(v)),
  do: (v, ctx) => items(v, 'do', ctx),
  dont: (v, ctx) => items(v, 'dont', ctx),
  table,
  chips: (v, ctx) => el('ul', 'chips', v.map((c) => (typeof c === 'string' ? { t: c } : c)).filter((c) => fits(c.for, ctx.grade)).map((c) => el('li', '', c.t))),
  flow: (v) => el('ol', 'flow', v.map((t) => el('li', '', t))),
  pairs: (v) => el('ul', 'pairs', v.map(([a, b]) => el('li', '', el('del', '', a), icon('next'), el('ins', '', b)))),
  cases: (v) => el('ul', 'cases', v.map((c) => el('li', c.a === '입력 안 함' ? 'off' : '', el('p', 'q', c.q), el('p', 'a', c.a), el('p', 'why', ...rich(c.why))))),
  ex: (v) => el('figure', 'example', el('figcaption', '', '입력 예시'), el('blockquote', '', v.text)),
  nav: (v) => el('section', 'neis',
    el('h4', '', v.title || '나이스에서 누르는 순서'),
    el('p', 'path', v.path.flatMap((p, i) => (i ? [icon('next'), el('span', '', p)] : [el('span', '', p)]))),
    el('p', 'swipe', '그림은 옆으로 밀어서 볼 수 있어요.'), screen(v.screen), el('ol', 'steps', v.steps.map((t) => el('li', '', t)))),
};

export function mountGuide(root, { onLimit, onSection }) {
  const KEY = 'saenggibu-grade';
  let grade = '';
  try { grade = localStorage.getItem(KEY) || ''; } catch { /* 기억하지 않고 계속 */ }
  if (!GRADES.some(([id]) => id === grade)) grade = '';
  let current = SECTIONS[0].id;

  const nav = el('nav', 'toc');
  nav.setAttribute('aria-label', '작성 요령 항목');
  const body = el('article', 'guide-body');
  body.tabIndex = -1;
  const picker = el('div', 'grades');
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', '학년 고르기');
  root.append(
    el('header', 'guide-head', el('p', '', `${EDITION} 기준`), el('div', 'grade-row', el('span', '', '맡은 학년'), picker)),
    el('div', 'guide-main', nav, body),
  );

  function draw() {
    picker.replaceChildren(...GRADES.map(([id, name]) => {
      const b = el('button', '', name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(id === grade));
      b.addEventListener('click', () => {
        grade = id;
        try { localStorage.setItem(KEY, id); } catch { /* 기억하지 않고 계속 */ }
        draw();
        picker.querySelector('[aria-pressed=true]').focus();
      });
      return b;
    }));
    nav.replaceChildren(...SECTIONS.map((s) => {
      const b = el('button', fits(s.for, grade) ? '' : 'na', s.title, s.forText && el('small', '', s.forText));
      b.type = 'button';
      if (s.id === current) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => { show(s.id); onSection?.(s.id); body.focus({ preventScroll: true }); });
      return b;
    }));

    const s = SECTIONS.find((x) => x.id === current);
    const ctx = { grade, hidden: 0 };
    const name = GRADES.find(([id]) => id === grade)[1];
    const head = el('header', 'section-top', el('h2', '', s.title, s.forText && el('span', 'grade', s.forText)), el('p', 'lead', s.lead));
    if (!fits(s.for, grade)) {
      body.replaceChildren(head, el('p', 'note', `${name}에서는 입력하지 않는 항목입니다.`));
      return;
    }
    if (s.limit) {
      const b = el('button', 'use-limit', `${s.limit.toLocaleString('ko-KR')}바이트로 계산하기`);
      b.type = 'button';
      b.addEventListener('click', () => onLimit(s.limit));
      head.append(el('p', 'limit-line', `나이스 입력 제한은 ${s.limitNote ? `${s.limitNote} ` : ''}${s.limit.toLocaleString('ko-KR')}바이트입니다.`, b));
    }
    const out = [];
    for (const block of s.blocks) {
      if (!fits(block.for, grade)) { if (!block.h) ctx.hidden++; continue; }
      const kind = Object.keys(block).find((k) => k in BLOCKS);
      const node = BLOCKS[kind](block[kind], ctx);
      if (node && block.for && !grade && (kind === 'h' || kind === 'nav')) (kind === 'h' ? node : node.querySelector('h4')).append(el('span', 'grade', label(block.for)));
      if (node) out.push(node);
    }
    body.replaceChildren(head, ...out,
      ctx.hidden ? el('p', 'foot', `${name}에 해당하지 않는 내용 ${ctx.hidden}개를 숨겼습니다. ‘전체’를 누르면 모두 보입니다.`) : '',
      s.ref ? el('p', 'foot', `더 자세히: 2025 학교생활기록부 ${s.ref}`) : '');
  }
  function show(id) {
    if (!SECTIONS.some((s) => s.id === id)) return;
    current = id;
    draw();
    const on = nav.querySelector('[aria-current]');
    nav.scrollTo({ left: on.offsetLeft - nav.offsetLeft - 16 });
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView();
  }
  draw();
  return { show };
}
