// 働きと弱点・逆効果（S-05）：敵への効き方と、その理由を決める
// 姿が変わる敵（S-25）：今の姿の弱点・理由・名前を、面の決まりに重ねたもの
export const face = (state) => {
  const form = state.stage.forms?.[state.enemy.form];
  return form ? { ...state.stage, ...form } : state.stage;
};
export function effectiveness(stage, tags, id = null) {
  // その化合物を名指しした決まり（'#id'）があれば、それがいちばん優先
  const named = `#${id}`;
  if (id && named in stage.mult) return { m: stage.mult[named], key: named, why: stage.why?.[named] ?? null };
  let pick = null;
  for (const tag of tags) {
    // 敵の表にのっている働きだけで比べる（のっていない働きが「いまひとつ」を打ち消さないように）
    const key = tag in stage.mult ? tag : '*' in stage.mult ? '*' : null;
    if (key === null) continue;
    const cand = { m: stage.mult[key], key };
    const m = cand.m;
    if (pick === null) pick = cand;
    else if (m < 0 || pick.m < 0) { if (m < pick.m) pick = cand; } // 逆効果が1つでもあれば、それが勝つ
    else if (m > pick.m) pick = cand;
  }
  pick ??= { m: 1, key: null };
  return { m: pick.m, key: pick.key, why: pick.key ? stage.why?.[pick.key] ?? null : null };
}
