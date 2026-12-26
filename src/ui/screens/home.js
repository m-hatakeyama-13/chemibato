// WORLD：宇宙にうかぶ面の道がそのまま画面。まん中に来た面の名前と「GO」を下に、面の一覧（路線図）を右に小さく出す
import { WORLDS, STAGES } from '../../data/stages.js';
import { isUnlocked, totalStars } from '../../core/save.js';
import { createWorldMap } from '../worldmap.js';
import { h } from '../dom.js';
import { iconHtml, starsHtml, tabbar, worldColor, setTheme } from '../shell.js';
import { play } from '../sound.js';

export function homeScreen(app) {
  const { save } = app;
  app.ui ??= {};
  // 次に遊ぶ面：開いていて、まだ勝っていない最初の面
  // 1面から最後の世界まで、1本の道につなげる（D-025）。次に遊ぶ面：開いていて、まだ勝っていない最初の面
  const list = STAGES;
  const hero = list.find((s) => isUnlocked(save, s.id) && !save.stages[s.id]);
  const nodes = list.map((s, i) => {
    const world = WORLDS.find((w) => w.id === s.world);
    return { id: s.id, label: s.label, emoji: s.emoji, color: worldColor(s.world), open: isUnlocked(save, s.id), stars: save.stages[s.id]?.stars ?? 0,
      next: s === hero, boss: Boolean(s.boss), world: s.world, worldName: world.name, first: i === 0 || list[i - 1].world !== s.world };
  });
  const start = Math.max(0, list.findIndex((s) => s.id === (typeof app.ui.at === 'string' ? app.ui.at : hero?.id ?? list[0].id)));

  const worldLabel = h('span', {});
  const face = h('span', { class: 'w-face' }); const name = h('b', {}); const sub = h('span', { class: 'w-sub' });
  const go = h('button', { class: 'btn fire w-play', onclick: () => { play('tap'); app.go('battle', { stageId: list[map.index].id }); } }, 'GO');
  const card = h('div', { class: 'w-card' }, face, h('div', { class: 'w-text' }, name, sub), go);
  const map = createWorldMap(nodes, start, (i) => {
    const s = list[i]; const n = nodes[i];
    app.ui.at = s.id;
    route.querySelector('.on')?.classList.remove('on');
    const stop = route.querySelector(`[data-i="${i}"]`); stop.classList.add('on');
    route.scrollTo({ top: stop.offsetTop - route.clientHeight / 2, behavior: 'smooth' });
    setTheme(n.color);
    worldLabel.textContent = `${s.world}　${n.worldName}`;
    face.textContent = n.open ? s.emoji : '🔒';
    name.textContent = n.open ? `${s.label}　${s.name}` : `${s.label}　？？？`;
    sub.innerHTML = !n.open ? '前の面をクリアすると開く' : save.stages[s.id] ? starsHtml(n.stars) : n.next ? 'つぎの面' : 'まだ遊んでいない';
    go.disabled = !n.open;
    card.classList.toggle('next', n.next);
  });
  // 右の路線図：面の番号と名前を、縦に小さくならべる。押しても面をえらべる
  const route = h('nav', { class: 'w-route', 'aria-label': '面の一覧' }, nodes.map((n, i) => [
    n.first && h('span', { class: 'w-route-world', style: `--c:${n.color}` }, `WORLD ${n.world}`),
    h('button', { class: `w-stop ${n.open ? '' : 'shut'} ${n.stars ? 'done' : ''} ${n.next ? 'next' : ''}`, 'data-i': String(i), style: `--c:${n.color}`, onclick: () => { play('tap'); map.goTo(i); } },
      h('span', {}, n.open ? list[i].name : '？？？'), h('b', {}, list[i].label), h('i', {}))]).flat().filter(Boolean));

  return h('div', { class: 'screen world-screen' },
    map.el,
    h('header', { class: 'w-head' },
      h('div', { class: 'w-title' }, h('b', {}, 'WORLD'), worldLabel),
      h('span', { class: 'w-stars', html: `${iconHtml('star')} ${totalStars(save)}<small> / ${STAGES.length * 3}</small>` })),
    hero && h('div', { class: 'w-modes' }, h('button', { class: 'w-jump', onclick: () => { play('tap'); map.goTo(list.indexOf(hero)); } }, 'つぎの面へ ▸')),
    route,
    h('div', { class: 'w-tip' }, '上下に引くと進む　左右に引くと回る'),
    card,
    tabbar(app, 'home'));
}
