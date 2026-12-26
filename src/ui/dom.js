// 画面の部品を作る小さな道具
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === false || value == null) continue;
    if (key === 'class') el.className = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 画面いっぱいの重ね紙（お知らせ・確認など）。閉じると resolve する
export function overlay(content, { dismiss = false } = {}) {
  return new Promise((resolve) => {
    const close = (value) => { layer.remove(); resolve(value); };
    const box = h('div', { class: 'overlay-box' }, typeof content === 'function' ? content(close) : content);
    const layer = h('div', { class: 'overlay', onclick: (ev) => { if (dismiss && ev.target === layer) close(null); } }, box);
    document.body.append(layer);
  });
}
