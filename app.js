import { count, estimate, BYTES } from './count.js';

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

  // 넘친 부분을 칠합니다. 끝의 빈 글자는 마지막 줄바꿈의 높이를 지켜 줍니다.
  const mirror = $('mirror');
  mirror.replaceChildren(r.text.slice(0, r.cut));
  if (e.over) {
    const mark = document.createElement('mark');
    mark.textContent = r.text.slice(r.cut);
    mirror.append(mark);
  }
  mirror.append('\u200b');

  const empty = !text.value;
  $('copy').disabled = empty;
  $('clear').disabled = empty && removed === null;
  $('clear').textContent = empty && removed !== null ? '지운 글 되돌리기' : '모두 지우기';
  for (const b of document.querySelectorAll('[data-limit]')) b.setAttribute('aria-pressed', String(+b.dataset.limit === limit));

  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { $('announce').textContent = `${nf.format(r.bytes)}바이트. ${verdict}`; }, 1200);
}

function save() { store.write({ text: text.value, limit }); }
function update() { render(); save(); }

text.addEventListener('input', () => { removed = null; update(); });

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

for (const b of document.querySelectorAll('[data-limit]')) {
  b.addEventListener('click', () => {
    limit = +b.dataset.limit;
    limitInput.value = limit;
    limitInput.setAttribute('aria-invalid', 'false');
    update();
  });
}

let tipTimer;
function tip(message, ok = true) {
  clearTimeout(tipTimer);
  const el = $('tip');
  el.classList.toggle('bad', !ok);
  el.textContent = message;
  tipTimer = setTimeout(() => { el.textContent = ''; }, 2500);
}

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

// 이음 화면에 높이만 알려 줍니다. 글 내용은 보내지 않습니다.
if (embedded && window.parent !== window) {
  new ResizeObserver(() => {
    window.parent.postMessage({ type: 'saenggibu-byte:height', height: Math.ceil(document.body.getBoundingClientRect().height) }, '*');
  }).observe(document.body);
}
