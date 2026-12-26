// 化合物のつながり方を短い文字で書くための読みとり役
// 例：水 "O"、二酸化炭素 "O=C=O"、エタノール "CCO"、食塩 "[Na]Cl"
// - = # は結合1本・2本・3本。( ) は枝。数字は輪を閉じる印
// C N O S は、ふつうの手が余っていれば水素で自動的にうめる。[ ] で囲むとうめない
import { ELEMENTS } from '../data/elements.js';

const AUTO_H = new Set(['C', 'N', 'O', 'S']);
const ORDER = { '-': 1, '=': 2, '#': 3 };

export function parseNotation(text) {
  const els = [];
  const noFill = [];
  const bonds = [];
  const stack = [];
  const rings = new Map();
  let prev = null;
  let order = 1;
  let i = 0;
  const link = (a, b, o) => bonds.push([a, b, o]);

  while (i < text.length) {
    const ch = text[i];
    if (ch in ORDER) { order = ORDER[ch]; i++; continue; }
    if (ch === '(') { stack.push(prev); i++; continue; }
    if (ch === ')') { prev = stack.pop(); i++; continue; }
    if (/\d/.test(ch)) {
      if (rings.has(ch)) { link(rings.get(ch), prev, order); rings.delete(ch); } else rings.set(ch, prev);
      order = 1; i++; continue;
    }
    let bracket = false;
    if (ch === '[') { bracket = true; i++; }
    const two = text.slice(i, i + 2);
    const el = two.length === 2 && /[a-z]/.test(two[1]) && ELEMENTS[two] ? two : text[i];
    if (!ELEMENTS[el] || el === 'n') throw new Error(`読めない記号: ${text} の ${i} 文字目`);
    i += el.length;
    if (bracket) { if (text[i] !== ']') throw new Error(`] がない: ${text}`); i++; }
    els.push(el);
    noFill.push(bracket || !AUTO_H.has(el));
    const me = els.length - 1;
    if (prev !== null) link(prev, me, order);
    prev = me;
    order = 1;
  }
  if (rings.size || stack.length) throw new Error(`閉じていない: ${text}`);

  // 余った手を水素でうめる
  const used = els.map(() => 0);
  for (const [a, b, o] of bonds) { used[a] += o; used[b] += o; }
  const heavy = els.length;
  for (let a = 0; a < heavy; a++) {
    if (noFill[a]) continue;
    for (let k = used[a]; k < ELEMENTS[els[a]].hands; k++) { els.push('H'); bonds.push([a, els.length - 1, 1]); }
  }
  return { els, bonds };
}

// 式（H₂O、Ca(OH)₂ など）から、元素ごとの数を数える
export function countFormula(formula) {
  const plain = formula.replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)));
  const parse = (s) => {
    const counts = {};
    const add = (el, n) => { counts[el] = (counts[el] ?? 0) + n; };
    let i = 0;
    while (i < s.length) {
      if (s[i] === '(') {
        let depth = 1; let j = i + 1;
        while (depth) { if (s[j] === '(') depth++; if (s[j] === ')') depth--; j++; }
        const inner = parse(s.slice(i + 1, j - 1));
        const m = /^\d+/.exec(s.slice(j)); const k = m ? Number(m[0]) : 1;
        for (const [el, n] of Object.entries(inner)) add(el, n * k);
        i = j + (m ? m[0].length : 0);
      } else {
        const m = /^([A-Z][a-z]?)(\d*)/.exec(s.slice(i));
        if (!m) throw new Error(`式が読めない: ${formula}`);
        add(m[1], m[2] ? Number(m[2]) : 1);
        i += m[0].length;
      }
    }
    return counts;
  };
  return parse(plain);
}
