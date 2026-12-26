// 種から決まる乱数（同じ種なら同じ結果になるので、テストできる）
export function createRng(seed = Date.now()) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 割合の表 { H: 6, O: 4 } から1つ引く
export function drawFrom(bag, rng) {
  const entries = Object.entries(bag);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let x = rng() * total;
  for (const [el, w] of entries) { x -= w; if (x < 0) return el; }
  return entries[entries.length - 1][0];
}
