// 戦いの画面：画面いっぱいが戦いの場。奥に敵がうかび、手前で原子をつないで、上へはじいて投げる
import { STAGES, STAGE_BY_ID } from '../../data/stages.js';
import { createBattle, placeAtom, returnAtom, fire, fireFusion, endTurn, react, hasMove } from '../../core/battle.js';
import { tapAtom, linkAtoms } from '../../core/build.js';
import { weaken, components, dots } from '../../core/molecule.js';
import { fireables, fusionPair } from '../../core/recognize.js';
import { guideText } from '../../core/guide.js';
import { suggest, wanted, nextStep } from '../../core/hint.js';
import { hintCards, ghostPicture, stepText, heroSection, learnedNotes } from '../hints.js';
import { face } from '../../core/effects.js';
import { LOOK } from '../look.js';
import { createRng } from '../../core/rng.js';
import { addZukan, addRx, recordQuiz, recordWin, isUnlocked } from '../../core/save.js';
import { REACTIONS, REACTION_BY_ID } from '../../data/reactions.js';
import { CONDITIONS } from '../../core/react.js';
import { QUIZ } from '../../data/quiz.js';
import { reactionBar, askCollect, showReactionCard, runQuiz } from '../exam.js';
import { COMPOUND_BY_ID } from '../../data/compounds.js';
import { createBenchView } from '../benchview.js';
import { foePanel, foeMemo, mePanel, atomButton, intentText, foeChips } from '../panels.js';
import { icon, starsHtml, worldColor, setTheme, confetti } from '../shell.js';
import { playEvents, burst, winPause } from '../events.js';
import { showCompoundCard } from '../card.js';
import { h, overlay, sleep } from '../dom.js';
import { play, playRx } from '../sound.js';

const FAIL_TEXT = {
  'need-hydrogen': '中性子は、水素（H）にくっつく。先に H を場に出そう',
  'full-neutron': 'この水素には、もう中性子を2つつけた（三重水素）',
  'bench-full': '場がいっぱい。投げるか、下へ引いて手札にもどそう',
};

function resultOverlay(app, stage, state, outcome, found, quiz) {
  const won = state.phase === 'won';
  const next = STAGES[STAGES.findIndex((s) => s.id === stage.id) + 1];
  const leave = (ev, name, params) => { ev.target.closest('.overlay').remove(); app.go(name, params); };
  return overlay(() => h('div', { class: `card result ${won ? 'win' : 'lose'}` },
    h('div', { class: 'result-title' }, won ? 'WIN!' : 'LOSE…'),
    won && h('div', { class: 'result-stars', html: starsHtml(outcome.stars) }),
    h('div', { class: 'card-name' }, won ? `${stage.name} をたおした！` : 'やられてしまった…'),
    won && found.length > 0 && h('p', { class: 'result-note' }, `新発見：${found.map((c) => c.name).join('、')}`),
    won && learnedNotes(stage),
    quiz?.bonus && h('p', { class: 'result-note' }, `📗 ボス撃破！ この世界の「式だけの反応」${quiz.bonus} 個が、反応図鑑に入った`),
    quiz && h('p', { class: 'result-note quiz-score' }, `🎓 確認クイズ ${quiz.right} / ${quiz.total}${quiz.right === quiz.total ? '　👑 全問正解！' : '　まちがえた問題は「復習」に入った'}`),
    !won && h('div', { class: 'card-section' }, h('b', {}, '💭 ヒント'), h('p', {}, stage.hint)),
    won && next && isUnlocked(app.save, next.id) && h('button', { class: 'btn fire big', onclick: (ev) => leave(ev, 'battle', { stageId: next.id }) }, `次の面へ　${next.label}`),
    won && stage.id === '5-4' && h('p', { class: 'result-note' }, '🌟 星に光がもどった！ 図鑑のコンプリートと、受験編にも挑戦しよう。'),
    h('button', { class: `btn ${won ? '' : 'fire big'}`, onclick: (ev) => leave(ev, 'battle', { stageId: stage.id }) }, 'もう一度'),
    h('button', { class: 'btn quiet', onclick: (ev) => leave(ev, 'home') }, 'WORLD へ'),
  ));
}

