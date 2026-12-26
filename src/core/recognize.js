// 作業台のかたまりが、どの化合物かを答える（重水や核融合の特別な決まりもここ）
import { COMPOUNDS, COMPOUND_BY_ID } from '../data/compounds.js';
import { buildIndex, identify } from './matcher.js';
import { components, getAtom, toGraph } from './molecule.js';

const index = buildIndex(COMPOUNDS);

export function recognize(bench, ids) {
  const first = getAtom(bench, ids[0]);
  if (first.el === '@') return COMPOUND_BY_ID.get(first.cid) ?? null; // 札は、そのまま化合物
  const found = identify(index, toGraph(bench, ids));
  if (!found) return null;
  // 水素がすべて重水素の水は「重水」
  if (found.id === 'h2o' && ids.every((id) => { const a = getAtom(bench, id); return a.el !== 'H' || a.n === 1; })) {
    return COMPOUND_BY_ID.get('d2o');
  }
  return found;
}

// 発動できるかたまりの一覧
export function fireables(bench) {
  return components(bench)
    .map((ids) => ({ ids, compound: recognize(bench, ids) }))
    .filter((x) => x.compound);
}

// 核融合の材料（重水素と三重水素。ほかの原子と結合していないこと。2つどうしはつながっていてもよい）がそろっていれば、その2つを返す
export function fusionPair(bench) {
  const partners = (id) => bench.bonds.filter((b) => b.a === id || b.b === id).map((b) => (b.a === id ? b.b : b.a));
  const heavy = bench.atoms.filter((a) => a.el === 'H' && a.n > 0);
  for (const d of heavy.filter((a) => a.n === 1)) {
    for (const t of heavy.filter((a) => a.n === 2)) {
      if (partners(d.id).every((id) => id === t.id) && partners(t.id).every((id) => id === d.id)) return [d.id, t.id];
    }
  }
  return null;
}
