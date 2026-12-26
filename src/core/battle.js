// 戦いの中身（S-04・S-05・S-06・S-10）。画面のことは知らない
// どの操作も、起きたことの一覧（events）を返す。画面はそれを順に見せるだけ
import { CONFIG } from '../config.js';
import { createBench, addAtom, addTile, removeAtom } from './molecule.js';
import { placeFromTray, placePart } from './build.js';
import { PARTS } from '../data/parts.js';
import { recognize, fusionPair, fireables } from './recognize.js';
import { effectiveness, face } from './effects.js';
import { findReaction, applyReaction } from './react.js';
import { COMPOUNDS, COMPOUND_BY_ID } from '../data/compounds.js';
import { parseNotation } from './notation.js';
import { drawFrom } from './rng.js';

export function createBattle(stage, rng) {
  const state = {
    stage, rng, turn: 1, phase: 'player',
    player: { hp: CONFIG.playerHp, maxHp: CONFIG.playerHp, shield: 0, burn: null, oxy: 0 },
    enemy: { hp: stage.hp, maxHp: stage.hp, step: 0, guard: false, weak: 0, dot: null, phase: 0, form: 0 },
    tray: [], bench: createBench(),
    known: {},      // 試してわかった効き方（働き → 倍率）
    made: [],       // この戦いで発動した化合物
    rxSeen: [],     // この戦いで見た反応
    thrown: false,  // この番に、もう投げたか（1つの番に投げられるのは1回。D-033）
    rxDone: [],     // この戦いで起こした反応（ヒントが、まだ起こしていない「この面の反応」を先に出すため）
  };
  refill(state);
  return state;
}

function refill(state) {
  // 受験編と、順番の関門の面は、材料が1つ欠けると何もできないので、配られる種類は毎回かならず1つずつ手札に入れる
  if (state.stage.world >= 6 || state.stage.chain) {
    for (const key of Object.keys(state.stage.bag)) if (state.tray.length < CONFIG.traySize && !state.tray.includes(key)) state.tray.push(key);
  }
  while (state.tray.length < CONFIG.traySize) state.tray.push(drawFrom(state.stage.bag, state.rng));
}

// 敵の次の行動（予告）
export const intent = (state) => state.stage.pattern[state.enemy.step % state.stage.pattern.length];

// 手札の i 番目を作業台へ
export function placeAtom(state, i) {
  const el = state.tray[i];
  if (state.phase !== 'player' || el === undefined) return { ok: false, reason: 'no-atom' };
  if (el !== 'n' && state.bench.atoms.length >= CONFIG.benchLimit) return { ok: false, reason: 'bench-full' };
  if (el.startsWith('&')) { // 部品の札は、原子のかたまりになって作業台へ
    if (!PARTS[el.slice(1)]) return { ok: false, reason: 'no-atom' };
    const result = placePart(state.bench, PARTS[el.slice(1)]);
    state.tray.splice(i, 1);
    return result;
  }
  if (el.startsWith('@')) { // 化合物の札は、1枚のまま作業台へ
    if (!COMPOUND_BY_ID.has(el.slice(1))) return { ok: false, reason: 'no-atom' };
    const id = addTile(state.bench, el.slice(1));
    state.tray.splice(i, 1);
    return { ok: true, tile: true, id };
  }
  const result = placeFromTray(state.bench, el);
  if (result.ok) state.tray.splice(i, 1);
  return result;
}

// 作業台の原子を手札へ戻す（くっつけた中性子も戻る）
export function returnAtom(state, id) {
  const atom = removeAtom(state.bench, id);
  if (!atom) return false;
  state.tray.push(atom.el === '@' ? `@${atom.cid}` : atom.el);
  for (let k = 0; k < atom.n; k++) state.tray.push('n');
  return true;
}
export function returnAll(state) {
  for (const atom of [...state.bench.atoms]) returnAtom(state, atom.id);
}

function hitEnemy(state, events, amount, extra) {
  state.enemy.hp = Math.max(0, state.enemy.hp - amount);
  events.push({ type: 'hit', n: amount, ...extra });
  if (state.enemy.hp === 0) { state.phase = 'won'; events.push({ type: 'won' }); }
}

// 順番に分ける敵（S-19）：今の相手に合う試薬だけが効き、当てると次の相手に進む。ちがう試薬は何も起きず、理由がわかる
function chainStep(state, compound, events) {
  const { enemy, stage } = state;
  const now = stage.chain[enemy.phase];
  const key = `#${compound.id}`;
  if (![now.key].flat().includes(key)) {
    if (compound.fx.heal || compound.fx.shield) { support(state, compound, events); return; } // 回復や守りは、順番に関係なく使える
    events.push({ type: 'chainMiss', why: now.miss?.[key] ?? stage.why?.['*'] ?? '今の相手には効かない。順番と試薬を考えよう。' });
    return;
  }
  if (now.rx) { state.rxSeen.push(now.rx); events.push({ type: 'rxSeen', rx: now.rx }); }
  const last = enemy.phase === stage.chain.length - 1;
  enemy.phase++;
  hitEnemy(state, events, last ? enemy.hp : Math.min(enemy.hp - 1, Math.round(enemy.maxHp / stage.chain.length)), { m: 2, why: now.why });
}

