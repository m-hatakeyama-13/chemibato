// どの画面でも使う部品：印（線の絵）、下のタブ、星、世界ごとの色、紙ふぶき
import { h } from './dom.js';
import { play } from './sound.js';

const PATHS = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  book: '<path d="M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12"/><path d="M9 7h6"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.2 9a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9V3M7.5 15h9"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c2 2.2 10 2.2 12 0v-4.5M22 9v6"/>',
  sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.5"/><circle cx="9" cy="12" r="2.5"/><circle cx="17" cy="18" r="2.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
  skip: '<path d="m5 5 7 7-7 7M13 5l7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  shuffle: '<path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c1.6 0 2.9-1 4-2.4M21 7h-3c-1.6 0-2.9 1-4 2.4"/><path d="m18 4 3 3-3 3M18 14l3 3-3 3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  heart: '<path class="solid" d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 9 2.2C21 15 12 20.5 12 20.5z"/>',
  star: '<path class="solid" d="m12 2.6 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.5 9.6l6.6-.9z"/>',
  play: '<path class="solid" d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/>',
  crown: '<path class="solid" d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  sound: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8M12 17h0"/>',
};
const SOLID = new Set(['heart', 'star', 'play', 'crown']);
export const iconHtml = (name, cls = '') => `<svg class="ic ${SOLID.has(name) ? 'fill' : ''} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
export const icon = (name, cls = '') => h('span', { class: 'ic-wrap', style: 'display:contents', html: iconHtml(name, cls) });

export const starsHtml = (n, total = 3) => `<span class="stars">${Array.from({ length: total }, (_, i) => iconHtml('star', i < n ? 'on' : '')).join('')}</span>`;

// 世界ごとの色（画面の光・ふち・進み具合の棒に使う）
const WORLD_COLORS = ['#38bdf8', '#fb923c', '#818cf8', '#34d399', '#facc15', '#67e8f9', '#f472b6', '#4ade80', '#f87171', '#fbbf24', '#c084fc', '#2dd4bf', '#60a5fa'];
export const worldColor = (id) => WORLD_COLORS[(id - 1) % WORLD_COLORS.length];
// 画面全体の光の色を変える
export const setTheme = (color) => document.documentElement.style.setProperty('--w', color ?? 'var(--accent)');

// 図鑑・まなぶ・設定の題（WORLD と同じ形）。onBack があれば、左にもどる印
export const spaceHead = (en, ja, right = null, onBack = null) => h('header', { class: 'sp-head' },
  onBack && h('button', { class: 'sp-back', 'aria-label': 'もどる', onclick: () => { play('tap'); onBack(); } }, icon('back')),
  h('div', { class: 'w-title' }, h('b', {}, en), h('span', {}, ja)), right);

const TABS = [['home', 'home', 'ホーム'], ['zukan', 'book', '図鑑'], ['lab', 'flask', '実験室'], ['study', 'cap', 'まなぶ'], ['menu', 'sliders', '設定']];
export function tabbar(app, active) {
  const miss = Object.keys(app.save.miss).length;
  return h('nav', { class: 'tabbar' }, TABS.map(([key, ic, label]) => h('button', {
    class: `tab ${key === active ? 'on' : ''}`, 'aria-label': label, onclick: () => { if (key !== active) { play('tap'); app.go(key); } },
  }, icon(ic), label, key === 'study' && miss > 0 && h('span', { class: 'tab-dot' }, String(miss)))));
}

// 紙ふぶき（勝ったとき・全問正解のとき）
export function confetti(count = 70) {
  const layer = h('div', { class: 'confetti' });
  const colors = ['#ffcc3d', '#3fe0ff', '#ff5d73', '#4be38a', '#b9a2ff', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const s = 6 + Math.random() * 7;
    layer.append(h('i', { style: `left:${Math.random() * 100}%;width:${s}px;height:${s * (0.4 + Math.random() * 0.9)}px;background:${colors[i % colors.length]};--x:${(Math.random() - 0.5) * 220}px;--r:${Math.random() * 900 - 450}deg;animation-duration:${1.5 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.5}s` }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 3800);
}
