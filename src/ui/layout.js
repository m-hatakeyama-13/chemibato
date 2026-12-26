// 原子の玉が、奥行きのある空間で自然に広がって、分子の本当の形になるための計算
// （正四面体のメタン、折れ線の水、三角すいのアンモニアなど）
import { ELEMENTS } from '../data/elements.js';
import { LOOK } from './look.js';

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

// となりどうしの理想の角度（ラジアン）。結合の相手の数と、結合に使っていない電子のペアの数で決まる
function idealAngle(el, neighbors, usedHands) {
  const spare = Math.max(0, Math.floor(((ELEMENTS[el].ve ?? usedHands) - usedHands) / 2));
  const groups = neighbors + spare;
  if (groups <= 2) return Math.PI;            // まっすぐ（二酸化炭素）
  if (groups === 3) return (Math.PI * 2) / 3; // 三角（エチレン、二酸化硫黄）
  if (neighbors === 2) return LOOK.bentAngle; // 折れ線（水）
  return 1.911;                               // 正四面体・三角すい（約109.5度）
}

// 1コマぶん動かす。nodes＝{id,el,x,y,z,vx,vy,vz,held}、bonds＝{a,b,order}、box＝{w,h,d}。まだ動いていれば true
// gravity＝まん中へ寄せる強さ（作業台では 0：置いた所にとどまる）
export function stepLayout(nodes, bonds, box, still = 0.08, gravity = LOOK.gravity) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const force = new Map(nodes.map((n) => [n.id, { x: 0, y: 0, z: 0 }]));
  const pull = (a, b, f) => { // f が正なら近づけ、負なら遠ざける
    let dx = b.x - a.x; let dy = b.y - a.y; let dz = b.z - a.z;
    let d = Math.hypot(dx, dy, dz);
    if (d < 0.01) { dx = a.id < b.id ? 0.5 : -0.5; dy = 0.5; dz = 0.3; d = 0.77; }
    const fa = force.get(a.id); const fb = force.get(b.id);
    fa.x += (dx / d) * f; fa.y += (dy / d) * f; fa.z += (dz / d) * f;
    fb.x -= (dx / d) * f; fb.y -= (dy / d) * f; fb.z -= (dz / d) * f;
  };
  // 棒と角度で距離が決まる組（となりと、となりのとなり）は、押しあいから外す
  const fixed = new Set();
  const link = new Map(nodes.map((n) => [n.id, []]));
  for (const bond of bonds) {
    if (!byId.has(bond.a) || !byId.has(bond.b)) continue;
    link.get(bond.a).push(bond.b); link.get(bond.b).push(bond.a);
    fixed.add(`${bond.a}|${bond.b}`); fixed.add(`${bond.b}|${bond.a}`);
  }
  for (const list of link.values()) for (const a of list) for (const b of list) if (a !== b) fixed.add(`${a}|${b}`);
  // それ以外の原子どうしは、近すぎれば押しあう
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (fixed.has(`${nodes[i].id}|${nodes[j].id}`) || nodes[i].held || nodes[j].held) continue; // 指でつまんだ原子は、ほかを押しのけない（重ねてつなぐため）
      const d = dist(nodes[i], nodes[j]);
      if (d < LOOK.pushRange) pull(nodes[i], nodes[j], -LOOK.push / Math.max(d * d, 100));
    }
  }
  // 棒は決まった長さを保つ
  const around = new Map(nodes.map((n) => [n.id, []]));
  const used = new Map(nodes.map((n) => [n.id, 0]));
  for (const bond of bonds) {
    const a = byId.get(bond.a); const b = byId.get(bond.b);
    if (!a || !b) continue;
    pull(a, b, LOOK.spring * (dist(a, b) - LOOK.bondLength));
    around.get(a.id).push(b); around.get(b.id).push(a);
    used.set(a.id, used.get(a.id) + bond.order); used.set(b.id, used.get(b.id) + bond.order);
  }
  // 同じ原子につながる原子どうしは、理想の角度になるように広がる
  for (const n of nodes) {
    const near = around.get(n.id);
    if (near.length < 2) continue;
    const cos = Math.cos(idealAngle(n.el, near.length, used.get(n.id)));
    for (let i = 0; i < near.length; i++) {
      for (let j = i + 1; j < near.length; j++) {
        // 今の棒の長さのままで、理想の角度になるときの距離を目標にする
        const d1 = dist(n, near[i]); const d2 = dist(n, near[j]);
        const target = Math.sqrt(Math.max(0, d1 * d1 + d2 * d2 - 2 * d1 * d2 * cos));
        pull(near[i], near[j], LOOK.angleSpring * 2 * (dist(near[i], near[j]) - target));
      }
    }
  }
  // まん中へ引く力は、かたまりごとにまとめてかける（原子ごとにかけると、分子の形がつぶれる）
  const group = new Map(nodes.map((n) => [n.id, n.id]));
  const top = (id) => { while (group.get(id) !== id) id = group.get(id); return id; };
  for (const bond of bonds) if (byId.has(bond.a) && byId.has(bond.b)) group.set(top(bond.a), top(bond.b));
  const sums = new Map();
  for (const n of nodes) {
    const g = sums.get(top(n.id)) ?? { x: 0, y: 0, z: 0, count: 0 };
    g.x += n.x; g.y += n.y; g.z += n.z; g.count += 1;
    sums.set(top(n.id), g);
  }
  let moving = false;
  const pad = LOOK.atomRadius + 6;
  const clamp = (v, max) => Math.min(max - pad, Math.max(pad, v));
  for (const n of nodes) {
    if (n.held) { n.vx = 0; n.vy = 0; n.vz = 0; continue; }
    const f = force.get(n.id);
    const g = sums.get(top(n.id));
    n.vx = (n.vx + f.x + (box.w / 2 - g.x / g.count) * gravity) * LOOK.damping;
    n.vy = (n.vy + f.y + (box.h / 2 - g.y / g.count) * gravity) * LOOK.damping;
    n.vz = (n.vz + f.z + (box.d / 2 - g.z / g.count) * gravity) * LOOK.damping;
    const speed = Math.hypot(n.vx, n.vy, n.vz);
    if (speed > LOOK.maxSpeed) { const k = LOOK.maxSpeed / speed; n.vx *= k; n.vy *= k; n.vz *= k; }
    // 札は横に長いので、はしから離す
    n.x = n.el === '@' ? Math.min(box.w - 44, Math.max(44, n.x + n.vx)) : clamp(n.x + n.vx, box.w);
    n.y = clamp(n.y + n.vy, box.h); n.z = clamp(n.z + n.vz, box.d);
    if (speed > still) moving = true;
  }
  return moving;
}

