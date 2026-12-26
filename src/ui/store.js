// 進み具合を、この機械のブラウザの中に残す
import { CONFIG } from '../config.js';
import { readSave, writeSave } from '../core/save.js';

export function loadFromDevice() {
  try { return readSave(localStorage.getItem(CONFIG.saveKey) ?? ''); } catch { return readSave(''); }
}
export function saveToDevice(save) {
  try { localStorage.setItem(CONFIG.saveKey, writeSave(save)); } catch { /* 残せない設定の機械でも遊べるようにする */ }
}
export function clearDevice() {
  try { localStorage.removeItem(CONFIG.saveKey); } catch { /* 同上 */ }
}
