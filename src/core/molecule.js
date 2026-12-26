// 作業台の中身：原子と結合。画面のことは知らない
import { ELEMENTS } from '../data/elements.js';

export function createBench() {
  return { atoms: [], bonds: [], nextId: 1, sel: null };
}

export const getAtom = (bench, id) => bench.atoms.find((a) => a.id === id);

// その原子が使っている手の本数
export function usedHands(bench, id) {
  let n = 0;
  for (const b of bench.bonds) if (b.a === id || b.b === id) n += b.order;
  return n;
}
// まだつなげる本数（広げた手もふくむ）
export function freeHands(bench, id) {
  return ELEMENTS[getAtom(bench, id).el].max - usedHands(bench, id);
}
// 点で見せる、ふつうの手の残り
export function dots(bench, id) {
  return Math.max(0, ELEMENTS[getAtom(bench, id).el].hands - usedHands(bench, id));
}

export function addAtom(bench, el, neutrons = 0) {
  const id = bench.nextId++;
  bench.atoms.push({ id, el, n: neutrons });
  return id;
}

const findBond = (bench, a, b) => bench.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));

// 化合物の札を置く（1枚で1つの化合物。手はない）
export function addTile(bench, cid) {
  const id = bench.nextId++;
  bench.atoms.push({ id, el: '@', n: 0, cid });
  return id;
}

// 2つの原子をつなぐ（すでにつながっていれば本数をふやす）。できなければ false
export function connect(bench, a, b) {
  if (a === b || !getAtom(bench, a) || !getAtom(bench, b)) return false;
  if (freeHands(bench, a) < 1 || freeHands(bench, b) < 1) return false;
  const bond = findBond(bench, a, b);
  if (bond) {
    if (bond.order >= 3) return false;
    bond.order++;
  } else {
    bench.bonds.push({ a, b, order: 1 });
  }
  return true;
}

// 結合を1本へらす（0本になったら消える）
export function weaken(bench, a, b) {
  const bond = findBond(bench, a, b);
  if (!bond) return false;
  bond.order--;
  if (bond.order === 0) bench.bonds.splice(bench.bonds.indexOf(bond), 1);
  return true;
}

// 原子を作業台から取りのぞく（その結合も消える）。取りのぞいた原子を返す
export function removeAtom(bench, id) {
  const atom = getAtom(bench, id);
  if (!atom) return null;
  bench.atoms.splice(bench.atoms.indexOf(atom), 1);
  bench.bonds = bench.bonds.filter((b) => b.a !== id && b.b !== id);
  if (bench.sel === id) bench.sel = null;
  return atom;
}

// つながっているかたまりごとに、原子のIDを分ける
export function components(bench) {
  const seen = new Set();
  const groups = [];
  for (const atom of bench.atoms) {
    if (seen.has(atom.id)) continue;
    const group = [];
    const queue = [atom.id];
    seen.add(atom.id);
    while (queue.length) {
      const id = queue.shift();
      group.push(id);
      for (const b of bench.bonds) {
        const other = b.a === id ? b.b : b.b === id ? b.a : null;
        if (other !== null && !seen.has(other)) { seen.add(other); queue.push(other); }
      }
    }
    groups.push(group);
  }
  return groups;
}

// かたまりを、見わけ用の形 { els, bonds:[[i,j,本数]] } にする
export function toGraph(bench, ids) {
  const index = new Map(ids.map((id, i) => [id, i]));
  return {
    els: ids.map((id) => getAtom(bench, id).el),
    bonds: bench.bonds.filter((b) => index.has(b.a) && index.has(b.b)).map((b) => [index.get(b.a), index.get(b.b), b.order]),
  };
}