// 化合物の働きを、敵と自分に当てはめる
function applyCompound(state, compound, events, answer) {
  const { player, enemy, stage } = state;
  if (stage.chain) { chainStep(state, compound, events); return; }
  const fx = compound.fx;
  const now = face(state);
  const { m, key, why } = effectiveness(now, compound.tags, compound.id);
  if (key) state.known[key] = m;
  const P = stage.flat ?? compound.power; // flat＝その面では、どの化合物も同じ強さとして数える（原子1つの金属が正解の面など）
  const seen = now.rx?.[`#${compound.id}`]; // 敵に当てると起きる反応
  if (seen) { state.rxSeen.push(seen); events.push({ type: 'rxSeen', rx: seen }); }

  if (m < 0) {
    const n = Math.min(enemy.maxHp - enemy.hp, Math.round(P * -m));
    enemy.hp += n;
    events.push({ type: 'backfire', n, why });
  } else if (fx.dmg) {
    let rate = m < 2 ? m * CONFIG.plainRate : m;
    let boosted = false;
    if (player.oxy && compound.tags.includes('fire')) { rate *= CONFIG.oxygenBoost; player.oxy = 0; boosted = true; }
    if (enemy.guard) rate *= CONFIG.guardRate;
    if (stage.ask === 'collect' && compound.collect && m > 0) { // 気体は、集め方が合っていれば強く、まちがえると逃げる
      const right = [compound.collect].flat();
      const ok = right.includes(answer);
      rate *= ok ? CONFIG.collectBonus : CONFIG.collectMiss;
      events.push({ type: 'collect', ok, right: right[0] });
    }
    hitEnemy(state, events, Math.round(P * fx.dmg * rate), { m, why, boosted, guarded: enemy.guard });
    if (fx.dot && m >= 0.5) { enemy.dot = { n: Math.max(1, Math.round(P * fx.dot[0] * m)), turns: fx.dot[1] }; events.push({ type: 'dot', ...enemy.dot }); }
    if (fx.stun && m >= 0.5) { enemy.weak = Math.max(enemy.weak, fx.stun); events.push({ type: 'stun', turns: fx.stun }); }
  } else if (why) {
    events.push({ type: 'note', why });
  }
  if (stage.shift === 'hit' && m >= 2 && state.phase === 'player') changeForm(state, events); // 弱点を突かれると、姿を変える敵
  support(state, compound, events);
}

// 姿が変わる敵（S-25）：次の姿へ。shift＝turn 番ごとに順番／hit 弱点を突かれるたび／random 番ごとに、でたらめ
function changeForm(state, events) {
  const { enemy, stage } = state;
  const n = stage.forms.length;
  if (n < 2) return;
  enemy.form = stage.shift === 'random' ? (enemy.form + 1 + Math.floor(state.rng() * (n - 1))) % n : (enemy.form + 1) % n;
  state.known = {};
  events.push({ type: 'form', form: stage.forms[enemy.form] });
}

// 自分に効く働き（回復・守り・やけど治し・酸素）
function support(state, compound, events) {
  const { player } = state;
  const { fx, power: P } = compound;
  if (fx.heal) {
    const n = Math.min(player.maxHp - player.hp, Math.round(P * fx.heal));
    player.hp += n;
    events.push({ type: 'heal', n });
  }
  if (fx.shield) { const n = Math.round(P * fx.shield); player.shield += n; events.push({ type: 'shield', n }); }
  if (fx.cure && player.burn) { player.burn = null; events.push({ type: 'cure' }); }
  if (fx.oxy) { player.oxy = 2; events.push({ type: 'oxy' }); }
}

// 作業台のかたまり（原子のIDの一覧）を発動する。1つの番に1回だけ（投げたら、画面が自動で敵の番にする）
export function fire(state, ids, answer = null) {
  if (state.phase !== 'player' || state.thrown) return [];
  const compound = recognize(state.bench, ids);
  if (!compound) return [];
  state.thrown = true;
  for (const id of ids) removeAtom(state.bench, id);
  state.made.push(compound.id);
  const events = [{ type: 'fire', compound }];
  applyCompound(state, compound, events, answer);
  return events;
}

