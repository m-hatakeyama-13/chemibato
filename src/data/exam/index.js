// 受験編（世界6〜13）のデータをまとめる
import * as c6 from './w6c.js'; import * as r6 from './w6r.js';
import * as c7 from './w7c.js'; import * as r7 from './w7r.js';
import * as c8 from './w8c.js'; import * as r8 from './w8r.js';
import * as c9 from './w9c.js'; import * as r9 from './w9r.js';
import * as c10 from './w10c.js'; import * as r10 from './w10r.js';
import * as c11 from './w11c.js'; import * as r11 from './w11r.js';
import * as c12 from './w12c.js'; import * as r12 from './w12r.js';
import * as c13 from './w13c.js'; import * as r13 from './w13r.js';

const cs = [c6, c7, c8, c9, c10, c11, c12, c13];
const rs = [r6, r7, r8, r9, r10, r11, r12, r13];
export const EXAM_COMPOUNDS = cs.flatMap((m) => m.COMPOUNDS);
export const EXAM_WORLDS = rs.map((m) => m.WORLD).filter(Boolean);
// 反応には、どの世界のものかを書きそえる（同じ材料で起こせる反応が2つあるとき、今いる世界のものを先にするため）
export const EXAM_REACTIONS = rs.flatMap((m, i) => m.REACTIONS.map((r) => ({ ...r, world: 6 + i })));
export const EXAM_STAGES = rs.flatMap((m) => m.STAGES);
export const EXAM_QUIZ = Object.assign({}, ...rs.map((m) => m.QUIZ));
