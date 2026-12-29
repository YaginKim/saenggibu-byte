import { count, estimate, BYTES } from './count.js';
import { check, fixAll } from './spell.js';
import { mountGuide } from './guide.js';

const $ = (id) => document.getElementById(id);
const text = $('text');
const limitInput = $('limit');
const nf = new Intl.NumberFormat('ko-KR');

// 이음 학급관리 안에서 열리면 주소 끝에 #embed 가 붙습니다. id 는 로그인할 때마다 바뀌는 임의의 값입니다.
const hash = new URLSearchParams(location.hash.slice(1));
const embedded = hash.has('embed');
if (embedded) document.documentElement.classList.add('embed');

// 새로고침해도 글이 남도록 이 탭의 임시 저장소에만 둡니다. 탭을 닫으면 사라집니다.
const KEY = 'saenggibu-byte';
const owner = hash.get('id') || '';
const store = {
  read() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY));
      if (saved && saved.owner === owner) return saved;
      sessionStorage.removeItem(KEY);
    } catch { /* 저장소를 막아 둔 브라우저 */ }
    return null;
  },
  write(value) {
    try { sessionStorage.setItem(KEY, JSON.stringify({ owner, ...value })); } catch { /* 저장 없이 계속 */ }
  },
};

const KINDS = [
  ['hangul', '한글'], ['latin', '영문'], ['digit', '숫자'], ['symbol', '특수문자'],
  ['wide', '3바이트 문자'], ['space', '공백'], ['enter', '줄바꿈'],
];
const rows = KINDS.map(([kind, name]) => {
  const tr = $('rows').insertRow();
  const th = document.createElement('th');
  th.scope = 'row';
  th.textContent = name;
  tr.append(th);
  return { kind, tr, n: tr.insertCell(), b: tr.insertCell() };
});

let limit = 1000;
let removed = null; // '모두 지우기'를 되돌릴 때 쓸 글
let sayTimer;
let typing = false; // 쓰는 중에는 '마지막 온점'을 재촉하지 않습니다.
let typingTimer;

function markName(ch) {
  if (ch === '\t') return '탭';
  if (/\s/.test(ch)) return '특수 공백';
  if (/[\p{Cc}\p{Cf}]/u.test(ch)) return '보이지 않는 문자';
  return ch;
}

function render() {
  const r = count(text.value, limit);
  const e = estimate(r, limit);
  $('gauge').classList.toggle('over', e.over);
  $('bytes').textContent = nf.format(r.bytes);
  const verdict = e.over
    ? `${nf.format(e.bytes)}바이트 초과, ${nf.format(e.chars)}자쯤 줄이세요`
    : !r.bytes ? `${nf.format(limit)}바이트까지 쓸 수 있어요`
      : !e.bytes ? '제한에 딱 맞아요'
        : `${nf.format(e.bytes)}바이트 남음, ${e.chars ? `약 ${nf.format(e.chars)}자 더 쓸 수 있어요` : '한 글자 쓰기도 빠듯해요'}`;
  $('verdict').textContent = verdict;
  $('fill').style.width = `${Math.min(100, (r.bytes / limit) * 100)}%`;
  $('chars').textContent = nf.format(r.chars);
  $('solid').textContent = nf.format(r.solid);
  for (const { kind, tr, n, b } of rows) {
    const c = r.kinds[kind];
    tr.hidden = kind === 'wide' && !c;
    tr.classList.toggle('none', !c);
    n.textContent = nf.format(c);
    b.textContent = nf.format(c * BYTES[kind]);
  }

  const marks = [...r.marks].sort((a, b) => b[1] - a[1]);
  $('marks').hidden = !marks.length;
  $('mark-list').replaceChildren(...marks.map(([ch, n]) => {
    const li = document.createElement('li');
    const b = document.createElement('b');
    const span = document.createElement('span');
    b.textContent = markName(ch);
    span.textContent = `${n}개`;
    li.append(b, span);
    return li;
  }));

  const found = check(r.text).filter((f) => !(typing && f.end === r.text.trimEnd().length && f.fix?.endsWith('.')));
  paint(r, e.over, found);
  listHints(found, r.text);

  const empty = !text.value;
  $('copy').disabled = empty;
  $('speller-label').textContent = empty ? '맞춤법 검사기 열기' : '글 복사하고 검사기 열기';
  $('clear').disabled = empty && removed === null;
  $('clear').textContent = empty && removed !== null ? '지운 글 되돌리기' : '모두 지우기';
  for (const b of document.querySelectorAll('[data-limit]')) b.setAttribute('aria-pressed', String(+b.dataset.limit === limit));

  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { $('announce').textContent = `${nf.format(r.bytes)}바이트. ${verdict}`; }, 1200);
}