// 輪になっている原子を順番に返す（輪がなければ null）
function findRing(count, adj) {
  const parent = new Array(count).fill(-1);
  const depth = new Array(count).fill(-1);
  let ring = null;
  const visit = (i, d) => {
    depth[i] = d;
    for (const j of adj[i]) {
      if (ring) return;
      if (depth[j] === -1) { parent[j] = i; visit(j, d + 1); } else if (j !== parent[i] && depth[j] < depth[i]) {
        ring = [i];
        for (let k = i; k !== j; k = parent[k]) ring.push(parent[k]);
      }
    }
  };
  visit(0, 0);
  return ring;
}

// つながりをたどって、原子を平面にざっと広げて置く（立体の形も、平面の図も、ここから始める）
function spread(shape) {
  const L = LOOK.bondLength;
  const count = shape.els.length;
  const adj = shape.els.map(() => []);
  for (const [a, b] of shape.bonds) { adj[a].push(b); adj[b].push(a); }
  const pos = new Array(count).fill(null);
  const dir = new Array(count).fill(0);
  const queue = [];
  const ring = findRing(count, adj);
  if (ring) {
    const radius = L / (2 * Math.sin(Math.PI / ring.length));
    ring.forEach((id, k) => {
      dir[id] = (2 * Math.PI * k) / ring.length;
      pos[id] = { x: Math.cos(dir[id]) * radius, y: Math.sin(dir[id]) * radius };
      queue.push(id);
    });
  } else {
    const root = adj.reduce((best, list, i) => (list.length > adj[best].length ? i : best), 0);
    pos[root] = { x: 0, y: 0 }; dir[root] = null; queue.push(root);
  }
  // つながりをたどりながら、枝を外へ広げて置く
  while (queue.length) {
    const i = queue.shift();
    const kids = adj[i].filter((j) => !pos[j]).sort((a, b) => adj[b].length - adj[a].length);
    const order = [];
    kids.forEach((kid, k) => (k % 2 ? order.push(kid) : order.unshift(kid)));
    order.forEach((kid, k) => {
      const angle = dir[i] === null
        ? (2 * Math.PI * k) / order.length - Math.PI / 2
        : dir[i] + (order.length === 1 ? 0 : ((k / (order.length - 1)) - 0.5) * LOOK.branchSpread);
      dir[kid] = angle;
      pos[kid] = { x: pos[i].x + Math.cos(angle) * L, y: pos[i].y + Math.sin(angle) * L };
      queue.push(kid);
    });
  }
  return pos;
}

