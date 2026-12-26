// 実験室の画面：敵なしで、開いた元素を好きなだけ使って化合物を作り、図鑑に登録する。
// 戦いと同じ全画面。できた化合物を上へスワイプすると、上の図鑑の印へ飛んでいって登録される
import { ELEMENTS } from '../../data/elements.js';
import { COMPOUNDS, COMPOUND_BY_ID } from '../../data/compounds.js';
import { findReaction, applyReaction, addCompound, inventory, CONDITIONS } from '../../core/react.js';
import { REACTIONS } from '../../data/reactions.js';
import { reactionBar, showReactionCard } from '../exam.js';
import { createBench, removeAtom, weaken, addAtom, components, dots } from '../../core/molecule.js';
import { placeFromTray, tapAtom, linkAtoms } from '../../core/build.js';
import { fireables, fusionPair } from '../../core/recognize.js';
import { addZukan, addRx, zukanCount, unlockedElements } from '../../core/save.js';
import { CONFIG } from '../../config.js';
import { createBenchView } from '../benchview.js';
import { atomButton } from '../panels.js';
import { burst } from '../events.js';
import { showCompoundCard } from '../card.js';
import { h, overlay } from '../dom.js';
import { icon, setTheme } from '../shell.js';
import { play, playRx } from '../sound.js';