export function battleScreen(app, { stageId }) {
  const stage = STAGE_BY_ID.get(stageId);
  const state = createBattle(stage, createRng());
  const shown = { enemyHp: state.enemy.hp, playerHp: state.player.hp, shield: 0 };
  const found = [];
  let busy = false;
  let dealt = 0;
  let odd = false; // できあがっているのに、図鑑にない形がある
  let hintOpen = false; // 💡の候補を出している
  let pick = null;      // お手本にえらんだ候補
  let note = { text: stage.intro, why: `ヒント：${face(state).hint}`, kind: '' };

  setTheme(worldColor(stage.world));
  const foe = foePanel(stage, () => info());
  const me = mePanel();
  const caption = h('div', { class: 'caption' });
  const memo = foeMemo();
  const top = h('div', { class: 'field-top' }, foe.el, memo.el, caption);
  const tray = h('section', { class: 'tray' });
  // 右下：更新の印（番を終えて、手札を配り直す）と、✕（やめる）
  const passBtn = h('button', { class: 'pass', 'aria-label': '番を終えて、手札を配り直す', onclick: () => turnOver() }, icon('refresh'));
  const quitBtn = h('button', { class: 'pass', 'aria-label': 'やめる', onclick: () => { play('tap'); info(true); } }, icon('close'));
  // 💡：今の手札で作れるものの候補を出す。札を押すと、お手本の絵が場のうしろに出て、使う原子が光る
  const hintBtn = h('button', { class: 'pass hint-btn', 'aria-label': 'ヒント：作れるものを見る', onclick: () => { if (busy) return; play('tap'); hintOpen = !hintOpen; refresh(); } }, icon('bulb'));
  const hintBox = h('div', { class: 'hints' });
  const ghost = h('div', { class: 'ghost' });
  const choose = (x) => {
    play('tap');
    pick = pick?.key === x.key ? null : x;
    hintOpen = false; note.sticky = false;
    if (pick) ui.say(pick.rx ? `光っている札を場に出して、「${CONDITIONS[pick.rx.cond].name}」を押そう` : pick.tile ? `「${pick.compound.name}」の札を場に出して、そのまま上へ投げよう` : 'お手本と同じ形に、自分でつなごう。光っている札が、使う原子');
    refresh();
  };
  const dock = h('div', { class: 'dock' }, hintBox, h('div', { class: 'dock-top' }, me.el, h('div', { class: 'dock-right' }, hintBtn, passBtn, quitBtn)), stage.world >= 6 && reactionBar((cond) => reactIt(cond)), tray);
  const benchView = createBenchView({
    onAtom: (id) => act(() => { const r = tapAtom(state.bench, id); play(r.action === 'bond' ? 'bond' : 'tap'); }),
    onBond: (a, b) => act(() => { weaken(state.bench, a, b); play('back'); }),
    onLink: (a, b) => act(() => { if (linkAtoms(state.bench, a, b)) play('bond'); else warn('これ以上はつなげない（手の数は、玉のまわりの点。なくなったら、もうつなげない）'); }),
    onThrow: (ids) => throwIt(ids),
    onReturn: (ids) => act(() => { for (const id of ids) returnAtom(state, id); play('back'); }),
  }, { floor: false, emptyText: '', zone: () => ({ top: top.offsetTop + foe.el.offsetHeight + 46, bottom: dock.offsetHeight + 4 }) });
  benchView.el.classList.add('full');
  const hurtFlash = h('div', { class: 'hurt-flash' });
  const screen = h('div', { class: `screen field ${stage.boss ? 'boss' : ''}` },
    h('div', { class: 'sky' }, h('i', { class: 'sky-glow' }), h('i', { class: 'sky-floor' })),
    ghost, benchView.el, top,
    dock, hurtFlash,
    h('div', { class: 'stage-title' }, h('small', {}, stage.boss ? `BOSS ${stage.label}` : stage.review ? `復習 ${stage.label}` : `STAGE ${stage.label}`), h('b', {}, stage.name)));

  const ui = {
    setFace: (form) => foe.setFace(form),
    foe: foe.el, me: me.el, memo, screen, hurtFlash,
    say: (text, why = '', kind = '') => { note = { text, why, kind }; drawMsg(); },
    sync: () => { foe.update(state, shown); me.update(state, shown); },
  };
  const warn = (text) => { ui.say(text); note.sticky = true; play('back'); };

  let lastMsg = '';
  function drawMsg() {
    const guide = busy || note.sticky ? null : guideText(state);
    const text = guide ? `👉 ${guide}` : !busy && !note.sticky && odd ? '？ 図鑑にない形になった。棒のまん中を押すと外せる' : note.text;
    const why = guide ? '' : note.why;
    const html = `<div class="cap-main">${text}</div>${why ? `<div class="cap-why">${why}</div>` : ''}`;
    if (html === lastMsg) return;
    lastMsg = html;
    caption.className = `caption ${guide ? 'guide' : `fade ${note.kind}`}`;
    caption.innerHTML = html;
    void caption.offsetWidth; // 出てくる動きを、はじめからやり直す
  }
  function refresh() {
    const ready = fireables(state.bench);
    const fusion = fusionPair(state.bench);
    // つなぎかけのかたまり：あと何を足すと何になるかを小さく出す。図鑑のどの形にもならないなら「図鑑にない形」
    const unknown = []; const steps = [];
    for (const ids of components(state.bench)) {
      if (ids.length < 2 || ready.some((f) => f.ids.includes(ids[0])) || (fusion ?? []).some((id) => ids.includes(id))) continue;
      const step = nextStep(state, ids, pick && !pick.rx ? pick.compound.id : null);
      if (step) steps.push({ ids, name: stepText(step, app.save.zukan), unknown: true, soft: true });
      else if (ids.every((id) => dots(state.bench, id) === 0) || state.stage.world < 5) unknown.push(ids);
    }
    benchView.update(state.bench,
      ready.map((f) => ({ ids: f.ids, name: `${f.compound.name} ${f.compound.formula}`, isNew: !app.save.zukan[f.compound.id] })).concat(fusion ? [{ ids: fusion, name: '☀️ 核融合', isNew: false }] : []).concat(unknown.map((ids) => ({ ids, name: '？ 図鑑にない形', unknown: true }))).concat(steps));
    odd = unknown.length > 0;
    ui.sync();
    drawMsg();
    tray.classList.toggle('deal', dealt !== state.turn); dealt = state.turn; // 配られた番だけ、札が出てくる動きをつける
    // お手本：もう作れなくなったら消す。使う札を光らせる
    const list = hintOpen || pick ? suggest(state, 99) : [];
    if (pick && !list.some((x) => x.key === pick.key)) pick = null;
    const want = new Set(pick ? wanted(state, pick) : []);
    const model = pick && !pick.tile && !pick.rx ? pick.compound.id : '';
    if (ghost.dataset.id !== model) { ghost.dataset.id = model; ghost.replaceChildren(...(model ? ghostPicture(pick, app.save.zukan) : [])); }
    // 反応のお手本：材料が場にそろったら、押す条件のボタンを光らせる
    const ripe = pick?.rx && want.size === 0 ? CONDITIONS[pick.rx.cond].name : null;
    for (const b of dock.querySelectorAll('.react')) b.classList.toggle('can', b.getAttribute('aria-label') === ripe);
    hintBox.replaceChildren(...(hintOpen && !busy ? hintCards(list.slice(0, 3), app.save.zukan, pick?.key, choose) : []));
    hintBtn.classList.toggle('on', hintOpen || !!pick);
    tray.replaceChildren(...state.tray.map((el, i) => atomButton(el, () => act(() => {
      const r = placeAtom(state, i);
      if (r.ok) play(r.neutron ? 'bond' : 'tap'); else warn(FAIL_TEXT[r.reason] ?? '');
    }), want.has(i) ? 'want' : '')));
    passBtn.disabled = busy || state.phase !== 'player';
    hintBtn.disabled = busy || state.phase !== 'player';
    screen.classList.toggle('busy', busy);
  }

  // 場をいじる操作（すぐ終わるもの）
  function act(fn) {
    if (busy || state.phase !== 'player') return;
    note.sticky = false; // 失敗の知らせは、次の操作まで出しておく
    fn();
    refresh();
  }
  // 出来事を順に見せる操作（投げる・反応・敵の番）
  async function run(fn, after = null) {
    if (busy || state.phase !== 'player') return;
    busy = true; note.sticky = false;
    try {
      const events = fn();
      refresh();
      await after?.(events);
      if (!screen.isConnected) return;
      await playEvents(events, ui, shown);
    } finally {
      Object.assign(shown, { enemyHp: state.enemy.hp, playerHp: state.player.hp, shield: state.player.shield });
      busy = false;
      refresh();
    }
  }
  // 上へはじいた：できあがった化合物なら、敵へ飛んでいく
  function throwIt(ids) {
    if (busy || state.phase !== 'player' || state.thrown) return;
    const fusion = fusionPair(state.bench);
    if (fusion && ids.some((id) => fusion.includes(id))) { fireIt(() => fireFusion(state), COMPOUND_BY_ID.get('he'), fusion); return; }
    const f = fireables(state.bench).find((x) => x.ids.includes(ids[0]));
    if (f) fireIt((answer) => fire(state, f.ids, answer), f.compound, f.ids);
    else { warn(ids.length > 1 ? 'まだ化合物になっていない。手（まわりの点）が残っていないか見てみよう' : '原子1つでは投げられない。ほかの原子とつないで化合物にしよう'); refresh(); }
  }
  async function fireIt(fn, compound, ids) {
    const shot = benchView.snapshot(ids);
    const face = foe.el.querySelector('.foe-face').getBoundingClientRect(); const base = screen.getBoundingClientRect();
    const at = { x: face.left + face.width / 2 - base.left, y: face.top + face.height / 2 - base.top };
    ui.launch = (kind = '') => benchView.fly(shot, at, kind === 'sun').then(() => burst(screen, at, kind));
    // 気体の面では、投げる前に集め方を答える
    let answer = null;
    if (stage.ask === 'collect' && compound.collect) {
      busy = true; refresh();
      answer = await askCollect(compound);
      busy = false;
      if (!screen.isConnected) return;
    }
    if (pick && !pick.rx && pick.compound.id === compound.id) pick = null;
    hintOpen = false;
    const isNew = addZukan(app.save, compound.id);
    await run(() => fn(answer));
    if (!screen.isConnected) { app.persist(); return; } // 演出の途中で画面を出ていた
    if (state.phase === 'won') await celebrate();
    if (!screen.isConnected) return;
    if (isNew) { found.push(compound); play('discover'); await showCompoundCard(compound, { isNew: true }); }
    await showNewReactions();
    app.persist();
    if (state.phase !== 'player') finish(); else autoPass();
  }
  // この戦いで見た反応を反応図鑑に入れ、初めてのものはカードで見せる
  async function showNewReactions() {
    for (const id of state.rxSeen.splice(0)) {
      if (addRx(app.save, id) && screen.isConnected) await showReactionCard(REACTION_BY_ID.get(id), { isNew: true });
    }
  }
  // 条件のボタン（加熱・まぜる など）
  async function reactIt(cond) {
    if (busy || state.phase !== 'player') return;
    const before = benchView.capture();
    if (pick?.rx?.cond === cond) pick = null;
    hintOpen = false;
    // 反応が起きたら、ぶつかって組みかわるところを見せる。式は、終わってから出す
    await run(() => react(state, cond), (events) => {
      const made = events.find((e) => e.type === 'react');
      if (!made) return null;
      ui.say(`${CONDITIONS[cond].icon} ${CONDITIONS[cond].name}！`);
      return benchView.replay(before, made.rx, playRx);
    });
    await showNewReactions();
    app.persist();
  }
  // 勝ったら、まず WIN の文字だけ。タップされてから、新発見の札・確認クイズ・結果へ進む
  let cheered = false;
  async function celebrate() {
    if (cheered || !screen.isConnected) return;
    cheered = true;
    play('win'); confetti(stage.boss ? 110 : 70);
    await winPause(screen);
  }
  let finished = false;
  async function finish() {
    if (finished || !screen.isConnected) return;
    finished = true;
    const won = state.phase === 'won';
    const outcome = won ? recordWin(app.save, stage, { hp: state.player.hp, maxHp: state.player.maxHp, turns: state.turn }) : null;
    app.persist();
    if (won) await celebrate(); else play('lose');
    if (!screen.isConnected) return;
    // 受験編は、勝ったあとに確認クイズ
    let quiz = null;
    if (won && QUIZ[stage.id]) {
      const results = await runQuiz(QUIZ[stage.id]);
      quiz = { right: recordQuiz(app.save, stage.id, results), total: results.length };
      app.persist();
    }
    // ボスに勝つと、その世界の「式だけの反応」（場では起こせないイオンの式など）が、まとめて反応図鑑に入る
    if (won && stage.world >= 6 && stage === STAGES.filter((s) => s.world === stage.world).at(-1)) {
      const n = REACTIONS.filter((r) => r.world === stage.world && !r.in && addRx(app.save, r.id)).length;
      if (n && quiz) quiz.bonus = n;
      app.persist();
    }
    resultOverlay(app, stage, state, outcome, found, quiz);
  }
  // 敵の番にする。勝ち負けが決まっていたら結果を出す
  async function turnOver() {
    if (busy || state.phase !== 'player') return;
    hintOpen = false; pick = null;
    await run(() => endTurn(state));
    if (state.phase !== 'player') finish(); else autoPass();
  }
  // 1回投げたら（または、作れるものがなくなったら）、自動で敵の番にする
  async function autoPass() {
    if (busy || !screen.isConnected || hasMove(state)) return;
    if (!state.thrown) ui.say('作れるものがなくなった。敵の番！');
    busy = true; refresh();
    await sleep(state.thrown ? LOOK.passMs : 700);
    busy = false;
    if (screen.isConnected) turnOver();
  }

  // 敵を押すと出る板：どんな敵か、ヒント、わかった効き方、次の行動
  // quit＝右下の「やめる」から開いた（やめるための板）。敵を押したときは、敵のことを見る板
  function info(quit = false) {
    if (busy) return;
    overlay((close) => h('div', { class: `card intro ${stage.boss ? 'boss' : ''}`, style: `--w:${worldColor(stage.world)}` },
      h('div', { class: 'intro-tag' }, stage.boss ? `BOSS　${stage.label}` : stage.review ? `復習　${stage.label}` : `STAGE　${stage.label}`),
      h('div', { class: 'card-name' }, `${face(state).emoji} ${face(state).name}`),
      !quit && h('p', {}, stage.intro),
      !quit && heroSection(stage, app.save.zukan),
      !quit && h('div', { class: 'card-section' }, h('b', {}, '💭 ヒント'), h('p', {}, face(state).hint)),
      !quit && h('div', { class: 'card-section' }, h('b', {}, '🔍 わかったこと'), h('div', { class: 'chips', html: foeChips(state) })),
      !quit && h('div', { class: 'card-section' }, h('b', {}, '⏭ 敵が次にすること'), h('p', {}, intentText(state))),
      h('button', { class: 'btn primary', onclick: () => close() }, 'つづける'),
      quit && h('button', { class: 'btn danger', onclick: () => { close(); app.go('home'); } }, 'バトルをやめる'),
    ), { dismiss: true });
  }

  // はじめに1枚：この面で見つけるもの（復習の面は、その面の決まり）
  const opening = () => new Promise((done) => {
    if (!stage.hero?.length && !stage.learn?.length && !stage.review) { done(); return; }
    overlay((close) => h('div', { class: `card intro ${stage.boss ? 'boss' : ''}`, style: `--w:${worldColor(stage.world)}` },
      h('div', { class: 'intro-tag' }, stage.review ? `復習　${stage.label}` : `STAGE　${stage.label}`),
      h('div', { class: 'card-name' }, `${face(state).emoji} ${stage.name}`),
      h('p', {}, stage.intro),
      heroSection(stage, app.save.zukan),
      h('button', { class: 'btn fire big', onclick: () => { play('tap'); close(); done(); } }, 'はじめる')));
  });
  setTimeout(async () => { refresh(); screen.querySelector('.stage-title')?.addEventListener('animationend', (ev) => ev.target.remove()); await opening(); if (screen.isConnected) autoPass(); }, 0);
  return screen;
}
