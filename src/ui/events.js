// 演出：戦いで起きたこと（events）を、短い文・ゆれ・光・音にして順に見せる。数字は出さない（体力は棒の動きで見せる）
import { LOOK } from './look.js';
import { CONDITIONS } from '../core/react.js';
import { COLLECT_NAME } from './exam.js';
import { h, sleep } from './dom.js';
import { play } from './sound.js';

// 同じ動きを、もう一度はじめからつける
function pulse(el, kind) {
  el.classList.remove(kind);
  void el.offsetWidth;
  el.classList.add(kind);
}

// 当たった所に、光の輪を出す。at＝画面の中の点
export function burst(screen, at, kind = '') {
  const el = document.createElement('div');
  el.className = `burst ${kind}`;
  el.style.left = `${at.x}px`; el.style.top = `${at.y}px`;
  screen.append(el);
  setTimeout(() => el.remove(), 900);
}

const rateWord = (m) => (m >= 2 ? '効果ばつぐん！' : m > 1 ? 'よく効いた！' : m < 1 ? 'いまひとつ…' : '命中！');

// 出来事ごとの見せ方。shown は画面に出している体力（1つずつ動かす）
const SHOW = {
  fire: (e, ui) => (ui.memo?.start(e.compound), { text: `${e.compound.name}（${e.compound.formula}）！`, sound: 'fire', wait: ui.launch?.() }),
  fusion: (e, ui) => (ui.memo?.start({ name: '核融合', formula: 'D + T' }), { text: '☀️ 核融合！ 重水素＋三重水素 → ヘリウム＋中性子', sound: 'fusion', flash: true, wait: ui.launch?.('sun') }),
  hit: (e, ui, shown) => {
    shown.enemyHp -= e.n;
    pulse(ui.foe, 'shake');
    if (e.dot) return { text: 'じわじわ効いている…', sound: 'hit' };
    const extra = `${e.boosted ? ' 酸素でよく燃えた！' : ''}${e.guarded ? '（守られて、効き目は半分）' : ''}`;
    return { text: `${rateWord(e.m)}${extra}`, memo: e.why ?? '', sound: e.m >= 2 ? 'great' : 'hit', kind: e.m >= 2 ? 'good' : e.m < 1 ? 'weak' : '' };
  },
  backfire: (e, ui, shown) => { shown.enemyHp += e.n; pulse(ui.foe, 'healed'); return { text: '逆効果！ 敵が元気になってしまった…', memo: e.why ?? '', sound: 'bad', kind: 'bad' }; },
  note: (e) => ({ text: '', memo: e.why }),
  heal: (e, ui, shown) => { shown.playerHp += e.n; pulse(ui.me, 'healed'); return { text: '体力が回復した', sound: 'heal', kind: 'good' }; },
  shield: (e, ui, shown) => { shown.shield += e.n; pulse(ui.me, 'healed'); return { text: '守りができた（次に受けるダメージをへらす）', sound: 'heal' }; },
  cure: () => ({ text: '水で冷やして、治った！' }),
  oxy: () => ({ text: '酸素じゅうぶん：次の番に投げる「燃える」化合物が強くなる' }),
  dot: () => ({ text: 'しばらく、じわじわ効きつづける' }),
  stun: () => ({ text: '敵がひるんだ（次の攻撃が弱くなる）' }),
  hurt: (e, ui, shown) => {
    shown.playerHp -= e.n; shown.shield -= e.blocked;
    if (e.n > 0) { pulse(ui.screen, 'quake'); pulse(ui.hurtFlash, 'on'); }
    return { text: `敵のこうげき！${e.blocked ? (e.n > 0 ? ' 守りで少しふせいだ' : ' 守りでふせぎきった！') : ''}`, sound: 'hurt', kind: 'bad' };
  },
  burned: (e) => ({ text: `${e.label}になった（しばらくダメージが続く）` }),
  burnTick: (e, ui, shown) => { shown.playerHp -= e.n; pulse(ui.hurtFlash, 'on'); return { text: `${e.label}でダメージ`, sound: 'hurt' }; },
  form: (e, ui) => { ui.setFace?.(e.form); pulse(ui.foe, 'healed'); return { text: `姿が変わった！ ${e.form.emoji} ${e.form.name}`, why: e.form.hint ? `ヒント：${e.form.hint}` : '', sound: 'charge', kind: 'weak' }; },
  charge: () => ({ text: '敵は力をためている… 次の攻撃に注意！', kind: 'weak' }),
  guard: () => ({ text: '敵は身を守っている（次の番、こちらの攻撃は半分）' }),
  enemyHeal: (e, ui, shown) => { shown.enemyHp += e.n; pulse(ui.foe, 'healed'); return { text: '敵が回復した' }; },
  // 受験編
  chainMiss: (e) => ({ text: '効かなかった…', memo: e.why ?? '', sound: 'bad', kind: 'weak' }),
  react: (e) => ({ text: `⚗️ 反応！ ${e.rx.eq}`, why: e.rx.note, sound: 'discover', flash: true, kind: 'good' }),
  reactNone: (e) => ({ text: e.rx.eq, why: e.rx.note, sound: 'bad', kind: 'weak' }),
  noReact: (e) => ({ text: `${CONDITIONS[e.cond].icon} ${CONDITIONS[e.cond].name}：何も起きなかった（材料か、数か、条件がちがう）`, sound: 'back' }),
  collect: (e) => (e.ok ? { text: `集め方 正解！（${COLLECT_NAME[e.right]}）たっぷり集まった`, sound: 'great', kind: 'good' }
    : { text: `集め方がちがう… 正しくは${COLLECT_NAME[e.right]}。気体が逃げた`, sound: 'bad', kind: 'bad' }),
};

// 勝ったとき（S-28）：WIN の文字だけを出して、画面をタップするまで待つ（敵の脇のメモを読む時間）。投げた指がそのまま当たらないように、少しのあいだは受けない
export function winPause(screen) {
  return new Promise((done) => {
    const since = performance.now();
    const el = h('button', { class: 'win-pause', 'aria-label': 'WIN！ タップして結果へ', onclick: () => { if (performance.now() - since < LOOK.winGuardMs) return; play('tap'); el.remove(); done(); } },
      h('b', {}, 'WIN!'), h('small', {}, 'タップして次へ'));
    screen.append(el);
  });
}

// events を順に見せる。ui＝{foe, me, screen, hurtFlash, memo, say(text, why, kind), sync(), launch}
export async function playEvents(events, ui, shown) {
  for (const e of events) {
    const show = SHOW[e.type]?.(e, ui, shown);
    if (!show) continue;
    if (show.sound) play(show.sound);
    if (show.flash) pulse(ui.screen, 'flash');
    ui.say(show.text, show.why, show.kind);
    if (show.memo !== undefined) ui.memo?.set(show.text, show.memo, show.kind);
    ui.sync();
    if (show.wait) await show.wait; else await sleep(show.why ? LOOK.stepMs * 2.4 : LOOK.stepMs * 1.1);
  }
}
