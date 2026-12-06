import { mountCommentaryBoard } from './commentary-board.js';
import { emptyPiece, readCommentary, renderCommentary, replayKey, writeCommentary } from './commentary-markdown.js';
import { parseCsa, parseSgf } from './commentary-records.js';
import { samples } from './commentary-samples.js';
import { linkedPositionNotes, positionNotes } from './position-notes.js';
import { addReplayNavigation, replayKeyframes, seekReplay } from './replay-navigation.js';

const app = document.querySelector('[data-commentary-app]');
const game = app.dataset.commentaryApp;
const isShogi = game === 'shogi';
const format = isShogi ? 'CSA' : 'SGF';
const parseRecord = isShogi ? parseCsa : parseSgf;
const desktop = matchMedia('(min-width: 1050px)');
const maxInput = 1_000_000;

app.innerHTML = `
  <section class="commentary-panel commentary-board-panel" aria-labelledby="board-title">
    <div class="commentary-panel-head">
      <h2 id="board-title">盤図</h2>
      ${isShogi ? '<button type="button" id="piece-mode" aria-pressed="false">アイコン表示</button>' : ''}
    </div>
    <figure id="replay-board" data-replay-key="game" data-replay-format="1">
      <div id="board-position"></div><div id="board-navigation"></div>
      <figcaption id="move-label"></figcaption>
    </figure>
  </section>
  <div class="commentary-tabs" role="group" aria-label="表示するパネル">
    <button type="button" id="show-preview" aria-controls="preview-panel" aria-pressed="true">解説</button>
    <button type="button" id="show-editor" aria-controls="editor-panel" aria-pressed="false">編集</button>
  </div>
  <section class="commentary-panel commentary-preview-panel" id="preview-panel" aria-labelledby="preview-title">
    <div class="commentary-panel-head"><h2 id="preview-title">解説プレビュー</h2><span class="commentary-edit-hint">鉛筆番号で文章を選択</span></div>
    <div id="commentary-preview" tabindex="0" aria-label="解説本文"></div>
  </section>
  <section class="commentary-panel commentary-editor-panel" id="editor-panel" aria-labelledby="editor-title">
    <div class="commentary-panel-head"><h2 id="editor-title">解説を書く</h2></div>
    <div class="commentary-editor-body">
      <section class="commentary-editor-group commentary-editor-group--title" aria-labelledby="article-title-label">
        <label class="commentary-field">
          <span class="commentary-editor-group-title" id="article-title-label">記事タイトル</span>
          <input id="article-title" type="text" maxlength="200">
        </label>
      </section>
      <section class="commentary-editor-group commentary-editor-group--add" aria-labelledby="edit-structure-title">
        <h3 class="commentary-editor-group-title" id="edit-structure-title">挿入・削除</h3>
        <div class="commentary-actions">
          <button type="button" id="insert-paragraph" class="commentary-primary">段落挿入</button>
          <button type="button" id="insert-passage">本文挿入</button>
          <button type="button" id="remove-passage">削除</button>
        </div>
      </section>
      <fieldset id="passage-fields">
        <legend id="passage-legend">編集</legend>
        <label class="commentary-heading-toggle"><input id="passage-heading" type="checkbox">見出しにする</label>
        <div class="commentary-move-field" id="passage-step-row">
          <label class="commentary-field commentary-step-label">
            <input id="passage-steps" type="text" inputmode="numeric" aria-labelledby="passage-step-label">
            <span id="passage-step-label">手目の解説</span>
          </label>
          <button type="button" id="use-position">表示中の手数</button>
        </div>
        <label class="commentary-field">本文<textarea id="passage-text" rows="4" maxlength="20000"></textarea></label>
        <div class="commentary-field-row">
          <label class="commentary-field">頭出し先<input id="passage-jump" type="number" min="0" step="1"></label>
          <button type="button" id="insert-link">手数リンクを挿入</button>
        </div>
        <details id="point-fields">
          <summary>盤上の場所を指定</summary>
          <div class="commentary-field-row">
            <label class="commentary-field">筋<input id="passage-file" type="text" maxlength="8"></label>
            <label class="commentary-field">段<input id="passage-rank" type="text" maxlength="8"></label>
          </div>
        </details>
        <div class="commentary-actions">
          <button type="button" id="split-paragraph">ここで段落を分ける</button>
          <button type="button" id="merge-paragraph">前の段落とつなぐ</button>
        </div>
      </fieldset>
      <p id="field-status" class="commentary-warning" role="status"></p>
      <details>
        <summary>棋譜を入れ替える（${format}）</summary>
        <label class="commentary-field">棋譜テキスト<textarea id="record-input" rows="7" maxlength="${maxInput}" spellcheck="false"></textarea></label>
        <label class="commentary-field">ファイルから開く<input id="record-file" type="file" accept=".${format.toLowerCase()},.txt,text/plain"></label>
        <div class="commentary-actions">
          <button type="button" id="load-record">この棋譜を読み込む</button>
          <button type="button" id="sample-record">サンプル棋譜</button>
        </div>
        <p id="record-status" class="commentary-message" role="status"></p>
      </details>
      <details>
        <summary>解説Markdownの読み込み・書き出し</summary>
        <label class="commentary-field">解説Markdown<textarea id="markdown-input" rows="7" maxlength="${maxInput}" spellcheck="false"></textarea></label>
        <div class="commentary-actions">
          <button type="button" id="load-markdown">この解説を読み込む</button>
          <button type="button" id="copy-markdown">現在の解説をコピー</button>
          <button type="button" id="download-markdown">Markdownを保存</button>
        </div>
        <p id="markdown-status" class="commentary-message" role="status"></p>
      </details>
    </div>
  </section>`;

