import {shogiFileLabels, shogiRankLabels} from "./shogi-notation.js";
import {createBoardGuide} from "./board-guide.js";

const files = [9, 8, 7, 6, 5, 4, 3, 2, 1];
const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function readOmissions(value = '') {
  if (!value.trim()) return [];
  const parts = value.trim().split(/\s+/);
  return parts.every(part => /^[1-9]$/.test(part)) ? parts.map(Number) : null;
}

function axisLayout(coordinates, omitted) {
  const tracks = [];
  for (const value of coordinates) {
    if (!omitted.includes(value)) tracks.push({value});
    else if (tracks.at(-1)?.gap) tracks.at(-1).gap.push(value);
    else tracks.push({gap: [value]});
  }
  return tracks;
}

export function boardCrop({shogiPartial, shogiOmitFiles, shogiOmitRanks, shogiPaths, shogiIndependentRegions}) {
  if (shogiPartial !== 'true') return null;
  const omittedFiles = readOmissions(shogiOmitFiles);
  const omittedRanks = readOmissions(shogiOmitRanks);
  if (!omittedFiles || !omittedRanks || (!omittedFiles.length && !omittedRanks.length)) return null;
  const columns = axisLayout(files, omittedFiles);
  const rows = axisLayout(ranks, omittedRanks);
  if (!columns.some(track => track.value) || !rows.some(track => track.value)) return null;
  const cutsInterior = [...columns.slice(1, -1), ...rows.slice(1, -1)].some(track => track.gap);
  // Keep the full position unless the author has reviewed which moves the diagram explains.
  if (shogiPaths == null || (cutsInterior && shogiIndependentRegions !== 'true')) return null;
  for (const path of shogiPaths.trim().split(/\s+/).filter(Boolean)) {
    const match = /^([1-9])([a-i])-([1-9])([a-i])$/.exec(path);
    if (!match) return null;
    const [, fromFile, fromRank, toFile, toRank] = match;
    const between = (n, a, b) => n >= Math.min(a, b) && n <= Math.max(a, b);
    if (omittedFiles.some(f => between(f, +fromFile, +toFile)) ||
        omittedRanks.some(r => between(r, fromRank.charCodeAt(0) - 96, toRank.charCodeAt(0) - 96))) return null;
  }
  return {columns, rows, omittedFiles, omittedRanks};
}

export function showBoardCrop(board) {
  const crop = boardCrop(board.dataset);
  const cells = [...board.children];
  if (!crop || cells.length !== 81 || !cells.every(cell => cell.matches('span[role="cell"]'))) return;
  const {columns, rows, omittedFiles, omittedRanks} = crop;
  const template = tracks => tracks.map(track => track.gap ? 'var(--shogi-cut-width)' : 'minmax(0, 1fr)').join(' ');
  const scale = tracks => tracks.reduce((total, track) => total + (track.gap ? 0.25 : 1), 0);
  board.style.gridTemplateColumns = template(columns);
  board.style.gridTemplateRows = template(rows);
  board.style.aspectRatio = `${24 * scale(columns)} / ${25 * scale(rows)}`;
  board.dataset.shogiCropped = '';
  cells.forEach((cell, i) => {
    const column = columns.findIndex(track => track.value === files[i % 9]);
    const row = rows.findIndex(track => track.value === ranks[Math.floor(i / 9)]);
    cell.hidden = column < 0 || row < 0;
    if (!cell.hidden) cell.style.gridArea = `${row + 1} / ${column + 1}`;
  });
  for (const [axis, tracks] of [['column', columns], ['row', rows]]) {
    tracks.forEach((track, index) => {
      if (!track.gap) return;
      const marker = document.createElement('div');
      marker.className = `shogi-cut shogi-cut-${axis}`;
      marker.setAttribute('aria-hidden', 'true');
      marker.style.gridArea = axis === 'column' ? `1 / ${index + 1} / -1 / span 1` : `${index + 1} / 1 / span 1 / -1`;
      board.append(marker);
    });
  }
  const note = document.createElement('p');
  note.className = 'shogi-crop-note';
  const omitted = [omittedFiles.length && `${omittedFiles.join('・')}筋`, omittedRanks.length && `${omittedRanks.join('・')}段`].filter(Boolean);
  note.textContent = `二重の波線は${omitted.join('と')}の省略。後手の駒は逆向き。`;
  const coordinates = board.closest('figure')?.querySelector('.shogi-coordinates');
  if (coordinates) coordinates.replaceWith(note);
  else board.before(note);
  board.setAttribute('aria-label', '将棋盤（部分図）');
  return {...crop, width: `${3 * scale(columns)}rem`};
}

export function addBoardCoordinates(board, crop, {whiteHand, blackHand} = {}) {
  const frame = document.createElement('div');
  frame.className = board.id === 'board' ? 'shogi-board-frame shogi-board-frame--replay' : 'shogi-board-frame';
  if (crop) {
    frame.style.setProperty('--shogi-board-width', crop.width);
    frame.style.setProperty('--shogi-file-tracks', board.style.gridTemplateColumns);
    frame.style.setProperty('--shogi-rank-tracks', board.style.gridTemplateRows);
  }
  const top = document.createElement('div');
  top.className = 'shogi-file-labels';
  top.setAttribute('aria-hidden', 'true');
  const right = document.createElement('div');
  right.className = 'shogi-rank-labels';
  right.setAttribute('aria-hidden', 'true');
  for (const {value} of crop?.columns ?? files.map(value => ({value}))) {
    const label = document.createElement('span');
    label.textContent = value ? shogiFileLabels[value - 1] : '';
    if (value) label.dataset.file = value;
    top.append(label);
  }
  for (const {value} of crop?.rows ?? ranks.map(value => ({value}))) {
    const label = document.createElement('span');
    if (value) label.dataset.rank = value;
    right.append(label);
  }
  board.before(frame);
  if (whiteHand) {
    whiteHand.classList.add('shogi-board-hand', 'shogi-board-hand--white');
    frame.append(whiteHand);
  }
  frame.append(top, board, right);
  if (blackHand) {
    blackHand.classList.add('shogi-board-hand', 'shogi-board-hand--black');
    frame.append(blackHand);
  }
  return mode => {
    const labels = shogiRankLabels[mode];
    for (const label of right.querySelectorAll('[data-rank]')) label.textContent = labels[Number(label.dataset.rank) - 1];
  };
}

export function createShogiReplayGuide(board, cells, frames) {
  const frame = board.closest('.shogi-board-frame');
  const markMove = createBoardGuide({
    cells, columns: 9,
    files: files.map(value => frame.querySelector(`[data-file="${value}"]`)),
    ranks: ranks.map(value => frame.querySelector(`[data-rank="${value}"]`)),
  });
  return step => {
    const previous = frames[step - 1]?.board;
    const current = frames[step]?.board;
    // A move changes one occupied destination, including drops, promotions, and captures.
    const destinations = previous && current ? current.flatMap((piece, i) => piece && piece !== previous[i] ? [i] : []) : [];
    markMove(destinations.length === 1 ? destinations[0] : -1);
  };
}

