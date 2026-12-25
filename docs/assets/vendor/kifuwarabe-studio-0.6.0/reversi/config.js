const allFiles = [...'ABCDEFGHIJKLMNOPQRS'];
const opponent = side => side === 'B' ? 'W' : 'B';
const display = side => side === 'B' ? '青' : '琥珀';

function size(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || width > 19 || height < 1 || height > 19) throw Error('盤サイズは1〜19です。');
}

function openingSquares(width, height) {
  const columns = Math.min(2, width), rows = Math.min(2, height);
  const left = Math.floor((width - columns) / 2), top = Math.floor((height - rows) / 2);
  const points = [];
  for (let y = top; y < top + rows; y++) for (let x = left; x < left + columns; x++) points.push(y * width + x);
  return points;
}

export function reversiFlips(board, square, side, width = 8, height = 8) {
  if (!Number.isInteger(square) || square < 0 || square >= width * height || board[square]) return [];
  const flipped = [];
  const x = square % width, y = Math.floor(square / width);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const line = [];
    let a = x + dx, b = y + dy;
    while (a >= 0 && a < width && b >= 0 && b < height) {
      const index = b * width + a;
      if (board[index] !== opponent(side)) {
        if (board[index] === side) flipped.push(...line);
        break;
      }
      line.push(index);
      a += dx; b += dy;
    }
  }
  return flipped;
}

export function reversiLegal(board, side, width = 8, height = 8, remaining = -1) {
  if (remaining === 0) return [];
  const center = openingSquares(width, height);
  if (board.filter(Boolean).length < center.length) return center.filter(square => !board[square]);
  return board.flatMap((cell, square) => !cell && reversiFlips(board, square, side, width, height).length ? [square] : []);
}

export const reversiCoordinate = (square, width = 8) => square < 0 ? 'PA' : allFiles[square % width] + (Math.floor(square / width) + 1);
function parseSquare(value, width, height) {
  if (/^(pa|ps|pass)$/i.test(value)) return -1;
  const match = /^([A-S])(\d{1,2})$/i.exec(value);
  const file = match && allFiles.indexOf(match[1].toUpperCase()), rank = match && Number(match[2]);
  if (!match || file >= width || rank < 1 || rank > height) throw Error('リバーシの座標が不正です。');
  return file + width * (rank - 1);
}

function positionReader({ initial, startingSide, names, moves, width, height, stock, expected }) {
  size(width, height);
  if (initial.length !== width * height || Object.values(stock).some(n => !Number.isInteger(n) || n < -1 || n > width * height)) throw Error('初期盤面または持ち石数が不正です。');
  let board = [...initial], side = startingSide;
  const remaining = { ...stock };
  const frames = [{ board: [...board], point: null, label: '開始局面', turn: side, remaining: { ...remaining } }];
  const legalFor = color => reversiLegal(board, color, width, height, remaining[color]);
  const opening = () => board.filter(Boolean).length < openingSquares(width, height).length;
  for (const move of moves) {
    if (move.side !== side) throw Error('棋譜の手番が一致しません。');
    const legal = legalFor(side), square = parseSquare(move.square, width, height);
    let flipped = [];
    if (square === -1) {
      if (legal.length || !legalFor(opponent(side)).length) throw Error('パスの局面が不正です。');
    } else {
      if (!legal.includes(square)) throw Error('合法手ではありません。');
      if (!opening()) flipped = reversiFlips(board, square, side, width, height);
      board[square] = side;
      for (const point of flipped) board[point] = side;
      if (remaining[side] !== -1) remaining[side]--;
    }
    const frame = { board: [...board], point: square === -1 ? null : square, label: display(side) + ' ' + (square === -1 ? 'パス' : reversiCoordinate(square, width)), turn: opponent(side), flipped, remaining: { ...remaining } };
    if (square === -1) frame.pass = side;
    if (Number.isFinite(move.seconds) && move.seconds >= 0) frame.elapsedSeconds = move.seconds;
    frames.push(frame);
    side = opponent(side);
  }
  const black = board.filter(cell => cell === 'B').length, white = board.filter(cell => cell === 'W').length;
  const finished = !legalFor('B').length && !legalFor('W').length;
  const difference = black - white;
  if (expected && (!finished || expected.black !== black || expected.white !== white || expected.blueRemaining !== remaining.B || expected.amberRemaining !== remaining.W)) throw Error('棋譜の終局結果が一致しません。');
  const outcome = finished ? { color: difference > 0 ? 'B' : difference < 0 ? 'W' : '', text: difference ? display(difference > 0 ? 'B' : 'W') + 'の勝ち' : '引き分け' } : undefined;
  return { game: 'reversi', size: Math.max(width, height), width, height, files: allFiles.slice(0, width), ranks: Array.from({length: height}, (_, i) => String(i + 1)), names, frames, outcome, black, white, finished };
}

