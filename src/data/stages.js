// 世界と面（敵）のデータ。面の中身は base フォルダ（世界1〜5）と exam フォルダ（世界6〜）にある。書き方は base/w1.js の先頭
// mult＝働きごとの効き方（2で弱点、マイナスで逆効果＝敵が回復。'*' はそれ以外すべて）
// why＝効いた・効かなかった理由（実生活の言葉）
// pattern＝敵の行動のくり返し。atk こうげき／burn じわじわ続く攻撃／charge 力をためる／guard 身を守る／heal 回復
// bag＝配られる原子の割合。par＝星3つ目の目安ターン数
import { STAGES as W1 } from './base/w1.js'; import { STAGES as W2 } from './base/w2.js'; import { STAGES as W3 } from './base/w3.js';
import { STAGES as W4 } from './base/w4.js'; import { STAGES as W5 } from './base/w5.js';
import { EXAM_WORLDS, EXAM_STAGES } from './exam/index.js';

const BASE_WORLDS = [
  { id: 1, name: '水と空気の世界', adds: ['H', 'O'], blurb: '水素と酸素。たった2種類でも、水・酸素・消毒薬が作れる。' },
  { id: 2, name: '炭素の世界', adds: ['C'], blurb: '手が4本ある炭素が登場。燃料も、お酢も、砂糖も炭素の骨組み。' },
  { id: 3, name: '窒素の世界', adds: ['N'], blurb: '空気の8割をしめる窒素。肥料と、ロケット燃料と、アミノ酸。' },
  { id: 4, name: '塩と金属の世界', adds: ['Na', 'Cl', 'Ca', 'Mg', 'S', 'Fe', 'Al', 'Si', 'F'], blurb: '金属と塩素・硫黄。塩、石、酸とアルカリの世界。' },
  { id: 5, name: '星の世界', adds: ['n'], blurb: '中性子が登場。水素を重くして、太陽と同じ「核融合」を起こせ。' },
];

// 受験編（世界6〜）は exam フォルダにある
export const WORLDS = [...BASE_WORLDS, ...EXAM_WORLDS];

export const STAGES = [...W1, ...W2, ...W3, ...W4, ...W5, ...EXAM_STAGES];
// 画面に出す番号（世界の番号 - その世界の中での順番）。id は保存用で、番号とは別
for (const w of WORLDS) STAGES.filter((s) => s.world === w.id).forEach((s, i) => { s.label = `${w.id}-${i + 1}`; });
export const STAGE_BY_ID = new Map(STAGES.map((s) => [s.id, s]));
