// 組み立て（S-03）：原子は自分でつなぐ。手札を押すと作業台に出るだけで、勝手にはつながらない
import { addAtom, connect, weaken, dots, freeHands, usedHands, getAtom } from './molecule.js';
import { parseNotation } from './notation.js';
import { ELEMENTS } from '../data/elements.js';
import { COMPOUNDS } from '../data/compounds.js';

// ふつうの手の数をこえてつなげるのは、図鑑の化合物に本当に出てくる形だけ（D-024）。
// 例：酸素の3本目は、一酸化炭素（C≡O）とオゾンだけ。H₂O の酸素どうしはつなげない
const OVER = {}; // 元素 → その元素が手をこえて使っている「まわりの原子と棒の数」の一覧
for (const c of COMPOUNDS) {
  if (!c.shape) continue;
  c.shape.els.forEach((el, i) => {
    const near = c.shape.bonds.filter(([a, b]) => a === i || b === i).map(([a, b, order = 1]) => ({ el: c.shape.els[a === i ? b : a], order }));
    if (ELEMENTS[el] && near.reduce((sum, n) => sum + n.order, 0) > ELEMENTS[el].hands) (OVER[el] ??= []).push(near);
  });
}
// near の原子を、env の別々の原子に（同じ元素で、棒の数が足りる相手に）あてはめられるか
function fits(near, env, used = new Set(), k = 0) {
  if (k === near.length) return true;
  return env.some((e, j) => !used.has(j) && e.el === near[k].el && e.order >= near[k].order && fits(near, env, new Set(used).add(j), k + 1));
}
export function handsOk(bench, id) {
  const atom = getAtom(bench, id);
  if (usedHands(bench, id) <= ELEMENTS[atom.el].hands) return true;
  const near = bench.bonds.filter((b) => b.a === id || b.b === id).map((b) => ({ el: getAtom(bench, b.a === id ? b.b : b.a).el, order: b.order }));
  return (OVER[atom.el] ?? []).some((env) => fits(near, env));
}
// つないでみて、どちらかの手が本当にはありえない形になるなら、元にもどす
function join(bench, a, b) {
  if (!connect(bench, a, b)) return false;
  if (handsOk(bench, a) && handsOk(bench, b)) return true;
  weaken(bench, a, b);
  return false;
}

// つないだあとの選択：前の原子に手が残っていればそのまま（続けてつなげる）。なければ外す
const keepIfOpen = (bench, id) => (id !== null && getAtom(bench, id) && dots(bench, id) > 0 ? id : null);

// 手札の原子を作業台へ置く。中性子だけは、水素にくっつく（選んだ水素。選んでいなければ、最後に置いた、まだつけられる水素）
export function placeFromTray(bench, el) {
  if (el === 'n') {
    const sel = bench.sel !== null ? getAtom(bench, bench.sel) : null;
    const target = sel?.el === 'H' ? sel : bench.atoms.filter((a) => a.el === 'H' && a.n < 2).at(-1);
    if (!target) return { ok: false, reason: 'need-hydrogen' };
    if (target.n >= 2) return { ok: false, reason: 'full-neutron' };
    target.n++;
    return { ok: true, neutron: true, id: target.id };
  }
  return { ok: true, id: addAtom(bench, el) };
}

// 部品の札（原子のかたまり）を置く。部品の中はつながっている。ほかの原子とは自分でつなぐ（S-20）
export function placePart(bench, part) {
  const shape = parseNotation(part.s);
  const ids = shape.els.map((el) => addAtom(bench, el));
  for (const [a, b, order] of shape.bonds) for (let k = 0; k < order; k++) connect(bench, ids[a], ids[b]);
  return { ok: true, ids };
}

// 原子を引っぱって、別の原子に重ねる：2つをつなぐ（もうつながっていれば、棒が1本ふえる）
export function linkAtoms(bench, a, b) {
  if (!join(bench, a, b)) return false;
  bench.sel = null;
  return true;
}

// 作業台の原子を押す：選ぶ／選択を外す／選んだ原子とつなぐ
export function tapAtom(bench, id) {
  const sel = bench.sel;
  if (sel === id) { bench.sel = null; return { action: 'deselect' }; }
  if (sel !== null && freeHands(bench, sel) > 0 && join(bench, sel, id)) {
    bench.sel = keepIfOpen(bench, sel);
    return { action: 'bond' };
  }
  bench.sel = id;
  return { action: 'select' };
}
