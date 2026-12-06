import markdownIt from './markdown-it-15.esm.min.js';

export const boardId = 'replay-board';
export const replayKey = 'game';
const coordinate = String.raw`[\p{L}\p{N}]{1,8}`;
const spanStart = new RegExp(String.raw`^<span data-replay-at="(game:\d+(?: game:\d+)*|)"(?: data-replay-file="(${coordinate})")?(?: data-replay-rank="(${coordinate})")?>`, 'u');
const linkStart = /^<a href="#replay-board" data-replay-ply="(\d+)">/;
const markdown = markdownIt('commonmark', { html: false }).disable('image');
const previewPointStart = /^<commentary-point (\d+)-(\d+)\/>/;

// No arbitrary HTML is passed through. Only the exact inline syntax used by the editor is accepted.
markdown.inline.ruler.before('html_inline', 'commentary_tag', (state, silent) => {
  if (state.src[state.pos] !== '<') return false;
  const remain = state.src.slice(state.pos);
  const match = spanStart.exec(remain) || linkStart.exec(remain) || /^<\/(?:a|span)>/.exec(remain);
  if (!match) return false;
  if (!silent) {
    const token = state.push('commentary_tag', '', 0);
    token.content = match[0];
    token.meta = { start: state.pos, end: state.pos + match[0].length };
  }
  state.pos += match[0].length;
  return true;
});
markdown.renderer.rules.commentary_tag = (tokens, index) => tokens[index].content;
markdown.inline.ruler.before('html_inline', 'commentary_point', (state, silent) => {
  if (!state.env.editModel || state.src[state.pos] !== '<') return false;
  const point = previewPointStart.exec(state.src.slice(state.pos));
  if (!point) return false;
  const [, blockIndex, pieceIndex] = point;
  if (!state.env.editModel.blocks[blockIndex]?.pieces[pieceIndex]) return false;
  if (!silent) state.push('commentary_point', '', 0).meta = { blockIndex, pieceIndex };
  state.pos += point[0].length;
  return true;
});
markdown.renderer.rules.commentary_point = (tokens, index, _, env) => {
  const { blockIndex, pieceIndex } = tokens[index].meta;
  const block = env.editModel.blocks[blockIndex];
  const piece = block.pieces[pieceIndex];
  const active = piece === env.selectedPiece;
  const id = env.editorIds.get(piece);
  const excerpt = commentaryExcerpt(piece);
  const kind = block.kind === 'heading' ? '見出し' : '文章';
  return editMark(blockIndex, pieceIndex, id, `${kind}を編集「${excerpt}」`, active);
};

function editMark(blockIndex, pieceIndex, id, description, active) {
  const label = markdown.utils.escapeHtml(`#${id} ${description}`);
  return `<button type="button" id="commentary-edit-${id}" class="commentary-edit-mark" data-edit-block="${blockIndex}" data-edit-piece="${pieceIndex}" aria-label="${label}" title="${label}"${active ? ' aria-current="true"' : ''}>#${id}</button>`;
}

export function emptyPiece(text = '', at = []) { return { text, at }; }

function readPieces(text) {
  const tags = markdown.parseInline(text, {})[0].children.filter(token => token.type === 'commentary_tag');
  let scope = null;
  let link = null;
  let start = 0;
  const pieces = [];
  const append = end => {
    if (end > start) pieces.push({ text: text.slice(start, end), at: scope?.at || [],
      file: scope?.file, rank: scope?.rank, jump: link ?? undefined });
  };
  for (const { content, meta } of tags) {
    append(meta.start);
    const span = spanStart.exec(content);
    const anchor = linkStart.exec(content);
    if (span && !scope && link === null) scope = {
      at: span[1].split(' ').filter(Boolean).map(point => Number(point.slice(replayKey.length + 1))),
      file: span[2], rank: span[3],
    };
    else if (content === '</span>' && scope && link === null) scope = null;
    else if (anchor && link === null) link = Number(anchor[1]);
    else if (content === '</a>' && link !== null) link = null;
    else throw Error('手数の囲み、またはリンクの書式を確認してください。');
    start = meta.end;
  }
  if (scope || link !== null) throw Error('手数の囲み、またはリンクの終了タグがありません。');
  append(text.length);
  if (pieces.some(piece => !piece.at.every(Number.isSafeInteger) || (piece.jump != null && !Number.isSafeInteger(piece.jump)))) {
    throw Error('解説Markdownの手数が大きすぎます。');
  }
  return pieces.length ? pieces : [emptyPiece()];
}

