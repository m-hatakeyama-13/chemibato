// 図鑑の画面：集めた化合物と、見つけた反応。世界（単元）ごとに切りかえて見る。まだのものは「？」と手がかりだけ
import { COMPOUNDS } from '../../data/compounds.js';
import { REACTIONS, UNITS } from '../../data/reactions.js';
import { WORLDS } from '../../data/stages.js';
import { ELEMENTS } from '../../data/elements.js';
import { zukanCount, rxCount } from '../../core/save.js';
import { compoundPicture, showCompoundCard } from '../card.js';
import { showReactionCard, condChip } from '../exam.js';
import { h, overlay } from '../dom.js';
import { tabbar, worldColor, setTheme, spaceHead } from '../shell.js';
import { play } from '../sound.js';

const miniAtom = (el) => h('span', { class: 'mini-atom', style: ELEMENTS[el] ? `background:${ELEMENTS[el].color};color:${ELEMENTS[el].ink}` : '' }, el);

// まだ作っていない化合物のヒント
function showHint(compound) {
  const counts = {};
  for (const el of compound.shape?.els ?? []) counts[el] = (counts[el] ?? 0) + 1;
  const special = compound.id === 'he' ? '核融合を起こすと手に入る。' : compound.id === 'd2o' ? '水素に中性子を1つずつつけてから、水を作る。' : '';
  return overlay((close) => h('div', { class: 'card' },
    h('div', { class: 'intro-face' }, '❓'),
    h('div', { class: 'card-name' }, '？？？'),
    compound.shape
      ? h('p', {}, `まだ作っていない化合物。原子は全部で ${compound.size} 個。`)
      : h('p', {}, 'まだ手に入れていない化合物。原子をつないで作るのではなく、札や反応で手に入る。'),
    compound.shape
      ? h('div', { class: 'hint-atoms' }, Object.entries(counts).map(([el, n]) => h('span', { class: 'hint-atom' }, miniAtom(el), `× ${n}`)))
      : h('div', { class: 'hint-atoms' }, compound.elements.map(miniAtom)),
    special && h('p', {}, special),
    h('p', { class: 'result-note' }, compound.w >= 6 ? `「${WORLDS.find((w) => w.id === compound.w).name}」の面や、実験室の反応で出てくる。` : '実験室で、いろいろなつなぎ方を試してみよう。'),
    h('button', { class: 'btn primary', onclick: () => close() }, 'とじる'),
  ), { dismiss: true });
}

const pickOf = (filter) => (c) => filter === 'all' || (filter === 'life' ? c.life : c.exam && !c.life);

function compoundGrid(app, list) {
  const { save } = app;
  return h('div', { class: 'zgrid' }, list.map((c, i) => {
    const got = save.zukan[c.id];
    return h('button', { class: `zcard ${got ? 'got' : 'yet'} ${c.life ? 'life' : c.exam ? 'exam' : ''}`, style: `animation-delay:${Math.min(i, 14) * 0.02}s`, onclick: () => { play('tap'); if (got) showCompoundCard(c, { count: got, save }); else showHint(c); } },
      got ? h('div', { class: 'zcard-figure' }, compoundPicture(c, 104, 76)) : h('div', { class: 'zcard-figure unknown' }, '？'),
      h('div', { class: 'zcard-name' }, got ? c.name : '？？？'),
      got ? h('div', { class: 'zcard-formula' }, c.formula) : h('div', { class: 'zcard-els' }, c.elements.slice(0, 5).map(miniAtom)));
  }));
}

function reactionCards(app, list) {
  const { save } = app;
  return h('div', { class: 'rxlist' }, list.map((r) => {
    const got = save.rx[r.id];
    return h('button', { class: `rxcard ${got ? 'got' : 'yet'}`, disabled: !got, onclick: () => { play('tap'); showReactionCard(r); } },
      h('div', { class: 'rxcard-name' }, r.name),
      h('div', { class: 'rxcard-eq' }, got ? r.eq : '？？？ → ？？？'),
      got && h('span', { class: 'chip' }, condChip(r)));
  }));
}

export function zukanScreen(app, { tab = 'compound', filter = 'all', world = null, unit = null } = {}) {
  const { save } = app;
  const go = (next) => { play('tap'); app.go('zukan', { tab, filter, world, unit, keep: true, ...next }); };
  const seg = (key, label) => h('button', { class: `seg ${tab === key ? 'on' : ''}`, onclick: () => go({ tab: key }) }, label);
  const pick = pickOf(filter);
  let pills; let body; let have; let total; let color = '#3fe0ff';
  if (tab === 'compound') {
    const groups = WORLDS.map((w) => ({ w, list: COMPOUNDS.filter((c) => c.w === w.id && pick(c)) })).filter((g) => g.list.length);
    const now = groups.find((g) => g.w.id === world) ?? groups[0];
    color = worldColor(now.w.id);
    pills = groups.map((g) => h('button', { class: `pill ${g === now ? 'on' : ''}`, style: `--w:${worldColor(g.w.id)}`, onclick: () => go({ world: g.w.id }) }, g.w.name, h('small', {}, `${g.list.filter((c) => save.zukan[c.id]).length}/${g.list.length}`)));
    body = compoundGrid(app, now.list);
    have = zukanCount(save); total = COMPOUNDS.length;
  } else {
    const now = UNITS.includes(unit) ? unit : UNITS[0];
    const count = (u) => REACTIONS.filter((r) => r.unit === u);
    pills = UNITS.map((u) => h('button', { class: `pill ${u === now ? 'on' : ''}`, onclick: () => go({ unit: u }) }, u, h('small', {}, `${count(u).filter((r) => save.rx[r.id]).length}/${count(u).length}`)));
    body = reactionCards(app, count(now));
    have = rxCount(save); total = REACTIONS.length; color = '#4be38a';
  }
  setTheme(color);
  const filterBtn = (key, label) => h('button', { class: `fbtn ${filter === key ? 'on' : ''}`, onclick: () => go({ filter: key, world: null }) }, label);
  const screen = h('div', { class: 'screen zukan space tabbed', style: `--w:${color}` },
    spaceHead('ZUKAN', tab === 'compound' ? '図鑑　化合物' : '図鑑　反応', h('span', { class: 'zukan-rate' }, h('b', {}, `${have ? Math.max(1, Math.floor((100 * have) / total)) : 0}`), '%')),
    h('div', { class: 'zukan-total' }, h('span', { class: 'meter' }, h('i', { style: `width:${(100 * have) / total}%` })), h('span', {}, `${have} / ${total}`)),
    h('div', { class: 'segs' }, seg('compound', '化合物'), seg('reaction', '反応')),
    tab === 'compound' && h('div', { class: 'filters' }, filterBtn('all', 'ぜんぶ'), filterBtn('exam', '🎓 受験'), filterBtn('life', '🏠 くらし')),
    h('div', { class: 'pills' }, pills),
    h('main', { class: 'zlist' }, body),
    tabbar(app, 'zukan'));
  setTimeout(() => screen.querySelector('.pill.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 0);
  return screen;
}
