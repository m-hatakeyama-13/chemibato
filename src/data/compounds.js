// 化合物の一覧をまとめ、つながり方の図と基本の強さをつける
import { COMPOUNDS_A } from './compounds_a.js';
import { COMPOUNDS_B } from './compounds_b.js';
import { parseNotation } from '../core/notation.js';
import { countSpecies } from '../core/equation.js';
import { EXAM_COMPOUNDS } from './exam/index.js';
import { BASE_NOTES } from './exam/base_notes.js';
import { CONFIG } from '../config.js';

export const basePower = (atomCount) => Math.round(CONFIG.powerScale * atomCount ** CONFIG.powerCurve);

const raw = [...COMPOUNDS_A, ...COMPOUNDS_B, ...EXAM_COMPOUNDS];
const shapes = new Map(raw.filter((c) => c.s).map((c) => [c.id, parseNotation(c.s)]));

export const COMPOUNDS = raw.map((c) => {
  const shape = shapes.get(c.special ?? c.id) ?? null; // 形を決めにくいもの（イオンの結晶、錯イオン、高分子など）は図がなく、札で表す
  const counts = shape ? null : countSpecies(c.formula).counts;
  const size = shape ? shape.els.length : Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    ...c,
    ...BASE_NOTES[c.id],
    graph: c.special ? null : shape, // 見わけに使う図（特別な化合物は別の決まりで見わける）
    shape,                            // 図鑑にかく図
    size,
    tile: !shape || size > CONFIG.tileOver, // 作業台では1枚の札として出す
    power: basePower(Math.min(size, CONFIG.powerCap)),
    elements: shape ? [...new Set(shape.els)] : Object.keys(counts),
  };
});

export const COMPOUND_BY_ID = new Map(COMPOUNDS.map((c) => [c.id, c]));

// 働きの名前
export const TAGS = {
  fire: '燃える', water: '水', ext: '消火', germ: '殺菌', acid: '酸', base: 'アルカリ', salt: '塩',
  melt: '氷をとかす', oxy: '酸素', poison: '毒', stink: 'におい', clean: '油落とし', nutri: '肥料',
  blast: '爆発', stone: '石', dry: '乾燥', ozone: '紫外線よけ', inert: '反応しない', food: '栄養', fusion: '核融合',
  // 受験編で足した働き
  redu: '還元する', oxid: '酸化する', prec: '沈殿', gas: '気体', metal: '金属', ion: 'イオン', cplx: '錯イオン',
  alc: 'アルコール', ald: 'アルデヒド', ket: 'ケトン', cacid: 'カルボン酸', ester: 'エステル', ether: 'エーテル',
  arom: 'ベンゼンの仲間', amine: 'アミン', poly: '高分子', sugar: '糖', amino: 'アミノ酸', fat: '油脂', soap: 'せっけん',
  dye: '染料', med: '薬', fuel: '燃料', rocket: 'ロケット', color: '色', glow: '光る', cool: '冷やす', warm: '温める',
  glue: '接着', halo: 'ハロゲン', bleach: '漂白', amph: '両性', alkane: 'アルカン', alkene: 'アルケン', alkyne: 'アルキン',
};
