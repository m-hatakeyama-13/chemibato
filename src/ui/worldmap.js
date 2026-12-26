// WORLD の地図：地面のない宇宙に、面が奥へ奥へとつながってうかぶ。指で上下に引くと進み、左右に引くと見る向きが回る
import { fitCanvas } from './render3d.js';

const GAP = 185;   // 面と面の、奥行きのへだたり
const BACK = 470;  // 見ている面から、目までの遠さ
const LENS = 600;  // 遠近の強さ

// i 番目の面の場所。上下左右にうねりながら、奥へ進む
const place = (i) => ({ x: 230 * Math.sin(i * 0.83) + 110 * Math.sin(i * 0.31 + 1.2), y: 210 * Math.cos(i * 0.57 + 0.4) + 90 * Math.sin(i * 0.23), z: i * GAP });

// nodes＝[{id, emoji, color, open, stars, next, boss, world, worldName, first}]。onSelect(i)＝まん中に来た面が変わった
export function createWorldMap(nodes, start, onSelect) {
  const el = document.createElement('canvas');
  el.className = 'worldmap';
  const pts = nodes.map((_, i) => place(i));
  const last = nodes.length - 1;
  let t = start; let goal = start; let yaw = 0; let picked = -1; let drag = null; let spots = [];
  const stars = Array.from({ length: 150 }, (_, i) => { // 遠くの星：向きだけが決まっている
    const a = i * 2.39996; const y = 1 - (2 * (i + 0.5)) / 150; const r = Math.sqrt(1 - y * y);
    return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, size: 0.6 + ((i * 7) % 10) / 9, blink: i * 1.7 };
  });
  const dust = Array.from({ length: 90 }, (_, i) => ({ x: Math.sin(i * 12.9) * 760, y: Math.cos(i * 78.2) * 520, z: -400 + ((i * 331) % (last * GAP + 1400)) }));

  function frame(time) {
    if (!el.isConnected && frame.seen) return; // 画面を出たら止まる
    frame.seen = frame.seen || el.isConnected;
    requestAnimationFrame(frame);
    const w = el.clientWidth; const h = el.clientHeight;
    if (!w || !h) return;
    if (!drag) t += (goal - t) * 0.11;
    const now = Math.max(0, Math.min(last, Math.round(t)));
    if (now !== picked) { picked = now; onSelect(now); }
    const ctx = fitCanvas(el, w, h, 2);
    const i0 = Math.max(0, Math.min(last - 1, Math.floor(t))); const k = Math.max(0, Math.min(1, t - i0));
    const a = pts[i0]; const b = pts[Math.min(last, i0 + 1)];
    const focus = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    const look = yaw + Math.sin(time * 0.00028) * 0.1; const tilt = 0.2;
    const cy = Math.cos(look); const sy = Math.sin(look); const cp = Math.cos(tilt); const sp = Math.sin(tilt);
    const cam = { x: focus.x - sy * cp * BACK, y: focus.y - sp * BACK, z: focus.z - cy * cp * BACK };
    const mx = w / 2; const my = h * 0.44; const zoom = Math.min(1.25, Math.max(0.8, w / 430));
    const turn = (dx, dy, dz) => { const x1 = dx * cy - dz * sy; const z1 = dx * sy + dz * cy; return { x: x1, y: dy * cp - z1 * sp, z: dy * sp + z1 * cp }; };
    const see = (p) => { const v = turn(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (v.z < 70) return null; const s = (LENS / v.z) * zoom; return { x: mx + v.x * s, y: my + v.y * s, s, z: v.z }; };
    const fog = (z) => Math.max(0, Math.min(1, 1 - (z - BACK) / 2500)) * Math.max(0, Math.min(1, (z - BACK * 0.55) / (BACK * 0.4)));

    for (const st of stars) {
      const v = turn(st.x, st.y, st.z);
      if (v.z < 0.05) continue;
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 0.001 + st.blink));
      ctx.fillStyle = '#fff'; ctx.fillRect(mx + (v.x / v.z) * w * 0.9, my + (v.y / v.z) * w * 0.9, st.size, st.size);
    }
    // 世界ごとの、色のついた星雲
    for (const n of nodes.filter((x) => x.first)) {
      const i = nodes.indexOf(n); const count = nodes.filter((x) => x.world === n.world).length;
      const mid = pts[Math.min(last, i + Math.floor(count / 2))];
      const s = see({ x: mid.x * 0.4, y: mid.y * 0.4, z: mid.z });
      if (!s) continue;
      const r = 620 * s.s; const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, n.color); g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.34 * fog(s.z); ctx.fillStyle = g; ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    for (const d of dust) { const s = see(d); if (!s) continue; ctx.globalAlpha = 0.5 * fog(s.z); ctx.fillStyle = '#cfe6ff'; ctx.beginPath(); ctx.arc(s.x, s.y, Math.min(3, 1.6 * s.s), 0, 7); ctx.fill(); }

    spots = pts.map(see);
    // 面をつなぐ光の道（奥から）
    for (let i = last - 1; i >= 0; i--) {
      const p = spots[i]; const q = spots[i + 1];
      if (!p || !q) continue;
      const open = nodes[i + 1].open;
      ctx.globalAlpha = (open ? 0.85 : 0.3) * Math.min(fog(p.z), fog(q.z) + 0.15);
      ctx.strokeStyle = open ? nodes[i + 1].color : '#8089b8'; ctx.lineWidth = Math.max(1, 5 * Math.min(p.s, q.s)); ctx.lineCap = 'round';
      ctx.setLineDash(open ? [] : [6 * q.s + 2, 10 * q.s + 4]);
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = open ? 12 : 0;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.shadowBlur = 0;
    // 面の玉（奥から）
    for (let i = last; i >= 0; i--) {
      const s = spots[i]; const n = nodes[i];
      if (!s || fog(s.z) <= 0.01) continue;
      const bob = Math.sin(time * 0.0016 + i) * 5 * s.s; const x = s.x; const y = s.y + bob;
      const r = (n.boss ? 40 : 31) * s.s; const color = n.open ? n.color : '#5c649c';
      ctx.globalAlpha = fog(s.z);
      const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.3);
      halo.addColorStop(0, n.open ? n.color : 'rgba(120,130,180,0.5)'); halo.addColorStop(1, 'transparent');
      ctx.globalAlpha = fog(s.z) * (n.open ? 0.5 : 0.18); ctx.fillStyle = halo; ctx.fillRect(x - r * 2.3, y - r * 2.3, r * 4.6, r * 4.6);
      ctx.globalAlpha = fog(s.z);
      const g = ctx.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.05, x, y, r * 1.05);
      g.addColorStop(0, '#fff'); g.addColorStop(0.3, color); g.addColorStop(1, '#0b0f2e');
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill();
      if (n.boss) { ctx.strokeStyle = n.open ? '#ffcc3d' : '#6b7199'; ctx.lineWidth = 3 * s.s; ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.35, 0, 7); ctx.stroke(); }
      if (n.next) { ctx.strokeStyle = '#ffcc3d'; ctx.lineWidth = 3.5 * s.s; ctx.shadowColor = '#ffcc3d'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(x, y, r + (7 + 4 * Math.sin(time * 0.005)) * s.s, 0, 7); ctx.stroke(); ctx.shadowBlur = 0; }
      if (i === picked) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.0012); ctx.setLineDash([r * 0.5, r * 0.34]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * s.s;
        ctx.beginPath(); ctx.arc(0, 0, r + 15 * s.s, 0, 7); ctx.stroke(); ctx.restore();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(r * 1.05)}px system-ui, sans-serif`; ctx.fillStyle = '#fff';
      ctx.fillText(n.open ? n.emoji : '🔒', x, y + r * 0.06);
      if (s.s > 0.42) {
        ctx.font = `800 ${Math.round(13 * s.s + 2)}px system-ui, sans-serif`; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
        ctx.fillText(n.label, x, y + r + 24 * s.s + 4);
        for (let m = 0; m < 3 && n.stars > 0; m++) { ctx.fillStyle = m < n.stars ? '#ffcc3d' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(x + (m - 1) * 11 * s.s, y - r - 9 * s.s, 3.6 * s.s, 0, 7); ctx.fill(); }
        ctx.shadowBlur = 0;
      }
      if (n.first) { // 世界の入口には、名前をうかべる
        ctx.shadowColor = '#000'; ctx.shadowBlur = 8; ctx.fillStyle = n.color;
        ctx.font = `900 ${Math.round(12 * s.s + 3)}px system-ui, sans-serif`; ctx.fillText(`WORLD ${n.world}`, x, y - r - 40 * s.s);
        ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(17 * s.s + 3)}px system-ui, sans-serif`; ctx.fillText(n.worldName, x, y - r - 22 * s.s);
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  }

  const point = (ev) => { const r = el.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  el.addEventListener('pointerdown', (ev) => { if (drag) return; drag = { id: ev.pointerId, start: point(ev), last: point(ev), moved: false, v: 0 }; try { el.setPointerCapture(ev.pointerId); } catch { /* つかめなくても動く */ } });
  el.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const p = point(ev);
    if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 8) return;
    drag.moved = true;
    const step = (p.y - drag.last.y) * 0.011; // 下へ引くと、奥のものが近づく（前へ進む）
    t = Math.max(-0.3, Math.min(last + 0.3, t + step)); drag.v = drag.v * 0.6 + step * 0.4;
    yaw = Math.max(-1, Math.min(1, yaw - (p.x - drag.last.x) * 0.005));
    drag.last = p;
  });
  const up = (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (d.moved) { goal = Math.max(0, Math.min(last, Math.round(t + d.v * 9))); return; }
    let best = -1; let gap = 60;
    spots.forEach((s, i) => { if (!s) return; const g = Math.hypot(s.x - d.last.x, s.y - d.last.y) - 31 * s.s; if (g < gap && s.z > 150) { gap = g; best = i; } });
    if (best >= 0) goal = best;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (ev) => { ev.preventDefault(); goal = Math.max(0, Math.min(last, Math.round(goal + Math.sign(ev.deltaY)))); }, { passive: false });
  requestAnimationFrame(frame);
  return { el, goTo: (i) => { goal = Math.max(0, Math.min(last, i)); }, get index() { return picked < 0 ? start : picked; } };
}
