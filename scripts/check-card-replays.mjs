import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseSgf } from '../docs/assets/commentary-records.js';
import { readCommentary } from '../docs/assets/vendor/kifuwarabe-studio-0.4.0/shared/commentary-markdown.js';
const root = fileURLToPath(new URL('../docs/go/', import.meta.url));
let cards = 0, timelines = 0, comparisons = 0, staticBoards = 0, moves = 0;
for (const kind of ['lessons', 'tactics']) {
  for (const entry of await readdir(path.join(root, kind), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const html = await readFile(path.join(root, kind, entry.name, 'index.html'), 'utf8');
    cards++;
    const linkedReplays = [...html.matchAll(/<div\b[^>]*\bdata-article-replay="go"[^>]*>/g)];
    if (linkedReplays.length) {
      const base = new URL(`https://card-replay.test/go/${kind}/${entry.name}/`);
      const readReference = async (tag, name) => {
        const href = tag.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1];
        assert(href, `Missing ${name} in ${base.pathname}`);
        const target = new URL(href, base);
        assert.equal(target.origin, base.origin, `External ${name} in ${base.pathname}`);
        return readFile(path.join(root, '..', '.' + target.pathname), 'utf8');
      };
      for (const [tag] of linkedReplays) {
        const record = parseSgf(await readReference(tag, 'data-kifu'));
        assert(record.frames.length > 1, `Empty replay in ${base.pathname}`);
        assert(record.frames.every(frame => frame.point === null || frame.board[frame.point]),
          `Self-capture in ${base.pathname}`);
        const text = await readReference(tag, 'data-commentary');
        assert(readCommentary(text).pieces.length, `Empty commentary in ${base.pathname}`);
        const plies = [...text.matchAll(/\bdata-replay-at="game:(\d+)"/g)];
        assert(plies.length && plies.every(([, ply]) => Number(ply) < record.frames.length),
          `Invalid commentary ply in ${base.pathname}`);
        timelines++;
        moves += record.frames.slice(1).filter(frame => frame.point !== null).length;
      }
      continue;
    }
    assert(html.includes('盤図の使い方') && html.includes('マークダウン盤面図の凡例'));
    const payloads = [...html.matchAll(/<script type="application\/json" id="(card-replay-\d+)">(.*?)<\/script>/gs)];
    if (!payloads.length) {
      assert(!html.includes('class="go-replay"'), `Missing replay data in ${kind}/${entry.name}`);
      if (html.includes('class="go-comparison"')) comparisons++;
      else {
        assert(html.includes('class="go-board') && html.includes('class="go-text"'), `Missing static board in ${kind}/${entry.name}`);
        staticBoards++;
      }
    }
    for (const [, id, payload] of payloads) {
      assert(html.includes(`data-replay-id="${id}"`));
      const data = JSON.parse(payload);
      assert.equal(data.frames.length, data.moves.length + 1);
      const n = data.size;
      const adjacent = p => [p % n ? p - 1 : -1, p % n < n - 1 ? p + 1 : -1, p >= n ? p - n : -1, p < n * (n - 1) ? p + n : -1].filter(x => x >= 0);
      for (let i = 0; i < data.moves.length; i++) {
        const before = data.frames[i], expected = data.frames[i + 1], move = data.moves[i];
        assert.equal(before.length, n * n); assert.match(before, /^[.xo]+$/);
        if (move.point === null) { assert.equal(before, expected); continue; }
        const board = [...before], color = move.color === '黒' ? 'x' : 'o', point = move.point;
        assert(Number.isInteger(point) && point >= 0 && point < n * n);
        assert.equal(board[point], '.'); board[point] = color;
        function group(start) {
          const pending = [start], stones = new Set([start]), liberties = new Set();
          while (pending.length) for (const q of adjacent(pending.pop())) {
            if (board[q] === '.') liberties.add(q);
            else if (board[q] === board[start] && !stones.has(q)) { stones.add(q); pending.push(q); }
          }
          return { stones, liberties };
        }
        for (const q of adjacent(point)) if (board[q] !== '.' && board[q] !== color) {
          const enemy = group(q); if (!enemy.liberties.size) for (const s of enemy.stones) board[s] = '.';
        }
        assert(group(point).liberties.size > 0, `Suicide in ${kind}/${entry.name}`);
        assert.equal(board.join(''), expected, `Frame mismatch in ${kind}/${entry.name}, step ${i + 1}`);
        moves++;
      }
      timelines++;
    }
  }
}
console.log(`Verified ${cards} cards: ${timelines} timelines, ${comparisons} comparisons, ${staticBoards} static boards, ${moves} legal non-pass transitions.`);
