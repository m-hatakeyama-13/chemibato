// 条件ごとの演出（S-30）：加熱＝炎、冷やす＝雪の結晶、まぜる＝渦、点火＝火花、触媒＝金属の表面、光＝光の帯、電気＝いなずま
// どれも時刻だけで決まる絵（粒の記録を持たない）。layer＝'behind'（原子のうしろ）か 'front'（手前）
const noise = (i) => { const v = Math.sin(i * 91.17 + 4.31) * 24634.6345; return v - Math.floor(v); };
const TAU = Math.PI * 2;

// にじんだ光の玉。毎回作ると重いので、色ごとに1枚だけ作っておく
const sprites = new Map();
function glow(ctx, color, x, y, r, alpha, tall = 1) {
  if (!sprites.has(color)) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, `rgba(${color},1)`); grad.addColorStop(0.45, `rgba(${color},0.42)`); grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64); sprites.set(color, c);
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha)); ctx.drawImage(sprites.get(color), x - r, y - r * tall, r * 2, r * 2 * tall);
}
const wash = (ctx, a, top, bottom, k) => { const g = ctx.createLinearGradient(0, a.y, 0, a.y + a.h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, top); g.addColorStop(1, bottom); ctx.globalAlpha = k; ctx.fillStyle = g; ctx.fillRect(a.x - 40, a.y, a.w + 80, a.h + 60); };

