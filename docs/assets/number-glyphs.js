// Pixel viewports in the artwork. Digits share a baseline within each row.
const numberViews = {
  '#': '50 98 288 316', '0': '375 98 240 316', '1': '673 98 196 316',
  '2': '923 98 230 316', '3': '1196 98 227 316', '4': '1466 98 260 316',
  '5': '152 511 235 330', '6': '458 511 250 330', '7': '771 511 237 330',
  '8': '1073 511 249 330', '9': '1389 511 237 330',
};

export function numberGlyph(glyph) {
  if (glyph === '×') {
    return '<svg aria-hidden="true" viewBox="0 0 10 12" width="10" height="12"><path d="M2 3l6 6m0-6L2 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  const viewBox = numberViews[glyph];
  if (!viewBox) return '';
  const [, , width, height] = viewBox.split(' ');
  return `<svg aria-hidden="true" viewBox="${viewBox}" width="${width}" height="${height}"><image href="/assets/article-mastheads/number-glyphs.png" width="1774" height="887"/></svg>`;
}

export function appendShogiHandCount(slot, count) {
  if (count <= 1) return;
  const number = document.createElement('span');
  number.className = 'shogi-hand-count';
  number.setAttribute('role', 'img');
  number.setAttribute('aria-label', `${count}枚`);
  number.innerHTML = [...`×${count}`].map(numberGlyph).join('');
  slot.append(number);
}
