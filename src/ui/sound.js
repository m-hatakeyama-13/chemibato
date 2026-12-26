// 効果音（その場で合成する。音のファイルは使わない）
let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }

// 1つの音。やわらかく立ち上がって（attack 秒）、しずかに消える。高い音・とがった音は使わない（D-027）
function tone(freq, start, length, volume = 0.12, slideTo = null, attack = 0.012, type = 'sine') {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.03);
}

// 低くて丸い音だけで作る：コツ・カコン・ゴツ・ドン・フワン
const SOUNDS = {
  tap: () => tone(190, 0, 0.07, 0.14, 140),                                              // コツ
  bond: () => { tone(230, 0, 0.09, 0.16, 165); tone(330, 0.055, 0.09, 0.07, 280); },     // カコン
  back: () => tone(150, 0, 0.11, 0.15, 92),                                              // ゴツ
  rxHit: () => { tone(110, 0, 0.42, 0.26, 40); tone(220, 0, 0.16, 0.1, 90, 0.01, 'triangle'); },  // ドーン
  rx_heat: () => { tone(80, 0, 1.3, 0.13, 150, 0.4); tone(120, 0.2, 1.0, 0.06, 190, 0.3); },
  rx_cool: () => [392, 330, 294, 262].forEach((f, i) => tone(f, i * 0.2, 0.6, 0.05, null, 0.08)),
  rx_mix: () => [0, 1, 2, 3].forEach((i) => tone(130 + i * 14, i * 0.28, 0.34, 0.1, 190 + i * 14, 0.1)),
  rx_fire: () => { tone(60, 0, 0.9, 0.18, 170, 0.15); [0, 1, 2, 3, 4].forEach((i) => tone(240 - i * 18, 0.1 + i * 0.13, 0.06, 0.06, 130)); },
  rx_cat: () => [262, 294, 330, 294, 330].forEach((f, i) => tone(f, i * 0.17, 0.4, 0.05, null, 0.06)),
  rx_light: () => { tone(196, 0, 1.4, 0.07, 330, 0.5); tone(294, 0.2, 1.1, 0.04, 392, 0.4); },
  rx_elec: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone(98 + (i % 2) * 34, i * 0.17, 0.12, 0.08, 74, 0.01, 'triangle')),
  rxBreak: () => tone(210, 0, 0.2, 0.13, 115, 0.03),                                     // グニュ
  rxJoin: () => { tone(170, 0, 0.3, 0.13, 255, 0.07); tone(255, 0.1, 0.24, 0.05, 250, 0.08); }, // フワン
  fire: () => tone(150, 0, 0.24, 0.13, 330, 0.05),                                       // フワッ
  hit: () => tone(125, 0, 0.2, 0.22, 55),                                                // ドン
  great: () => { tone(125, 0, 0.22, 0.22, 52); tone(262, 0.05, 0.4, 0.07, null, 0.05); tone(392, 0.09, 0.4, 0.05, null, 0.06); },
  bad: () => tone(200, 0, 0.34, 0.12, 125, 0.03),
  heal: () => { tone(262, 0, 0.4, 0.09, null, 0.1); tone(330, 0.1, 0.42, 0.08, null, 0.1); },
  hurt: () => { tone(92, 0, 0.26, 0.22, 45); tone(140, 0, 0.12, 0.08, 80, 0.01, 'triangle'); },
  discover: () => [262, 330, 392].forEach((f, i) => tone(f, i * 0.13, 0.42, 0.09, null, 0.05)),
  win: () => [262, 330, 392, 523].forEach((f, i) => tone(f, i * 0.17, 0.5, 0.1, null, 0.05)),
  lose: () => [220, 196, 165, 131].forEach((f, i) => tone(f, i * 0.2, 0.42, 0.1, null, 0.04)),
  fusion: () => { tone(48, 0, 1.0, 0.22, 210, 0.2); tone(330, 0.55, 0.6, 0.07, 110, 0.15); },
};

export function play(name) {
  if (!enabled) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    SOUNDS[name]?.();
  } catch { /* 音が出せない機械では、だまって続ける */ }
}

// 反応の動きの合図（rxshow）→ 音
export const playRx = (kind) => play({ hit: 'rxHit', break: 'rxBreak', join: 'rxJoin', made: 'discover' }[kind] ?? `rx_${kind}`);
