import { ensureCommentaryBoardStyles, mountCommentaryBoard } from './vendor/kifuwarabe-studio-0.6.0/shared/commentary-board.js?v=20261223-reversi-practice';
import { readCommentary, renderCommentary, replayKey } from './vendor/kifuwarabe-studio-0.6.0/shared/commentary-markdown.js';
import { boardDiagram, mountReplayControls, replayMoveLabel, replayStart, showReplayFrame, viewerSegments } from './vendor/kifuwarabe-studio-0.6.0/shared/commentary-player.js';
import { loadSharedCommentary } from './vendor/kifuwarabe-studio-0.6.0/shared/commentary-shared-files.js';
import { linkedPositionNotes, positionNotes } from './vendor/kifuwarabe-studio-0.6.0/shared/position-notes.js';
import { replayBoardCopy, replayBoardHelp } from './vendor/kifuwarabe-studio-0.6.0/shared/replay-board-tools.js';
import { connectReplayReader } from './replay-reader.js?v=20261219-toolbar';
import { studioGameOptions } from './studio-game-options.js?v=0.6.0';

export function articleStudioUrl(type, pageUrl, kifu, commentary) {
  const url = new URL(`/play-ground/kifuwarabe-studio/${type}/latest/`, pageUrl);
  for (const [key, value] of [['kifu', kifu], ['commentary', commentary]]) {
    const source = new URL(value, pageUrl);
    url.searchParams.set(key, source.origin === pageUrl.origin ? source.pathname + source.search : source.href);
  }
  return url;
}

export function articleEditorLink(type, shareUrl) {
  const element = document.createElement('p');
  element.className = 'article-commentary-open';
  const link = document.createElement('a');
  link.target = '_blank';
  link.rel = 'noopener';
  link.className = 'article-commentary-editor-link';
  link.setAttribute('aria-label', 'この局面をだれでも棋譜わらべで編集する（新しいタブ）');
  const icon = document.createElement('img');
  icon.src = new URL(`./vendor/kifuwarabe-studio-0.6.0/${type}/img/title.png`, import.meta.url).href;
  icon.alt = '';
  icon.width = 28;
  icon.height = 28;
  const text = document.createElement('span');
  text.textContent = 'だれでも棋譜わらべで編集する';
  const newTab = document.createElement('span');
  newTab.textContent = '↗';
  newTab.setAttribute('aria-hidden', 'true');
  link.append(icon, text, newTab);
  element.append(link);
  function update() {
    const editUrl = new URL(shareUrl);
    editUrl.searchParams.set('mode', 'editor');
    link.href = editUrl.href;
  }
  update();
  return { element, update };
}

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
  const regions = type === 'go' && section.dataset.goRegions ? JSON.parse(section.dataset.goRegions) : null;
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
    : type === 'reversi' ? 'コピーした盤図では x・o が青石・琥珀石、X・O が直前の着手、. が空マスです。' : 'コピーした盤図では x・o が黒石・白石、X・O が直前の着手、. が空点です。' });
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
  const shareUrl = articleStudioUrl(type, pageUrl, section.dataset.kifu, section.dataset.commentary);
  const editLink = articleEditorLink(type, shareUrl);
  const introduction = section.dataset.commentaryIntro !== 'external';
  const firstHeading = model.pieces.findIndex(piece => piece.kind === 'heading');
  const prose = document.createElement('template');
  prose.innerHTML = renderCommentary({ title: '', pieces: introduction && firstHeading >= 0 ? model.pieces.slice(firstHeading) : model.pieces });
  for (const link of prose.content.querySelectorAll('a[data-replay-ply]')) {
    // Links in template documents have about:blank as their base URL.
    link.setAttribute('href', `#${figure.id}`);
  }
  figure.append(boardRoot, toolbar, status, help);
  if (caption) {
    const copyCaption = caption.cloneNode(true);
    for (const node of copyCaption.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      node.textContent = node.textContent.replace('◆←／→◆', '▰←／→▰').replace(/◆のボタンで|◆で/g, '解説範囲のボタンで');
    }
    figure.append(copyCaption);
  }
  figure.append(editLink.element);

  const segments = viewerSegments(introduction && firstHeading >= 0 ? model.pieces.slice(firstHeading) : model.pieces, max);
  let current = replayStart(pageUrl, max, segments[0]?.start ?? 0);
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
  let regionMarks = [];

  function paint(link, motion) {
    showReplayFrame(board, positions, current, link, motion);
    if (regions) {
      regionMarks.forEach(mark => mark.remove());
      regionMarks = [];
      const region = regions[current];
      for (const [index, coordinate] of (region?.points ?? []).entries()) {
        const match = /^([A-Z])(\d+)$/.exec(coordinate);
        const point = match && board.resolve(match[1], match[2])?.point;
        if (!Number.isInteger(point) || game.frames[current].board[point]) continue;
        const mark = document.createElement('span');
        mark.className = 'go-research-point';
        const eye = ['W', 'B'].find(color => region.eyes?.[color]?.includes(coordinate));
        if (eye) {
          mark.classList.add('go-research-eye');
          mark.dataset.eye = eye;
        } else if (region.candidates?.includes(coordinate)) {
          mark.classList.add('go-research-candidate');
        }
        mark.textContent = String(index + 1);
        mark.title = coordinate;
        mark.setAttribute('aria-hidden', 'true');
        board.cells[point].append(mark);
        regionMarks.push(mark);
      }
    }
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
    editLink.update();
  }

  function setupNavigation() {
    mountReplayControls(toolbar, { current, max, segments, stepOffset: game.study ? 1 : 0, labelFor, copy, onMove(step, motion) {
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
  for (const path of ['replay-navigation.css', 'replay-board-tools.css']) {
    const href = new URL(path, import.meta.url).href;
    if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === href)) continue;
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = href;
    document.head.append(style);
  }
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
