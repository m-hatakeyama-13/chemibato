// 敵の行動を書くための短い書き方
// atk こうげき／burn じわじわ続く攻撃／heal 回復／charge 力をためる／guard 身を守る
export const atk = (n) => ({ t: 'atk', n });
export const burn = (n, dot, turns, label) => ({ t: 'burn', n, dot, turns, label });
export const heal = (n) => ({ t: 'heal', n });
export const charge = { t: 'charge' };
export const guard = { t: 'guard' };
