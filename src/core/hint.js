// ヒント（S-24）：今の手札で作れるものの候補と、つなぎかけの形の「あと少し」を出す。画面のことは知らない
import { CONFIG } from '../config.js';
import { COMPOUNDS, COMPOUND_BY_ID } from '../data/compounds.js';
import { PARTS } from '../data/parts.js';
import { parseNotation } from './notation.js';
import { effectiveness, face } from './effects.js';
import { toGraph } from './molecule.js';
import { REACTIONS } from '../data/reactions.js';
import { inventory } from './react.js';

const countOf = (els) => els.reduce((c, el) => { c[el] = (c[el] ?? 0) + 1; return c; }, {});
const within = (need, have) => Object.entries(need).every(([el, n]) => (have[el] ?? 0) >= n);
// 自分でつないで作れる化合物（1枚の札で出すものは、つないでは作らない）
const BUILDABLE = COMPOUNDS.filter((c) => c.graph && !c.tile).map((c) => ({ compound: c, need: countOf(c.graph.els) }));

// 手札の原子（部品の札は、中の原子に開く）
function trayEls(tray) {
  const els = [];
  for (const t of tray) {
    if (t.startsWith('&')) els.push(...parseNotation(PARTS[t.slice(1)].s).els);
    else if (!t.startsWith('@') && t !== 'n') els.push(t);
  }
  return els;
}

// その化合物を今の敵に投げたときの、役に立つ度合い（0 以下は、すすめない）
function worth(state, c) {
  const { stage, player, enemy } = state;
  let care = (c.fx.shield ? c.power * c.fx.shield * 0.3 : 0) + (c.fx.heal && player.hp < player.maxHp ? c.power * c.fx.heal * 0.6 : 0);
  if (stage.chain) {
    const hit = enemy.phase < stage.chain.length && [stage.chain[enemy.phase].key].flat().includes(`#${c.id}`);
    return hit ? { m: 2, score: 1000 } : { m: 1, score: care };
  }
  const { m } = effectiveness(face(state), c.tags, c.id);
  if (m < 0) return { m, score: -1 };
  return { m, score: (stage.flat ?? c.power) * (c.fx.dmg ?? 0) * m + care };
}

// 案1：今の手札と場の原子で作れる化合物を、役に立つ順に limit 個まで
// 返すもの：{ compound, good＝敵によく効く, tile＝札をそのまま投げる, need＝要る原子の数 }
export function suggest(state, limit = 3) {
  const { bench, tray } = state;
  if (state.phase !== 'player') return [];
  const have = countOf([...bench.atoms.filter((a) => a.el !== '@').map((a) => a.el), ...trayEls(tray)]);
  const tiles = new Set([...tray.filter((t) => t.startsWith('@')).map((t) => t.slice(1)), ...bench.atoms.filter((a) => a.el === '@').map((a) => a.cid)]);
  const list = [
    ...[...tiles].filter((id) => COMPOUND_BY_ID.has(id)).map((id) => ({ compound: COMPOUND_BY_ID.get(id), tile: true, need: {} })),
    ...BUILDABLE.filter((b) => !tiles.has(b.compound.id) && within(b.need, have)).map((b) => ({ ...b, tile: false })),
  ].map((x) => ({ ...x, key: x.compound.id, ...worth(state, x.compound) })).filter((x) => x.score > 0);
  if (state.stage.world >= 6) list.push(...reactions(state, holding(state)));
  list.sort((p, q) => q.score - p.score || p.compound.size - q.compound.size);
  return list.slice(0, limit).map((x) => ({ key: x.key, compound: x.compound, good: x.m > 1, tile: x.tile, need: x.need, rx: x.rx ?? null, step: !!x.step }));
}

// 手もとにある化合物の数（場にできているものと、手札の札）
function holding(state) {
  const have = new Map();
  for (const [id, groups] of inventory(state.bench)) have.set(id, groups.length);
  for (const t of state.tray) if (t.startsWith('@')) have.set(t.slice(1), (have.get(t.slice(1)) ?? 0) + 1);
  return have;
}