// 条件のボタンを押す（S-15）：材料がそろっていれば反応が起き、できたものが作業台に残る
export function react(state, cond) {
  if (state.phase !== 'player') return [];
  const rx = findReaction(state.bench, cond, state.stage.world);
  if (!rx) return [{ type: 'noReact', cond }];
  state.rxSeen.push(rx.id); state.rxDone.push(rx.id);
  if (rx.none) return [{ type: 'reactNone', rx }];
  return [{ type: 'react', rx, made: applyReaction(state.bench, rx) }];
}

// 核融合（S-10）：重水素＋三重水素 → ヘリウム＋中性子＋大きなエネルギー
export function fireFusion(state) {
  const pair = state.phase === 'player' && !state.thrown ? fusionPair(state.bench) : null;
  if (!pair) return [];
  state.thrown = true;
  for (const id of pair) removeAtom(state.bench, id);
  addAtom(state.bench, 'He');
  state.tray.push('n');
  state.made.push('he');
  const { m, key, why } = effectiveness(face(state), ['fusion']);
  if (key) state.known[key] = m;
  const events = [{ type: 'fusion' }];
  hitEnemy(state, events, Math.round(CONFIG.fusionDamage * Math.max(0, m) * (state.enemy.guard ? CONFIG.guardRate : 1)), { m, why, guarded: state.enemy.guard });
  return events;
}

function hurtPlayer(state, events, amount, label) {
  const { player } = state;
  const blocked = Math.min(player.shield, amount);
  player.shield -= blocked;
  const n = amount - blocked;
  player.hp = Math.max(0, player.hp - n);
  events.push({ type: 'hurt', n, blocked, label });
}

// 自分の番を終える。敵が予告どおりに動き、次の番の手札が配られる
export function endTurn(state) {
  if (state.phase !== 'player') return [];
  const { player, enemy } = state;
  const events = [];
  if (enemy.dot) {
    hitEnemy(state, events, enemy.dot.n, { dot: true });
    if (--enemy.dot.turns <= 0) enemy.dot = null;
    if (state.phase === 'won') return events;
  }
  const action = intent(state);
  enemy.step++;
  enemy.guard = false;
  const weak = enemy.weak > 0;
  const power = (n) => Math.round(n * (weak ? CONFIG.stunRate : 1));
  if (action.t === 'atk') hurtPlayer(state, events, power(action.n), weak ? 'ひるんでいる' : null);
  else if (action.t === 'burn') {
    hurtPlayer(state, events, power(action.n), action.label);
    player.burn = { n: action.dot, turns: action.turns, label: action.label };
    events.push({ type: 'burned', label: action.label });
  } else if (action.t === 'charge') events.push({ type: 'charge' });
  else if (action.t === 'guard') { enemy.guard = true; events.push({ type: 'guard' }); }
  else if (action.t === 'heal') {
    const n = Math.min(enemy.maxHp - enemy.hp, action.n);
    enemy.hp += n;
    events.push({ type: 'enemyHeal', n });
  }
  if (weak && (action.t === 'atk' || action.t === 'burn')) enemy.weak--; // ひるみは、攻撃を弱めたときにだけ消える
  if (player.burn && player.hp > 0) {
    player.hp = Math.max(0, player.hp - player.burn.n);
    events.push({ type: 'burnTick', n: player.burn.n, label: player.burn.label });
    if (--player.burn.turns <= 0) player.burn = null;
  }
  player.shield = Math.floor(player.shield / 2);
  if (player.oxy > 0) player.oxy--; // 酸素の効き目は、次の自分の番まで続く
  if (player.hp === 0) { state.phase = 'lost'; events.push({ type: 'lost' }); return events; }
  state.turn++;
  state.thrown = false;
  if (state.stage.forms && state.stage.shift !== 'hit') changeForm(state, events);
  state.tray = []; // 手札は毎回、全部新しく配られる（作業台に出したものは残る）
  refill(state);
  events.push({ type: 'newTurn', turn: state.turn });
  return events;
}

// まだ何かできるか（できなければ、画面が自動で敵の番にする）。原子の種類と数だけで見る
const countOf = (els) => els.reduce((c, el) => { c[el] = (c[el] ?? 0) + 1; return c; }, {});
const NEEDS = COMPOUNDS.filter((c) => c.graph).map((c) => countOf(c.graph.els));
export function hasMove(state) {
  const { bench, tray } = state;
  if (state.phase !== 'player') return false;
  if (state.thrown) return false; // 1つの番に投げられるのは1回（D-033）
  if (fireables(bench).length > 0 || fusionPair(bench)) return true;
  if (tray.some((t) => t.startsWith('@'))) return true;
  const els = bench.atoms.filter((a) => a.el !== '@').map((a) => a.el);
  for (const t of tray) {
    if (t.startsWith('&')) els.push(...parseNotation(PARTS[t.slice(1)].s).els);
    else if (t !== 'n') els.push(t);
  }
  const have = countOf(els);
  return NEEDS.some((need) => Object.entries(need).every(([el, n]) => (have[el] ?? 0) >= n));
}
