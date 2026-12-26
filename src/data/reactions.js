// 反応の一覧（S-15）。eq＝見せる反応式（自動で左右のつり合いを確かめる）、cond＝起こす条件
// in / out＝作業台で起こせる反応の、材料とできるもの（化合物のIDと数）。ないものは、敵に当てたときなどに見られる反応
import { EXAM_REACTIONS } from './exam/index.js';

export const REACTIONS = EXAM_REACTIONS;
export const REACTION_BY_ID = new Map(REACTIONS.map((r) => [r.id, r]));
// 単元（反応図鑑の見出し）を、出てきた順に
export const UNITS = [...new Set(REACTIONS.map((r) => r.unit))];
