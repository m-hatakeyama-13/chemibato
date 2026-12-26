// 部品の札（S-20）：よく出てくる原子のかたまり（官能基など）を、1枚でまとめて置ける
// s＝つながり方。最初の原子が「つなぎ目」（手が残っている原子）。ほかの原子とは、自分でつなぐ
export const PARTS = {
  ch3: { name: 'メチル基', label: 'CH₃–', s: '[C](H)(H)H' },
  c2h5: { name: 'エチル基', label: 'C₂H₅–', s: '[C](H)(H)C' },
  oh: { name: 'ヒドロキシ基', label: '–OH', s: '[O]H' },
  cho: { name: 'ホルミル基（アルデヒド基）', label: '–CHO', s: '[C](=O)H' },
  co: { name: 'カルボニル基', label: '>C=O', s: '[C]=O' },
  cooh: { name: 'カルボキシ基', label: '–COOH', s: '[C](=O)O' },
  nh2: { name: 'アミノ基', label: '–NH₂', s: '[N](H)H' },
  no2: { name: 'ニトロ基', label: '–NO₂', s: '[N](=O)=O' },
  so3h: { name: 'スルホ基', label: '–SO₃H', s: '[S](=O)(=O)O' },
  ph: { name: 'フェニル基（ベンゼン環）', label: 'C₆H₅–', s: '[C]1=CC=CC=C1' },
  ring: { name: 'ベンゼン環（つなぎ目2つ）', label: '–C₆H₄–', s: '[C]1=CC=[C]C=C1' },
};
