// 指が何をさわったかを決める（S-27）。画面上の位置（spots）だけを見る。画面の部品は知らない
import { radiusOf } from './render3d.js';
import { LOOK } from './look.js';

// 作業台の拡大率：広い画面（iPad など）では、玉も大きくする
export const zoomFor = (w, h) => LOOK.benchZoom * Math.max(1, Math.min(LOOK.zoomMax, w / LOOK.zoomWidth, h / LOOK.zoomHeight));

// 玉のふちから指までの遠さ（玉の中ならマイナス）
const edge = (s, p) => Math.hypot(s.x - p.x, (s.y - p.y) * (s.el === '@' ? 1.6 : 1)) - radiusOf(s.el) * s.scale;

// 指の下の原子。玉の中なら手前のもの、外なら reach までで、いちばん近いもの
export function atomNear(spots, p, reach) {
  let best = null; let bestScore = -Infinity;
  for (const [id, s] of spots) {
    if (typeof id !== 'number') continue; // 反応で消えていく絵
    const gap = edge(s, p);
    if (gap > reach) continue;
    const score = gap <= 0 ? 10000 + s.depth : -gap;
    if (score > bestScore) { best = id; bestScore = score; }
  }
  return best;
}

// 重ねる相手：まだ手のある原子を先に、その中でいちばん近いもの。skip＝相手にしない原子
export function targetNear(spots, p, skip, open, reach) {
  let best = null; let bestScore = -Infinity;
  for (const [id, s] of spots) {
    if (typeof id !== 'number' || skip.has(id)) continue;
    const gap = edge(s, p);
    const score = -gap + (s.el !== '@' && open(id) ? 1000 : 0);
    if (gap <= reach && score > bestScore) { best = id; bestScore = score; }
  }
  return best;
}

// 棒のまん中あたり。touch＝棒から指までの、受ける幅
export function bondNear(spots, bonds, p, touch = LOOK.bondTouch) {
  let best = null; let bestGap = touch;
  for (const b of bonds) {
    const a = spots.get(b.a); const c = spots.get(b.b);
    if (!a || !c) continue;
    const dx = c.x - a.x; const dy = c.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
    if (t < 0.3 || t > 0.7) continue;
    const gap = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
    if (gap < bestGap) { best = b; bestGap = gap; }
  }
  return best;
}

// かたまりの間のすきまや、上に出ている名前をさわったとき：そのかたまりの、指にいちばん近い原子
function groupNear(spots, groups, named, p) {
  let best = null; let bestGap = Infinity;
  for (const ids of groups) {
    const pts = ids.map((id) => [id, spots.get(id)]).filter(([, s]) => s);
    if (!pts.length || (ids.length < 2 && !named(ids[0]))) continue;
    const r = (s) => radiusOf(s.el) * s.scale;
    const pad = 14;
    let left = Math.min(...pts.map(([, s]) => s.x - r(s))) - pad; let right = Math.max(...pts.map(([, s]) => s.x + r(s))) + pad;
    let top = Math.min(...pts.map(([, s]) => s.y - r(s))) - pad; const bottom = Math.max(...pts.map(([, s]) => s.y + r(s))) + pad;
    if (named(ids[0])) { top -= 34; const mid = (left + right) / 2; left = Math.min(left, mid - 50); right = Math.max(right, mid + 50); } // 名前と上向きの印
    if (p.x < left || p.x > right || p.y < top || p.y > bottom) continue;
    for (const [id, s] of pts) { const gap = edge(s, p); if (gap < bestGap) { best = id; bestGap = gap; } }
  }
  return best;
}

// 押した所にあるもの。id＝つかむ原子（null なら何もない所）、bond＝動かさずに離したら外す棒、
// loose＝玉そのものではなく、棒・すきま・名前を持った（かたまりごと動かす。押しただけでは何もしない）
export function grab(spots, bonds, groups, named, p, reach, touch) {
  const bond = bondNear(spots, bonds, p, touch);
  if (bond) return { id: edge(spots.get(bond.a), p) <= edge(spots.get(bond.b), p) ? bond.a : bond.b, bond, loose: true };
  const id = atomNear(spots, p, reach);
  if (id !== null) return { id, bond: null, loose: false };
  const near = groupNear(spots, groups, named, p);
  return { id: near, bond: null, loose: near !== null };
}

// 上へ投げたか。done＝できあがった化合物（弱いはじき方や、ゆっくり大きく上げたときも、投げたことにする）
export function isThrow({ up, side, speed, top, height, done }) {
  if (top) return true;
  if (!done) return speed > LOOK.throwSpeed && up > 50;
  return up > 36 && up > side * 0.7 && (speed > LOOK.throwSpeedDone || up > height * 0.3);
}