const get = id => document.getElementById(id);
const preview = get('commentary-preview');
const editor = get('editor-panel');
const textField = get('passage-text');
const fields = get('passage-fields');
const recordInput = get('record-input');
const markdownInput = get('markdown-input');
let record = parseRecord(samples[game].record);
let model = readCommentary(samples[game].notes);
let editorIds = new WeakMap();
let nextEditorId = 1;
let endEditorId;
let current = 0;
let blockIndex = 0;
let pieceIndex = 0;
let board;
let icons = isShogi && document.cookie.split(';').some(value => value.trim() === 'warabenture_shogi_pieces=icons');
let slider;
let notes = [];
let activateNotes = () => {};
let keyframeSignature;
let panel = 'preview';

function updatePanels() {
  get('preview-panel').hidden = !desktop.matches && panel !== 'preview';
  editor.hidden = !desktop.matches && panel !== 'editor';
  for (const name of ['preview', 'editor']) get(`show-${name}`).setAttribute('aria-pressed', String(panel === name));
}
for (const name of ['preview', 'editor']) get(`show-${name}`).addEventListener('click', () => {
  panel = name;
  updatePanels();
  if (name === 'preview') paint();
});
desktop.addEventListener('change', updatePanels);

function selected() {
  const block = model.blocks[blockIndex];
  return [block, block?.pieces[pieceIndex]];
}

function moveTo(step, link) {
  current = step;
  paint(true, link);
}

function paint(reveal = false, link) {
  activateNotes(current);
  const matches = notes.filter(note => note.steps.includes(current));
  const marked = (link && matches.find(note => note.node.contains(link)))
    ?? matches.find(note => note.node.dataset.replayFile || note.node.dataset.replayRank);
  const guide = marked && board.resolve(marked.node.dataset.replayFile, marked.node.dataset.replayRank);
  board.show(current, guide);
  get('move-label').textContent = record.frames[current].label;
  slider?.setAttribute('aria-valuetext', record.frames[current].label);
  if (!reveal || !desktop.matches) return;
  const area = preview.getBoundingClientRect();
  const visible = node => {
    const bounds = node.getBoundingClientRect();
    return bounds.top >= area.top + 8 && bounds.bottom <= area.bottom - 8;
  };
  const prose = matches.filter(note => !note.heading);
  const target = link ?? prose.find(note => visible(note.node))?.node ?? prose[0]?.node ?? matches[0]?.node;
  if (target && !visible(target)) preview.scrollTop += target.getBoundingClientRect().top - area.top - 14;
}

