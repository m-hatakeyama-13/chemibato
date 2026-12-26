// 化合物どうしの反応（S-15）：条件のボタンを押すと、材料がそろっていれば組み変わる。できたものは全部、作業台に残る
import { COMPOUND_BY_ID } from '../data/compounds.js';
import { REACTIONS } from '../data/reactions.js';
import { addAtom, addTile, connect, removeAtom } from './molecule.js';
import { fireables } from './recognize.js';

// 化合物を作業台に出す。小さくて形のわかるものは原子と棒で、大きいものや形を決めにくいものは札で
export function addCompound(bench, compound) {
  if (compound.tile) return [addTile(bench, compound.id)];
  const ids = compound.shape.els.map((el) => addAtom(bench, el, compound.id === 'd2o' && el === 'H' ? 1 : 0));
  for (const [a, b, order] of compound.shape.bonds) for (let k = 0; k < order; k++) connect(bench, ids[a], ids[b]);
  return ids;
}

// 作業台にある化合物：化合物のID → かたまり（原子のIDの一覧）の一覧
export function inventory(bench) {
  const have = new Map();
  for (const f of fireables(bench)) {
    if (!have.has(f.compound.id)) have.set(f.compound.id, []);
    have.get(f.compound.id).push(f.ids);
  }
  return have;
}

// その条件で、今の作業台で起こせる反応（なければ null）。いくつもあれば、材料をたくさん使うもの。同じ数なら、今いる世界のもの
export function findReaction(bench, cond, world = 0) {
  const have = inventory(bench);
  let best = null; let bestSize = 0;
  for (const rx of REACTIONS) {
    if (rx.cond !== cond || !rx.in) continue;
    if (!rx.in.every(([id, n]) => (have.get(id)?.length ?? 0) >= n)) continue;
    const size = rx.in.reduce((sum, [, n]) => sum + n, 0) + (rx.world === world ? 0.5 : 0);
    if (size > bestSize) { best = rx; bestSize = size; }
  }
  return best;
}

// 反応を起こす。材料が消えて、できたものが作業台に出る
export function applyReaction(bench, rx) {
  const have = inventory(bench);
  for (const [id, n] of rx.in) for (const ids of have.get(id).slice(0, n)) for (const atom of ids) removeAtom(bench, atom);
  const made = [];
  for (const [id, n] of rx.out) {
    const compound = COMPOUND_BY_ID.get(id);
    for (let k = 0; k < n; k++) made.push({ compound, ids: addCompound(bench, compound) });
  }
  bench.sel = null;
  return made;
}

// 条件の名前（ボタンに出す）
export const CONDITIONS = {
  heat: { name: '加熱', icon: '🔥' }, cool: { name: '冷やす', icon: '🧊' }, mix: { name: 'まぜる', icon: '🌀' }, fire: { name: '点火', icon: '🧨' },
  cat: { name: '触媒', icon: '⚗️' }, light: { name: '光', icon: '💡' }, elec: { name: '電気', icon: '⚡' },
};
