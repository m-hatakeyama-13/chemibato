// 化合物のカード（立体の図・名前・働き・豆知識・受験メモ）。新発見のときと、図鑑で開いたときに出す
import { TAGS } from '../data/compounds.js';
import { REACTIONS } from '../data/reactions.js';
import { staticLayout } from './layout.js';
import { drawScene, fitCanvas } from './render3d.js';
import { COLLECT_NAME } from './exam.js';
import { h, overlay } from './dom.js';
import { memoSection } from './memo.js';

const layouts = new Map();
// 形のある化合物は立体の図、形を決めにくい化合物（札）は、実物の色の板
function layoutOf(compound) {
  if (!layouts.has(compound.id)) {
    layouts.set(compound.id, compound.shape ? staticLayout(compound.shape)
      : { nodes: [{ id: 0, el: '@', label: compound.formula, color: compound.color, x: 0, y: 0, z: 0 }], bonds: [], radius: 62 });
  }
  return layouts.get(compound.id);
}
// 重水は、水素を重水素（D）としてかく
const nodesOf = (compound) => (compound.id === 'd2o' ? layoutOf(compound).nodes.map((n) => (n.el === 'H' ? { ...n, n: 1 } : n)) : layoutOf(compound).nodes);

function paint(canvas, compound, width, height, yaw, pitch) {
  const layout = layoutOf(compound);
  const ctx = fitCanvas(canvas, width, height, 2);
  const zoom = Math.min(1.25, Math.min(width, height) / (layout.radius * 2.1));
  drawScene(ctx, { yaw: compound.shape ? yaw : 0, pitch: compound.shape ? pitch : 0, zoom, cx: width / 2, cy: height / 2 }, nodesOf(compound), layout.bonds);
}

// 図鑑の一覧に置く、動かない図
export function compoundPicture(compound, width = 120, height = 86) {
  const canvas = h('canvas', { class: 'mol-pic', style: `width:${width}px;height:${height}px` });
  paint(canvas, compound, width, height, 0.35, 0.3);
  return canvas;
}

// カードに置く、ゆっくり回る立体の図（指で回せる）
function spinningPicture(compound, width, height) {
  const canvas = h('canvas', { class: 'mol-pic big', style: `width:${width}px;height:${height}px;touch-action:none` });
  let yaw = 0.35; let pitch = 0.3; let last = null; let held = false; let idle = 0;
  canvas.addEventListener('pointerdown', (ev) => { held = true; last = { x: ev.clientX, y: ev.clientY }; canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener('pointermove', (ev) => {
    if (!held) return;
    yaw += (ev.clientX - last.x) * 0.012; pitch = Math.max(-1.3, Math.min(1.3, pitch + (ev.clientY - last.y) * 0.01));
    last = { x: ev.clientX, y: ev.clientY };
  });
  const drop = () => { held = false; idle = performance.now(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  let started = false;
  const frame = (time) => {
    if (started && !canvas.isConnected) return;
    started = started || canvas.isConnected;
    if (!held && time - idle > 600) yaw += 0.008;
    paint(canvas, compound, width, height, yaw, pitch);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return canvas;
}

export const tagChips = (compound) => compound.tags.map((t) => `<span class="chip tag">${TAGS[t]}</span>`).join('');
// 受験で使うか、くらしの中のものか
export const kindChip = (compound) => (compound.life ? '<span class="chip kind life">🏠 くらし</span>' : compound.exam ? '<span class="chip kind exam">🎓 受験</span>' : '');

// save を渡すと、その化合物が出てくる「見つけた反応」も出す
export function showCompoundCard(compound, { isNew = false, count = null, save = null } = {}) {
  const seen = save ? REACTIONS.filter((r) => save.rx[r.id] && [...(r.in ?? []), ...(r.out ?? [])].some(([id]) => id === compound.id)).slice(0, 5) : [];
  return overlay((close) => h('div', { class: `card ${isNew ? 'card-new' : ''}` },
    isNew && h('div', { class: 'card-banner' }, '✨ 新発見！'),
    h('div', { class: 'card-figure' }, spinningPicture(compound, 300, compound.shape ? 200 : 110), compound.shape && h('div', { class: 'card-spin-tip' }, '指で回せる')),
    h('div', { class: 'card-name' }, compound.name),
    h('div', { class: 'card-formula' }, compound.formula),
    h('div', { class: 'card-tags', html: kindChip(compound) + tagChips(compound) + (compound.collect ? `<span class="chip">集め方：${[compound.collect].flat().map((k) => COLLECT_NAME[k]).join('・')}</span>` : '') }),
    h('div', { class: 'card-section' }, h('b', {}, '🏠 くらしの中で'), h('p', {}, compound.use)),
    h('div', { class: 'card-section' }, h('b', {}, '💡 豆知識'), h('p', {}, compound.memo)),
    compound.exam && memoSection('compound', compound.id, compound.exam),
    seen.length > 0 && h('div', { class: 'card-section' }, h('b', {}, '⚗️ 見つけた反応'), seen.map((r) => h('p', { class: 'rx-line' }, r.eq))),
    count != null && h('div', { class: 'card-count' }, `作った回数：${count}`),
    h('button', { class: `btn ${isNew ? 'gold' : 'primary'}`, onclick: () => close() }, isNew ? '図鑑に登録！' : 'とじる'),
  ), { dismiss: true });
}