function heat(ctx, layer, t, k, a) {
  ctx.globalCompositeOperation = 'lighter';
  if (layer === 'behind') wash(ctx, a, 'rgba(255,90,20,0)', 'rgba(255,90,20,0.5)', k);
  const count = layer === 'behind' ? 70 : 22; const size = a.w / 11;
  for (let i = 0; i < count; i++) {
    const n = i + (layer === 'front' ? 200 : 0); const life = (t / (900 + 700 * noise(n)) + noise(n + 7)) % 1;
    const x = a.x + a.w * noise(n + 13) + Math.sin(t * 0.004 + n) * 12 * life;
    const y = a.y + a.h + 26 - life * a.h * (0.45 + 0.4 * noise(n + 3)) * (layer === 'front' ? 0.7 : 1);
    const fade = Math.sin(Math.min(1, life * 1.15) * Math.PI); const r = size * (1.1 - life * 0.75) * (0.7 + 0.6 * noise(n + 5));
    glow(ctx, life < 0.3 ? '255,214,110' : life < 0.62 ? '255,138,40' : '232,58,24', x, y, r, k * fade * (layer === 'front' ? 0.34 : 0.62), 1.7);
  }
}
function flake(ctx, x, y, r, turn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.lineWidth = Math.max(1, r * 0.11); ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.moveTo(0, 0); ctx.lineTo(0, -r); for (const d of [0.45, 0.72]) { ctx.moveTo(0, -r * d); ctx.lineTo(r * 0.24, -r * (d + 0.2)); ctx.moveTo(0, -r * d); ctx.lineTo(-r * 0.24, -r * (d + 0.2)); } }
  ctx.stroke(); ctx.restore();
}
function cool(ctx, layer, t, k, a) {
  if (layer === 'behind') wash(ctx, a, 'rgba(120,210,255,0.34)', 'rgba(90,150,255,0.12)', k);
  ctx.strokeStyle = '#e2f6ff'; ctx.shadowColor = '#8fdcff'; ctx.shadowBlur = 8;
  const count = layer === 'behind' ? 34 : 12;
  for (let i = 0; i < count; i++) {
    const n = i + (layer === 'front' ? 300 : 0); const life = (t / (3600 + 2600 * noise(n)) + noise(n + 1)) % 1;
    const r = (6 + 13 * noise(n + 2)) * (layer === 'front' ? 1.35 : 1);
    ctx.globalAlpha = k * Math.sin(life * Math.PI) * (0.45 + 0.45 * Math.sin(t * 0.004 + n * 2) ** 2);
    flake(ctx, a.x + a.w * noise(n + 4) + Math.sin(t * 0.001 + n) * 26, a.y - 10 + life * (a.h + 40), r, t * 0.0006 * (noise(n + 6) - 0.5) * 4 + n);
  }
}
function stir(ctx, layer, t, k, a, mid) {
  ctx.globalCompositeOperation = 'lighter'; const R = Math.min(a.w, a.h) * 0.56;
  if (layer === 'behind') { // 渦の帯
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let s = 0; s <= 40; s++) { const q = s / 40; const ang = t * 0.0042 + (arm * TAU) / 4 + q * 4.2; const d = R * (1 - q * 0.88); const x = mid.x + Math.cos(ang) * d; const y = mid.y + Math.sin(ang) * d * 0.8; if (s) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.globalAlpha = k * 0.24; ctx.strokeStyle = arm % 2 ? '#7fe9ff' : '#a99bff'; ctx.lineWidth = R * 0.055; ctx.stroke();
    }
  }
  const count = layer === 'behind' ? 90 : 26;
  for (let i = 0; i < count; i++) {
    const n = i + (layer === 'front' ? 400 : 0); const life = (t / (2200 + 1400 * noise(n)) + noise(n + 1)) % 1;
    const d = R * (1.05 - life * 0.95); const ang = noise(n + 2) * TAU + t * 0.0026 + life * 6.5;
    glow(ctx, noise(n + 3) > 0.5 ? '127,233,255' : '190,170,255', mid.x + Math.cos(ang) * d, mid.y + Math.sin(ang) * d * 0.8, 4 + 7 * noise(n + 4), k * Math.sin(life * Math.PI) * 0.95);
  }
}
function ignite(ctx, layer, t, k, a, mid, boom) {
  ctx.globalCompositeOperation = 'lighter'; const R = Math.min(a.w, a.h) * 0.6;
  if (layer === 'behind') { glow(ctx, '255,150,50', mid.x, mid.y, R * (0.9 + 0.1 * Math.sin(t * 0.02)), k * 0.42); glow(ctx, '255,225,150', mid.x, mid.y, R * (0.5 + boom), k * 0.35 + boom * 0.5); }
  const count = layer === 'behind' ? 60 : 24; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) { // 四方へ飛ぶ火花
    const n = i + (layer === 'front' ? 500 : 0); const life = (t / (420 + 420 * noise(n)) + noise(n + 1)) % 1; const turn = Math.floor(t / (420 + 420 * noise(n)) + noise(n + 1));
    const ang = noise(n + turn * 3.7) * TAU; const d = R * (0.1 + life * (0.7 + 0.5 * noise(n + 2))); const len = 12 + 20 * (1 - life); const drop = life * life * 40;
    ctx.globalAlpha = k * (1 - life); ctx.strokeStyle = life < 0.4 ? '#fff2b8' : '#ff9d3c'; ctx.lineWidth = 2.6 * (1 - life) + 0.6;
    ctx.beginPath(); ctx.moveTo(mid.x + Math.cos(ang) * d, mid.y + Math.sin(ang) * d + drop); ctx.lineTo(mid.x + Math.cos(ang) * (d + len), mid.y + Math.sin(ang) * (d + len) + drop); ctx.stroke();
  }
}
function catalyst(ctx, layer, t, k, a) {
  const r = Math.max(13, a.w / 38);
  if (layer === 'behind') { // 下にひろがる、金属の粒の表面
    for (let row = 0; row < 3; row++) for (let x = -r + (row % 2) * r; x < a.x + a.w + a.x + r; x += r * 2) {
      const y = a.y + a.h + 34 - row * r * 1.5; const lit = 0.5 + 0.5 * Math.sin(t * 0.004 + x * 0.02 + row); const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#d9c58d'); g.addColorStop(1, '#5d5030'); ctx.globalAlpha = k * (0.5 + 0.4 * lit); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (layer === 'behind' ? 46 : 14); i++) { // 表面から立ちのぼる光の粒
    const n = i + (layer === 'front' ? 600 : 0); const life = (t / (1500 + 1300 * noise(n)) + noise(n + 1)) % 1; const x = a.x + a.w * noise(n + 2) + Math.sin(t * 0.002 + n) * 14; const y = a.y + a.h + 10 - life * a.h * 0.85;
    const s = (5 + 9 * noise(n + 3)) * (0.6 + 0.4 * Math.sin(t * 0.01 + n)); const f = k * Math.sin(life * Math.PI);
    glow(ctx, '255,226,140', x, y, s * 1.5, f * 0.7); ctx.globalAlpha = f; ctx.strokeStyle = '#fff6cf'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();
  }
}
function light(ctx, layer, t, k, a, mid) {
  ctx.globalCompositeOperation = 'lighter'; const top = { x: mid.x, y: a.y - 30 }; const L = a.h * 1.15;
  if (layer === 'behind') {
    glow(ctx, '255,244,190', top.x, top.y, a.w * 0.42, k * 0.9);
    for (let i = 0; i < 9; i++) { // 上からさす光の帯
      const ang = Math.PI / 2 + (i - 4) * 0.2 + Math.sin(t * 0.0008 + i) * 0.05; const w = 0.045 + 0.02 * Math.sin(t * 0.002 + i * 2);
      const g = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, L); g.addColorStop(0, 'rgba(255,246,190,0.62)'); g.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.globalAlpha = k * (0.55 + 0.3 * Math.sin(t * 0.003 + i * 1.7)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + Math.cos(ang - w) * L, top.y + Math.sin(ang - w) * L); ctx.lineTo(top.x + Math.cos(ang + w) * L, top.y + Math.sin(ang + w) * L); ctx.fill();
    }
  }
  for (let i = 0; i < (layer === 'behind' ? 24 : 10); i++) { // 降ってくる光の粒
    const n = i + (layer === 'front' ? 700 : 0); const life = (t / (900 + 600 * noise(n)) + noise(n + 1)) % 1; const ang = Math.PI / 2 + (noise(n + 2) - 0.5) * 1.5; const d = life * L * 0.9;
    glow(ctx, '255,250,214', top.x + Math.cos(ang) * d, top.y + Math.sin(ang) * d, 7 + 8 * noise(n + 3), k * Math.sin(life * Math.PI) * 0.9);
  }
}
function electric(ctx, layer, t, k, a, mid) {
  ctx.globalCompositeOperation = 'lighter'; const left = a.x + 4; const right = a.x + a.w - 4;
  if (layer === 'behind') for (const [x, c] of [[left, '110,190,255'], [right, '255,190,110']]) { glow(ctx, c, x, mid.y, a.h * 0.42, k * 0.5, 1.2); } // 左右の電極
  const step = Math.floor(t / 130);
  for (let b = 0; b < (layer === 'behind' ? 4 : 1); b++) {
    const seed = step * 7 + b * 31 + (layer === 'front' ? 900 : 0); const y0 = mid.y + (noise(seed) - 0.5) * a.h * 0.6; const y1 = mid.y + (noise(seed + 1) - 0.5) * a.h * 0.6;
    ctx.beginPath(); ctx.moveTo(left, y0);
    for (let s = 1; s <= 14; s++) { const q = s / 14; ctx.lineTo(left + (right - left) * q, y0 + (y1 - y0) * q + (s < 14 ? (noise(seed + s * 3) - 0.5) * a.h * 0.16 : 0)); }
    const f = k * (1 - ((t / 130) % 1) * 0.5); ctx.lineJoin = 'round'; ctx.globalAlpha = f * 0.35; ctx.strokeStyle = '#6fb8ff'; ctx.lineWidth = 9; ctx.stroke(); ctx.globalAlpha = f * 0.95; ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (layer === 'front') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k; ctx.font = '900 26px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#a9d6ff'; ctx.textAlign = 'left'; ctx.fillText('−', left, mid.y); ctx.fillStyle = '#ffd3a0'; ctx.textAlign = 'right'; ctx.fillText('＋', right, mid.y); }
}

const FX = { heat, cool, mix: stir, fire: ignite, cat: catalyst, light, elec: electric };
export const FX_CONDITIONS = Object.keys(FX);
// cond＝条件、time＝時刻（ミリ秒）、power＝0〜1の強さ、boom＝ぶつかった直後の強さ、area＝場所、mid＝まん中
export function drawCondition(ctx, cond, layer, time, power, boom, area, mid) {
  const fx = FX[cond]; if (!fx) return;
  ctx.save(); fx(ctx, layer, time, power, area, mid, boom); ctx.restore();
}
