// 作業台の画面：奥行きのある空間に原子をかき、指の操作を受けとる。中身（つなぐ決まり）は呼ぶ側が持つ
// 操作：原子を押す／原子を引っぱって別の原子に重ねる（つなぐ）／棒を押す（外す）／上へはじく（投げる）／下へ引く（もどす）／何もない所を引く（回す）／2本の指を広げる・つまむ（拡大・縮小）
import { dots, freeHands, components } from '../core/molecule.js';
import { stepLayout } from './layout.js';
import { createRxShow } from './rxshow.js';
import { drawScene, drawFlat, fitCanvas, project, unproject, radiusOf } from './render3d.js';
import { grab, targetNear, isThrow, zoomFor } from './touch.js';
import { createZoom, startsPinch } from './zoom.js';
import { LOOK } from './look.js';
import { COMPOUND_BY_ID } from '../data/compounds.js';

// handlers：onAtom(id)／onBond(a,b)／onLink(a,b)／onThrow(ids)／onReturn(ids)。onThrow と onReturn は、なくてもよい
// opts：zone()＝原子を置く範囲の上下のあき {top, bottom}、floor＝床と影をかくか、emptyText＝何もないときの文
export function createBenchView(handlers, opts = {}) {
  const el = document.createElement('div');
  el.className = 'bench';
  el.innerHTML = `<canvas class="bench-canvas"></canvas><div class="bench-empty">${opts.emptyText ?? '手札の原子を押して、ここで組み立てよう'}</div>`;
  const canvas = el.querySelector('canvas');
  const empty = el.querySelector('.bench-empty');
  const nodes = new Map(); // 原子のID → 空間の位置と動き
  let bench = null;
  let ready = [];          // できあがった化合物 {ids, name, isNew}
  let glow = new Set();
  let spots = new Map();   // 原子のID → 画面上の位置（直前にかいたもの）
  let drag = null;
  let flights = [];        // 敵へ飛んでいる化合物の絵
  let rx = null;           // 反応の動きを見せているあいだの、進み具合 {show, t＝経った時間, landed＝できたものを作業台に置いたか, fast＝早送り}
  const turn = { yaw: 0, pitch: 0 }; // 指で回したぶん
  const zoom = createZoom();         // 2本の指で拡大したぶん
  const fingers = new Map();         // 今ふれている指 → 場所
  let pinch = null;                  // 拡大の途中 {ids, mid, gap}
  let started = false;

  const zone = () => ({ top: 0, bottom: 0, ...(opts.zone?.() ?? {}) });
  // 原子を置く箱。画面では拡大してかくので、そのぶん小さくしておく（はしの原子が画面の外に出ないように）。zh＝画面上の高さ
  const size = () => {
    const z = zone(); const zh = Math.max(120, (el.clientHeight || 240) - z.top - z.bottom); const zw = el.clientWidth || 320; const zoom = zoomFor(zw, zh);
    return { w: zw / zoom, h: zh / zoom, d: LOOK.benchDepth, top: z.top, zh, zoom };
  };
  const middle = (box) => ({ x: (el.clientWidth || 320) / 2, y: box.top + box.zh / 2 - 12 });
  const viewOf = (box, time) => ({
    yaw: turn.yaw + Math.sin(time * LOOK.swaySpeed) * LOOK.sway, pitch: LOOK.tilt + turn.pitch,
    zoom: box.zoom * zoom.z.u, cx: middle(box).x + zoom.z.x, cy: middle(box).y + zoom.z.y,
  });
  const centered = (n, box) => ({ x: n.x - box.w / 2, y: n.y - box.h / 2, z: n.z - box.d / 2 });
  const groupOf = (id) => components(bench).find((ids) => ids.includes(id)) ?? [id];

  function frame(time) {
    if (!el.isConnected) { started = false; return; } // 画面を出たら止まる
    requestAnimationFrame(frame);
    if (!bench) return;
    const box = size();
    if (!rx || rx.landed) stepLayout([...nodes.values()], bench.bonds, box, 0.08, 0);
    zoom.step();
    const view = viewOf(box, time);
    frame.view = view; frame.box = box;
    const ctx = fitCanvas(canvas, el.clientWidth || 320, el.clientHeight || 240);
    if (rx) { drawReaction(ctx, time, view, box); return; }
    const list = bench.atoms.map((a) => {
      const c = a.cid ? COMPOUND_BY_ID.get(a.cid) : null;
      const p = centered(nodes.get(a.id), box);
      return { id: a.id, el: a.el, n: a.n, label: c?.formula, color: c?.color, x: p.x, y: p.y, z: p.z };
    });
    spots = drawScene(ctx, view, list, bench.bonds, {
      dots: (id) => dots(bench, id), sel: bench.sel, glow, time,
      floor: opts.floor === false ? null : Math.min(box.h / 2 - 14, LOOK.floorDrop), floorSpan: Math.max(box.w, 340) * 0.62,
    });
    drawExtras(ctx, time);
  }

  // 絵の上に重ねるもの：つなぐ相手のしるし、できあがった化合物の名前、飛んでいる化合物
  function drawExtras(ctx, time) {
    const from = drag?.moved && drag.id !== null ? spots.get(drag.id) : null;
    const to = from ? spots.get(linkTarget(drag)) : null;
    if (from && to) {
      ctx.save(); ctx.strokeStyle = '#5fe3ff'; ctx.lineWidth = 4; ctx.shadowColor = '#5fe3ff'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(to.x, to.y, radiusOf(to.el) * to.scale + 7, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const r of ready) {
      const pts = r.ids.map((id) => spots.get(id)).filter(Boolean);
      if (!pts.length || (drag?.moved && r.ids.includes(drag.id))) continue;
      const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const y = Math.min(...pts.map((p) => p.y - radiusOf(p.el) * p.scale)) - 12;
      const hop = Math.sin(time * 0.006) * 4;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
      ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = r.soft ? '#9fe6ff' : r.unknown ? '#c4c9e8' : '#ffe27a';
      ctx.fillText(`${r.isNew ? 'NEW　' : ''}${r.name}`, x, y);
      if (r.unknown) { ctx.restore(); continue; } // 図鑑にない形は、名前のかわりの文だけ（上向きの印は出さない）
      ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const k of [0, 9]) { ctx.globalAlpha = k ? 0.5 : 1; ctx.beginPath(); ctx.moveTo(x - 9, y - 20 - k + hop); ctx.lineTo(x, y - 29 - k + hop); ctx.lineTo(x + 9, y - 20 - k + hop); ctx.stroke(); }
      ctx.restore();
    }
    flights = flights.filter((f) => {
      const t = Math.min(1, (time - (f.t0 ??= time)) / LOOK.flyMs);
      const e = t * t; const shrink = 1 - 0.62 * e;
      const pts = f.pts.map((p) => ({ ...p, r: p.r * shrink,
        x: f.cx + (f.to.x - f.cx) * e + (p.x - f.cx) * shrink,
        y: f.cy + (f.to.y - f.cy) * e + (p.y - f.cy) * shrink - Math.sin(t * Math.PI) * 26 }));
      ctx.save(); ctx.shadowColor = f.sun ? '#fff3c4' : '#ffd257'; ctx.shadowBlur = 26; drawFlat(ctx, pts, f.bonds); ctx.restore();
      if (t >= 1) f.done();
      return t < 1;
    });
  }

  // 反応の動き（S-30）。capture() で前のようすを写し、中身を組みかえて update() したあと、replay() を呼ぶ。終わったら resolve する
  // tick(kind)＝音の合図（条件の名前・hit・break・join・made）
  const flatSpot = (a, s) => ({ id: a.id, el: a.el, n: a.n, cid: a.cid, label: a.cid ? COMPOUND_BY_ID.get(a.cid).formula : undefined, color: a.cid ? COMPOUND_BY_ID.get(a.cid).color : undefined, x: s.x, y: s.y, r: radiusOf(a.el) * s.scale });
  function capture() {
    const mid = middle(size());
    return { atoms: bench.atoms.map((a) => flatSpot(a, spots.get(a.id) ?? { ...mid, scale: 1 })), bonds: bench.bonds.map((b) => ({ ...b })) };
  }
  function replay(old, reaction, tick = () => {}) {
    if (!el.isConnected) return Promise.resolve();
    const was = new Set(old.atoms.map((a) => a.id)); const born = bench.atoms.filter((a) => !was.has(a.id));
    if (!born.length || !reaction?.in) return Promise.resolve();
    zoom.reset(); // 反応は、全体が見えるように
    const width = el.clientWidth || 320; const box = size(); const bornIds = new Set(born.map((a) => a.id));
    const others = components(bench).filter((ids) => !bornIds.has(ids[0])).map((ids) => ({ ids, left: ids.reduce((t, id) => t + (old.atoms.find((a) => a.id === id)?.x ?? 0), 0) / ids.length < width / 2 }));
    const side = Math.max(14, width * 0.04); const bottom = (el.clientHeight || 240) - 40; // 手札とボタンは消えているので、下まで使う
    const show = createRxShow({ old, rx: reaction, born, others, bonds: bench.bonds, width, tick, ctx: canvas.getContext('2d'), area: { x: side, y: box.top, w: width - side * 2, h: Math.max(200, bottom - box.top) } });
    for (const n of nodes.values()) n.held = true;
    el.parentElement?.classList.add('reacting');
    return new Promise((done) => {
      rx = { show, t: 0, last: null, landed: false, fast: false, done };
      setTimeout(() => { if (rx?.done === done) finishReaction(); }, show.total + 1500); // 画面が止まっていても、終わらせる
    });
  }
  // できた原子を、立体の作業台の、今見えている場所に置く
  function land(view, box) {
    rx.landed = true;
    for (const s of rx.show.slots) { const n = nodes.get(s.id); if (!n) continue; const q = unproject(view, s.x, Math.min(s.y, box.top + box.zh - 30), 0); Object.assign(n, { x: q.x + box.w / 2, y: q.y + box.h / 2, z: q.z + box.d / 2 + Math.sin(s.id * 3.1) * 8, vx: 0, vy: 0, vz: 0 }); }
    for (const n of nodes.values()) n.held = false;
  }
  function finishReaction() {
    if (!rx.landed) land(frame.view ?? viewOf(size(), 0), size());
    const r = rx; rx = null;
    el.parentElement?.classList.remove('reacting');
    r.done();
  }
  function drawReaction(ctx, time, view, box) {
    rx.t += Math.min(80, time - (rx.last ?? time)) * (rx.fast ? LOOK.rxSkip : 1); rx.last = time;
    if (!rx.landed && rx.t >= rx.show.backAt) land(view, box);
    const byId = new Map(bench.atoms.map((a) => [a.id, a]));
    if (rx.show.draw(ctx, rx.t, time, (id) => flatSpot(byId.get(id), project(view, centered(nodes.get(id), box))))) finishReaction();
  }

  // 新しいかたまりを出す場所：いくつか候補を出して、今ある原子からいちばん遠い所（重ならないように）
  function freeSpot(box) {
    let best = null; let bestGap = -1;
    for (let k = 0; k < 14; k++) {
      const p = { x: box.w * (0.18 + Math.random() * 0.64), y: box.h * (0.2 + Math.random() * 0.55), z: box.d * (0.44 + Math.random() * 0.12) };
      let gap = Infinity;
      for (const n of nodes.values()) gap = Math.min(gap, Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z));
      if (k === 0 && gap === Infinity) return { x: box.w / 2, y: box.h / 2 - 10, z: box.d / 2 };
      if (gap > bestGap) { best = p; bestGap = gap; }
    }
    return best;
  }

  // 作業台の中身が変わったら呼ぶ。readyList＝できあがった化合物、glowIds＝ほかに光らせる原子
  function update(nextBench, readyList = [], glowIds = []) {
    bench = nextBench;
    ready = readyList;
    glow = new Set([...readyList.filter((r) => !r.unknown).flatMap((r) => r.ids), ...glowIds]);
    const box = size();
    const alive = new Set(bench.atoms.map((a) => a.id));
    for (const id of [...nodes.keys()]) if (!alive.has(id)) nodes.delete(id);
    for (const atom of bench.atoms) {
      if (nodes.has(atom.id)) continue;
      // 新しい原子は、つながった相手のそば（いなければ、あいている所）に出す
      const bond = bench.bonds.find((b) => b.a === atom.id || b.b === atom.id);
      const near = bond ? nodes.get(bond.a === atom.id ? bond.b : bond.a) : null;
      const angle = Math.random() * Math.PI * 2;
      const lift = (Math.random() - 0.5) * Math.PI;
      const far = near ? LOOK.bondLength : 0;
      if (!near) zoom.reset(); // 手札から出したら、どこに出たかわかるように、もとの大きさへもどす
      const base = near ?? freeSpot(box);
      nodes.set(atom.id, {
        id: atom.id, el: atom.el, vx: 0, vy: 0, vz: 0, held: false,
        x: base.x + Math.cos(angle) * Math.cos(lift) * far,
        y: base.y + Math.sin(angle) * Math.cos(lift) * far,
        z: base.z + Math.sin(lift) * far * 0.6,
      });
    }
    if (!bench.atoms.length) zoom.reset(); // 場が空になったら、もとの大きさへ
    empty.hidden = bench.atoms.length > 0;
    if (!started) { started = true; requestAnimationFrame(frame); }
  }

  const point = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  // 引っぱっている原子を重ねる相手。棒やすきまを持っているときは、自分のかたまりの原子は相手にしない
  const linkTarget = (d) => targetNear(spots, d.at, new Set(d.loose ? groupOf(d.id) : [d.id]), (id) => freeHands(bench, id) > 0, LOOK.linkReach);

  // 2本の指のまん中と、間の広さ
  const pair = (ids) => { const [a, b] = ids.map((id) => fingers.get(id)); return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  function beginPinch(ids) {
    const n = drag ? nodes.get(drag.id) : null;
    if (n) n.held = false; // 持ちかけていた原子は、はなす
    drag = null;
    pinch = { ids, ...pair(ids) };
  }
  canvas.addEventListener('pointerdown', (ev) => {
    if (rx && rx.t > 700) rx.fast = true; // 反応の動きのとちゅうで押したら、早送り
    if (!bench || rx) return;
    const p = point(ev);
    if (ev.isPrimary) { fingers.clear(); pinch = null; } // 1本目の指。前の指のはなし忘れを消す
    if (pinch) return; // 3本目の指
    fingers.set(ev.pointerId, p);
    const got = grab(spots, bench.bonds, components(bench), (id) => glow.has(id), p, ev.pointerType === 'mouse' ? LOOK.mouseReach : LOOK.touchReach, LOOK.bondTouch * Math.min(1.6, zoom.z.u));
    if (fingers.size === 2) {
      const ids = [...fingers.keys()];
      if (!drag || startsPinch({ age: ev.timeStamp - drag.t0, onAtom: drag.id !== null, moved: drag.moved }, got.id !== null)) {
        try { canvas.setPointerCapture(ev.pointerId); } catch { /* つかめなくても、そのまま動く */ }
        beginPinch(ids); return;
      }
    }
    // 2本目の指は受けない。ただし、1本目が何もない所（手のひらなど）なら、原子をさわった指にゆずる
    if (drag && !(drag.id === null && got.id !== null)) return;
    const s = spots.get(got.id); const at = nodes.get(got.id);
    drag = { ...got, pointer: ev.pointerId, start: p, last: p, moved: false, t0: ev.timeStamp, time: ev.timeStamp, vy: 0,
      off: s ? { x: s.x - p.x, y: s.y - p.y } : { x: 0, y: 0 }, at: s ? { x: s.x, y: s.y } : p, // 指と玉のずれ（持ったときに玉が指へ飛びつかないように）と、玉の今の場所
      from: at ? { x: at.x, y: at.y } : null }; // 引っぱりはじめの場所
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* つかめなくても、そのまま動く */ }
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, point(ev));
    if (pinch) {
      if (!pinch.ids.includes(ev.pointerId)) return;
      const now = pair(pinch.ids); const box = frame.box ?? size();
      zoom.pinch(pinch.mid, now.mid, now.gap / pinch.gap, middle(box), el.clientWidth || 320, box.zh);
      pinch.mid = now.mid; pinch.gap = now.gap;
      return;
    }
    if (!drag || ev.pointerId !== drag.pointer) return;
    const p = point(ev);
    if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 8) return;
    drag.moved = true;
    const dt = Math.max(1, ev.timeStamp - drag.time);
    drag.vy = drag.vy * 0.5 + ((p.y - drag.last.y) / dt) * 0.5; drag.time = ev.timeStamp;
    if (drag.id === null) { // 何もない所を引っぱる：見る向きを回す
      turn.yaw += (p.x - drag.last.x) * 0.009;
      turn.pitch = Math.max(-0.9, Math.min(0.9, turn.pitch + (p.y - drag.last.y) * 0.006));
      drag.last = p;
      return;
    }
    drag.last = p; drag.at = { x: p.x + drag.off.x, y: p.y + drag.off.y };
    const n = nodes.get(drag.id); const s = spots.get(drag.id);
    if (!n || !s || !frame.view) return;
    const q = unproject(frame.view, drag.at.x, drag.at.y, s.depth); // 奥行きはそのままで、指の場所へ
    const to = { x: q.x + frame.box.w / 2, y: q.y + frame.box.h / 2, z: q.z + frame.box.d / 2 };
    const follow = drag.loose ? 1 : LOOK.dragFollow; // 棒やすきまを持ったら、形のまま動かす
    // 同じ化合物のほかの原子も、いっしょに動かす（棒がゴムのように伸びないように）
    for (const id of groupOf(drag.id)) { const m = nodes.get(id); if (m && m !== n) { m.x += (to.x - n.x) * follow; m.y += (to.y - n.y) * follow; m.z += (to.z - n.z) * follow; } }
    n.held = true; n.x = to.x; n.y = to.y; n.z = to.z;
  });
  const release = (ev) => {
    fingers.delete(ev.pointerId);
    if (pinch?.ids.includes(ev.pointerId)) { pinch = null; return; } // 残った指は、はなすまで何もしない
    if (!drag || ev.pointerId !== drag.pointer) return;
    const d = drag;
    drag = null;
    const n = d.id !== null ? nodes.get(d.id) : null;
    if (n) n.held = false;
    if (ev.type === 'pointercancel') return;
    if (!d.moved) { if (d.bond) handlers.onBond(d.bond.a, d.bond.b); else if (d.id !== null && !d.loose) handlers.onAtom(d.id); return; }
    if (d.id === null) return;
    const box = frame.box ?? size();
    const other = linkTarget(d);
    const mine = groupOf(d.id);
    const done = glow.has(d.id);
    const thrown = Boolean(handlers.onThrow) && isThrow({ up: d.start.y - d.last.y, side: Math.abs(d.last.x - d.start.x), speed: -d.vy, top: d.last.y < box.top + 6, height: box.zh, done });
    // できあがった化合物を投げる途中で、ほかの玉の上を通っても、つなげない相手なら投げるほうにする
    const canLink = other !== null && freeHands(bench, d.id) > 0 && freeHands(bench, other) > 0;
    if (thrown && (other === null || (done && (!canLink || mine.includes(other))))) handlers.onThrow(mine);
    else if (other !== null) {
      handlers.onLink?.(d.id, other);
      // つながったら、相手の横（引っぱってきた向き）に置く。奥行きをそろえて、棒がよく見えるように
      const o = nodes.get(other);
      if (n && o && bench.bonds.some((b) => (b.a === d.id && b.b === other) || (b.a === other && b.b === d.id))) {
        const dx = d.from.x - o.x; const dy = d.from.y - o.y; const len = Math.hypot(dx, dy) || 1;
        n.x = o.x + (dx / len) * LOOK.bondLength; n.y = o.y + (dy / len) * LOOK.bondLength; n.z = o.z; n.vx = 0; n.vy = 0; n.vz = 0;
      }
    }
    else if (handlers.onReturn && d.last.y > box.top + box.zh) handlers.onReturn(mine);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (ev) => { // パソコン：ホイールで拡大・縮小
    ev.preventDefault();
    const p = point(ev); const box = frame.box ?? size();
    zoom.pinch(p, p, Math.exp(-ev.deltaY * 0.002), middle(box), el.clientWidth || 320, box.zh);
  }, { passive: false });

  // かたまりの今の絵を写しとる（このあと中身から消えても、飛ばす絵に使える）
  function snapshot(ids) {
    const index = new Map(ids.map((id, i) => [id, i]));
    const pts = ids.map((id) => {
      const s = spots.get(id); const a = bench.atoms.find((x) => x.id === id); const c = a?.cid ? COMPOUND_BY_ID.get(a.cid) : null;
      return s && a ? { x: s.x, y: s.y, r: radiusOf(a.el) * s.scale, el: a.el, n: a.n, label: c?.formula, color: c?.color } : null;
    });
    if (pts.some((p) => !p)) return null;
    return { pts, bonds: bench.bonds.filter((b) => index.has(b.a) && index.has(b.b)).map((b) => [index.get(b.a), index.get(b.b), b.order]),
      cx: pts.reduce((s, p) => s + p.x, 0) / pts.length, cy: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  }
  // 写しとった絵を、画面の点 to へ飛ばす。着いたら終わる
  function fly(shot, to, sun = false) {
    if (!shot || !el.isConnected) return Promise.resolve();
    return new Promise((done) => { flights.push({ ...shot, to, sun, done }); setTimeout(done, LOOK.flyMs + 400); });
  }
  el.zoomNow = () => ({ ...zoom.z }); // 確かめ用：今の拡大
  el.peek = () => Object.fromEntries([...spots].map(([id, s]) => [id, [Math.round(s.x), Math.round(s.y)]])); // 確かめ用：原子の今の画面上の場所
  return { el, update, snapshot, fly, capture, replay };
}
