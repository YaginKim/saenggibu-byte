// 나이스(NEIS) 생기부 바이트 계산. 화면과 떨어져 있어서 count.test.mjs로 따로 검사합니다.
// 기준: 한글 3 · 줄바꿈 2 · 영문, 숫자, 공백, 키보드 특수문자 1.
// 키보드에 없는 문자(가운뎃점 ·, 둥근 따옴표 “ ” 등)는 한글처럼 3바이트입니다.

const HANGUL = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;

export function classify(ch) {
  if (ch === '\n') return 'enter';
  if (ch === ' ') return 'space';
  if (/[A-Za-z]/.test(ch)) return 'latin';
  if (/[0-9]/.test(ch)) return 'digit';
  if (ch.codePointAt(0) < 128 || ch === '°') return 'symbol';
  return HANGUL.test(ch) ? 'hangul' : 'wide';
}

export const BYTES = { hangul: 3, latin: 1, digit: 1, symbol: 1, wide: 3, space: 1, enter: 2 };

/** 글을 세어 종류별 개수, 전체 바이트, 쓴 기호 목록, 제한을 처음 넘는 위치를 돌려줍니다. */
export function count(raw, limit = Infinity) {
  const text = raw.replace(/\r\n?/g, '\n');
  const kinds = { hangul: 0, latin: 0, digit: 0, symbol: 0, wide: 0, space: 0, enter: 0 };
  const marks = new Map();
  let bytes = 0;
  let chars = 0;
  let cut = text.length;
  let index = 0;
  for (const ch of text) {
    const kind = classify(ch);
    kinds[kind]++;
    chars++;
    if (kind === 'symbol' || kind === 'wide') marks.set(ch, (marks.get(ch) || 0) + 1);
    bytes += BYTES[kind];
    if (bytes > limit && cut === text.length) cut = index;
    index += ch.length;
  }
  return { text, bytes, chars, solid: chars - kinds.space - kinds.enter, kinds, marks, cut };
}

/** 제한까지 남거나 넘친 바이트를 글자 수로 어림합니다. 원본 스프레드시트의 식과 같습니다. */
export function estimate({ bytes, chars, kinds }, limit) {
  if (bytes > limit) return { over: true, bytes: bytes - limit, chars: 1 + Math.floor((3 * (bytes - limit)) / 10) };
  const wide = kinds.hangul + kinds.wide;
  const perByte = chars < 100 ? 0.4 : 1 / ((7514 * chars + 10450 * wide) / (10450 * chars) + 1);
  return { over: false, bytes: limit - bytes, chars: Math.floor(((limit - bytes) * perByte * 3) / 4) };
}
