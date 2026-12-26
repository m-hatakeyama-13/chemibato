// 化合物の見わけ：つながり方が同じかどうかを調べる（置いた順番や向きは関係ない）

// 元素ごとの数と結合の本数の合計から作る、あらい目印
export function signature(graph) {
  const counts = {};
  for (const el of graph.els) counts[el] = (counts[el] ?? 0) + 1;
  const total = graph.bonds.reduce((sum, b) => sum + b[2], 0);
  return Object.keys(counts).sort().map((el) => el + counts[el]).join('') + '|' + total;
}

function neighbors(graph) {
  const adj = graph.els.map(() => new Map());
  for (const [a, b, o] of graph.bonds) { adj[a].set(b, o); adj[b].set(a, o); }
  return adj;
}

// 原子ごとの目印（元素、となりの数、手の合計）
const atomKey = (graph, adj, i) => `${graph.els[i]}:${adj[i].size}:${[...adj[i].values()].reduce((s, o) => s + o, 0)}`;

// 2つの図が、つながり方まで同じか
export function sameShape(g1, g2) {
  const n = g1.els.length;
  if (n !== g2.els.length || g1.bonds.length !== g2.bonds.length) return false;
  const adj1 = neighbors(g1);
  const adj2 = neighbors(g2);
  const key1 = g1.els.map((_, i) => atomKey(g1, adj1, i));
  const key2 = g2.els.map((_, i) => atomKey(g2, adj2, i));
  if ([...key1].sort().join() !== [...key2].sort().join()) return false;

  // つながりをたどる順番に並べる（早く食い違いに気づける）
  const order = [];
  const seen = new Set();
  for (let start = 0; start < n; start++) {
    if (seen.has(start)) continue;
    const queue = [start]; seen.add(start);
    while (queue.length) {
      const i = queue.shift(); order.push(i);
      for (const j of adj1[i].keys()) if (!seen.has(j)) { seen.add(j); queue.push(j); }
    }
  }
  const map = new Array(n).fill(-1);
  const taken = new Array(n).fill(false);
  const tryAt = (k) => {
    if (k === n) return true;
    const i = order[k];
    for (let j = 0; j < n; j++) {
      if (taken[j] || key1[i] !== key2[j]) continue;
      let ok = true;
      for (const [ni, o] of adj1[i]) {
        if (map[ni] !== -1 && adj2[j].get(map[ni]) !== o) { ok = false; break; }
      }
      if (!ok) continue;
      map[i] = j; taken[j] = true;
      if (tryAt(k + 1)) return true;
      map[i] = -1; taken[j] = false;
    }
    return false;
  };
  return tryAt(0);
}

// 化合物の一覧から、早く探すための索引を作る
export function buildIndex(compounds) {
  const index = new Map();
  for (const c of compounds) {
    if (!c.graph) continue;
    const key = signature(c.graph);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(c);
  }
  return index;
}

// 図が、どの化合物かを返す（なければ null）
export function identify(index, graph) {
  for (const c of index.get(signature(graph)) ?? []) if (sameShape(graph, c.graph)) return c;
  return null;
}