function rebuildNavigation(keyframes) {
  const wrapper = get('board-navigation');
  const back = document.createElement('button');
  const forward = document.createElement('button');
  for (const [button, label, text, delta] of [[back, '前の局面', '◀', -1], [forward, '次の局面', '▶', 1]]) {
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', () => seekReplay(slider, current + delta));
  }
  slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(record.frames.length - 1);
  slider.step = '1';
  slider.value = String(current);
  slider.setAttribute('aria-label', '盤の局面');
  wrapper.replaceChildren(back, forward, slider);
  addReplayNavigation(slider, back, forward, keyframes, { labelFor: step => record.frames[step].label });
  const updateButtons = () => {
    back.disabled = Number(slider.value) === 0;
    forward.disabled = Number(slider.value) === record.frames.length - 1;
  };
  updateButtons();
  slider.addEventListener('input', () => {
    updateButtons();
    moveTo(Number(slider.value));
  });
}

function renderPreview(reset = false, revealSelection = false) {
  const scroll = preview.scrollTop;
  const [, piece] = selected();
  preview.innerHTML = renderCommentary(model, piece, editorIds, endEditorId);
  if (!reset) preview.scrollTop = scroll;
  notes = linkedPositionNotes(preview, replayKey);
  activateNotes = positionNotes(notes);
  const keyframes = replayKeyframes(notes.filter(note => note.heading).flatMap(note => note.steps),
    { min: 0, max: record.frames.length - 1 });
  const signature = JSON.stringify([record.frames.length, keyframes]);
  if (reset) current = keyframes[0] ?? 0;
  if (reset || keyframeSignature !== signature) {
    keyframeSignature = signature;
    rebuildNavigation(keyframes);
  }
  const invalid = new Set();
  for (const note of notes) for (const step of note.steps) if (step >= record.frames.length) invalid.add(step);
  for (const link of preview.querySelectorAll('a[data-replay-ply]')) if (Number(link.dataset.replayPly) >= record.frames.length) {
    invalid.add(Number(link.dataset.replayPly));
    link.setAttribute('aria-disabled', 'true');
  }
  const badLocations = notes.some(({ node }) => (node.dataset.replayFile || node.dataset.replayRank)
    && !board.resolve(node.dataset.replayFile, node.dataset.replayRank));
  get('field-status').textContent = [
    invalid.size && `棋譜の範囲外の手数があります（${[...invalid].join('、')}）。`,
    badLocations && '盤にない筋または段を指定した解説があります。',
  ].filter(Boolean).join(' ');
  paint(reset);
  if (revealSelection && desktop.matches) {
    const mark = preview.querySelector('.commentary-edit-mark[aria-current="true"]')?.getBoundingClientRect();
    const area = preview.getBoundingClientRect();
    if (mark && (mark.top < area.top + 8 || mark.bottom > area.bottom - 8)) {
      preview.scrollTop += mark.top - area.top - area.height / 3;
    }
  }
}

preview.addEventListener('click', event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const point = event.target.closest('button[data-edit-block][data-edit-piece]');
  if (point) {
    blockIndex = Number(point.dataset.editBlock);
    pieceIndex = Number(point.dataset.editPiece);
    panel = 'editor';
    updatePanels();
    refresh(true);
    const [, piece] = selected();
    const target = piece ? textField : get('insert-paragraph');
    target.scrollIntoView({ block: 'nearest' });
    return;
  }
  const link = event.target.closest('a[data-replay-ply][href="#replay-board"]');
  if (!link) return;
  event.preventDefault();
  if (link.hasAttribute('aria-disabled')) return;
  seekReplay(slider, Number(link.dataset.replayPly));
  paint(true, link);
  if (!desktop.matches) {
    slider.focus({ preventScroll: true });
    get('replay-board').scrollIntoView({ block: 'start' });
  }
});

function updateForm(focus = false) {
  const [block, piece] = selected();
  const id = piece ? editorIds.get(piece) : endEditorId;
  get('insert-paragraph').textContent = `✏︎ #${id} の前に段落挿入`;
  get('insert-passage').textContent = `✏︎ #${id} の前に本文挿入`;
  get('remove-passage').textContent = `✏︎ #${id} 削除`;
  get('remove-passage').disabled = !piece;
  fields.hidden = !piece;
  if (!piece) {
    if (focus) get('insert-paragraph').focus({ preventScroll: true });
    return;
  }
  const paragraph = block.kind === 'paragraph';
  const heading = block.kind === 'heading';
  const annotated = block.kind !== 'markdown';
  get('passage-legend').textContent = `#${id} 編集`;
  get('passage-heading').checked = heading;
  get('passage-heading').disabled = !annotated || block.pieces.length !== 1;
  get('passage-step-label').textContent = heading ? '手目の見出し' : '手目の解説';
  get('passage-step-row').hidden = !annotated;
  textField.value = piece.text;
  get('passage-steps').value = piece.at.join(', ');
  get('passage-jump').value = piece.jump ?? '';
  get('passage-file').value = piece.file ?? '';
  get('passage-rank').value = piece.rank ?? '';
  get('point-fields').open ||= Boolean(piece.file || piece.rank);
  for (const id of ['passage-steps', 'use-position', 'passage-jump', 'point-fields', 'passage-file', 'passage-rank']) get(id).disabled = !annotated;
  get('insert-link').disabled = !paragraph;
  get('split-paragraph').disabled = !paragraph || pieceIndex === 0;
  get('merge-paragraph').disabled = !paragraph || model.blocks[blockIndex - 1]?.kind !== 'paragraph';
  if (focus) textField.focus({ preventScroll: true });
}

