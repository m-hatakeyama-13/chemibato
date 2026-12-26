// 保存する中身（S-07・S-08・S-11）：面の星、図鑑、設定。どこに残すかは画面側が決める
import { CONFIG } from '../config.js';
import { STAGES, WORLDS } from '../data/stages.js';
import { COMPOUND_BY_ID } from '../data/compounds.js';
import { REACTION_BY_ID } from '../data/reactions.js';

export const SAVE_VERSION = 1;

export function newSave() {
  return { v: SAVE_VERSION, stages: {}, zukan: {}, rx: {}, quiz: {}, miss: {}, settings: { sound: true, easy: true } };
}

// 保存された文字からデータを読む。こわれていたら最初の状態で始める。形が古くても読める所は読む
export function readSave(text) {
  const save = newSave();
  let raw;
  try { raw = JSON.parse(text); } catch { return save; }
  if (!raw || typeof raw !== 'object') return save;
  for (const [id, rec] of Object.entries(raw.stages ?? {})) {
    if (rec && Number.isFinite(rec.stars)) save.stages[id] = { stars: Math.max(0, Math.min(3, rec.stars)), turns: Number.isFinite(rec.turns) ? rec.turns : null };
  }
  for (const [id, count] of Object.entries(raw.zukan ?? {})) {
    if (COMPOUND_BY_ID.has(id) && Number.isFinite(count) && count > 0) save.zukan[id] = count;
  }
  for (const [id, count] of Object.entries(raw.rx ?? {})) if (REACTION_BY_ID.has(id) && Number.isFinite(count) && count > 0) save.rx[id] = count;
  for (const [id, n] of Object.entries(raw.quiz ?? {})) if (Number.isFinite(n) && n >= 0) save.quiz[id] = n;
  for (const [id, on] of Object.entries(raw.miss ?? {})) if (on === true && /^\d+-\d+:\d+$/.test(id)) save.miss[id] = true;
  if (typeof raw.settings?.sound === 'boolean') save.settings.sound = raw.settings.sound;
  if (typeof raw.settings?.easy === 'boolean') save.settings.easy = raw.settings.easy; // 初心者フィルター（はじめは入っている）
  return save;
}
export const writeSave = (save) => JSON.stringify(save);

// 星の数（クリア／体力を半分以上残す／目安のターン数以内）
export function calcStars(stage, { hp, maxHp, turns }) {
  return 1 + (hp >= maxHp * CONFIG.starHpRate ? 1 : 0) + (turns <= stage.par ? 1 : 0);
}

// 勝ちを記録する。星は多いほうを残す
export function recordWin(save, stage, result) {
  const stars = calcStars(stage, result);
  const old = save.stages[stage.id];
  save.stages[stage.id] = {
    stars: Math.max(stars, old?.stars ?? 0),
    turns: old?.turns ? Math.min(old.turns, result.turns) : result.turns,
  };
  return { stars, firstClear: !old };
}

// その面を選べるか（最初の面か、1つ前の面をクリアしていれば選べる。受験編は、どの世界も最初の面から始められる）
// 面をあとから足しても、前に進んでいた人が閉め出されないように、もっと先の面をクリアしていれば、手前の面は全部選べる（D-029）
export function isUnlocked(save, stageId) {
  const i = STAGES.findIndex((s) => s.id === stageId);
  if (i < 0) return false;
  if (i > 0 && STAGES[i].world >= 6 && STAGES[i - 1].world !== STAGES[i].world) return true;
  if (i === 0) return true;
  // 世界1〜5 は1本の道。受験編は、世界ごとに別の道
  const same = (s) => (STAGES[i].world < 6 ? s.world < 6 : s.world === STAGES[i].world);
  for (let k = STAGES.length - 1; k >= i - 1; k--) if (same(STAGES[k]) && save.stages[STAGES[k].id]) return true;
  return false;
}

// 実験室で使える元素（世界1〜5 は、開いている面で配られる元素。面を進めるごとに少しずつ増える）
export function unlockedElements(save) {
  const base = STAGES.filter((s) => s.world < 6 && isUnlocked(save, s.id)).flatMap((s) => Object.keys(s.bag).filter((k) => !k.startsWith('@') && !k.startsWith('&')));
  // 受験編の元素は、その世界の面を1つクリアすると使える
  const exam = WORLDS.filter((w) => w.exam && STAGES.some((s) => s.world === w.id && save.stages[s.id])).flatMap((w) => w.adds);
  return [...new Set([...base, ...exam])];
}

// 図鑑に入れる。初めてなら true
export function addZukan(save, id) {
  const isNew = !save.zukan[id];
  save.zukan[id] = (save.zukan[id] ?? 0) + 1;
  return isNew;
}
// 反応図鑑に入れる。初めてなら true
export function addRx(save, id) {
  const isNew = !save.rx[id];
  save.rx[id] = (save.rx[id] ?? 0) + 1;
  return isNew;
}
// 確認クイズの結果を残す。正解の数は多いほうを残し、まちがえた問題は復習用に覚えておく（正解したら消す）
export function recordQuiz(save, stageId, results) {
  const right = results.filter(Boolean).length;
  save.quiz[stageId] = Math.max(save.quiz[stageId] ?? 0, right);
  results.forEach((ok, i) => { if (ok) delete save.miss[`${stageId}:${i}`]; else save.miss[`${stageId}:${i}`] = true; });
  return right;
}
// 復習（S-22）：まちがえたままの問題の一覧。questions＝面のID → 問題の一覧
export function missedQuestions(save, questions) {
  return Object.keys(save.miss).map((key) => {
    const [stageId, i] = key.split(':');
    const q = questions[stageId]?.[Number(i)];
    return q ? { key, stageId, q } : null;
  }).filter(Boolean);
}
// 復習の結果を残す。正解した問題は、復習の一覧から消える
export function recordReview(save, items, results) {
  items.forEach((item, i) => { if (results[i]) delete save.miss[item.key]; });
  return results.filter(Boolean).length;
}
export const rxCount = (save) => Object.keys(save.rx).length;
export const zukanCount = (save) => Object.keys(save.zukan).length;
export const totalStars = (save) => Object.values(save.stages).reduce((sum, r) => sum + r.stars, 0);
