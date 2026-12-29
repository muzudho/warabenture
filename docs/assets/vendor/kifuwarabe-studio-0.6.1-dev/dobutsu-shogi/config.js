import { animals } from './animals.js';

const handOrder = ['G', 'E', 'C'];
const coordinate = point => 'ABC'[point % 3] + (Math.floor(point / 3) + 1);

function parseRecord(record) {
  const fields = new Map(record.trimEnd().split('\n').slice(1).map(line => {
    const space = line.indexOf(' ');
    return [line.slice(0, space), line.slice(space + 1)];
  }));
  const last = fields.get('手順').split(' ').at(-1);
  const result = fields.get('結果');
  const outcome = result === '対局中' ? '' : result.split('（')[0].replace(/^(先手|後手)勝ち$/, '$1の勝ち');
  return {
    outcome,
    handOrder,
    frames: [{ board: fields.get('盤面'), hand: fields.get('持ち駒'), last: last.slice(-2) }],
  };
}

function animal(code) {
  const img = document.createElement('img');
  img.src = new URL(`./img/${code}.png`, import.meta.url).href;
  img.alt = animals[code];
  img.draggable = false;
  return img;
}

function mountPracticeBoard(root, record, { onPick, humanFirst }) {
  const frame = document.createElement('div');
  frame.className = 'dobutsu-frame';
  function tray(first) {
    const row = document.createElement('div');
    row.className = 'commentary-hand dobutsu-tray';
    row.dataset.side = first ? 'black' : 'white';
    row.textContent = first === humanFirst ? 'あなたの持ち駒' : '相手の持ち駒';
    for (const code of handOrder) {
      const slot = document.createElement('span');
      slot.className = 'commentary-hand-slot';
      slot.append(animal(code), document.createElement('b'));
      row.append(slot);
    }
    return row;
  }
  const grid = document.createElement('div');
  grid.className = 'dobutsu-grid';
  const cells = Array.from({length:12}, (_, point) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.addEventListener('click', () => onPick(point));
    return cell;
  });
  grid.append(...(humanFirst ? cells : [...cells].reverse()));
  const banner = document.createElement('div');
  banner.className = 'dobutsu-result';
  banner.setAttribute('aria-hidden', 'true');
  grid.append(banner);
  const top = tray(!humanFirst), bottom = tray(humanFirst);
  frame.append(top, grid, bottom);
  root.replaceChildren(frame);

  function show(index) {
    const { board, hand, last } = record.frames[index];
    banner.textContent = record.outcome;
    banner.hidden = !record.outcome;
    for (const [point,cell] of cells.entries()) {
      const piece = board[point], code = piece.toUpperCase();
      const mine = (piece === code) === humanFirst;
      const label = piece === '.' ? '空き' : (mine ? 'あなたの' : '相手の') + animals[code];
      cell.setAttribute('aria-label', coordinate(point) + ' ' + label);
      cell.classList.toggle('last-move', coordinate(point) === last);
      cell.classList.toggle('opposing', piece !== '.' && !mine);
      cell.replaceChildren();
      if (piece !== '.') cell.append(animal(code));
    }
    for (const row of [top,bottom]) {
      handOrder.forEach((code,i) => {
        const piece = row.dataset.side === 'black' ? code : code.toLowerCase();
        const count = hand.split(piece).length - 1;
        const slot = row.querySelectorAll('.commentary-hand-slot')[i];
        slot.hidden = count === 0;
        slot.lastChild.textContent = count > 1 ? '×' + count : '';
      });
    }
  }
  return { frame, cells, show };
}

export const gameOptions = { parseRecord, mountPracticeBoard, dropNames: animals };
