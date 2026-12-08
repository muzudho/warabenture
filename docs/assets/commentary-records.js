const maxMoves = 2000;
const csaPieces = {
  FU: '歩', KY: '香', KE: '桂', GI: '銀', KI: '金', KA: '角', HI: '飛', OU: '玉',
  TO: 'と', NY: '杏', NK: '圭', NG: '全', UM: '馬', RY: '竜',
};
const promotions = { FU: 'TO', KY: 'NY', KE: 'NK', GI: 'NG', KA: 'UM', HI: 'RY' };
const basePieces = Object.fromEntries(Object.entries(promotions).map(([base, promoted]) => [promoted, base]));
const handOrder = ['HI', 'KA', 'KI', 'GI', 'KE', 'KY', 'FU'];
const stock = { FU: 18, KY: 4, KE: 4, GI: 4, KI: 4, KA: 2, HI: 2 };
const opponent = side => side === '+' ? '-' : '+';
const csaIndex = square => (Number(square[1]) - 1) * 9 + 9 - Number(square[0]);
const shogiFiles = [...'987654321'];
const shogiRanks = [...'一二三四五六七八九'];

export const shogiBoardRecord = { game: 'shogi', size: 9, files: shogiFiles, ranks: shogiRanks, pieces: csaPieces, handOrder };

