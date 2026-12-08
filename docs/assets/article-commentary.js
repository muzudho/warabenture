import { ensureCommentaryBoardStyles, mountCommentaryBoard } from './commentary-board.js';
import { readCommentary, renderCommentary, replayKey } from './commentary-markdown.js';
import { boardDiagram, mountReplayControls, replayMoveLabel, replayPieceIcons, replayStart, showReplayFrame, viewerKeyframes } from './commentary-player.js';
import { parseCsa, parseRenjuSgf, parseSgf } from './commentary-records.js';
import { loadSharedCommentary } from './commentary-shared-files.js';
import { linkedPositionNotes, positionNotes } from './position-notes.js';
import { replayBoardCopy, replayBoardHelp } from './replay-board-tools.js';
import { connectReplayReader } from './replay-reader.js';
import { prepareArticleNotation } from './shogi-notation.js';
import { createShogiPieceSwitch, readShogiPieceMode } from './shogi-piece-switch.js';

function mount(section, { record, notes }, pageUrl) {
  const type = section.dataset.articleReplay;
  const shogi = type === 'shogi';
  const game = (shogi ? parseCsa : type === 'renju' ? parseRenjuSgf : parseSgf)(record);
  const model = readCommentary(notes);
  const oldFigure = section.querySelector('figure[id]');
  if (!oldFigure || !game.frames.length || !model.pieces.some(piece => piece.at.length)) {
    throw Error('盤図または解説データがありません。');
  }
  const max = game.frames.length - 1;
  if (model.pieces.some(piece => piece.at.some(step => step > max) || piece.jump > max)) {
    throw Error('棋譜の範囲外の解説があります。');
  }

  const figure = document.createElement('figure');
  figure.id = oldFigure.id;
  figure.className = 'article-commentary-board';
  const boardRoot = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.className = 'replay-board-toolbar';
  const status = document.createElement('output');
  status.className = 'article-commentary-move';
  const legend = oldFigure.querySelector('.go-legend');
  const help = replayBoardHelp({ replay: max > 0, note: shogi
    ? '駒の向きが前方です。アイコンの●は１マス、棒は走れる方向、桂の斜め棒は前２段・横１筋への跳躍を表します。コピーした盤図では▲が先手、△が後手です。'
    : 'コピーした盤図では x・o が黒石・白石、X・O が直前の着手、. が空点です。' });
  if (legend) help.append(legend.cloneNode(true));
  const caption = oldFigure.querySelector('figcaption');
  const share = document.createElement('a');
  share.textContent = 'この局面をだれでも棋譜わらべで開く';
  const shareLine = document.createElement('p');
  shareLine.append(share);
  help.append(shareLine);
  const shareUrl = new URL(`/play-ground/${type}-commentary/v1/`, pageUrl);
  for (const key of ['kifu', 'commentary']) {
    const source = new URL(section.dataset[key], pageUrl);
    shareUrl.searchParams.set(key, source.origin === pageUrl.origin ? source.pathname + source.search : source.href);
  }
  const introduction = section.dataset.commentaryIntro !== 'external';
  const firstHeading = model.pieces.findIndex(piece => piece.kind === 'heading');
  const prose = document.createElement('template');
  prose.innerHTML = renderCommentary({ title: '', pieces: introduction && firstHeading >= 0 ? model.pieces.slice(firstHeading) : model.pieces });
  for (const link of prose.content.querySelectorAll('a[data-replay-ply]')) {
    // Links in template documents have about:blank as their base URL.
    link.setAttribute('href', `#${figure.id}`);
  }
  figure.append(boardRoot, toolbar, status, help);
  if (caption) figure.append(caption.cloneNode(true));

  const marks = viewerKeyframes(model, max);
  let current = replayStart(pageUrl, max, marks[0] ?? 0);
  let icons = shogi && replayPieceIcons(pageUrl, readShogiPieceMode());
  let board = mountCommentaryBoard(boardRoot, game, { icons });
  const labelFor = step => replayMoveLabel(game.frames[step], icons);
  const copy = replayBoardCopy(() => boardDiagram(game, current));
  section.replaceChildren(figure, prose.content);
  section.dataset.activeCommentary = '';
  const positions = linkedPositionNotes(section, replayKey);
  const highlight = positionNotes(positions);
  const follow = connectReplayReader(figure, positions);
  const notation = shogi ? prepareArticleNotation(section) : [];

  function paint(link) {
    showReplayFrame(board, positions, current, link);
    status.textContent = labelFor(current);
    highlight(current);
    follow(current);
    shareUrl.searchParams.set('teme', current);
    if (shogi) shareUrl.searchParams.set('piece', icons ? 'chess' : 'shogi');
    share.href = shareUrl.href;
  }

  function setupNavigation() {
    mountReplayControls(toolbar, { current, max, marks, labelFor, copy, onMove(step) {
      current = step;
      copy.status.textContent = '';
      paint();
    }});
  }

  function displayNotation() {
    for (const { node, kanji, icons: alternate } of notation) node.textContent = icons ? alternate : kanji;
  }

  if (shogi) {
    figure.prepend(createShogiPieceSwitch(icons ? 'icons' : 'kanji', mode => {
      icons = mode === 'icons';
      board = mountCommentaryBoard(boardRoot, game, { icons });
      displayNotation();
      setupNavigation();
      paint();
    }));
    displayNotation();
  }
  setupNavigation();
  figure.addEventListener('replay-link', event => paint(event.detail.link));
  paint();
}

export async function mountArticleCommentaries(root) {
  const sections = [...root.querySelectorAll('[data-article-replay][data-kifu][data-commentary]')];
  if (!sections.length) return;
  ensureCommentaryBoardStyles();
  const pageUrl = new URL(location.href);
  await Promise.all(sections.map(async section => {
    const sources = new URL(pageUrl);
    sources.searchParams.set('kifu', section.dataset.kifu);
    sources.searchParams.set('commentary', section.dataset.commentary);
    try { mount(section, await loadSharedCommentary(sources), pageUrl); }
    catch (error) { console.warn('既存の盤図と解説を表示します。', error.message); }
  }));
}
