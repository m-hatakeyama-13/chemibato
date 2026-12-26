// 画面の切りかえと、保存の受け渡し
import { loadFromDevice, saveToDevice } from './store.js';
import { setSound } from './sound.js';
import { bindMemo } from './memo.js';
import { homeScreen } from './screens/home.js';
import { battleScreen } from './screens/battle.js';
import { zukanScreen } from './screens/zukan.js';
import { labScreen } from './screens/lab.js';
import { studyScreen, listScreen } from './screens/study.js';
import { menuScreen } from './screens/menu.js';

const screens = { home: homeScreen, battle: battleScreen, zukan: zukanScreen, lab: labScreen, study: studyScreen, list: listScreen, menu: menuScreen };
const root = document.getElementById('app');

const app = {
  save: loadFromDevice(),
  ui: {}, // 画面の開き具合（どの世界を開いているか など。保存はしない）
  persist() { saveToDevice(app.save); setSound(app.save.settings.sound); },
  // keep＝同じ画面の中身だけを入れかえる（上へ戻さず、出てくる動きもつけない）
  go(name, params = {}) {
    const screen = screens[name](app, params);
    if (params.keep) screen.classList.add('still');
    root.replaceChildren(screen);
    if (!params.keep) window.scrollTo(0, 0);
  },
};

setSound(app.save.settings.sound);
bindMemo(app);
app.go('home');

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* 登録できなくても遊べる */ });
}
