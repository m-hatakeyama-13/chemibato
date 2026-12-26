// 受験メモの出し方（初心者フィルター）：設定が入っていると、かみくだいた長めの説明を出す。その場でも切りかえられる
import { EASY_COMPOUND, EASY_REACTION } from '../data/easy/index.js';
import { h } from './dom.js';

let app = null;
export const bindMemo = (a) => { app = a; };
export const easyOn = () => Boolean(app?.save.settings.easy);

// kind＝'compound' か 'reaction'。id＝そのID、exam＝もとの受験メモ
export function memoSection(kind, id, exam) {
  const easy = (kind === 'compound' ? EASY_COMPOUND : EASY_REACTION)[id];
  const title = h('b', {}); const text = h('p', {});
  const swap = easy && h('button', { class: 'memo-swap', onclick: () => {
    app.save.settings.easy = !app.save.settings.easy; app.persist(); draw();
  } });
  const el = h('div', { class: 'card-section exam' }, h('div', { class: 'memo-head' }, title, swap), text);
  function draw() {
    const on = easy && easyOn();
    title.textContent = on ? '🔰 やさしい説明' : '🎓 受験メモ';
    text.textContent = on ? easy : exam;
    if (swap) swap.textContent = on ? '受験メモで読む' : 'やさしく読む';
    el.classList.toggle('easy', Boolean(on));
  }
  draw();
  return el;
}
// 1行で出す所（反応の一覧、戦いの中の知らせ）で使う文
export const memoText = (kind, id, exam) => (easyOn() && (kind === 'compound' ? EASY_COMPOUND : EASY_REACTION)[id]) || exam;
