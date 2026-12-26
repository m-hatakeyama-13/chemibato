// 化学反応式を読んで、左右で原子の数と電気の量が合っているかを確かめる（S-15）
// 例：'2NaHCO₃ → Na₂CO₃ + H₂O + CO₂'、'Cu²⁺ + 2OH⁻ → Cu(OH)₂'、'CuSO₄·5H₂O'
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

function countPlain(s, where) {
  const counts = {};
  const add = (el, n) => { counts[el] = (counts[el] ?? 0) + n; };
  let i = 0;
  while (i < s.length) {
    if (s[i] === '(' || s[i] === '[') {
      let depth = 1; let j = i + 1;
      while (depth && j < s.length) { if ('(['.includes(s[j])) depth++; if (')]'.includes(s[j])) depth--; j++; }
      if (depth) throw new Error(`かっこが閉じていない: ${where}`);
      const inner = countPlain(s.slice(i + 1, j - 1), where);
      const m = /^\d+/.exec(s.slice(j)); const k = m ? Number(m[0]) : 1;
      for (const [el, n] of Object.entries(inner)) add(el, n * k);
      i = j + (m ? m[0].length : 0);
    } else {
      const m = /^([A-Z][a-z]?)(\d*)/.exec(s.slice(i));
      if (!m) throw new Error(`式が読めない: ${where}`);
      add(m[1], m[2] ? Number(m[2]) : 1);
      i += m[0].length;
    }
  }
  return counts;
}

// 1つの式（係数なし）から、元素ごとの数と電気の量を数える
export function countSpecies(text) {
  let s = text.trim().replace(/[↑↓=≡\-–\s]/g, '').replace(/ₙ/g, '');
  let charge = 0;
  const m = new RegExp(`([${SUP}]*)([⁺⁻])$`).exec(s);
  if (m) {
    const size = m[1] ? Number([...m[1]].map((c) => SUP.indexOf(c)).join('')) : 1;
    charge = m[2] === '⁺' ? size : -size;
    s = s.slice(0, m.index);
  }
  if (s === 'e') return { counts: {}, charge };
  s = s.replace(new RegExp(`[${SUB}]`, 'g'), (c) => String(SUB.indexOf(c)));
  const counts = {};
  for (const part of s.split('·')) { // 水和物（CuSO₄·5H₂O）は、点で区切って足す
    const k = /^\d+/.exec(part);
    const inner = countPlain(k ? part.slice(k[0].length) : part, text);
    for (const [el, n] of Object.entries(inner)) counts[el] = (counts[el] ?? 0) + n * (k ? Number(k[0]) : 1);
  }
  return { counts, charge };
}

// 反応式を、左辺と右辺の { coef, text, counts, charge } の一覧にする
export function parseEquation(eq) {
  const sides = eq.split(/→|⇄/);
  if (sides.length !== 2) throw new Error(`矢印が1つではない: ${eq}`);
  return sides.map((side) => side.split(/\s\+\s/).map((term) => {
    const t = term.trim();
    const k = /^\d+/.exec(t);
    const text = k ? t.slice(k[0].length).trim() : t;
    return { coef: k ? Number(k[0]) : 1, text, ...countSpecies(text) };
  }));
}

// 片方の辺の合計（元素ごとの数と、電気の量 '±'）
export function sideTotal(terms) {
  const total = {};
  for (const t of terms) {
    for (const [el, n] of Object.entries(t.counts)) total[el] = (total[el] ?? 0) + n * t.coef;
    if (t.charge) total['±'] = (total['±'] ?? 0) + t.charge * t.coef;
  }
  for (const key of Object.keys(total)) if (total[key] === 0) delete total[key];
  return total;
}

export const sameTotal = (a, b) => Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));

// 左右がつり合っていれば true
export function isBalanced(eq) {
  const [left, right] = parseEquation(eq);
  return sameTotal(sideTotal(left), sideTotal(right));
}