/** 글칸 뒤의 거울에 넘친 부분(붉은 바탕)과 확인할 표현(주황 밑줄)을 칠합니다. */
function paint(r, over, found) {
  const cut = over ? r.cut : r.text.length;
  const at = [...new Set([0, cut, r.text.length, ...found.flatMap((f) => [f.start, f.end])])].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < at.length - 1; i++) {
    const piece = r.text.slice(at[i], at[i + 1]);
    const hint = found.findIndex((f) => f.start <= at[i] && f.end >= at[i + 1]);
    if (hint < 0 && at[i] < cut) { parts.push(piece); continue; }
    const mark = document.createElement('mark');
    mark.className = `${at[i] >= cut ? 'past' : ''} ${hint >= 0 ? 'hint' : ''}`.trim();
    if (hint >= 0) mark.dataset.start = found[hint].start;
    mark.textContent = piece;
    parts.push(mark);
  }
  // 끝의 빈 글자는 마지막 줄바꿈의 높이를 지켜 줍니다.
  $('mirror').replaceChildren(...parts, '\u200b');
}

function visible(s) { return s.replace(/ /g, '\u2423'); }
function listHints(found, value) {
  const groups = new Map();
  for (const f of found) {
    const word = value.slice(f.start, f.end);
    const key = [word, f.fix, f.why].join('\n');
    if (!groups.has(key)) groups.set(key, { ...f, word, all: [] });
    groups.get(key).all.push(f);
  }
  const empty = !value.trim();
  $('hints').classList.toggle('clean', !found.length);
  $('hints-title').textContent = found.length ? `간단 검사: 확인할 곳 ${nf.format(found.length)}곳` : '간단 검사';
  $('hints-note').textContent = empty ? '자주 틀리는 표현과 생기부 입력 규칙을 쓰는 동안 바로 확인합니다.'
    : found.length ? '정해 둔 표현만 찾습니다. 전체 검사는 맨 위의 맞춤법 검사기에서 하세요.'
      : '자주 틀리는 표현은 보이지 않습니다. 그래도 맨 위의 맞춤법 검사기에서 꼭 검사하세요.';
  $('fix-all').hidden = found.filter((f) => f.sure).length < 2;
  $('hint-list').replaceChildren(...[...groups.values()].slice(0, 40).map((g) => {
    const li = document.createElement('li');
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'go';
    go.title = '글에서 보기';
    const kind = document.createElement('span');
    kind.className = 'kind';
    kind.textContent = g.kind;
    const word = document.createElement('b');
    // 띄어쓰기는 앞뒤 글자를 함께 보여 줘야 알아볼 수 있습니다.
    const near = g.kind === '띄어쓰기' || g.kind === '반복' ? 3 : 0;
    const before = value.slice(Math.max(0, g.start - near), g.start).split('\n').pop().trimStart();
    const after = value.slice(g.end, g.end + near).split('\n')[0];
    word.textContent = g.fix === null ? g.word : `${before}${/^ *$/.test(g.word) ? visible(g.word) : g.word}${after}`;
    go.append(kind, word);
    if (g.fix !== null) {
      const fix = document.createElement('ins');
      fix.textContent = `${before}${g.fix}${after}`.trim() || '지움';
      go.append(' → ', fix);
    }
    if (g.all.length > 1) go.append(` (${g.all.length}곳)`);
    const why = document.createElement('small');
    why.textContent = g.why;
    go.append(why);
    go.addEventListener('click', () => {
      text.focus({ preventScroll: true });
      text.setSelectionRange(g.start, g.end);
      document.querySelector(`#mirror [data-start="${g.start}"]`)?.scrollIntoView({ block: 'nearest' });
    });
    li.append(go);
    if (g.fix !== null) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fix';
      b.textContent = '고치기';
      b.setAttribute('aria-label', `${g.word.trim() || '빈칸'} 고치기`);
      b.addEventListener('click', () => replaceText([...g.all].reverse().reduce((t, f) => t.slice(0, f.start) + f.fix + t.slice(f.end), text.value)));
      li.append(b);
    }
    return li;
  }));
}
/** 글 전체를 바꿉니다. 되돌리기(Ctrl+Z)가 되도록 입력한 것처럼 넣습니다. */
function replaceText(next) {
  const top = document.querySelector('.paper').scrollTop;
  text.focus({ preventScroll: true });
  text.select();
  if (!document.execCommand('insertText', false, next)) { text.value = next; }
  removed = null;
  document.querySelector('.paper').scrollTop = top;
  update();
}
$('fix-all').addEventListener('click', () => replaceText(fixAll(text.value)));

