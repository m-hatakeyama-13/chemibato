// 作業台の拡大（S-29）：2本の指の動きを、拡大率 u と、ずらし x・y に変える。u＝1 がいちばん引いた状態。画面の部品は知らない
import { LOOK } from './look.js';

export function createZoom() {
  const z = { u: 1, x: 0, y: 0, back: false }; // back＝もとの大きさへもどる途中
  // はしより外は見せない。u が1なら、ずらしは0になる
  const clamp = (w, h) => {
    const mx = ((z.u - 1) * w) / 2; const my = ((z.u - 1) * h) / 2;
    z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
  };
  // 指のまん中が from から to へ動き、指の間が rate 倍になった。c＝拡大していないときの、絵のまん中 {x, y}、w・h＝見えている広さ
  function pinch(from, to, rate, c, w, h) {
    z.back = false;
    const u = Math.max(1, Math.min(LOOK.pinchMax, z.u * rate));
    const k = u / z.u;
    z.x = to.x - c.x - (from.x - c.x - z.x) * k;
    z.y = to.y - c.y - (from.y - c.y - z.y) * k;
    z.u = u;
    clamp(w, h);
  }
  function step() { // もとの大きさへ、なめらかにもどる
    if (!z.back) return;
    z.u += (1 - z.u) * 0.16; z.x *= 0.84; z.y *= 0.84;
    if (z.u < 1.01) Object.assign(z, { u: 1, x: 0, y: 0, back: false });
  }
  return { z, pinch, step, reset: () => { if (z.u > 1) z.back = true; } };
}

// 2本目の指がふれたとき、拡大の指とみなすか。
// first＝1本目 {age＝ふれてからの時間, onAtom＝原子を持っているか, moved＝引っぱったか}、onAtom＝2本目が原子の上か
export function startsPinch(first, onAtom) {
  if (first.age < LOOK.pinchPairMs) return true;     // ほぼ同時にふれた
  if (first.onAtom) return !first.moved;             // 原子を引っぱっている途中なら、2本目は受けない
  return !onAtom;                                    // 1本目が手のひらかもしれないので、2本目が原子なら原子をゆずる
}