function refresh(focus = false, reset = false) {
  for (const block of model.blocks) for (const piece of block.pieces) {
    if (!editorIds.has(piece)) editorIds.set(piece, nextEditorId++);
  }
  endEditorId ??= nextEditorId++;
  updateForm(focus);
  renderPreview(reset, focus);
}

function insertParagraph() {
  const [block] = selected();
  if (block?.kind === 'paragraph' && pieceIndex > 0) {
    const following = block.pieces.splice(pieceIndex);
    model.blocks.splice(++blockIndex, 0, { kind: 'paragraph', pieces: following });
  }
  pieceIndex = 0;
  model.blocks.splice(blockIndex, 0, { kind: 'paragraph', pieces: [emptyPiece()] });
  refresh(true);
}
get('insert-paragraph').addEventListener('click', insertParagraph);
get('insert-passage').addEventListener('click', () => {
  let [block] = selected();
  if (!block && model.blocks.at(-1)?.kind === 'paragraph') {
    block = model.blocks[--blockIndex];
    pieceIndex = block.pieces.length;
  }
  if (block?.kind !== 'paragraph') return insertParagraph();
  block.pieces.splice(pieceIndex, 0, emptyPiece());
  refresh(true);
});
get('passage-heading').addEventListener('change', event => {
  const [block, piece] = selected();
  if (event.target.checked && piece.at.length > 1) {
    event.target.checked = false;
    get('field-status').textContent = '見出しの手数は１つです。';
    return;
  }
  block.kind = event.target.checked ? 'heading' : 'paragraph';
  refresh();
});
get('article-title').addEventListener('input', event => {
  model.title = event.target.value;
  renderPreview();
});

function editPiece() {
  const [block, piece] = selected();
  piece.text = textField.value;
  const stepsField = get('passage-steps');
  const parts = stepsField.value.trim().split(/[\s,、]+/).filter(Boolean);
  const validSteps = parts.every(step => /^\d+$/.test(step) && Number.isSafeInteger(Number(step)))
    && (block.kind !== 'heading' || parts.length <= 1);
  stepsField.setAttribute('aria-invalid', String(!validSteps));
  if (validSteps) piece.at = [...new Set(parts.map(Number))];
  const jumpField = get('passage-jump');
  const validJump = jumpField.validity.valid && (!jumpField.value || Number.isSafeInteger(Number(jumpField.value)));
  jumpField.setAttribute('aria-invalid', String(!validJump));
  if (validJump) piece.jump = jumpField.value === '' ? undefined : Number(jumpField.value);
  for (const axis of ['file', 'rank']) {
    const input = get(`passage-${axis}`);
    const value = input.value.trim();
    const valid = !value || /^[\p{L}\p{N}]{1,8}$/u.test(value);
    input.setAttribute('aria-invalid', String(!valid));
    if (valid) piece[axis] = value || undefined;
  }
  renderPreview(false, true);
  if (!validSteps || !validJump) get('field-status').textContent = '手数は０以上の整数で指定してください。見出しの手数は１つです。';
}
for (const id of ['passage-text', 'passage-steps', 'passage-jump', 'passage-file', 'passage-rank']) get(id).addEventListener('input', editPiece);
get('use-position').addEventListener('click', () => {
  get('passage-steps').value = String(current);
  editPiece();
});
get('insert-link').addEventListener('click', () => {
  const [block, original] = selected();
  const start = textField.selectionStart, end = textField.selectionEnd;
  const before = original.text.slice(0, start);
  const picked = original.text.slice(start, end);
  const after = original.text.slice(end);
  const jump = original.jump ?? current;
  const link = { ...original, text: picked || `${jump}手目`, jump };
  editorIds.set(link, editorIds.get(original));
  block.pieces.splice(pieceIndex, 1, ...(before ? [{ ...original, text: before }] : []), link,
    ...(after ? [{ ...original, text: after }] : []));
  pieceIndex += Number(Boolean(before));
  refresh(true);
});
get('split-paragraph').addEventListener('click', () => {
  const [block] = selected();
  const pieces = block.pieces.splice(pieceIndex);
  model.blocks.splice(++blockIndex, 0, { kind: 'paragraph', pieces });
  pieceIndex = 0;
  refresh(true);
});
get('merge-paragraph').addEventListener('click', () => {
  const [block] = selected();
  const before = model.blocks[blockIndex - 1];
  pieceIndex += before.pieces.length;
  before.pieces.push(...block.pieces);
  model.blocks.splice(blockIndex--, 1);
  refresh(true);
});