// 条件のボタンで起こせる反応の候補（受験編）。できるものが今の敵に役立つ反応。
// できるものが役立たなくても、それを材料にした次の反応が役立つなら「途中の一手」として出す
function reactions(state, have, depth = 2) {
  const out = [];
  for (const rx of REACTIONS) {
    if (!rx.in || rx.none || !rx.in.every(([id, n]) => (have.get(id) ?? 0) >= n)) continue;
    let top = null;
    for (const [id] of rx.out ?? []) {
      const c = COMPOUND_BY_ID.get(id);
      const w = c && worth(state, c);
      if (w && (!top || w.score > top.score)) top = { compound: c, ...w };
    }
    if (!top) continue;
    // この面で習う反応（learn）で、まだ起こしていないものは、いちばんに出す
    const fresh = depth > 1 && state.stage.learn?.includes(rx.id) && !state.rxDone?.includes(rx.id);
    if (fresh) { out.push({ ...top, m: Math.max(top.m, 1), key: `rx:${rx.id}`, rx, tile: false, need: {}, score: 100000 + top.score }); continue; }
    if (top.score <= 0 && depth > 1) {
      const next = new Map(have);
      for (const [id, n] of rx.in) next.set(id, next.get(id) - n);
      for (const [id, n] of rx.out) next.set(id, (next.get(id) ?? 0) + n);
      const later = reactions(state, next, depth - 1).sort((p, q) => q.score - p.score)[0];
      if (later) top = { compound: top.compound, m: 1, score: later.score * 0.5, step: true };
    } else if ((have.get(top.compound.id) ?? 0) > 0) continue; // もう手もとにあるものは、作らなくてよい
    if (top.score > 0) out.push({ ...top, key: `rx:${rx.id}`, rx, tile: false, need: {}, score: top.score + (rx.world === state.stage.world ? 0.01 : 0) });
  }
  return out;
}

// お手本にえらんだ化合物のために、手札から出す札（手札の番号の一覧）
export function wanted(state, pick) {
  const { bench, tray } = state;
  if (pick.rx) { // 反応の材料：まだ場にない分だけ、手札の札を出す
    const have = inventory(bench);
    const out = [];
    for (const [id, n] of pick.rx.in) {
      let left = n - (have.get(id)?.length ?? 0);
      tray.forEach((t, i) => { if (left > 0 && t === `@${id}`) { left--; out.push(i); } });
    }
    return out;
  }
  if (pick.tile) { // 札は1枚でよい。もう場に出ていれば、出さなくてよい
    const i = tray.indexOf(`@${pick.compound.id}`);
    return i < 0 || bench.atoms.some((x) => x.cid === pick.compound.id) ? [] : [i];
  }
  const left = { ...pick.need };
  for (const a of bench.atoms) if (left[a.el]) left[a.el]--;
  const out = [];
  tray.forEach((t, i) => { if (left[t]) { left[t]--; out.push(i); } });
  return out;
}

// small の形が、big の形の一部になっているか（同じ元素どうしを重ね、棒の数は big のほうが多くてよい）
function partOf(small, big) {
  const n = small.els.length;
  const adjS = small.els.map(() => []);
  for (const [a, b, o] of small.bonds) { adjS[a].push([b, o]); adjS[b].push([a, o]); }
  const adjB = big.els.map(() => new Map());
  for (const [a, b, o] of big.bonds) { adjB[a].set(b, o); adjB[b].set(a, o); }
  const map = new Array(n).fill(-1);
  const taken = new Array(big.els.length).fill(false);
  const tryAt = (i) => {
    if (i === n) return true;
    for (let j = 0; j < big.els.length; j++) {
      if (taken[j] || small.els[i] !== big.els[j] || adjB[j].size < adjS[i].length) continue;
      if (!adjS[i].every(([k, o]) => map[k] === -1 || (adjB[j].get(map[k]) ?? 0) >= o)) continue;
      map[i] = j; taken[j] = true;
      if (tryAt(i + 1)) return true;
      map[i] = -1; taken[j] = false;
    }
    return false;
  };
  return tryAt(0);
}

// 案2：つなぎかけのかたまり（ids）が、あと何を足すと何になるか。
// 返すもの：{ compound, missing＝足す原子の数, lack＝その原子が今の手札と場にない }。図鑑のどの形にもならないなら null
// prefer＝お手本にえらんだ化合物のID（その一部になっているなら、それを先に答える）
export function nextStep(state, ids, prefer = null) {
  const { bench, tray } = state;
  const g = toGraph(bench, ids);
  const mine = countOf(g.els);
  const total = g.bonds.reduce((s, b) => s + b[2], 0);
  const inside = new Set(ids);
  const spare = countOf([...bench.atoms.filter((a) => a.el !== '@' && !inside.has(a.id)).map((a) => a.el), ...trayEls(tray)]);
  let best = null;
  for (const { compound, need } of BUILDABLE) {
    if (compound.size > CONFIG.benchLimit || !within(mine, need)) continue;
    const missing = {};
    let count = 0;
    for (const [el, n] of Object.entries(need)) if (n > (mine[el] ?? 0)) { missing[el] = n - (mine[el] ?? 0); count += missing[el]; }
    if (count === 0 && compound.graph.bonds.reduce((s, b) => s + b[2], 0) <= total) continue; // 同じ形か、棒が多すぎる
    const lack = !within(missing, spare);
    const rank = (compound.id === prefer ? -5000 : 0) + (lack ? 1000 : 0) + count * 10 - Math.min(9, worth(state, compound).m);
    if (best && best.rank <= rank) continue;
    if (partOf(g, compound.graph)) best = { compound, missing, lack, rank };
  }
  return best && { compound: best.compound, missing: best.missing, lack: best.lack };
}