function recordedSeconds(value) {
  if (value == null || !/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds;
}

function standardShogi() {
  return [
    '-KY -KE -GI -KI -OU -KI -GI -KE -KY',
    '. -HI . . . . . -KA .',
    '-FU -FU -FU -FU -FU -FU -FU -FU -FU',
    '. . . . . . . . .', '. . . . . . . . .', '. . . . . . . . .',
    '+FU +FU +FU +FU +FU +FU +FU +FU +FU',
    '. +KA . . . . . +HI .',
    '+KY +KE +GI +KI +OU +KI +GI +KE +KY',
  ].join(' ').split(' ').map(piece => piece === '.' ? '' : piece);
}

export function parseCsa(source) {
  let board = Array(81).fill('');
  const hands = { '+': {}, '-': {} };
  const names = { '+': '', '-': '' };
  const frames = [];
  const rows = new Set();
  let turn;
  let started = false;
  let setup = false;
  let allInHand;
  let end = '';
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/).flatMap(line => /^[N$']/.test(line.trimStart()) ? [line] : line.split(','));
  const snapshot = (point, label) => ({ board: [...board], hands: { '+': { ...hands['+'] }, '-': { ...hands['-'] } }, point, label });
  const addHand = (side, code, count) => {
    if (!handOrder.includes(code)) throw Error('持ち駒の駒種が無効です。');
    hands[side][code] = (hands[side][code] || 0) + count;
  };
  const start = () => {
    if (started) return;
    if (!setup || !turn) throw Error('CSAの初期配置と手番（＋または－）を指定してください。');
    if (rows.size && rows.size !== 9) throw Error('CSAの盤面はP1からP9まで指定してください。');
    if (allInHand) for (const code of handOrder) {
      const occupied = board.filter(piece => (basePieces[piece.slice(1)] || piece.slice(1)) === code).length;
      const count = stock[code] - occupied - (hands['+'][code] || 0) - (hands['-'][code] || 0);
      if (count < 0) throw Error('初期配置の駒数が多すぎます。');
      addHand(allInHand, code, count);
    }
    frames.push(snapshot(null, '開始局面'));
    started = true;
  };

  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line || /^[V'$]/.test(line)) continue;
    if (/^T\d+$/.test(line)) {
      const frame = frames.at(-1);
      if (!end && frames.length > 1 && frame.elapsedSeconds === undefined) {
        frame.elapsedSeconds = recordedSeconds(line.slice(1));
      }
      continue;
    }
    try {
      if (line === '/') throw Error('一度に読み込める棋譜は１局です。');
      if (line.startsWith('%')) {
        start();
        if (!end) end = line;
        continue;
      }
      if (line.startsWith('N+') || line.startsWith('N-')) {
        names[line[1]] = line.slice(2);
        continue;
      }
      if (line === '+' || line === '-') {
        if (started || turn) throw Error('手番の指定が重複しています。');
        turn = line;
        continue;
      }
      if (line.startsWith('P')) {
        if (started || turn) throw Error('手番の前に初期配置を指定してください。');
        if (line.startsWith('PI')) {
          if (setup) throw Error('平手の初期配置が重複しています。');
          board = standardShogi();
          for (const item of line.slice(2).match(/.{1,4}/g) || []) {
            if (!/^[1-9]{2}[A-Z]{2}$/.test(item)) throw Error('駒落ちの指定が無効です。');
            const index = csaIndex(item.slice(0, 2));
            if (board[index].slice(1) !== item.slice(2)) throw Error('取り除く駒が初期配置と一致しません。');
            board[index] = '';
          }
        } else if (/^P[1-9]/.test(line)) {
          const rank = Number(line[1]) - 1;
          const pieces = raw.trimStart().slice(2).padEnd(27).match(/.{3}/g);
          if (rows.has(rank) || pieces?.length !== 9) throw Error('盤面の段の指定が無効です。');
          rows.add(rank);
          pieces.forEach((piece, column) => {
            if (/^\s*\*?\s*$/.test(piece)) return;
            if (!/^[+-]/.test(piece) || !csaPieces[piece.slice(1)]) throw Error('盤面の駒種が無効です。');
            board[rank * 9 + column] = piece;
          });
        } else if (/^P[+-]/.test(line)) {
          for (const item of line.slice(2).match(/.{1,4}/g) || []) {
            const square = item.slice(0, 2);
            const code = item.slice(2);
            const side = line[1];
            if (square === '00' && code === 'AL' && !allInHand) allInHand = side;
            else if (!csaPieces[code]) throw Error('初期配置の駒種が無効です。');
            else if (square === '00') addHand(side, code, 1);
            else if (/^[1-9]{2}$/.test(square) && !board[csaIndex(square)]) board[csaIndex(square)] = side + code;
            else throw Error('初期配置のマスが無効か重複しています。');
          }
        } else throw Error('初期配置の形式が無効です。');
        setup = true;
        continue;
      }
      const move = /^([+-])(00|[1-9]{2})([1-9]{2})([A-Z]{2})$/.exec(line);
      if (!move || !csaPieces[move[4]] || end) throw Error('CSAの着手として読めません。');
      start();
      const [, side, from, to, code] = move;
      if (side !== turn) throw Error('着手の先後が手番と一致しません。');
      const point = csaIndex(to);
      const target = board[point];
      if (target.startsWith(side)) throw Error('移動先に自分の駒があります。');
      if (from === '00') {
        if (target || !(hands[side][code] > 0)) throw Error('持ち駒を打てません。');
        addHand(side, code, -1);
      } else {
        const fromIndex = csaIndex(from);
        const piece = board[fromIndex];
        if (!piece.startsWith(side) || ![piece.slice(1), promotions[piece.slice(1)]].includes(code)) {
          throw Error('移動元の駒が棋譜と一致しません。');
        }
        if (target) addHand(side, basePieces[target.slice(1)] || target.slice(1), 1);
        board[fromIndex] = '';
      }
      board[point] = side + code;
      frames.push(snapshot(point, `${frames.length}手目 ${side === '+' ? '▲' : '△'}${to[0]}${shogiRanks[Number(to[1]) - 1]}${csaPieces[code]}`));
      if (frames.length > maxMoves + 1) throw Error(`着手は${maxMoves}手まで読み込めます。`);
      turn = opponent(side);
    } catch (error) {
      throw Error(`CSAの項目 ${i + 1} — ${error.message}`);
    }
  }
  start();
  return { ...shogiBoardRecord, frames, names, end };
}

function sgfMainLine(source) {
  let cursor = 0;
  const nodes = [];
  function space() { while (/\s/.test(source[cursor] ?? '')) cursor++; }
  function take(token) {
    space();
    if (source[cursor] !== token) return false;
    cursor++;
    return true;
  }
  function value() {
    let text = '';
    while (cursor < source.length) {
      const part = source[cursor++];
      if (part === ']') return text;
      if (part === '\\') {
        const next = source[cursor++];
        if (next === '\r' && source[cursor] === '\n') cursor++;
        if (next !== '\r' && next !== '\n' && next !== undefined) text += next;
      } else text += part;
    }
    throw Error('SGFのプロパティを閉じる ] がありません。');
  }
  function tree(keep, depth) {
    if (depth > 100) throw Error('SGFの分岐が深すぎます。');
    if (!take('(') || !take(';')) throw Error('SGFのゲームツリーが見つかりません。');
    do {
      const properties = new Map();
      space();
      while (/[A-Z]/.test(source[cursor] ?? '')) {
        const start = cursor;
        while (/[A-Z]/.test(source[cursor] ?? '')) cursor++;
        const name = source.slice(start, cursor);
        if (!take('[')) throw Error(`SGFの${name}に値がありません。`);
        const values = [value()];
        while (take('[')) values.push(value());
        properties.set(name, [...(properties.get(name) || []), ...values]);
        space();
      }
      if (keep) nodes.push(properties);
    } while (take(';'));
    let first = true;
    space();
    while (source[cursor] === '(') {
      tree(keep && first, depth + 1);
      first = false;
      space();
    }
    if (!take(')')) throw Error('SGFのゲームツリーを閉じる ) がありません。');
  }
  tree(true, 0);
  space();
  if (cursor !== source.length) throw Error('一度に読み込める棋譜は１局です。');
  return nodes;
}

export function parseSgf(source) {
  return parseStoneSgf(source, 'go');
}

export function parseRenjuSgf(source) {
  return parseStoneSgf(source, 'renju');
}

function parseStoneSgf(source, game) {
  const nodes = sgfMainLine(source.replace(/^\uFEFF/, ''));
  const renju = game === 'renju';
  const gameId = nodes[0].get('GM')?.[0] || '1';
  if (renju ? gameId !== '4' : gameId !== '1') {
    throw Error(renju ? '連珠のSGF（GM[4]）を貼り付けてください。' : '囲碁のSGFを貼り付けてください。');
  }
  const size = Number(nodes[0].get('SZ')?.[0] || (renju ? 15 : 19));
  if (renju && size !== 15) throw Error('連珠の盤は15路（SZ[15]）です。');
  if (!Number.isInteger(size) || size < 2 || size > 25) throw Error('２〜25路の正方形の盤に対応しています。');
  const files = [...(renju ? 'ABCDEFGHIJKLMNO' : 'ABCDEFGHJKLMNOPQRSTUVWXYZ')].slice(0, size);
  const ranks = Array.from({ length: size }, (_, index) => String(size - index));
  const board = Array(size * size).fill('');
  const frames = [{ board: [...board], point: null, label: '開始局面' }];
  function point(value) {
    if (!/^[a-y]{2}$/.test(value)) throw Error(`SGFの座標「${value}」を読めません。`);
    const x = value.charCodeAt(0) - 97, y = value.charCodeAt(1) - 97;
    if (x >= size || y >= size) throw Error(`SGFの座標「${value}」は盤の外です。`);
    return y * size + x;
  }
  function area(value) {
    const [from, to, extra] = value.split(':');
    const start = point(from);
    if (to === undefined) return [start];
    const end = point(to);
    if (extra !== undefined || start % size > end % size || Math.floor(start / size) > Math.floor(end / size)) {
      throw Error('SGFの配置範囲が無効です。');
    }
    const result = [];
    for (let y = Math.floor(start / size); y <= Math.floor(end / size); y++) {
      for (let x = start % size; x <= end % size; x++) result.push(y * size + x);
    }
    return result;
  }
  function adjacent(index) {
    return [index % size ? index - 1 : -1, index % size < size - 1 ? index + 1 : -1,
      index >= size ? index - size : -1, index < size * (size - 1) ? index + size : -1].filter(p => p >= 0);
  }
  function group(start) {
    const stones = new Set([start]);
    let live = false;
    for (const index of stones) for (const next of adjacent(index)) {
      if (!board[next]) live = true;
      else if (board[next] === board[start]) stones.add(next);
    }
    return { stones, live };
  }
  for (const node of nodes) {
    for (const [property, color] of [['AE', ''], ['AB', 'B'], ['AW', 'W']]) {
      for (const location of node.get(property) || []) for (const index of area(location)) board[index] = color;
    }
    const black = node.get('B'), white = node.get('W');
    const move = black || white;
    if (!move) {
      frames.at(-1).board = [...board];
      continue;
    }
    if ((black && white) || move.length !== 1) throw Error('SGFの１ノードにつき１手を指定してください。');
    const color = black ? 'B' : 'W';
    const label = `${frames.length}手目 ${black ? '黒' : '白'}`;
    const target = move[0] === '' || (!renju && move[0] === 'tt' && size <= 19) ? null : point(move[0]);
    if (target !== null) {
      if (board[target]) throw Error(`${label}の着手先に石があります。`);
      board[target] = color;
      if (!renju) {
        for (const next of adjacent(target)) if (board[next] && board[next] !== color) {
          const enemy = group(next);
          if (!enemy.live) for (const stone of enemy.stones) board[stone] = '';
        }
        const own = group(target);
        if (!own.live) for (const stone of own.stones) board[stone] = '';
      }
    }
    const frame = { board: [...board], point: target, label: target === null ? label + ' パス' : `${label} ${files[target % size]}${ranks[Math.floor(target / size)]}` };
    const remaining = recordedSeconds(node.get(black ? 'BL' : 'WL')?.[0]);
    if (remaining !== undefined) {
      frame.remainingSeconds = remaining;
      frame.inOvertime = node.has(black ? 'OB' : 'OW');
    }
    frames.push(frame);
    if (frames.length > maxMoves + 1) throw Error(`着手は${maxMoves}手まで読み込めます。`);
  }
  return { game, size, files, ranks, frames, names: { B: nodes[0].get('PB')?.[0], W: nodes[0].get('PW')?.[0] } };
}
