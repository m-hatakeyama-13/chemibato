// 反応の見せ方（S-30）：関係のないものを画面の外へ出し、反応するものだけを平面に名前つきで並べ、ぶつけて、組みかえて、できたものの名前を出す
import { COMPOUND_BY_ID } from '../data/compounds.js';
import { flatLayout } from './layout.js';
import { drawFlat, radiusOf } from './render3d.js';
import { drawCondition } from './rxfx.js';
import { LOOK } from './look.js';

const flats = new Map();
const tileWidth = (c) => Math.max(1.9, c.formula.length * 0.36 + 0.75) * LOOK.tileRadius;
// 化合物の平面の図：原子の場所（まん中が原点）と、はみ出しをふくむ幅・高さ
function flatOf(c) {
  if (!flats.has(c.id)) {
    if (c.tile) flats.set(c.id, { nodes: [{ x: 0, y: 0, el: '@' }], bonds: [], w: tileWidth(c), h: LOOK.tileRadius * 1.3 });
    else flats.set(c.id, flatLayout(c.shape));
  }
  return flats.get(c.id);
}

// 式の片側（[[化合物のID, 数], …]）を、area {x, y, w, h} の中に並べる。同じ化合物はまとめて、名前を1つつける
// 返すもの：groups＝分子ごとの {compound, atoms:[{x, y, r}]}、labels、plus（＋の場所）、s＝大きさ
export function placeSide(side, area, measure, font) {
  const kinds = side.map(([id, n]) => { const c = COMPOUND_BY_ID.get(id); return { c, n, f: flatOf(c), name: c.name, formula: `${n > 1 ? `${n} ` : ''}${c.formula}` }; });
  const labelH = font * 2.9; const plusW = font * 2.2; const gapY = font * 0.9;
  const build = (s) => {
    const pad = 12 * s;
    const boxes = kinds.map((k) => {
      const w = k.f.w * s + pad; const h = k.f.h * s + pad;
      const cols = Math.max(1, Math.min(k.n, Math.ceil(Math.sqrt((k.n * 1.5 * h) / w))));
      const rows = Math.ceil(k.n / cols);
      return { ...k, cw: w, ch: h, cols, w: Math.max(cols * w, Math.min(area.w - 8, Math.max(measure(k.name), measure(k.formula)) + 6)), h: rows * h + labelH };
    });
    const lines = [[]]; let x = 0;
    for (const b of boxes) {
      const line = lines.at(-1); const need = b.w + (line.length ? plusW : 0);
      if (line.length && x + need > area.w) { lines.push([b]); x = b.w; } else { line.push(b); x += need; }
    }
    const wide = Math.max(...lines.map((l) => l.reduce((t, b) => t + b.w, 0) + plusW * (l.length - 1)));
    const high = lines.reduce((t, l) => t + Math.max(...l.map((b) => b.h)), 0) + gapY * (lines.length - 1);
    return { s, lines, wide, high };
  };
  let plan = build(LOOK.rxMaxScale);
  while ((plan.wide > area.w || plan.high > area.h) && plan.s > 0.2) plan = build(plan.s * 0.94);
  const out = { groups: [], labels: [], plus: [], s: plan.s };
  let y = area.y + (area.h - plan.high) / 2;
  plan.lines.forEach((line, li) => {
    const lh = Math.max(...line.map((b) => b.h));
    let x = area.x + (area.w - line.reduce((t, b) => t + b.w, 0) - plusW * (line.length - 1)) / 2;
    if (li > 0) out.plus.push({ x: Math.max(area.x + font * 0.6, x - plusW / 2), y: y + (lh - labelH) / 2 });
    line.forEach((b, i) => {
      if (i > 0) { out.plus.push({ x: x + plusW / 2, y: y + (lh - labelH) / 2 }); x += plusW; }
      const rows = Math.ceil(b.n / b.cols); const top = y + lh - b.h;
      for (let k = 0; k < b.n; k++) {
        const row = Math.floor(k / b.cols); const inRow = row === rows - 1 ? b.n - row * b.cols : b.cols;
        const cx = x + b.w / 2 + ((k % b.cols) - (inRow - 1) / 2) * b.cw; const cy = top + (row + 0.5) * b.ch;
        out.groups.push({ compound: b.c, x: cx, y: cy, atoms: b.f.nodes.map((n) => ({ x: cx + n.x * plan.s, y: cy + n.y * plan.s, r: radiusOf(n.el) * plan.s })) });
      }
      out.labels.push({ x: x + b.w / 2, y: y + lh - labelH + font * 1.05, name: b.name, formula: b.formula });
      x += b.w;
    });
    y += lh + gapY;
  });
  return out;
}

