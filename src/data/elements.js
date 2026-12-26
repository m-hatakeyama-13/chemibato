// 元素のデータ。hands＝ふつうの手の本数（点で見せる）、max＝広げられる手の上限、ve＝いちばん外側の電子の数（分子の形を決めるのに使う）
export const ELEMENTS = {
  H: { name: '水素', hands: 1, max: 1, ve: 1, color: '#f3f6ff', ink: '#1b2440', note: 'いちばん軽い元素。宇宙でいちばん多い。' },
  He: { name: 'ヘリウム', hands: 0, max: 0, ve: 2, color: '#ffe9a8', ink: '#3b2c00', note: 'だれとも手をつながない気体。風船や、声が高くなるガス。' },
  C: { name: '炭素', hands: 4, max: 4, ve: 4, color: '#4a4f5e', ink: '#ffffff', note: '手が4本。生き物の体やプラスチックの骨組みになる。' },
  N: { name: '窒素', hands: 3, max: 5, ve: 5, color: '#4a7dff', ink: '#ffffff', note: '空気の約78%。肥料やたんぱく質に欠かせない。' },
  O: { name: '酸素', hands: 2, max: 3, ve: 6, color: '#ff5a5a', ink: '#ffffff', note: '空気の約21%。呼吸と、ものが燃えるのに必要。' },
  F: { name: 'フッ素', hands: 1, max: 1, ve: 7, color: '#b5f08a', ink: '#17330a', note: '歯を強くする。とても反応しやすい。' },
  Na: { name: 'ナトリウム', hands: 1, max: 1, ve: 1, color: '#b78bff', ink: '#ffffff', note: 'やわらかい金属。食塩の半分。' },
  Mg: { name: 'マグネシウム', hands: 2, max: 2, ve: 2, color: '#7fd6a0', ink: '#0d2c1a', note: '軽い金属。燃えるとまぶしく光る。にがりにも入っている。' },
  Al: { name: 'アルミニウム', hands: 3, max: 3, ve: 3, color: '#c9ced8', ink: '#1d2230', note: '軽くてさびにくい金属。1円玉やアルミ缶。' },
  Si: { name: 'ケイ素', hands: 4, max: 4, ve: 4, color: '#d8b98a', ink: '#33230a', note: '砂や岩の主役。半導体の材料。' },
  S: { name: '硫黄', hands: 2, max: 6, ve: 6, color: '#ffd93b', ink: '#3a2e00', note: '火山でとれる黄色い元素。手を6本まで広げられる。' },
  Cl: { name: '塩素', hands: 1, max: 7, ve: 7, color: '#49d17d', ink: '#06281a', note: '食塩の半分。水道水やプールの消毒に使う。' },
  Ca: { name: 'カルシウム', hands: 2, max: 2, ve: 2, color: '#e8e2d0', ink: '#2e2a1c', note: '骨や歯、貝がら、チョークの材料。' },
  Fe: { name: '鉄', hands: 3, max: 3, ve: 3, color: '#d98b4f', ink: '#2b1403', note: 'いちばん使われている金属。血が赤いのも鉄のおかげ。' },
  Li: { name: 'リチウム', hands: 1, max: 1, color: '#e58fd0', ink: '#2e0a25', note: 'いちばん軽い金属。電池の主役。炎の色は赤。' },
  K: { name: 'カリウム', hands: 1, max: 1, color: '#a06bff', ink: '#ffffff', note: '水と激しく反応する金属。肥料の三要素の1つ。炎の色は赤紫。' },
  P: { name: 'リン', hands: 3, max: 5, ve: 5, color: '#ff9a3d', ink: '#2e1500', note: '骨やDNAに欠かせない。マッチの側面にも。手を5本まで広げられる。' },
  Br: { name: '臭素', hands: 1, max: 1, ve: 7, color: '#b0522d', ink: '#ffffff', note: '赤褐色の液体。ふつうの温度で液体の非金属は、これだけ。' },
  I: { name: 'ヨウ素', hands: 1, max: 1, ve: 7, color: '#7b3fa8', ink: '#ffffff', note: '黒紫色の固体。うがい薬や、デンプンを青紫に変える反応で知られる。' },
  Cu: { name: '銅', hands: 2, max: 2, color: '#d97a4a', ink: '#2b1003', note: '赤い金属。電気をよく通す。10円玉や電線。炎の色は青緑。' },
  Zn: { name: '亜鉛', hands: 2, max: 2, color: '#9fb4c8', ink: '#10202e', note: '電池のマイナス極や、鉄のさび止め（トタン）に使う。' },
  Ag: { name: '銀', hands: 1, max: 1, color: '#e6e9f0', ink: '#1d2230', note: '電気と熱をいちばんよく通す金属。写真や鏡に使う。' },
  Pb: { name: '鉛', hands: 2, max: 4, color: '#77808f', ink: '#ffffff', note: '重くてやわらかい金属。車のバッテリー（鉛蓄電池）に使う。' },
  Ba: { name: 'バリウム', hands: 2, max: 2, color: '#b9e07a', ink: '#1c2e06', note: '胃の検査で飲む白い液の材料。炎の色は黄緑。' },
  Sr: { name: 'ストロンチウム', hands: 2, max: 2, color: '#ff7a7a', ink: '#2e0606', note: '花火の赤。炎の色は紅（深い赤）。' },
  Mn: { name: 'マンガン', hands: 2, max: 7, color: '#b58ad6', ink: '#1f0a30', note: '乾電池に使う。過マンガン酸カリウムは赤紫色の強い酸化剤。' },
  Cr: { name: 'クロム', hands: 3, max: 6, color: '#8fd0c0', ink: '#06281f', note: 'さびにくいメッキやステンレスの材料。化合物は色あざやか。' },
  '@': { name: '化合物の札', hands: 0, max: 0, color: '#7fe3ff', ink: '#06222c', special: true, note: '1枚で1つの化合物。' },
  n: { name: '中性子', hands: 0, max: 0, color: '#8d96ab', ink: '#ffffff', special: true, note: '原子のまん中（原子核）にある粒。水素にくっつけると重い水素になる。' },
};

// 金属（非金属との結合は「イオン結合」として点線で見せる）
export const METALS = new Set(['Na', 'Mg', 'Al', 'Ca', 'Fe', 'Li', 'K', 'Cu', 'Zn', 'Ag', 'Pb', 'Ba', 'Sr', 'Mn', 'Cr']);

// 水素の重さちがいの名前（中性子の数ごと）
export const HYDROGEN_ISOTOPES = ['水素', '重水素', '三重水素'];
