import { ensureCommentaryBoardStyles, mountCommentaryBoard } from './commentary-board.js';
import { shogiBoardRecord } from './commentary-records.js';
import { createPassNotice } from './vendor/kifuwarabe-studio-0.4.0/shared/pass-notice.js';

function mountBoard(source, record, observe, update) {
  ensureCommentaryBoardStyles();
  const root = document.createElement('div');
  root.className = 'article-board-adapter';
  const state = {};
  let view = mountCommentaryBoard(root, record, {});
  view = update(view, state) ?? view;
  // Existing replays still own their state, range, clipboard and comparison controls.
  source.after(root);
  source.dataset.commentarySource = '';
  const observer = new MutationObserver(() => {
    if (!root.isConnected) {
      observer.disconnect();
      return;
    }
    view = update(view, state) ?? view;
  });
  observer.observe(observe, { subtree: true, childList: true, attributes: true, characterData: true });
}

function currentGuide(cells, columns) {
  const guided = cells.findIndex(cell => cell.matches('.board-guide-destination'));
  const point = guided >= 0 ? guided : cells.findIndex(cell => cell.querySelector('.go-last'));
  const file = cells.findIndex(cell => cell.matches('.board-guide-file'));
  const rank = cells.findIndex(cell => cell.matches('.board-guide-rank'));
  return {
    point,
    file: file >= 0 ? file % columns : point >= 0 ? point % columns : -1,
    rank: rank >= 0 ? Math.floor(rank / columns) : point >= 0 ? Math.floor(point / columns) : -1,
  };
}

export function useSharedGoBoards(article) {
  for (const source of article.querySelectorAll('.go-board')) {
    const points = [...source.querySelectorAll(':scope > .go-point')];
    const axes = [...source.querySelectorAll(':scope > .go-coordinate')].map(label => label.textContent.trim());
    const columns = Number(source.style.getPropertyValue('--columns'));
    const rows = points.length / columns;
    if (!columns || !Number.isInteger(rows) || !rows || axes.length !== rows + columns + 1) continue;
    const edges = Object.fromEntries(['left', 'right', 'top', 'bottom'].map(edge =>
      [edge, points.some(point => point.classList.contains('go-edge-' + edge))]));
    const record = {
      game: 'go', size: Number(source.dataset.boardSize) || columns, files: axes.slice(rows + 1),
      ranks: axes.slice(0, rows), edges, frames: [],
    };
    const rootSource = source.parentElement.matches('.go-scroll') ? source.parentElement : source;
    mountBoard(rootSource, record, source, (view, state) => {
      if (!state.ready) {
        view.grid.append(...[...source.querySelectorAll(':scope > .go-crop-edge')].map(mark => mark.cloneNode(true)));
        state.passNotice = createPassNotice(view.grid);
        state.ready = true;
      }
      const stones = points.map(point => point.querySelector('.go-stone'));
      const board = stones.map(stone => stone?.classList.contains('go-black') ? 'B' : stone ? 'W' : '');
      record.frames[0] = { board };
      view.show(0, currentGuide(points, columns));
      const passed = source.getAttribute('aria-label')?.match(/^\d+手目[：:]\s*([黒白])\s*(?:パス|pass)(?=\s|[（。]|$)/i);
      state.passNotice(passed?.[1] === '黒' ? 'B' : passed?.[1] === '白' ? 'W' : null);
      for (const [index, point] of points.entries()) {
        const cell = view.cells[index];
        const token = cell.querySelector('.commentary-stone');
        const dead = Boolean(stones[index]?.classList.contains('go-dead'));
        token?.classList.toggle('go-dead', dead);
        if (dead && stones[index].title) token.title = stones[index].title;
        else token?.removeAttribute('title');
        const selector = '.go-candidate, .go-unspecified, .go-pattern-symbol';
        const marks = [...point.querySelectorAll(selector)];
        const signature = marks.map(mark => mark.outerHTML).join('');
        if (state.marks?.[index] === signature) continue;
        cell.querySelectorAll(selector).forEach(mark => mark.remove());
        cell.append(...marks.map(mark => mark.cloneNode(true)));
        (state.marks ??= [])[index] = signature;
      }
    });
  }
}

const pieceCodes = new Map(Object.entries(shogiBoardRecord.pieces).map(([key, glyph]) => [glyph, key]));
pieceCodes.set('王', 'OU');

function shogiGlyph(piece) {
  return piece?.dataset.shogiGlyph || piece?.getAttribute('aria-label') || piece?.textContent.trim();
}

function handCounts(frame, side) {
  const holder = frame.querySelector('.shogi-board-hand--' + side);
  const counts = {};
  for (const item of holder?.querySelectorAll('.shogi-hand-item') ?? []) {
    const piece = item.querySelector('.shogi-hand-piece');
    const code = pieceCodes.get(shogiGlyph(piece));
    const count = item.querySelector('.shogi-hand-count');
    if (code) counts[code] = Number(count?.getAttribute('aria-label')?.match(/\d+/)?.[0] || 1);
  }
  return counts;
}

export function useSharedShogiBoards(boards, names) {
  for (const source of boards) {
    const frame = source.closest('.shogi-board-frame');
    const cells = [...source.querySelectorAll(':scope > :is(div, span[role="cell"])')];
    // Keep explicit shogi cut layouts on their original grid.
    if (!frame || cells.length !== 81 || source.hasAttribute('data-shogi-cropped')) continue;
    const record = { ...shogiBoardRecord, names, frames: [] };
    mountBoard(frame, record, frame, (view, state) => {
      const icons = frame.querySelector('.shogi-rank-labels > span')?.textContent.normalize('NFKC') === 'A';
      if (state.icons !== icons) {
        state.icons = icons;
        view = mountCommentaryBoard(view.frame.parentElement, record, { icons });
      }
      const board = cells.map(cell => {
        const piece = cell.querySelector('.shogi-board-piece');
        const code = pieceCodes.get(shogiGlyph(piece));
        return code ? (piece.classList.contains('white') ? '-' : '+') + code : '';
      });
      record.frames[0] = { board, hands: { '+': handCounts(frame, 'black'), '-': handCounts(frame, 'white') } };
      view.show(0, currentGuide(cells, 9));
      return view;
    });
  }
}
