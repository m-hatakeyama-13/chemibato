// まなぶ：まちがえた問題の復習（S-22）、クイズの成績、反応の一覧（教科書と見比べる用）
import { REACTIONS, UNITS } from '../../data/reactions.js';
import { QUIZ } from '../../data/quiz.js';
import { STAGE_BY_ID } from '../../data/stages.js';
import { missedQuestions, recordReview } from '../../core/save.js';
import { runQuiz, condChip } from '../exam.js';
import { memoText } from '../memo.js';
import { h, overlay } from '../dom.js';
import { icon, tabbar, setTheme, confetti, spaceHead } from '../shell.js';
import { howTo } from './menu.js';
import { play } from '../sound.js';

// まちがえたままの問題を、もう一度とく
export async function review(app) {
  const items = missedQuestions(app.save, QUIZ).slice(0, 10);
  if (!items.length) {
    await overlay((close) => h('div', { class: 'card' },
      h('div', { class: 'intro-face' }, '🎓'), h('div', { class: 'card-name' }, '復習する問題はない'),
      h('p', {}, '受験編の面に勝つと、確認クイズが出る。まちがえた問題は、ここにたまっていく。'),
      h('button', { class: 'btn primary', onclick: () => close() }, 'とじる')), { dismiss: true });
    return;
  }
  const results = await runQuiz(items.map((x) => x.q), '復習');
  const right = recordReview(app.save, items, results);
  app.persist();
  play(right === items.length ? 'win' : 'tap');
  if (right === items.length) confetti();
  await overlay((close) => h('div', { class: 'card' },
    h('div', { class: 'intro-face' }, right === items.length ? '🎉' : '📝'),
    h('div', { class: 'card-name' }, `復習 ${right} / ${items.length}`),
    h('p', {}, right === items.length ? 'ぜんぶ正解！' : '正解した問題は、復習の一覧から消えた。残りは、また今度。'),
    h('button', { class: 'btn primary', onclick: () => close() }, 'とじる')), { dismiss: true });
  app.go('study');
}

const item = (ic, color, title, text, onclick, cls = '') => h('button', { class: `menu-item ${cls}`, style: `--w:${color}`, onclick: () => { play('tap'); onclick(); } },
  h('span', { class: 'menu-ic' }, icon(ic)), h('span', { class: 'menu-text' }, h('b', {}, title), h('span', {}, text)), icon('next'));

export function studyScreen(app) {
  const { save } = app;
  setTheme('#b9a2ff');
  const miss = Object.keys(save.miss).length;
  const ids = Object.keys(QUIZ).filter((id) => STAGE_BY_ID.has(id));
  const total = ids.reduce((sum, id) => sum + QUIZ[id].length, 0);
  const right = ids.reduce((sum, id) => sum + Math.min(save.quiz[id] ?? 0, QUIZ[id].length), 0);
  return h('div', { class: 'screen study space tabbed' },
    spaceHead('STUDY', 'まなぶ'),
    h('section', { class: 'hero all-clear', style: '--w:#b9a2ff' },
      h('div', { class: 'hero-text' },
        h('small', {}, '確認クイズの正解'),
        h('div', { class: 'score-big' }, String(right), h('small', {}, ` / ${total} 問`)),
        h('span', { class: 'meter', style: 'margin-top:8px' }, h('i', { style: `width:${(100 * right) / total}%` })))),
    h('div', { class: 'menu-list' },
      item('cap', 'var(--bad)', miss ? `復習する（${miss} 問）` : '復習する', miss ? 'まちがえた問題を、もう一度。正解すると消える。' : 'まちがえた問題はない。受験編のクイズでまちがえると、ここにたまる。', () => review(app), miss ? 'main' : ''),
      item('list', 'var(--good)', '反応の一覧', `このゲームに入っている ${REACTIONS.length} 個の反応式を、単元ごとに見る。`, () => app.go('list')),
      item('help', 'var(--accent)', 'あそびかた', '組み立て方・発動・弱点・受験編のルール。', () => howTo())),
    tabbar(app, 'study'));
}

// 反応の一覧：このゲームに入っている反応を、単元ごとに全部ならべる（見つけていないものも、式まで出す）
export function listScreen(app, { unit = UNITS[0] } = {}) {
  const seen = (r) => Boolean(app.save.rx[r.id]);
  const list = REACTIONS.filter((r) => r.unit === unit);
  const stages = new Set(Object.keys(QUIZ).filter((id) => STAGE_BY_ID.has(id))).size;
  const screen = h('div', { class: 'screen zukan space' },
    spaceHead('LIST', '反応の一覧', null, () => app.go('study')),
    h('p', { class: 'mode-note' }, `全部で ${REACTIONS.length} 個（確認クイズは ${stages} 面ぶん）。教科書や参考書と見比べて、足りないものを見つけるためのページ。ここで見ても、反応図鑑には入らない。`),
    h('div', { class: 'pills' }, UNITS.map((u) => h('button', { class: `pill ${u === unit ? 'on' : ''}`, onclick: () => { play('tap'); app.go('list', { unit: u, keep: true }); } }, u, h('small', {}, String(REACTIONS.filter((r) => r.unit === u).length))))),
    h('main', { class: 'rxlist' }, list.map((r) => h('div', { class: `rxcard ${seen(r) ? 'got' : ''}` },
      h('div', { class: 'rxcard-name' }, `${seen(r) ? '✔ ' : ''}${r.name}`),
      h('div', { class: 'rxcard-eq' }, r.eq),
      h('div', { class: 'rxcard-note' }, `${condChip(r)}　${memoText('reaction', r.id, r.note)}`)))));
  setTimeout(() => screen.querySelector('.pill.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 0);
  return screen;
}