function parseJson(source) {
  const game = JSON.parse(source);
  if (game.schemaVersion !== 1 || game.game !== 'Reversi' || game.rules !== 'classical-center-placement-v1' || !Array.isArray(game.moves)) throw Error('未対応のリバーシ棋譜です。');
  const width = game.width ?? 8, height = game.height ?? 8;
  size(width, height);
  const stock = { B: game.blueStock ?? -1, W: game.amberStock ?? -1 };
  const expected = { black: game.blackCount, white: game.whiteCount, blueRemaining: game.blueRemaining ?? -1, amberRemaining: game.amberRemaining ?? -1 };
  const expectedResult = expected.black > expected.white ? 'black-win' : expected.black < expected.white ? 'white-win' : 'draw';
  if (expectedResult !== game.result || Object.values(stock).some(n => n !== -1 && (n < 1 || n > width * height)) || stock.B !== -1 && stock.W !== -1 && stock.B + stock.W > width * height) throw Error('棋譜の勝敗または持ち石設定が一致しません。');
  const moves = game.moves.map((move, index) => {
    if (move.number !== index + 1 || !['black', 'white'].includes(move.color)) throw Error('着手の手数または色が不正です。');
    return { side: move.color === 'black' ? 'B' : 'W', square: move.square, seconds: move.elapsedMilliseconds / 1000 };
  });
  return positionReader({ initial: Array(width * height).fill(''), startingSide: 'B', names: { B: game.black.name, W: game.white.name }, moves, width, height, stock, expected });
}

function parseGgf(source) {
  if (!/^\s*\(;/.test(source) || !/;\)\s*$/.test(source)) throw Error('GGFの開始・終了記号が不正です。');
  const properties = [];
  const content = source.trim().slice(2, -2).trim();
  const tag = /([A-Za-z]+)\[((?:\\.|[^\]\\])*)\]/gy;
  let offset = 0;
  while (offset < content.length) {
    while (/\s/.test(content[offset] ?? '') && offset < content.length) offset++;
    if (offset === content.length) break;
    tag.lastIndex = offset;
    const match = tag.exec(content);
    if (!match) throw Error('GGFの属性が不正です。');
    properties.push([match[1].toUpperCase(), match[2].replace(/\\(.)/g, '$1')]);
    offset = tag.lastIndex;
  }
  const first = name => properties.find(([key]) => key === name)?.[1];
  if (first('GM')?.toLowerCase() !== 'othello') throw Error('リバーシのGGFを指定してください。');
  const bo = /^(\d{1,2})(?:x(\d{1,2}))?\s+([*O.XxWo\-\s]+)\s+([*OXxWo])$/i.exec(first('BO') ?? '');
  if (!bo) throw Error('GGFの初期盤面がありません。');
  const width = Number(bo[1]), height = Number(bo[2] ?? bo[1]);
  size(width, height);
  const initial = [...bo[3].replace(/\s/g, '')].map(cell => /[*X]/i.test(cell) ? 'B' : /[OW]/i.test(cell) ? 'W' : '');
  const stock = { B: Number(first('XBS') ?? -1), W: Number(first('XWS') ?? -1) };
  const moves = properties.filter(([key]) => key === 'B' || key === 'W').map(([side, data]) => {
    const [square, , time] = data.split('/');
    return { side, square, seconds: time ? Number(time) : undefined };
  });
  const game = positionReader({ initial, startingSide: /[*X]/i.test(bo[4]) ? 'B' : 'W', names: { B: first('PB'), W: first('PW') }, moves, width, height, stock });
  const score = first('RE');
  if (score && /^[+-]?\d+(?:\.\d+)?$/.test(score) && game.finished && Number(score) !== game.black - game.white) throw Error('GGFの終局得点が一致しません。');
  if (/^[BW]\+R$/i.test(score ?? '')) {
    if (game.finished) throw Error('終局した棋譜に投了結果があります。');
    const color = score[0].toUpperCase();
    game.finished = true;
    game.outcome = {color, text: display(color) + '勝ち（投了）'};
  }
  return game;
}

export function parseReversi(source) {
  return source.trimStart().startsWith('{') ? parseJson(source) : parseGgf(source);
}

export const gameOptions = {
  format: 'GGF', parseRecord: parseReversi,
  emptyRecord: '(;GM[Othello]TY[8]BO[8 ' + '-'.repeat(64) + ' *];)'
};
