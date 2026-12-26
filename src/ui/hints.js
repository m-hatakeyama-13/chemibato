// ヒントの見た目（S-24）：作れるものの候補の札と、場のうしろに出す「お手本」の絵
import { compoundPicture } from './card.js';
import { h } from './dom.js';
import { CONDITIONS } from '../core/react.js';
import { COMPOUND_BY_ID } from '../data/compounds.js';
import { REACTION_BY_ID } from '../data/reactions.js';

const nameOf = (c, known) => (known ? `${c.name} ${c.formula}` : '？？？');

// 候補の札のならび。list＝suggest の結果、zukan＝図鑑に入っているもの、picked＝今お手本にしている化合物のID
export function hintCards(list, zukan, picked, onPick) {
  if (!list.length) return [h('div', { class: 'hint-none' }, '今の手札で作れるものがない。丸い矢印で配り直そう')];
  return list.map((x) => {
    const c = x.compound;
    return h('button', { class: `hint-card ${x.good ? 'good' : ''} ${picked === x.key ? 'on' : ''}`, 'aria-label': `お手本：${nameOf(c, x.tile || zukan[c.id])}`, onclick: () => onPick(x) },
      compoundPicture(c, 96, 66),
      h('span', { class: 'hint-name' }, x.tile || zukan[c.id] ? c.name : '？？？'),
      h('span', { class: 'hint-sub' }, x.rx ? `${CONDITIONS[x.rx.cond].icon}${CONDITIONS[x.rx.cond].name}${x.step ? '（途中の一手）' : x.good ? ' ◎ よく効く' : ' で作る'}` : x.good ? '◎ よく効く' : x.tile ? '札を投げる' : zukan[c.id] ? c.formula : 'まだ図鑑にない'));
  });
}

// 場のうしろにうすく出す、お手本の絵
export function ghostPicture(pick, zukan) {
  const c = pick.compound;
  return [compoundPicture(c, 240, 160), h('div', { class: 'ghost-name' }, `お手本：${nameOf(c, zukan[c.id])}`)];
}

// 「あと少し」の文
export function stepText(step, zukan) {
  const c = step.compound;
  const name = zukan[c.id] ? `${c.name} ${c.formula}` : '新しい化合物';
  const parts = Object.entries(step.missing).map(([el, n]) => (n > 1 ? `${el}×${n}` : el)).join('・');
  if (!parts) return `棒をあと少し足すと ${name}`;
  return step.lack ? `あと ${parts} で ${name}（今の手札にない）` : `あと ${parts} で ${name}`;
}

// この面の主役（S-25）：はじめの札に出す絵。名前は、作るまで「？？？」
export function heroSection(stage, zukan) {
  if (stage.review) return h('div', { class: 'card-section' }, h('b', {}, '🔁 復習の面'), h('p', {}, stage.rule ?? 'これまでに作ったものを思い出して戦おう。新しいものは出てこない。'));
  const learn = (stage.learn ?? []).map((id) => REACTION_BY_ID.get(id));
  if (!stage.hero?.length && !learn.length) return null;
  if (!stage.hero?.length) return h('div', { class: 'card-section' }, h('b', {}, '🔎 この面で見つける反応'),
    learn.map((r) => h('p', {}, `${CONDITIONS[r.cond]?.icon ?? '🧪'} ${r.name}（式は、起こすとわかる）`)));
  return h('div', { class: 'card-section hero-sec' }, stage.rule && h('p', {}, stage.rule), h('b', {}, learn.length ? `🔎 この面で見つける反応：${learn.map((r) => r.name).join('、')}` : '🔎 この面で見つけるもの'),
    h('div', { class: 'hero-row' }, stage.hero.map((id) => {
      const c = COMPOUND_BY_ID.get(id);
      return h('div', { class: 'hero-item' }, compoundPicture(c, 132, 92), h('span', {}, zukan[id] ? `${c.name} ${c.formula}` : '？？？（作ると名前がわかる）'));
    })));
}
// 勝ったあとの1枚：この面でおぼえたこと
export function learnedNotes(stage) {
  const learn = (stage.learn ?? []).map((id) => REACTION_BY_ID.get(id));
  if (!stage.hero?.length && !learn.length) return null;
  return h('div', { class: 'card-section' }, h('b', {}, '🔎 この面でおぼえたこと'),
    learn.map((r) => h('p', {}, h('strong', {}, r.eq), `　${r.note ?? ''}`)),
    (stage.hero ?? []).map((id) => { const c = COMPOUND_BY_ID.get(id); return h('p', {}, h('strong', {}, `${c.name} ${c.formula}`), `　${c.use}`); }));
}