// 前の原子の一覧を、式のとおりの分子に分ける（つながりのかたまりを、元素の数で見分ける）
function matchGroups(gone, bonds, groups) {
  const byId = new Map(gone.map((a) => [a.id, a])); const seen = new Set(); const lumps = [];
  for (const a of gone) {
    if (seen.has(a.id)) continue;
    const ids = [a.id]; seen.add(a.id);
    for (let i = 0; i < ids.length; i++) for (const b of bonds) { const o = b.a === ids[i] ? b.b : b.b === ids[i] ? b.a : null; if (o !== null && byId.has(o) && !seen.has(o)) { seen.add(o); ids.push(o); } }
    const list = ids.map((id) => byId.get(id));
    lumps.push({ list, key: list.map((x) => x.cid ?? x.el).sort().join() });
  }
  return groups.map((g) => {
    const els = g.compound.tile ? ['@'] : g.compound.shape.els;
    const key = g.compound.tile ? g.compound.id : [...els].sort().join();
    const at = lumps.findIndex((l) => l.key === key);
    const list = at >= 0 ? lumps.splice(at, 1)[0].list : [];
    return els.map((el) => { const i = list.findIndex((x) => x.el === el); return i >= 0 ? list.splice(i, 1)[0] : null; });
  });
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { const u = clamp01(v); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;
const noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// 場面を作る。old＝反応の前 {atoms:[{id, el, n, cid, x, y, r}]（画面上の場所）, bonds}、born＝できた原子（式の順）、
// others＝関係のないかたまり [{ids, left}]、area＝使ってよい場所、tick(kind)＝音の合図
export function createRxShow({ old, rx, born, others, bonds, area, width, ctx, tick }) {
  const font = Math.round(Math.max(17, Math.min(30, width / 34)));
  ctx.font = `800 ${font}px system-ui, sans-serif`;
  const measure = (text) => ctx.measureText(text).width;
  const from = placeSide(rx.in, area, measure, font); const to = placeSide(rx.out, area, measure, font);
  const bornIds = new Set(born.map((a) => a.id)); const otherIds = new Set(others.flatMap((g) => g.ids));
  const gone = old.atoms.filter((a) => !otherIds.has(a.id));
  const start = matchGroups(gone, old.bonds, from.groups);
  const mid = { x: area.x + area.w / 2, y: area.y + area.h / 2 };
  const span = Math.min(area.w, area.h) * 0.36;
  const paint = (c, a) => (c.tile ? { el: '@', label: c.formula, color: c.color } : { el: a.el, n: a.n });

  // 動く玉：前の場所 → 平面の場所 → ぶつかる → 散る → 新しい場所
  const balls = []; const cuts = []; const joins = [];
  from.groups.forEach((g, gi) => {
    const base = balls.length; const shape = flatOf(g.compound);
    g.atoms.forEach((p, i) => {
      const s = start[gi][i]; const el = shape.nodes[i].el; const no = balls.length;
      const ang = Math.atan2(p.y - mid.y, p.x - mid.x) + (noise(no) - 0.5) * 1.6; const far = span * (0.35 + 0.65 * noise(no + 50));
      balls.push({ ...paint(g.compound, { el, n: s?.n ?? 0 }), key: el === '@' ? null : `${el}${s?.n ?? 0}`, p0: s ? { x: s.x, y: s.y, r: s.r } : { ...p, r: 0 }, p1: p,
        p2: { x: mid.x + (g.x - mid.x) * 0.12 + (p.x - g.x) * 0.8, y: mid.y + (g.y - mid.y) * 0.12 + (p.y - g.y) * 0.8 }, p3: { x: mid.x + Math.cos(ang) * far, y: mid.y + Math.sin(ang) * far } });
    });
    for (const [a, b, order] of shape.bonds) cuts.push([base + a, base + b, order]);
  });
  let next = 0; // できた原子は、式の順・形の順に並んでいる
  const free = balls.map((b, i) => ({ i, key: b.key })).filter((b) => b.key);
  to.groups.forEach((g) => {
    const shape = flatOf(g.compound); const own = [];
    g.atoms.forEach((p, i) => {
      const atom = born[next++]; const el = shape.nodes[i].el;
      let at = el === '@' ? -1 : free.findIndex((f) => f.key === `${el}${atom?.n ?? 0}`);
      if (at < 0 && el !== '@') at = free.findIndex((f) => f.key.replace(/\d$/, '') === el);
      if (at >= 0) { const [f] = free.splice(at, 1); own.push(f.i); Object.assign(balls[f.i], { p4: p, id: atom?.id }); } else { own.push(balls.length); balls.push({ ...paint(g.compound, { el, n: atom?.n ?? 0 }), fresh: true, p4: p, id: atom?.id, p3: mid }); }
    });
    for (const [a, b, order] of shape.bonds) joins.push([own[a], own[b], order]);
  });

  // 時間のくぎり
  const T = LOOK.rxShow; const at = {}; let sum = 0;
  for (const k of Object.keys(T)) { at[k] = sum; sum += T[k]; }
  const part = (t, k) => clamp01((t - at[k]) / T[k]);
  let broke = 0; let joined = 0; let hit = false; let named = false; let begun = false;

  function label(l, k, pop) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = k; ctx.translate(l.x, l.y); const z = pop ? 1 + 0.35 * (1 - k) : 1; ctx.scale(z, z);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(3,4,20,0.9)'; ctx.lineWidth = 5;
    for (const [text, dy, color, size] of [[l.name, 0, '#ffffff', 1], [l.formula, font * 1.25, '#ffe27a', 0.92]]) { ctx.font = `800 ${font * size}px system-ui, sans-serif`; const long = ctx.measureText(text).width; if (long > area.w - 8) ctx.font = `800 ${(font * size * (area.w - 8)) / long}px system-ui, sans-serif`; ctx.strokeText(text, 0, dy); ctx.fillStyle = color; ctx.fillText(text, 0, dy); }
    ctx.restore();
  }
  const signs = (list, k) => { if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.font = `800 ${font * 1.7}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#bfe9ff'; for (const p of list) ctx.fillText('＋', p.x, p.y); ctx.restore(); };

  // 1コマかく。t＝始まってからの時間、spot(id)＝立体の作業台での、今の画面上の場所 {x, y, r, …}。返すもの：終わったか
  function draw(c, t, time, spot) {
    ctx = c;
    const gather = ease(part(t, 'gather')); const smash = part(t, 'hit') ** 2.4; const cut = clamp01((t - at.cut - T.cut * 0.3) / (T.cut * 0.7)); // ぶつかる → 名前が消える → 棒が切れる
    const move = ease(part(t, 'move')); const back = ease(part(t, 'back'));
    if (!begun && t > at.hold) { begun = true; tick(rx.cond); }
    if (!hit && t >= at.cut) { hit = true; tick('hit'); }
    const brokeNow = t < at.cut ? 0 : Math.min(cuts.length, Math.ceil(cut * 1.15 * cuts.length));
    if (brokeNow > broke) { if (broke === 0 || brokeNow === cuts.length || brokeNow % 3 === 0) tick('break'); broke = brokeNow; }
    const joinNow = t < at.join ? 0 : Math.min(joins.length, Math.ceil(part(t, 'join') * joins.length));
    if (joinNow > joined) { if (joined === 0 || joinNow === joins.length || joinNow % 3 === 0) tick('join'); joined = joinNow; }
    if (!named && t >= at.show) { named = true; tick('made'); }

    // 条件ごとの演出：並んだら始まり、組みかわると消えていく
    const power = Math.min(clamp01((t - at.hold) / 500), 1 - clamp01((t - at.join) / (T.join + 300)));
    const boom = t < at.cut ? 0 : 1 - clamp01((t - at.cut) / 620);
    if (power > 0) drawCondition(ctx, rx.cond, 'behind', time, power, boom, area, mid);

    // 関係のないもの：左右の画面の外へ。終わったら戻る
    const away = gather * (1 - back);
    for (const g of others) {
      const pts = g.ids.map((id) => { const s = spot(id); return { ...s, x: s.x + (g.left ? -1 : 1) * width * away }; });
      if (away < 0.999) drawFlat(ctx, pts, bonds.filter((b) => g.ids.includes(b.a) && g.ids.includes(b.b)).map((b) => [g.ids.indexOf(b.a), g.ids.indexOf(b.b), b.order]));
    }

    const shake = boom > 0.4 ? (boom - 0.4) * 14 : 0;
    const pts = balls.map((b, i) => {
      let x; let y; let r;
      if (t < at.cut) {
        x = mix(mix(b.p0?.x ?? mid.x, b.p1?.x ?? mid.x, gather), b.p2?.x ?? mid.x, smash); y = mix(mix(b.p0?.y ?? mid.y, b.p1?.y ?? mid.y, gather), b.p2?.y ?? mid.y, smash);
        r = b.fresh ? 0 : mix(b.p0.r, b.p1.r, gather);
      } else {
        const burst = 1 - (1 - cut) ** 3; const p2 = b.p2 ?? mid; const r1 = b.p1?.r ?? 0;
        x = mix(p2.x, b.p3.x, burst); y = mix(p2.y, b.p3.y, burst);
        if (b.p4) { x = mix(x, b.p4.x, move); y = mix(y, b.p4.y, move); r = b.fresh ? b.p4.r * ease(part(t, b.el === '@' ? 'join' : 'move')) : mix(r1, b.p4.r, move); } else r = r1 * (1 - ease(cut * 1.3));
        x += (noise(i + time) - 0.5) * shake; y += (noise(i + time + 9) - 0.5) * shake;
      }
      if (back > 0 && b.id !== undefined && bornIds.has(b.id)) { const s = spot(b.id); x = mix(x, s.x, back); y = mix(y, s.y, back); r = mix(r, s.r, back); }
      return { el: b.el, n: b.n, label: b.label, color: b.color, x, y, r };
    });
    drawFlat(ctx, pts, t < at.move ? cuts.slice(broke) : joins.slice(0, joined));

    if (boom > 0) { // バーン
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const R = span * (0.35 + 1.2 * (1 - boom)); const g = ctx.createRadialGradient(mid.x, mid.y, 0, mid.x, mid.y, R);
      g.addColorStop(0, `rgba(255,250,225,${0.85 * boom * boom})`); g.addColorStop(0.4, `rgba(255,205,110,${0.4 * boom})`); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.fillRect(mid.x - R, mid.y - R, R * 2, R * 2);
      ctx.strokeStyle = `rgba(255,240,200,${boom * 0.8})`; ctx.lineWidth = 2 + 7 * boom; ctx.beginPath(); ctx.arc(mid.x, mid.y, R * 0.95, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (power > 0) drawCondition(ctx, rx.cond, 'front', time, power, boom, area, mid);

    const before = t < at.cut ? clamp01((t - at.gather - T.gather * 0.55) / 260) : 1 - clamp01((t - at.cut) / 220); // 名前は、ぶつかってから消える
    from.labels.forEach((l) => label({ ...l, x: mix(l.x, mid.x + (l.x - mid.x) * 0.35, smash), y: l.y }, before));
    signs(from.plus, Math.min(before, 1 - smash * 1.6));
    const after = Math.min(clamp01((t - at.show) / 260), 1 - clamp01((t - at.back) / (T.back * 0.6)));
    to.labels.forEach((l) => label(l, after, true)); signs(to.plus, after);
    return t >= sum;
  }
  return { draw, total: sum, backAt: at.back, slots: balls.filter((b) => b.id !== undefined).map((b) => ({ id: b.id, x: b.p4.x, y: b.p4.y })) };
}