get('remove-passage').addEventListener('click', () => {
  const [block] = selected();
  if (!block) return;
  block.pieces.splice(pieceIndex, 1);
  if (!block.pieces.length) {
    model.blocks.splice(blockIndex, 1);
    pieceIndex = 0;
  }
  pieceIndex = Math.max(0, Math.min(pieceIndex, (model.blocks[blockIndex]?.pieces.length ?? 1) - 1));
  refresh(true);
});

function mountBoard() {
  board = mountCommentaryBoard(get('board-position'), record, icons);
  get('piece-mode')?.setAttribute('aria-pressed', String(icons));
}
get('piece-mode')?.addEventListener('click', () => {
  icons = !icons;
  document.cookie = `warabenture_shogi_pieces=${icons ? 'icons' : 'kanji'}; Max-Age=31536000; Path=/; SameSite=Lax`;
  mountBoard();
  paint();
});
function loadRecord() {
  try {
    if (recordInput.value.length > maxInput) throw Error('棋譜テキストは100万文字までです。');
    record = parseRecord(recordInput.value);
    mountBoard();
    renderPreview(true);
    get('record-status').textContent = `${record.frames.length - 1}手の棋譜を読み込んだ。`;
  } catch (error) {
    get('record-status').textContent = error.message;
  }
}
get('load-record').addEventListener('click', loadRecord);
get('sample-record').addEventListener('click', () => {
  recordInput.value = samples[game].record;
  loadRecord();
});
let fileRead = 0;
get('record-file').addEventListener('change', async event => {
  const request = ++fileRead;
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > maxInput) throw Error('棋譜ファイルは1 MBまでです。');
    const bytes = await file.arrayBuffer();
    if (request !== fileRead) return;
    let source;
    try { source = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { source = new TextDecoder('shift_jis', { fatal: true }).decode(bytes); }
    recordInput.value = source;
    loadRecord();
  } catch (error) {
    if (request === fileRead) get('record-status').textContent = error.message;
  }
});

get('load-markdown').addEventListener('click', () => {
  try {
    if (markdownInput.value.length > maxInput) throw Error('解説Markdownは100万文字までです。');
    model = readCommentary(markdownInput.value);
    editorIds = new WeakMap();
    nextEditorId = 1;
    endEditorId = undefined;
    blockIndex = pieceIndex = 0;
    get('article-title').value = model.title;
    refresh(false, true);
    get('markdown-status').textContent = '解説を読み込んだ。';
  } catch (error) {
    get('markdown-status').textContent = error.message;
  }
});
get('copy-markdown').addEventListener('click', async () => {
  markdownInput.value = writeCommentary(model);
  try {
    await navigator.clipboard.writeText(markdownInput.value);
    get('markdown-status').textContent = '現在の解説Markdownをコピーした。';
  } catch {
    markdownInput.focus();
    markdownInput.select();
    get('markdown-status').textContent = '選択した解説Markdownをコピーしてください。';
  }
});
get('download-markdown').addEventListener('click', () => {
  const objectUrl = URL.createObjectURL(new Blob([writeCommentary(model)], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${game}-commentary.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
});

recordInput.value = samples[game].record;
markdownInput.value = samples[game].notes;
get('article-title').value = model.title;
updatePanels();
mountBoard();
refresh(false, true);
