// はじめての人の案内（S-12）：1-1 で、次にすることを1歩ずつ知らせる
import { dots } from './molecule.js';
import { fireables } from './recognize.js';

// 受験編の最初の面（6-1）：札 → 条件のボタン → 投げる、の流れを知らせる
function examGuide(state) {
  const { bench, tray, made, rxSeen } = state;
  const has = (id) => fireables(bench).some((f) => f.compound.id === id);
  if (made.includes('h2')) return null;
  if (has('h2')) return '水素（H₂）ができた！ 敵に向かって上へスワイプ。集め方を聞かれるよ';
  if (rxSeen.length > 0 && !has('zn') && !tray.includes('@zn')) return null;
  if (!has('zn')) return tray.includes('@zn') ? 'まず手札の Zn（亜鉛）の札を押して、場に出そう' : 'Zn（亜鉛）がない…右下の更新の印（丸い矢印）を押すと、番が終わって手札が配り直される';
  if (has('h2so4') || fireables(bench).filter((f) => f.compound.id === 'hcl').length >= 2) return '材料がそろった。「まぜる」を押そう';
  if (has('hcl')) return tray.includes('@hcl') ? '塩酸（HCl）は2つ必要。もう1つ出そう' : '塩酸がもう1つ必要。なければ H₂SO₄ の札でもいい';
  return '次に、酸の札（H₂SO₄ か HCl）を押そう。HCl なら2つ必要';
}

export function guideText(state) {
  if (state.stage.id === '6-1' && state.phase === 'player') return examGuide(state);
  if (state.stage.id !== '1-1' || state.phase !== 'player') return null;
  const { bench, tray, made } = state;
  if (fireables(bench).some((f) => f.compound.id === 'h2o')) return '水（H₂O）ができた！ 敵に向かって、上へスワイプして投げよう';
  if (made.length === 0) {
    const oxygen = bench.atoms.find((a) => a.el === 'O');
    if (!oxygen) return tray.includes('O') ? 'まず手札の O（酸素）を押して、場に出そう' : 'O（酸素）がない…右下の更新の印（丸い矢印）を押すと、番が終わって手札が配り直される';
    const hydrogens = bench.atoms.filter((a) => a.el === 'H').length;
    const left = dots(bench, oxygen.id);
    if (left === 2 && hydrogens === 0) return '次に H（水素）を2つ出そう。まわりの点は「つなげる手」の数';
    if (left > 0 && hydrogens < 2) return 'H（水素）をもう1つ出そう';
    if (left > 0) return 'H を指で引っぱって、O に重ねるとつながる。2つともつなごう';
    return 'ちがう形になったみたい。棒を押すと結合が外れる';
  }
  if (made.length === 1 && state.turn === 2) return 'いいね！ 1回投げると敵の番になって、手札が新しくなる。次は、O を2つつなぐと何ができる？';
  return null;
}