export function readCommentary(source) {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const tokens = markdown.parse(text, {});
  const lines = text.split('\n');
  let title = '';
  const blocks = [];
  for (const [index, token] of tokens.entries()) {
    if (token.level !== 0 || !token.map) continue;
    if (token.type === 'heading_open' || token.type === 'paragraph_open') {
      const inline = tokens[index + 1].content;
      if (token.tag === 'h1' && !title && !blocks.length) title = inline;
      else blocks.push({
        kind: token.type === 'heading_open' ? 'heading' : 'paragraph',
        level: Number(token.tag.slice(1)) || undefined,
        pieces: readPieces(inline),
      });
    } else {
      const raw = lines.slice(token.map[0], token.map[1]).join('\n');
      blocks.push({ kind: 'markdown', pieces: [emptyPiece(raw)] });
    }
  }
  return { title, blocks };
}

function writePiece(piece) {
  let text = piece.text.replaceAll('<', '&lt;');
  const singleLine = piece.at.length || piece.jump != null || piece.file || piece.rank;
  if (singleLine) text = text.replace(/\r?\n/g, ' ');
  if (piece.jump != null) text = `<a href="#${boardId}" data-replay-ply="${piece.jump}">${text}</a>`;
  if (piece.at.length || piece.file || piece.rank) {
    const file = piece.file ? ` data-replay-file="${piece.file}"` : '';
    const rank = piece.rank ? ` data-replay-rank="${piece.rank}"` : '';
    text = `<span data-replay-at="${piece.at.map(step => `${replayKey}:${step}`).join(' ')}"${file}${rank}>${text}</span>`;
  }
  return text;
}

function serialize(model, editing = false) {
  const blocks = model.blocks.map((block, blockIndex) => {
    const text = block.pieces.map((piece, pieceIndex) => {
      const source = writePiece(piece);
      if (!editing) return source;
      const separator = block.kind === 'markdown' && source.trim() ? '\n\n' : '';
      // A trailing Markdown escape must not consume the next piece's edit marker.
      const text = pieceIndex < block.pieces.length - 1 ? source.replace(/(?<!\\)((?:\\\\)*)\\$/, '$1&#92;') : source;
      return `<commentary-point ${blockIndex}-${pieceIndex}/>` + separator + text;
    }).join('');
    if (!text.trim()) return '';
    if (block.kind === 'heading') return `${'#'.repeat(block.level || 2)} ${text.replace(/\r?\n/g, ' ')}`;
    return text;
  });
  const title = model.title.trim().replace(/[\r\n]+/g, ' ').replaceAll('<', '&lt;');
  return [title && `# ${title}`, ...blocks].filter(Boolean).join('\n\n') + '\n';
}

export function writeCommentary(model) {
  return serialize(model);
}

export function renderCommentary(model, selectedPiece, editorIds, endId) {
  const prose = markdown.render(serialize(model, true), { editModel: model, selectedPiece, editorIds });
  const end = editMark(model.blocks.length, 0, endId, '末尾を選択', !selectedPiece);
  return `${prose}<p class="commentary-end-point">${end}<span>末尾</span></p>`;
}

function commentaryExcerpt(piece) {
  const source = piece.text.trim().replace(/\s+/g, ' ');
  const text = markdown.parseInline(source, {})[0].children
    .filter(token => token.type === 'text' || token.type === 'code_inline')
    .map(token => token.content).join('').trim();
  if (!text) return '空の文章';
  const letters = [...text];
  if (letters.length <= 22) return text;
  return `${letters.slice(0, 22).join('')}…`;
}
