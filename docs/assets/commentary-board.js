import { createBoardGuide } from './board-guide.js?v=commentary';
import { pieceIcon } from './shogi-piece-icons.js?v=commentary';

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

export function mountCommentaryBoard(root, record, icons = false) {
  const { game, size, files, ranks, names } = record;
  const shogi = game === 'shogi';
  const frame = element('div', shogi ? 'shogi-board-frame' : 'commentary-go-frame');
  frame.style.setProperty('--board-size', size);
  const fileAxis = element('div', shogi ? 'shogi-file-labels' : 'commentary-go-files');
  const rankAxis = element('div', shogi ? 'shogi-rank-labels' : 'commentary-go-ranks');
  const fileLabels = files.map(file => element('span', '', file));
  const rankLabels = ranks.map((rank, index) => element('span', '', shogi && icons ? String.fromCharCode(65 + index) : rank));
  fileAxis.append(...fileLabels);
  rankAxis.append(...rankLabels);
  const grid = element('div', shogi ? 'shogi-static' : 'commentary-go-grid');
  grid.setAttribute('aria-label', shogi ? '将棋盤' : '碁盤');
  grid.setAttribute('role', 'group');
  const cells = Array.from({ length: size * size }, (_, index) => {
    const cell = element('span', shogi ? 'commentary-shogi-square' : 'go-point');
    cell.setAttribute('role', shogi ? 'cell' : 'img');
    if (!shogi) {
      const x = index % size, y = Math.floor(index / size);
      if (x === 0) cell.classList.add('go-edge-left');
      if (x === size - 1) cell.classList.add('go-edge-right');
      if (y === 0) cell.classList.add('go-edge-top');
      if (y === size - 1) cell.classList.add('go-edge-bottom');
      const axes = size === 19 ? [3, 9, 15] : size === 13 ? [3, 6, 9] : size === 9 ? [2, 4, 6] : [];
      if (axes.includes(x) && axes.includes(y)) cell.append(element('i', 'commentary-hoshi'));
    }
    return cell;
  });
  grid.append(...cells);
  frame.append(fileAxis, grid, rankAxis);
  const trays = {};
  if (shogi) {
    for (const [side, align, label] of [['-', 'white', '後手'], ['+', 'black', '先手']]) {
      const holder = element('div', `shogi-board-hand shogi-board-hand--${align}`);
      const tray = element('div', 'shogi-hand-tray commentary-hand');
      tray.dataset.side = align;
      const title = element('strong', 'shogi-hand-title', `${label}${names[side] ? ` ${names[side]}` : ''} の駒台`);
      title.title = title.textContent;
      const row = element('div', 'commentary-hand-row');
      tray.append(title, row);
      holder.append(tray);
      frame.append(holder);
      trays[side] = row;
    }
  }
  root.replaceChildren(frame);
  const guide = createBoardGuide({ cells, columns: size, files: fileLabels, ranks: rankLabels });

  function piece(code) {
    const label = record.pieces[code.slice(1)];
    const node = element('i', 'shogi-board-piece');
    node.setAttribute('aria-label', label);
    if (code[0] === '-') node.classList.add('white');
    if (/^[玉飛角竜馬]$/.test(label)) node.classList.add('shogi-major');
    if (/^[と杏圭全竜馬]$/.test(label)) node.classList.add('shogi-promoted');
    if (icons) {
      node.classList.add('shogi-icon-mode');
      node.innerHTML = pieceIcon(label);
    } else node.append(element('span', '', label));
    return node;
  }

  function resolve(file, rank) {
    const x = file ? files.indexOf(String(file).toUpperCase()) : -1;
    let y = rank ? ranks.indexOf(String(rank).toUpperCase()) : -1;
    if (shogi && y < 0 && /^[1-9]$/.test(rank || '')) y = Number(rank) - 1;
    if (shogi && y < 0 && /^[a-i]$/i.test(rank || '')) y = String(rank).toLowerCase().charCodeAt(0) - 97;
    if ((file && x < 0) || (rank && y < 0) || (!file && !rank)) return null;
    return { file: x, rank: y, point: x < 0 || y < 0 ? -1 : y * size + x };
  }

  let previous;
  return { resolve, show(step, location) {
    const current = record.frames[step];
    if (current !== previous) {
      for (const [index, cell] of cells.entries()) {
        const code = current.board[index];
        if (previous && code === previous.board[index]) continue;
        const label = code ? (shogi ? `${code[0] === '+' ? '先手' : '後手'} ${record.pieces[code.slice(1)]}` : code === 'B' ? '黒石' : '白石') : '空';
        cell.setAttribute('aria-label', `${files[index % size]}${rankLabels[Math.floor(index / size)].textContent} ${label}`);
        if (shogi) cell.replaceChildren(...(code ? [piece(code)] : []));
        else {
          cell.querySelector('.commentary-stone')?.remove();
          if (code) cell.append(element('i', `commentary-stone stone-${code}`));
        }
      }
      if (shogi) for (const side of ['-', '+']) {
        const row = trays[side];
        row.replaceChildren(...record.handOrder.map(code => {
          const slot = element('span', 'commentary-hand-slot');
          const count = current.hands[side][code] || 0;
          if (count) {
            const item = piece(side + code);
            item.classList.add('shogi-hand-piece');
            slot.append(item, element('b', '', `×${count}`));
          }
          return slot;
        }));
        if (!record.handOrder.some(code => current.hands[side][code])) row.append(element('span', 'shogi-hand-empty', '持ち駒なし'));
      }
      previous = current;
    }
    if (location) guide(location.point, location);
    else guide(current.point ?? -1);
  } };
}
