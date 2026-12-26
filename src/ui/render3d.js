// 立体の絵をかく：原子は光の当たった玉、結合は筒、床には影。作業台でも図鑑でも同じ絵
import { ELEMENTS, METALS } from '../data/elements.js';
import { LOOK } from './look.js';

export const radiusOf = (el) => (el === 'H' ? LOOK.hydrogenRadius : el === '@' ? LOOK.tileRadius : LOOK.atomRadius);

// 色の明るさ（0〜255）。文字を白にするか黒にするかを決める
const brightness = (hex) => { const v = parseInt(hex.slice(1), 16); return ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11; };

// 化合物の札：実物の色をした、角のとれた結晶の板に式を書く
function tile(ctx, x, y, r, node, fog) {
  const color = node.color ?? '#cfe8ff';
  ctx.font = `800 ${Math.round(r * 0.56)}px system-ui, sans-serif`;
  const w = Math.max(r * 1.9, ctx.measureText(node.label ?? '?').width + r * 0.7); const hgt = r * 1.25;
  const g = ctx.createLinearGradient(x, y - hgt / 2, x, y + hgt / 2);
  g.addColorStop(0, shade(color, 1.35)); g.addColorStop(0.5, color); g.addColorStop(1, shade(color, 0.55));
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - hgt / 2, w, hgt, r * 0.3);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke();
  if (fog > 0) { ctx.fillStyle = `rgba(10,14,44,${fog})`; ctx.fill(); }
  ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - hgt / 2 + 3, w - 6, hgt * 0.32, r * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = brightness(color) > 140 ? '#10182e' : '#ffffff';
  ctx.fillText(node.label ?? '?', x, y + r * 0.06);
  return w / 2;
}

function shade(hex, rate) { // rate が1より小さいと暗く、大きいと明るく
  const v = parseInt(hex.slice(1), 16);
  const ch = (shift) => Math.max(0, Math.min(255, Math.round(((v >> shift) & 255) * rate + (rate > 1 ? (rate - 1) * 120 : 0))));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// 空間の点（まん中が原点）を、画面の点にする。view＝{yaw, pitch, zoom, cx, cy}
export function project(view, p) {
  const cy = Math.cos(view.yaw); const sy = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch); const sp = Math.sin(view.pitch);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const y2 = p.y * cp - z1 * sp;
  const depth = p.y * sp + z1 * cp; // 大きいほど手前
  const scale = (LOOK.camera / (LOOK.camera - depth)) * view.zoom;
  return { x: view.cx + x1 * scale, y: view.cy + y2 * scale, depth, scale };
}

// 画面の点を、決めた奥行きの空間の点に戻す（原子を指で動かすときに使う）
export function unproject(view, sx, sy, depth) {
  const scale = (LOOK.camera / (LOOK.camera - depth)) * view.zoom;
  const x1 = (sx - view.cx) / scale; const y2 = (sy - view.cy) / scale;
  const cy = Math.cos(view.yaw); const syaw = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch); const sp = Math.sin(view.pitch);
  const y = y2 * cp + depth * sp;
  const z1 = -y2 * sp + depth * cp;
  return { x: x1 * cy - z1 * syaw, y, z: x1 * syaw + z1 * cy };
}

function sphere(ctx, x, y, r, color, fog) {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.06, x, y, r * 1.05);
  g.addColorStop(0, shade(color, 1.9));
  g.addColorStop(0.32, color);
  g.addColorStop(1, shade(color, 0.46));
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.07); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
  if (fog > 0) { ctx.fillStyle = `rgba(10,14,44,${fog})`; ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.46, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
}

function tube(ctx, a, b, width, ionic, ox, oy) {
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x + ox, a.y + oy); ctx.lineTo(b.x + ox, b.y + oy);
  if (ionic) { ctx.setLineDash([2, width * 1.6]); ctx.lineWidth = width * 0.7; ctx.strokeStyle = '#ffe9a8'; ctx.stroke(); ctx.setLineDash([]); return; }
  ctx.lineWidth = width; ctx.strokeStyle = '#59628a'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(a.x + ox - width * 0.12, a.y + oy - width * 0.16); ctx.lineTo(b.x + ox - width * 0.12, b.y + oy - width * 0.16);
  ctx.lineWidth = width * 0.5; ctx.strokeStyle = '#eef2ff'; ctx.stroke();
}

