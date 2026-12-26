// 設定の画面と、あそびかた
import { newSave } from '../../core/save.js';
import { clearDevice } from '../store.js';
import { h, overlay } from '../dom.js';
import { icon, tabbar, setTheme, spaceHead } from '../shell.js';
import { play } from '../sound.js';

export function howTo() {
  return overlay((close) => h('div', { class: 'card' },
    h('div', { class: 'card-name' }, 'あそびかた'),
    h('div', { class: 'howto', html: `
      <p><b>1. 場に出す</b>　下の手札の原子を押すと、場にうかぶ。玉のまわりの<b>点</b>は「あと何本つなげるか」（手の数）。</p>
      <p><b>2. 自分でつなぐ</b>　原子を指で引っぱって、別の原子に重ねるとつながる。同じ2つをもう一度つなぐと、棒が2本・3本にふえる（例：O と O で酸素 O₂）。棒を押すと1本外れる。小さくて押しにくいときは、<b>2本の指を広げると拡大</b>、つまむと元の大きさにもどる。</p>
      <p><b>3. 投げる</b>　図鑑にある形ができると光って名前が出る。敵に向かって上へスワイプすると、飛んでいって技になる。下へ引くと手札にもどる。</p>
      <p><b>4. 弱点をさがす</b>　敵には、実生活どおりの弱点と逆効果がある。火に水は効くが、酸素を送ると燃え上がる。敵を押すと、わかったことが見られる。</p>
      <p><b>5. 番の交代</b>　化合物を1回投げると、自動で敵の番になる。そのあと、手札は新しく配られ、場に出したものは残る。作れるものがないときは、右下の更新の印（丸い矢印）を押すと、投げずに番を終えて、手札を配り直せる。右下の ✕ は、やめるとき。💡（電球）を押すと、今の手札で作れるものが出る。札を押すと、お手本の絵と、使う原子が光る。受験編では、場に出す札と、押す条件のボタンも教えてくれる。</p>
      <p><b>6. 実験室</b>　敵なしで、好きなだけ原子をつなげる。できた化合物を上へスワイプすると、図鑑に登録される。下へ引くと消える。</p>
      <p><b>7. 受験編</b>　敵は試験の問題。化合物の札を場に出し、「加熱」「まぜる」などで反応させて、正解の化合物を作って投げる。数が合わないと反応しない。勝つと確認クイズ。</p>` }),
    h('button', { class: 'btn primary', onclick: () => close() }, 'わかった'),
  ), { dismiss: true });
}

// 本当に消すかを確かめる板
function confirmReset(app) {
  overlay((close) => h('div', { class: 'card' },
    h('div', { class: 'intro-face' }, '⚠️'),
    h('div', { class: 'card-name' }, 'データを消して最初から？'),
    h('p', {}, '星・図鑑・クイズの成績が、すべて消える。元にはもどせない。'),
    h('button', { class: 'btn danger', onclick: () => { clearDevice(); app.save = newSave(); app.ui = {}; app.persist(); close(); app.go('home'); } }, '消して最初から'),
    h('button', { class: 'btn quiet', onclick: () => close() }, 'やめる')), { dismiss: true });
}

export function menuScreen(app) {
  setTheme('#3fe0ff');
  const sw = h('span', { class: `switch ${app.save.settings.sound ? 'on' : ''}` });
  const easySw = h('span', { class: `switch ${app.save.settings.easy ? 'on' : ''}` });
  return h('div', { class: 'screen menu space tabbed' },
    spaceHead('SETTINGS', '設定'),
    h('div', { class: 'menu-list' },
      h('button', { class: 'menu-item', style: '--w:var(--accent)', role: 'switch', onclick: () => {
        app.save.settings.sound = !app.save.settings.sound; app.persist(); play('tap');
        sw.classList.toggle('on', app.save.settings.sound);
      } }, h('span', { class: 'menu-ic' }, icon('sound')), h('span', { class: 'menu-text' }, h('b', {}, '効果音'), h('span', {}, '押したとき・発動したときの音')), sw),
      h('button', { class: 'menu-item', style: '--w:var(--good)', role: 'switch', onclick: () => {
        app.save.settings.easy = !app.save.settings.easy; app.persist(); play('tap');
        easySw.classList.toggle('on', app.save.settings.easy);
      } }, h('span', { class: 'menu-ic' }, '🔰'), h('span', { class: 'menu-text' }, h('b', {}, '初心者フィルター'), h('span', {}, '受験メモを、かみくだいた長めの説明にする')), easySw),
      h('button', { class: 'menu-item', style: '--w:var(--gold)', onclick: () => { play('tap'); howTo(); } },
        h('span', { class: 'menu-ic' }, icon('help')), h('span', { class: 'menu-text' }, h('b', {}, 'あそびかた'), h('span', {}, 'ルールをもう一度見る')), icon('next')),
      h('button', { class: 'menu-item', style: '--w:var(--bad)', onclick: () => { play('tap'); confirmReset(app); } },
        h('span', { class: 'menu-ic' }, icon('trash')), h('span', { class: 'menu-text' }, h('b', {}, 'データを消して最初から'), h('span', {}, '星と図鑑をすべて消す')), icon('next'))),
    h('p', { class: 'foot-note' }, 'ケミバト　元素をつないで、化合物でたたかえ'),
    tabbar(app, 'menu'));
}