export function labScreen(app) {
  setTheme('#4be38a');
  const bench = createBench();
  let busy = false;
  const caption = h('div', { class: 'caption' });
  const say = (text, why = '') => {
    caption.className = 'caption fade';
    caption.innerHTML = `<div class="cap-main">${text}</div>${why ? `<div class="cap-why">${why}</div>` : ''}`;
    void caption.offsetWidth; // 出てくる動きを、はじめからやり直す
  };
  const goalCount = h('span', {});
  const goal = h('div', { class: 'lab-goal' }, h('i', { class: 'foe-aura' }), h('span', { class: 'lab-book' }, icon('book')), goalCount);
  const top = h('div', { class: 'field-top lab-top' }, h('div', { class: 'lab-name' }, 'LAB'), goal, caption);
  const clearBtn = h('button', { class: 'pass', 'aria-label': '消す', onclick: () => {
    if (bench.sel !== null) removeAtom(bench, bench.sel); else for (const a of [...bench.atoms]) removeAtom(bench, a.id);
    play('back'); refresh();
  } }, icon('undo'));
  const pickBtn = h('button', { class: 'mini-btn', onclick: () => { play('tap'); pickCompound(); } }, '＋ 化合物');
  const quitBtn = h('button', { class: 'pass', 'aria-label': 'やめる', onclick: () => {
    play('tap');
    overlay((close) => h('div', { class: 'card' },
      h('div', { class: 'card-name' }, '実験室'),
      h('button', { class: 'btn primary', onclick: () => close() }, 'つづける'),
      h('button', { class: 'btn danger', onclick: () => { close(); app.go('home'); } }, '実験をやめる')), { dismiss: true });
  } }, icon('close'));
  const bar = reactionBar((cond) => reactIt(cond));
  const shelf = h('section', { class: 'tray shelf' }, unlockedElements(app.save).map((el) => atomButton(el, () => {
    if (el !== 'n' && bench.atoms.length >= CONFIG.benchLimit) { say('場がいっぱい。登録するか、原子を消そう'); return; }
    const r = placeFromTray(bench, el);
    if (r.ok) { play(r.neutron ? 'bond' : 'tap'); say(`${ELEMENTS[el].name}：${ELEMENTS[el].note}`); } else say('中性子は、水素（H）にくっつく。先に H を出そう');
    refresh();
  })));
  const dock = h('div', { class: 'dock' }, h('div', { class: 'dock-top' }, clearBtn, h('div', { class: 'dock-right' }, pickBtn, quitBtn)), bar, shelf);
  const benchView = createBenchView({
    onAtom: (id) => { const r = tapAtom(bench, id); play(r.action === 'bond' ? 'bond' : 'tap'); refresh(); },
    onBond: (a, b) => { weaken(bench, a, b); play('back'); refresh(); },
    onLink: (a, b) => { const ok = linkAtoms(bench, a, b); refresh(); if (ok) play('bond'); else { play('back'); say('これ以上はつなげない（手の数は、玉のまわりの点。なくなったら、もうつなげない）'); } },
    onThrow: (ids) => throwIt(ids),
    onReturn: (ids) => { for (const id of ids) removeAtom(bench, id); play('back'); refresh(); },
  }, { floor: false, emptyText: '', zone: () => ({ top: top.offsetTop + top.offsetHeight + 8, bottom: dock.offsetHeight + 4 }) });
  benchView.el.classList.add('full');
  const screen = h('div', { class: 'screen field lab-field' },
    h('div', { class: 'sky' }, h('i', { class: 'sky-glow' }), h('i', { class: 'sky-floor' })),
    benchView.el, top,
    dock);

  // 上へはじいた：図鑑にある形なら、図鑑の印へ飛んでいって登録される
  function throwIt(ids) {
    if (busy) return;
    const fusion = fusionPair(bench);
    if (fusion && ids.some((id) => fusion.includes(id))) {
      for (const id of fusion) removeAtom(bench, id);
      const he = addAtom(bench, 'He'); play('fusion'); refresh();
      register(COMPOUND_BY_ID.get('he'), [he]);
      return;
    }
    const f = fireables(bench).find((x) => x.ids.includes(ids[0]));
    if (f) register(f.compound, f.ids);
    else say(ids.length > 1 ? 'まだ化合物になっていない。手（まわりの点）が残っていないか見てみよう' : '原子1つでは登録できない。ほかの原子とつないで化合物にしよう');
  }
  async function register(compound, ids) {
    busy = true;
    const shot = benchView.snapshot(ids);
    for (const id of ids) removeAtom(bench, id);
    const isNew = addZukan(app.save, compound.id);
    app.persist();
    refresh();
    const book = goal.getBoundingClientRect(); const base = screen.getBoundingClientRect();
    const at = { x: book.left + book.width / 2 - base.left, y: book.top + 30 - base.top };
    await benchView.fly(shot, at);
    burst(screen, at, 'heal');
    play(isNew ? 'discover' : 'fire');
    say(isNew ? `${compound.name} ${compound.formula} を図鑑に登録した！` : `${compound.name} ${compound.formula}（登録ずみ）`);
    busy = false;
    if (screen.isConnected) await showCompoundCard(compound, { isNew, count: isNew ? null : app.save.zukan[compound.id] });
  }
  // 条件のボタン：材料がそろっていれば反応が起きる
  async function reactIt(cond) {
    if (busy) return;
    const rx = findReaction(bench, cond);
    if (!rx) { play('back'); say(`${CONDITIONS[cond].icon} ${CONDITIONS[cond].name}：何も起きなかった`, '材料か、数か、条件がちがう'); return; }
    const before = benchView.capture();
    if (!rx.none) applyReaction(bench, rx);
    const isNew = addRx(app.save, rx.id);
    app.persist();
    const tell = () => say(`${rx.none ? '' : `${CONDITIONS[cond].icon} 反応！ `}${rx.eq}`, `💡 ${rx.note}`);
    refresh();
    if (rx.none) { play('bad'); tell(); } else { // 名前つきの平面の図で、ぶつかって組みかわるところを見せる。式は、終わってから出す
      say(`${CONDITIONS[cond].icon} ${CONDITIONS[cond].name}！`);
      busy = true; screen.classList.add('busy');
      await benchView.replay(before, rx, playRx);
      busy = false; screen.classList.remove('busy');
      tell();
    }
    if (isNew && screen.isConnected) await showReactionCard(rx, { isNew: true });
  }
  // 図鑑に登録ずみの化合物を、ボタンの上にひらく一覧からえらんで、場に出す。今の場にあるものと反応する化合物は、光って上にならぶ
  function pickCompound() {
    if (screen.querySelector('.drop')) return;
    const have = inventory(bench);
    const reacts = (c) => have.size > 0 && REACTIONS.some((rx) => rx.in && !rx.none && rx.in.some(([id]) => id === c.id)
      && rx.in.some(([id]) => have.has(id)) && rx.in.every(([id]) => id === c.id || have.has(id)));
    const list = COMPOUNDS.filter((c) => app.save.zukan[c.id] && c.id !== 'he' && c.id !== 'd2o').map((c) => ({ c, hot: reacts(c) })).sort((x, y) => y.hot - x.hot);
    const close = () => { shade.remove(); drop.remove(); };
    const shade = h('div', { class: 'drop-shade', onclick: () => close() });
    const drop = h('div', { class: 'drop', style: `bottom:${dock.offsetHeight - 4}px` },
      !list.length && h('p', { class: 'drop-note' }, 'まだ図鑑に化合物がない。まず原子をつないで登録しよう。'),
      list.some((x) => x.hot) && h('p', { class: 'drop-note hot' }, '✨ 光っているものは、いま場にあるものと反応する'),
      list.map(({ c, hot }) => h('button', { class: `drop-item ${hot ? 'hot' : ''}`, onclick: () => {
        close();
        if (bench.atoms.length >= CONFIG.benchLimit) { say('場がいっぱい。登録するか、消そう'); return; }
        addCompound(bench, c); play('tap'); say(`${c.name} ${c.formula} を出した`); refresh();
      } }, h('b', {}, c.formula), h('span', {}, c.name))));
    screen.append(shade, drop);
  }
  function refresh() {
    const ready = fireables(bench);
    const fusion = fusionPair(bench);
    const unknown = components(bench).filter((ids) => ids.length > 1 && ids.every((id) => dots(bench, id) === 0) && !ready.some((f) => f.ids.includes(ids[0])) && !(fusion ?? []).some((id) => ids.includes(id)));
    benchView.update(bench,
      ready.map((f) => ({ ids: f.ids, name: `${f.compound.name} ${f.compound.formula}`, isNew: !app.save.zukan[f.compound.id] })).concat(fusion ? [{ ids: fusion, name: '☀️ 核融合', isNew: !app.save.zukan.he }] : []).concat(unknown.map((ids) => ({ ids, name: '？ 図鑑にない形', unknown: true }))));
    if (unknown.length) say('？ 図鑑にない形になった。棒のまん中を押すと外せる');
    goalCount.textContent = `${zukanCount(app.save)} / ${COMPOUNDS.length}`;
    clearBtn.disabled = !bench.atoms.length;
    // 今の場で起こせる反応があれば、その条件のボタンを光らせる
    Object.keys(CONDITIONS).forEach((cond, i) => { const rx = findReaction(bench, cond); bar.children[i].classList.toggle('can', Boolean(rx && !rx.none)); });
  }

  say('下の原子を押して出し、引っぱって重ねるとつながる', '図鑑にある形ができると光る。上へスワイプで図鑑に登録');
  setTimeout(refresh, 0);
  return screen;
}
