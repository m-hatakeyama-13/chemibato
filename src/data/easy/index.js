// 初心者フィルター用の「やさしい説明」をまとめる。化合物のID・反応のID → 文
import * as base from './base.js'; import * as w6 from './w6.js'; import * as w7 from './w7.js'; import * as w8 from './w8.js'; import * as w9 from './w9.js';
import * as w10 from './w10.js'; import * as w11 from './w11.js'; import * as w12 from './w12.js'; import * as w13 from './w13.js';

const all = [base, w6, w7, w8, w9, w10, w11, w12, w13];
export const EASY_COMPOUND = Object.assign({}, ...all.map((m) => m.EASY_C));
export const EASY_REACTION = Object.assign({}, ...all.map((m) => m.EASY_R));
