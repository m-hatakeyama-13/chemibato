// 戦いの画面の部品：空中にうかぶ敵、すみに置く自分の体力、手札の札。部品は作ったまま中身だけ変える（体力の棒がなめらかに動く）
import { TAGS, COMPOUND_BY_ID } from '../data/compounds.js';
import { ELEMENTS } from '../data/elements.js';
import { PARTS } from '../data/parts.js';
import { intent } from '../core/battle.js';
import { h } from './dom.js';
import { iconHtml } from './shell.js';

// 細い体力の棒：すぐ減る本体と、少しおくれて減る白い残り。数字は出さない
function hpBar(kind) {
  const ghost = h('i', { class: 'hp-ghost' }); const fill = h('i', { class: 'hp-fill' });
  const el = h('span', { class: `hp ${kind}` }, ghost, fill);
  return { el, set(now, max) {
    const w = `${Math.max(0, Math.min(100, (100 * now) / max))}%`;
    ghost.style.width = w; fill.style.width = w;
    el.classList.toggle('low', now / max <= 0.3);
  } };
}

// 敵：けむりのような光の中にうかぶ。押すと、くわしいようすが出る
export function foePanel(stage, onTap) {
  const bar = hpBar('foe-hp');
  const marks = h('span', { class: 'marks' });
  const el = h('button', { class: `foe ${stage.boss ? 'boss' : ''}`, 'aria-label': `${stage.name}のようすを見る`, onclick: onTap },
    h('span', { class: 'foe-art' }, h('i', { class: 'foe-smoke' }), h('i', { class: 'foe-aura' }), h('span', { class: 'foe-face' }, stage.forms?.[0].emoji ?? stage.emoji)),
    h('span', { class: 'foe-name', html: `${stage.boss ? iconHtml('crown') : ''}${stage.forms?.[0].name ?? stage.name}` }), bar.el, marks);
  // 姿が変わる敵（S-25）：顔と名前を、今の姿にする
  const setFace = (form) => { el.querySelector('.foe-face').textContent = form.emoji; el.querySelector('.foe-name').innerHTML = `${stage.boss ? iconHtml('crown') : ''}${form.name}`; };
  return { el, setFace, update(state, shown) {
    const { enemy } = state;
    bar.set(shown.enemyHp, enemy.maxHp);
    marks.textContent = [enemy.guard && '🛡️', enemy.weak > 0 && '😵', enemy.dot && '☠️',
      stage.chain && enemy.phase < stage.chain.length && `${enemy.phase + 1}/${stage.chain.length} ${stage.chain[enemy.phase].name}`].filter(Boolean).join(' ');
  } };
}

// 敵の脇のメモ（S-28）：いちばん最後に投げたものと、効いた・効かなかった理由。次に投げるまで出したままにする
export function foeMemo() {
  const el = h('div', { class: 'foe-memo', hidden: true });
  let thrown = null;
  return { el, start: (compound) => { thrown = compound; }, set(text, why, kind = '') {
    if (!thrown) return;
    el.className = `foe-memo ${kind}`; el.hidden = false;
    el.replaceChildren(h('b', {}, `${thrown.name} ${thrown.formula}`), h('span', {}, text), why ? h('p', {}, why) : '');
  } };
}

// 自分：画面のすみに、細い棒だけ
export function mePanel() {
  const bar = hpBar('me-hp');
  const marks = h('span', { class: 'marks' });
  const el = h('div', { class: 'me' }, h('span', { class: 'me-heart', html: iconHtml('heart') }), bar.el, marks);
  return { el, update(state, shown) {
    const { player } = state;
    bar.set(shown.playerHp, player.maxHp);
    marks.textContent = [shown.shield > 0 && '🛡️', player.burn && '♨️', player.oxy && '🔥'].filter(Boolean).join(' ');
  } };
}

// 敵を押したときに見せる中身：次の行動、今の状態、試してわかった効き方
export function intentText(state) {
  const a = intent(state);
  if (a.t === 'atk') return `⚔️ こうげき（強さ ${a.n}）`;
  if (a.t === 'burn') return `♨️ ${a.label}（強さ ${a.n}。そのあと ${a.turns} ターン続く）`;
  if (a.t === 'charge') return '💢 力をためる（その次の攻撃に注意）';
  if (a.t === 'guard') return '🛡️ 身を守る（次の番、こちらの攻撃が半分になる）';
  return '💚 回復する';
}
export function foeChips(state) {
  const { enemy, stage, player } = state;
  const status = [
    enemy.guard && '<span class="chip">🛡️ 守り中</span>', enemy.weak > 0 && '<span class="chip">😵 ひるみ</span>',
    enemy.dot && '<span class="chip">☠️ じわじわ効いている</span>',
    player.shield > 0 && '<span class="chip ok">自分：🛡️ 守り</span>', player.burn && `<span class="chip bad">自分：♨️ ${player.burn.label ?? 'やけど'}</span>`,
    player.oxy && '<span class="chip good">自分：🔥 酸素じゅうぶん</span>',
  ].filter(Boolean).join('');
  if (stage.chain) return status + stage.chain.map((c, i) => `<span class="chip chain ${i < enemy.phase ? 'done' : i === enemy.phase ? 'now' : ''}">${i < enemy.phase ? '✔ ' : ''}${c.name}</span>`).join('');
  const known = Object.entries(state.known).map(([tag, m]) => {
    const name = tag === '*' ? 'そのほか' : tag.startsWith('#') ? COMPOUND_BY_ID.get(tag.slice(1)).name : TAGS[tag];
    const [mark, kind] = m < 0 ? ['逆効果', 'bad'] : m >= 2 ? ['弱点', 'good'] : m > 1 ? ['効く', 'ok'] : m < 1 ? ['いまひとつ', 'weak'] : ['ふつう', ''];
    return `<span class="chip known ${kind}">${name}：${mark}</span>`;
  }).join('');
  return status + (known || '<span class="chip hintchip">弱点は、まだわからない。いろいろ投げて試そう</span>');
}

const tileInk = (hex) => { const v = parseInt(hex.slice(1), 16); return ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11 > 140 ? '#10182e' : '#ffffff'; };

// 原子の札（手札や実験室のたな）
export function atomButton(el, onclick, extraClass = '') {
  if (el.startsWith('&')) { // 部品の札
    const p = PARTS[el.slice(1)];
    return h('button', { class: `atom-btn tile-btn ${extraClass}`, onclick, 'aria-label': p.name },
      h('span', { class: 'tile-chip part' }, p.label), h('span', { class: 'atom-name' }, p.name));
  }
  if (el.startsWith('@')) { // 化合物の札
    const c = COMPOUND_BY_ID.get(el.slice(1));
    return h('button', { class: `atom-btn tile-btn ${extraClass}`, onclick, 'aria-label': c.name },
      h('span', { class: 'tile-chip', style: c.color ? `background:${c.color};color:${tileInk(c.color)}` : '' }, c.formula),
      h('span', { class: 'atom-name' }, c.name));
  }
  const e = ELEMENTS[el];
  return h('button', { class: `atom-btn ${extraClass}`, onclick, 'aria-label': e.name },
    h('span', { class: 'atom-ball', style: `background: radial-gradient(circle at 35% 28%, #fff 0%, ${e.color} 34%, ${e.color} 62%, #0007 135%); color:${e.ink}` }, el,
      e.hands > 0 && h('span', { class: 'atom-hands' }, '•'.repeat(e.hands))),
    h('span', { class: 'atom-name' }, e.name));
}
