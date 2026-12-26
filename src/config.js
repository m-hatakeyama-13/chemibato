// 調整する数字（ここを変えれば、ゲームの手ごたえが変わる）
export const CONFIG = {
  playerHp: 100,          // 自分の体力
  traySize: 9,            // 手札の枚数（毎ターン、この数になるまで配られる）
  benchLimit: 26,         // 作業台に置ける原子の上限
  powerScale: 2.4,        // 化合物の基本の強さ＝ powerScale × 原子の数^powerCurve
  powerCurve: 1.3,        // 大きい化合物ほど得になる度合い
  oxygenBoost: 1.5,       // 酸素を発動したあと、次に投げる「燃える」化合物の倍率
  guardRate: 0.5,         // 敵が身を守っているときのダメージの倍率
  stunRate: 0.5,          // ひるんだ敵の攻撃の倍率
  fusionDamage: 320,      // 核融合のダメージ
  tileOver: 14,           // 原子がこの数より多い化合物は、作業台では1枚の札として出す
  powerCap: 24,           // 強さの計算に使う原子の数の上限（札の化合物が強くなりすぎないように）
  plainRate: 0.3,         // 弱点（2倍以上）でないものを当てたときのダメージの倍率（正解と、適当に作ったものの差をはっきりさせる。D-030）
  collectBonus: 1.5,      // 気体の集め方を正しく答えたときの倍率
  collectMiss: 0.4,       // まちがえたときの倍率（気体が逃げる）
  starHpRate: 0.5,        // 星2つ目：体力をこの割合以上残す
  saveKey: 'chemi-battle-save', // 保存の名前
};
