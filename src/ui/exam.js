// 受験編の画面の部品：条件のボタン、気体の集め方の質問、反応のカード、確認クイズ
import { CONDITIONS } from '../core/react.js';
import { h, overlay } from './dom.js';
import { play } from './sound.js';
import { memoSection } from './memo.js';

export const COLLECT_NAME = { water: '水上置換', up: '上方置換', down: '下方置換' };
const COLLECT_NOTE = { water: '水にとけにくい気体', up: '水にとけやすく、空気より軽い気体', down: '水にとけやすく、空気より重い気体' };

// 条件のボタンの列（加熱・冷やす・まぜる・点火・触媒・光・電気）
export function reactionBar(onCond) {
  return h('div', { class: 'reactbar' },
    Object.entries(CONDITIONS).map(([key, c]) => h('button', { class: 'react', 'aria-label': c.name, onclick: () => onCond(key) }, h('span', {}, c.icon), c.name)));
}

// 気体を発動する前に、集め方をたずねる。答え（water / up / down）を返す
export function askCollect(compound) {
  return overlay((close) => h('div', { class: 'card ask' },
    h('div', { class: 'card-banner' }, '🧪 集め方は？'),
    h('div', { class: 'card-name' }, `${compound.name} ${compound.formula}`),
    h('p', {}, 'この気体を集める、正しい方法をえらぼう。合っていれば、しっかり効く。まちがえると気体が逃げて、効き目が落ちる。'),
    Object.entries(COLLECT_NAME).map(([key, name]) => h('button', { class: 'btn choice', onclick: () => close(key) }, h('b', {}, name), h('small', {}, COLLECT_NOTE[key])))));
}

export const condChip = (rx) => `${CONDITIONS[rx.cond].icon} ${CONDITIONS[rx.cond].name}`;

// 反応のカード（初めて見たときと、反応図鑑で開いたとき）
export function showReactionCard(rx, { isNew = false } = {}) {
  return overlay((close) => h('div', { class: `card ${isNew ? 'card-new' : ''}` },
    isNew && h('div', { class: 'card-banner' }, '⚗️ 新しい反応！'),
    h('div', { class: 'card-name' }, rx.name),
    h('div', { class: 'rx-eq' }, rx.eq),
    h('div', { class: 'card-tags' }, h('span', { class: 'chip tag' }, condChip(rx)), h('span', { class: 'chip' }, rx.unit)),
    memoSection('reaction', rx.id, rx.note),
    h('button', { class: 'btn primary', onclick: () => close() }, isNew ? '反応図鑑に登録！' : 'とじる'),
  ), { dismiss: true });
}

// 順番をまぜる（選択肢の並びを毎回変える）
function shuffled(list) {
  const out = list.map((item, i) => ({ item, i }));
  for (let k = out.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; }
  return out;
}

// 問題を1問ずつ出す。それぞれ正解したかどうかの一覧を返す
export async function runQuiz(questions, title = '確認クイズ') {
  const results = [];
  for (const [n, q] of questions.entries()) {
    const ok = await overlay((close) => {
      const explain = h('div', { class: 'card-section quiz-why', hidden: true });
      const next = h('button', { class: 'btn primary', hidden: true }, n + 1 < questions.length ? '次の問題 ▶' : '結果を見る ▶');
      let answered = false;
      const marks = ['A', 'B', 'C', 'D', 'E'];
      const buttons = shuffled(q.a).map(({ item, i }, k) => {
        const b = h('button', { class: 'btn choice row', onclick: () => {
          if (answered) return;
          answered = true;
          const right = i === q.ok;
          play(right ? 'great' : 'bad');
          for (const x of buttons) { x.disabled = true; if (x.dataset.ok) x.classList.add('right'); }
          if (!right) b.classList.add('wrong');
          explain.classList.toggle('miss', !right);
          explain.innerHTML = `<b>${right ? '⭕ 正解！' : '❌ ざんねん…'}</b><p>${q.why}</p>`;
          explain.hidden = false; next.hidden = false;
          next.onclick = () => close(right);
          next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } }, h('span', { class: 'choice-mark' }, marks[k]), h('span', { class: 'choice-text' }, item));
        if (i === q.ok) b.dataset.ok = '1';
        return b;
      });
      return h('div', { class: 'card quiz' },
        h('div', { class: 'quiz-head' }, h('span', { class: 'card-banner' }, `🎓 ${title}`),
          h('span', { class: 'quiz-dots' }, questions.map((_, i) => h('i', { class: i < n ? (results[i] ? 'ok' : 'ng') : i === n ? 'now' : '' })))),
        h('p', { class: 'quiz-q' }, q.q), buttons, explain, next);
    });
    results.push(Boolean(ok));
  }
  return results;
}