function save() { store.write({ text: text.value, limit }); }
function update() { render(); save(); }

text.addEventListener('input', () => {
  removed = null;
  typing = true;
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => { typing = false; render(); }, 1500);
  update();
});

limitInput.addEventListener('input', () => {
  const ok = limitInput.value !== '' && limitInput.checkValidity();
  limitInput.setAttribute('aria-invalid', String(!ok));
  if (!ok) return;
  limit = limitInput.valueAsNumber;
  update();
});
// 비우거나 잘못 넣고 나가면 마지막으로 쓰던 제한으로 돌아갑니다.
limitInput.addEventListener('change', () => {
  if (limitInput.getAttribute('aria-invalid') !== 'true') return;
  limitInput.value = limit;
  limitInput.setAttribute('aria-invalid', 'false');
});

function setLimit(value) {
  limit = value;
  limitInput.value = value;
  limitInput.setAttribute('aria-invalid', 'false');
  update();
}
for (const b of document.querySelectorAll('[data-limit]')) b.addEventListener('click', () => setLimit(+b.dataset.limit));

let tipTimer;
function tip(message, ok = true) {
  clearTimeout(tipTimer);
  const el = $('tip');
  el.classList.toggle('bad', !ok);
  el.textContent = message;
  tipTimer = setTimeout(() => { el.textContent = ''; }, 2500);
}

// 검사기를 열면서 글을 복사해 두면, 새 창에서 바로 붙여 넣을 수 있습니다.
$('speller').addEventListener('click', () => {
  if (!text.value) return;
  const plain = text.value;
  navigator.clipboard?.writeText(plain).then(() => tip('복사했어요. 검사기에 붙여 넣으세요'), () => {});
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(text.value);
    tip('복사했어요');
  } catch {
    text.select();
    if (document.execCommand('copy')) tip('복사했어요');
    else tip('Ctrl+C로 복사해 주세요', false); // 글은 이미 전체 선택된 상태
  }
});

$('clear').addEventListener('click', () => {
  if (text.value) {
    removed = text.value;
    text.value = '';
  } else {
    text.value = removed;
    removed = null;
  }
  update();
  if (matchMedia('(pointer: fine)').matches) text.focus();
});

// 글칸 아래 빈 곳을 눌러도 글을 쓸 수 있게
document.querySelector('.paper').addEventListener('click', (event) => { if (event.target !== text) text.focus(); });

const saved = store.read();
if (saved) {
  text.value = saved.text;
  limit = saved.limit;
  limitInput.value = limit;
}
render();

// ---- 계산기와 작성 요령 사이를 오갑니다. 주소의 #guide 로 정하므로 뒤로 가기가 되고, 이음에서는 바깥 버튼이 바꿉니다. ----
const guide = mountGuide($('guide'), {
  onLimit(value) {
    setLimit(value);
    if (embedded) {
      setView(null);
      window.parent.postMessage({ type: 'saenggibu-byte:view', view: 'calc' }, '*');
    } else location.hash = '';
    if (matchMedia('(pointer: fine)').matches) text.focus();
  },
  onSection(id) { if (!embedded) history.replaceState(null, '', `#guide=${id}`); },
});
function setView(section) {
  const on = section !== null;
  $('guide').hidden = !on;
  document.querySelector('h1').textContent = on ? '생기부 작성 요령' : '생기부 바이트 계산기';
  $('calc').hidden = on;
  document.documentElement.classList.toggle('guide-open', on);
  $('view').textContent = on ? '바이트 계산기로' : '생기부 작성 요령';
  document.title = on ? '생기부 작성 요령' : '생기부 바이트 계산기';
  if (section) guide.show(section);
}
function readView() { setView(new URLSearchParams(location.hash.slice(1)).get('guide')); }
$('view').addEventListener('click', () => { location.hash = $('guide').hidden ? 'guide' : ''; scrollTo(0, 0); });
addEventListener('hashchange', readView);
readView();

// 이음 화면에 높이만 알려 줍니다. 글 내용은 보내지 않습니다.
if (embedded && window.parent !== window) {
  new ResizeObserver(() => {
    window.parent.postMessage({ type: 'saenggibu-byte:height', height: Math.ceil(document.body.getBoundingClientRect().height) }, '*');
  }).observe(document.body);
}
