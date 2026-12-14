import { ensureCommentaryBoardStyles, mountCommentaryBoard } from './vendor/kifuwarabe-studio-0.2.1/shared/commentary-board.js';
import { readCommentary, renderCommentary, replayKey } from './vendor/kifuwarabe-studio-0.2.1/shared/commentary-markdown.js';
import { boardDiagram, mountReplayControls, replayMoveLabel, replayStart, showReplayFrame, viewerKeyframes } from './vendor/kifuwarabe-studio-0.2.1/shared/commentary-player.js';
import { loadSharedCommentary } from './vendor/kifuwarabe-studio-0.2.1/shared/commentary-shared-files.js';
import { linkedPositionNotes, positionNotes } from './vendor/kifuwarabe-studio-0.2.1/shared/position-notes.js';
import { replayBoardCopy, replayBoardHelp } from './vendor/kifuwarabe-studio-0.2.1/shared/replay-board-tools.js';
import { connectReplayReader } from './replay-reader.js';
import { studioGameOptions } from './studio-game-options.js';

function findReplayFigure(section, sourceUrl) {
  const figure = section.querySelector('figure');
  if (!figure || figure.id) return figure;
  const file = sourceUrl.pathname.split('/').pop().replace(/\.[^.]+$/, '');
  const name = file.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const base = name ? `replay-board-${name}` : 'replay-board';
  let id = base;
  for (let suffix = 2; section.ownerDocument.getElementById(id); suffix++) id = `${base}-${suffix}`;
  figure.id = id;
  return figure;
}

async function mount(section, oldFigure, { record, notes }, pageUrl) {
  const type = section.dataset.articleReplay;
  const { parseRecord, pieceStyle } = await studioGameOptions(type);
  const shogi = type === 'shogi';
  const game = parseRecord(record);
  const model = readCommentary(notes);
  const deadStones = type === 'go' && section.dataset.deadStones ? JSON.parse(section.dataset.deadStones) : null;
  const interruptedStones = type === 'go' && section.dataset.interruptedStones ? JSON.parse(section.dataset.interruptedStones) : null;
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
    : type === 'chess' ? 'コピーした盤図には、駒の配置と手番を表すFENも含まれます。'
    : 'コピーした盤図では x・o が黒石・白石、X・O が直前の着手、. が空点です。' });
  if (legend) help.append(legend.cloneNode(true));
  if (interruptedStones) {
    const note = document.createElement('p');
    note.textContent = '灰色の？印は、時間切れで死活判定を中断した石です。';
    help.append(note);
  }
  const caption = oldFigure.querySelector('figcaption');
  const share = document.createElement('a');
  share.textContent = 'この局面をだれでも棋譜わらべで開く';
  const shareLine = document.createElement('p');
  shareLine.append(share);
  help.append(shareLine);
  const shareUrl = new URL(`/play-ground/kifuwarabe-studio/${type}/latest/`, pageUrl);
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
  let icons = pieceStyle?.initialIcons(pageUrl) ?? false;
  let board = mountCommentaryBoard(boardRoot, game, { icons, pieceStyle });
  const labelFor = step => replayMoveLabel(game.frames[step], icons ? pieceStyle.notation(game.frames[step].label) : undefined);
  const copy = replayBoardCopy(() => pieceStyle ? pieceStyle.copyDiagram(game, current) : boardDiagram(game, current));
  section.replaceChildren(figure, prose.content);
  section.dataset.activeCommentary = '';
  const positions = linkedPositionNotes(section, replayKey);
  const highlight = positionNotes(positions);
  const follow = connectReplayReader(figure, positions);
  const notation = pieceStyle?.prepareNotation(section) ?? [];

  function paint(link, motion) {
    showReplayFrame(board, positions, current, link, motion);
    if (deadStones || interruptedStones) {
      const marked = new Set(deadStones?.[current]);
      const interrupted = new Set(interruptedStones?.[current]);
      for (const [point, cell] of board.cells.entries()) {
        const stone = cell.querySelector('.commentary-stone');
        if (!stone) continue;
        const dead = marked.has(point);
        const timedOut = !dead && interrupted.has(point);
        const label = cell.getAttribute('aria-label').replace(/(?:（死に石）|（判定を中断した石）)$/u, '');
        stone.classList.toggle('go-dead', dead);
        stone.classList.toggle('go-review-interrupted', timedOut);
        cell.setAttribute('aria-label', label + (dead ? '（死に石）' : timedOut ? '（判定を中断した石）' : ''));
      }
    }
    status.textContent = labelFor(current);
    highlight(current);
    follow(current);
    shareUrl.searchParams.set('teme', current);
    if (shogi) shareUrl.searchParams.set('piece', icons ? 'chess' : 'shogi');
    share.href = shareUrl.href;
  }

  function setupNavigation() {
    mountReplayControls(toolbar, { current, max, marks, labelFor, copy, onMove(step, motion) {
      current = step;
      copy.status.textContent = '';
      paint(undefined, motion);
    }});
  }

  function displayNotation() {
    for (const { node, kanji, icons: alternate } of notation) node.textContent = icons ? alternate : kanji;
  }

  if (pieceStyle) {
    figure.prepend(pieceStyle.createSwitch(icons ? 'icons' : 'kanji', mode => {
      icons = mode === 'icons';
      board = mountCommentaryBoard(boardRoot, game, { icons, pieceStyle });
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
    try {
      const figure = findReplayFigure(section, new URL(section.dataset.kifu, pageUrl));
      await mount(section, figure, await loadSharedCommentary(sources), pageUrl);
    }
    catch (error) { console.warn('既存の盤図と解説を表示します。', error.message); }
  }));
}