// 図鑑用：化合物を、落ち着いた立体の形に並べる。原子の位置（まん中が原点）と、全体の大きさを返す
export function staticLayout(shape) {
  const size = 1600;
  const box = { w: size, h: size, d: size };
  const pos = spread(shape);
  // 奥行きは、毎回同じになる小さなずれから始める（平らなままだと立体にふくらめない）
  const nodes = shape.els.map((el, i) => ({ id: i, el, n: 0, x: size / 2 + pos[i].x, y: size / 2 + pos[i].y, z: size / 2 + Math.sin(i * 12.9898 + 1) * 34, vx: 0, vy: 0, vz: 0 }));
  const bonds = shape.bonds.map(([a, b, order]) => ({ a, b, order }));
  for (let k = 0; k < 1500; k++) if (!stepLayout(nodes, bonds, box, 0.004) && k > 400) break;
  const mid = (key) => (Math.max(...nodes.map((n) => n[key])) + Math.min(...nodes.map((n) => n[key]))) / 2;
  const c = { x: mid('x'), y: mid('y'), z: mid('z') };
  for (const n of nodes) { n.x -= c.x; n.y -= c.y; n.z -= c.z; }
  const radius = Math.max(...nodes.map((n) => Math.hypot(n.x, n.y, n.z))) + LOOK.atomRadius + 10;
  return { nodes, bonds, radius };
}

// 反応の動き用：同じ化合物を、奥行きなしの平面に並べる。横に長くなる向きに回す。w・h＝玉のはみ出しをふくむ大きさ
export function flatLayout(shape) {
  const L = LOOK.bondLength;
  const nodes = spread(shape).map((q, i) => ({ el: shape.els[i], x: q.x + Math.sin(i * 7.1 + 1) * 5, y: q.y + Math.cos(i * 4.3) * 5 }));
  const near = nodes.map(() => []); const used = nodes.map(() => 0);
  for (const [a, b, order] of shape.bonds) { near[a].push(b); near[b].push(a); used[a] += order; used[b] += order; }
  const linked = new Set(shape.bonds.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  // 2つの玉を、ちょうど want の距離へ寄せる（far が真なら、近すぎるときだけ離す）
  const fit = (i, j, want, k, far = false) => {
    const a = nodes[i]; const b = nodes[j]; const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.max(Math.hypot(dx, dy), 0.01);
    if (far && d >= want) return;
    const m = ((d - want) / d) * 0.5 * k; a.x += dx * m; a.y += dy * m; b.x -= dx * m; b.y -= dy * m;
  };
  for (let step = 0; step < 500; step++) {
    // 相手が2つなら本当の角度（水は折れ線）、3つなら120度、4つ以上なら90度より広く
    near.forEach((list, i) => {
      const angle = list.length === 2 ? idealAngle(nodes[i].el, 2, used[i]) : list.length === 3 ? (Math.PI * 2) / 3 : Math.PI / 2;
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) if (!linked.has(`${list[p]}|${list[q]}`)) fit(list[p], list[q], 2 * L * Math.sin(angle / 2), 0.3, list.length > 3);
    });
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (!linked.has(`${i}|${j}`)) fit(i, j, L * 1.05, 0.5, true);
    for (const [a, b] of shape.bonds) fit(a, b, L, 0.9);
  }
  let xx = 0; let yy = 0; let xy = 0;
  const cx = nodes.reduce((t, n) => t + n.x, 0) / nodes.length; const cy = nodes.reduce((t, n) => t + n.y, 0) / nodes.length;
  for (const n of nodes) { xx += (n.x - cx) ** 2; yy += (n.y - cy) ** 2; xy += (n.x - cx) * (n.y - cy); }
  const turn = -0.5 * Math.atan2(2 * xy, xx - yy); const c = Math.cos(turn); const s = Math.sin(turn);
  const pts = nodes.map((n) => ({ el: n.el, x: (n.x - cx) * c - (n.y - cy) * s, y: (n.x - cx) * s + (n.y - cy) * c }));
  const r = (n) => (n.el === 'H' ? LOOK.hydrogenRadius : LOOK.atomRadius);
  const x0 = Math.min(...pts.map((n) => n.x - r(n))); const x1 = Math.max(...pts.map((n) => n.x + r(n))); const y0 = Math.min(...pts.map((n) => n.y - r(n))); const y1 = Math.max(...pts.map((n) => n.y + r(n)));
  for (const n of pts) { n.x -= (x0 + x1) / 2; n.y -= (y0 + y1) / 2; }
  return { nodes: pts, bonds: shape.bonds, w: x1 - x0, h: y1 - y0 };
}