// 手の点を置く向き：となりの原子がいない、いちばん広いすきまに順に置く
function dotAngles(taken, count) {
  const result = [];
  for (let k = 0; k < count; k++) {
    if (taken.length === 0) { taken.push(-Math.PI / 2); result.push(-Math.PI / 2); continue; }
    const sorted = [...taken].sort((a, b) => a - b);
    let best = 0; let gap = -1;
    for (let i = 0; i < sorted.length; i++) {
      const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2;
      if (next - sorted[i] > gap) { gap = next - sorted[i]; best = sorted[i] + (next - sorted[i]) / 2; }
    }
    taken.push(best); result.push(best);
  }
  return result;
}

// 場面をかく。nodes＝{id,el,n,x,y,z}（まん中が原点）、bonds＝{a,b,order}
// opts：dots(id)＝手の点の数、sel＝選んだ原子、glow＝光らせる原子のID、floor＝床の高さ（なければ床なし）、time＝今の時刻
// 返すのは、原子ごとの画面上の位置（押した場所を調べるのに使う）
export function drawScene(ctx, view, nodes, bonds, opts = {}) {
  const glow = opts.glow ?? new Set();
  const spots = new Map(nodes.map((n) => { const p = project(view, n); return [n.id, { ...p, scale: p.scale * (n.shrink ?? 1), el: n.el }]; })); // shrink＝小さくかく割合（脇によけたもの）

  if (opts.floor != null) {
    // 床の方眼と、原子の影（奥行きがひと目でわかる）
    const span = opts.floorSpan ?? 260; const step = 52;
    ctx.lineWidth = 1;
    for (let k = -span; k <= span; k += step) {
      for (const [p, q] of [[{ x: k, z: -span }, { x: k, z: span }], [{ x: -span, z: k }, { x: span, z: k }]]) {
        const a = project(view, { x: p.x, y: opts.floor, z: p.z }); const b = project(view, { x: q.x, y: opts.floor, z: q.z });
        const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        g.addColorStop(0, 'rgba(95,227,255,0.03)'); g.addColorStop(0.5, 'rgba(95,227,255,0.16)'); g.addColorStop(1, 'rgba(95,227,255,0.03)');
        ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (const n of nodes) {
      const s = project(view, { x: n.x, y: opts.floor, z: n.z });
      const r = radiusOf(n.el) * s.scale;
      const fade = Math.max(0.08, 0.34 - (opts.floor - n.y) * 0.0012);
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 1.05, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fill();
    }
  }

  // 奥のものから順にかく。結合は、つながる2つの原子のうち奥のほうより少し奥
  const items = [];
  for (const n of nodes) items.push({ depth: spots.get(n.id).depth, atom: n });
  for (const b of bonds) {
    const a = spots.get(b.a); const c = spots.get(b.b);
    if (a && c) items.push({ depth: Math.min(a.depth, c.depth) - 0.5, bond: b, a, c });
  }
  items.sort((p, q) => p.depth - q.depth);
  const depths = nodes.map((n) => spots.get(n.id).depth);
  const near = Math.max(...depths, 0); const far = Math.min(...depths, 0);

  for (const item of items) {
    if (item.bond) {
      const { a, c, bond } = item;
      const scale = (a.scale + c.scale) / 2;
      const dx = c.x - a.x; const dy = c.y - a.y; const d = Math.max(Math.hypot(dx, dy), 0.01);
      const gap = LOOK.bondGap * 1.5 * scale; const width = (bond.order > 1 ? 5 : 7) * scale;
      const ionic = METALS.has(a.el) !== METALS.has(c.el);
      if (glow.has(bond.a) && glow.has(bond.b)) { ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 16 * scale; }
      for (let k = 0; k < bond.order; k++) {
        const off = (k - (bond.order - 1) / 2) * gap;
        tube(ctx, a, c, width, ionic, (-dy / d) * off, (dx / d) * off);
      }
      ctx.shadowBlur = 0;
      continue;
    }
    const n = item.atom; const s = spots.get(n.id); const e = ELEMENTS[n.el];
    const r = radiusOf(n.el) * s.scale;
    const fog = near - far > 1 ? ((near - s.depth) / (near - far)) * 0.2 : 0;
    for (let k = 0; k < (n.n ?? 0); k++) { // くっつけた中性子
      const ang = Math.PI * (0.25 + 0.5 * k);
      sphere(ctx, s.x + Math.cos(ang) * r * 1.05, s.y + Math.sin(ang) * r * 1.05, r * 0.45, ELEMENTS.n.color, fog);
    }
    if (glow.has(n.id)) { ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 22 * s.scale; }
    if (n.el === '@') {
      const half = tile(ctx, s.x, s.y, r, n, fog);
      ctx.shadowBlur = 0;
      if (opts.sel === n.id) { ctx.lineWidth = 3; ctx.strokeStyle = '#5fe3ff'; ctx.setLineDash([8, 6]); ctx.strokeRect(s.x - half - 5, s.y - r * 0.62 - 5, half * 2 + 10, r * 1.25 + 10); ctx.setLineDash([]); }
      continue;
    }
    sphere(ctx, s.x, s.y, r, e.color, fog);
    ctx.shadowBlur = 0;
    const label = n.el === 'H' && n.n ? (n.n === 1 ? 'D' : 'T') : n.el;
    ctx.font = `800 ${Math.round(r * (label.length > 1 ? 0.82 : 1.02))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = e.ink; ctx.fillText(label, s.x, s.y + r * 0.04);
    if (opts.sel === n.id) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate((opts.time ?? 0) * 0.0016);
      ctx.setLineDash([r * 0.5, r * 0.36]); ctx.lineWidth = 3; ctx.strokeStyle = '#5fe3ff';
      ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
    }
    const count = opts.dots ? opts.dots(n.id) : 0;
    if (count > 0) {
      const taken = bonds.filter((b) => b.a === n.id || b.b === n.id).map((b) => {
        const o = spots.get(b.a === n.id ? b.b : b.a);
        return Math.atan2(o.y - s.y, o.x - s.x);
      });
      for (const ang of dotAngles(taken, count)) {
        const px = s.x + Math.cos(ang) * (r + 7 * s.scale); const py = s.y + Math.sin(ang) * (r + 7 * s.scale);
        ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(px, py, LOOK.dotRadius * s.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd257'; ctx.fill(); ctx.shadowBlur = 0;
      }
    }
  }
  return spots;
}

// 画面のきめ細かさに合わせて、かく場所を用意する
export function fitCanvas(canvas, width, height, maxRatio = 3) {
  const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

// 奥行きなしで、決めた場所と大きさにかく（投げた化合物が敵へ飛んでいく絵）。pts＝{x,y,r,el,n,label,color}、bonds＝[i,j,本数]
export function drawFlat(ctx, pts, bonds) {
  for (const [i, j, order] of bonds) {
    const a = pts[i]; const c = pts[j];
    const dx = c.x - a.x; const dy = c.y - a.y; const d = Math.max(Math.hypot(dx, dy), 0.01);
    const k0 = (a.r + c.r) / (LOOK.atomRadius * 2);
    for (let k = 0; k < order; k++) {
      const off = (k - (order - 1) / 2) * LOOK.bondGap * 1.5 * k0;
      tube(ctx, a, c, (order > 1 ? 5 : 7) * k0, METALS.has(a.el) !== METALS.has(c.el), (-dy / d) * off, (dx / d) * off);
    }
  }
  for (const p of pts) {
    if (p.r < 0.6) continue;
    if (p.el === '@') { tile(ctx, p.x, p.y, p.r, p, 0); continue; }
    const e = ELEMENTS[p.el];
    sphere(ctx, p.x, p.y, p.r, e.color, 0);
    const label = p.el === 'H' && p.n ? (p.n === 1 ? 'D' : 'T') : p.el;
    ctx.font = `800 ${Math.round(p.r * (label.length > 1 ? 0.82 : 1.02))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = e.ink; ctx.fillText(label, p.x, p.y + p.r * 0.04);
  }
}

