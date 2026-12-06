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
    <div id="commentary-preview" tabindex="0" aria-label="解説"></div>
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
          <button type="button" id="insert-passage" class="commentary-primary">挿入</button>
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
        <div class="commentary-field"><textarea id="passage-text" aria-label="文章" rows="4" maxlength="20000"></textarea></div>
        <button type="button" id="insert-link">手数リンクを挿入</button>
        <section class="commentary-board-operation" id="board-operation" aria-labelledby="board-operation-title">
          <h3 id="board-operation-title">盤図操作 <span class="commentary-board-hint">（盤クリックでも可）</span></h3>
          <div class="commentary-coordinate-row">
            <label class="commentary-field"><input id="passage-jump" type="text" inputmode="numeric" aria-label="頭出し先の手数"><span>手目</span></label>
            <label class="commentary-field"><input id="passage-file" type="text" maxlength="8"><span>筋</span></label>
            <label class="commentary-field"><input id="passage-rank" type="text" maxlength="8"><span>段</span></label>
          </div>
          <div class="commentary-actions commentary-board-actions">
            <select id="reuse-board" aria-label="ほかの盤図指定を選ぶ"></select>
            <button type="button" id="clear-board">クリアー</button>
          </div>
        </section>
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
let pieceIndex = 0;
let board;
let pickedPoint;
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
  return model.pieces[pieceIndex];
}

function moveTo(step, link) {
  current = step;
  paint(true, link);
}

function paint(reveal = false, link) {
  activateNotes(current);
  const matches = notes.filter(note => note.steps.includes(current));
  const marked = link?.closest('[data-replay-file], [data-replay-rank]')
    ?? matches.find(note => note.node.dataset.replayFile || note.node.dataset.replayRank)?.node;
  const guide = marked && board.resolve(marked.dataset.replayFile, marked.dataset.replayRank);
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
  const piece = selected();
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
  const badLocations = [...preview.querySelectorAll('[data-replay-file], [data-replay-rank]')]
    .some(node => !board.resolve(node.dataset.replayFile, node.dataset.replayRank));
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
  const point = event.target.closest('button[data-edit-piece]');
  if (point) {
    pieceIndex = Number(point.dataset.editPiece);
    panel = 'editor';
    updatePanels();
    refresh(true);
    const target = selected() ? textField : get('insert-passage');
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
  const piece = selected();
  const id = piece ? editorIds.get(piece) : endEditorId;
  get('insert-passage').textContent = `✏︎ #${id} の前に挿入`;
  get('remove-passage').textContent = `✏︎ #${id} 削除`;
  get('remove-passage').disabled = !piece;
  fields.hidden = !piece;
  if (!piece) {
    selectBoardPoint();
    if (focus) get('insert-passage').focus({ preventScroll: true });
    return;
  }
  const heading = piece.kind === 'heading';
  const annotated = piece.kind !== 'markdown';
  get('passage-legend').textContent = `#${id} 編集`;
  get('passage-heading').checked = heading;
  get('passage-heading').disabled = !annotated;
  get('passage-step-label').textContent = heading ? '手目の見出し' : '手目の解説';
  get('passage-step-row').hidden = !annotated;
  textField.value = piece.text;
  get('passage-steps').value = piece.at.join(', ');
  get('passage-jump').value = piece.jump ?? '';
  get('passage-file').value = piece.file ?? '';
  get('passage-rank').value = piece.rank ?? '';
  selectBoardPoint(piece.file, piece.rank);
  get('board-operation').hidden = !annotated;
  updateBoardChoices(piece);
  get('insert-link').disabled = piece.kind !== 'text';
  if (focus) textField.focus({ preventScroll: true });
}

function refresh(focus = false, reset = false) {
  for (const piece of model.pieces) {
    if (!editorIds.has(piece)) editorIds.set(piece, nextEditorId++);
  }
  endEditorId ??= nextEditorId++;
  updateForm(focus);
  renderPreview(reset, focus);
}

get('insert-passage').addEventListener('click', () => {
  const after = selected();
  const piece = emptyPiece();
  if (after?.kind === 'text' && after.paragraphStart) {
    piece.paragraphStart = true;
    after.paragraphStart = false;
  }
  model.pieces.splice(pieceIndex, 0, piece);
  refresh(true);
});
get('passage-heading').addEventListener('change', event => {
  const piece = selected();
  if (event.target.checked && piece.at.length > 1) {
    event.target.checked = false;
    get('field-status').textContent = '見出しの手数は１つです。';
    return;
  }
  piece.kind = event.target.checked ? 'heading' : 'text';
  piece.continuesHeading = false;
  if (!event.target.checked) {
    piece.paragraphStart = false;
    const next = model.pieces[pieceIndex + 1];
    if (next?.kind === 'text') next.paragraphStart = false;
  }
  refresh();
});
get('article-title').addEventListener('input', event => {
  model.title = event.target.value;
  renderPreview();
});

function editPiece() {
  const piece = selected();
  piece.text = textField.value;
  const stepsField = get('passage-steps');
  const parts = stepsField.value.trim().split(/[\s,、]+/).filter(Boolean);
  const validSteps = parts.every(step => /^\d+$/.test(step) && Number.isSafeInteger(Number(step)))
    && (piece.kind !== 'heading' || parts.length <= 1);
  stepsField.setAttribute('aria-invalid', String(!validSteps));
  if (validSteps) piece.at = [...new Set(parts.map(Number))];
  const jumpField = get('passage-jump');
  const jump = jumpField.value.trim();
  const validJump = !jump || (/^\d+$/.test(jump) && Number.isSafeInteger(Number(jump)));
  jumpField.setAttribute('aria-invalid', String(!validJump));
  if (validJump) piece.jump = jump ? Number(jump) : undefined;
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
for (const id of ['passage-text', 'passage-steps', 'passage-jump']) get(id).addEventListener('input', editPiece);
function selectBoardPoint(file, rank) {
  const point = board.resolve(file?.trim(), rank?.trim())?.point;
  pickedPoint = point >= 0 ? point : undefined;
  board.selectPoint(pickedPoint);
}
for (const id of ['passage-file', 'passage-rank']) get(id).addEventListener('input', () => {
  selectBoardPoint(get('passage-file').value, get('passage-rank').value);
  editPiece();
});
get('use-position').addEventListener('click', () => {
  get('passage-steps').value = String(current);
  editPiece();
});
function updateBoardChoices(currentPiece) {
  const select = get('reuse-board');
  const used = new Set();
  const choices = [];
  for (const [index, piece] of model.pieces.entries()) {
    const { jump, file, rank } = piece;
    if (piece === currentPiece || (jump == null && !file && !rank)) continue;
    const key = JSON.stringify([jump ?? null, file ?? '', rank ?? '']);
    if (used.has(key)) continue;
    used.add(key);
    const label = `#${editorIds.get(piece)}  ${jump ?? '—'}手目・${file ?? '—'}筋・${rank ?? '—'}段`;
    choices.push(new Option(label, String(index)));
  }
  const prompt = new Option(choices.length ? 'ほかの盤図指定を選ぶ' : 'ほかの盤図指定はまだありません', '');
  prompt.disabled = true;
  select.replaceChildren(prompt, ...choices);
  select.value = '';
  select.disabled = !choices.length;
}

function applyBoardOperation({ jump, file, rank }) {
  get('passage-jump').value = jump ?? '';
  get('passage-file').value = file ?? '';
  get('passage-rank').value = rank ?? '';
  selectBoardPoint(file, rank);
  editPiece();
}

get('reuse-board').addEventListener('change', event => {
  if (event.target.value === '') return;
  const piece = model.pieces[Number(event.target.value)];
  if (piece) applyBoardOperation(piece);
  event.target.value = '';
});
get('clear-board').addEventListener('click', () => applyBoardOperation({}));
get('insert-link').addEventListener('click', () => {
  const original = selected();
  const start = textField.selectionStart, end = textField.selectionEnd;
  const before = original.text.slice(0, start);
  const picked = original.text.slice(start, end);
  const after = original.text.slice(end);
  const jump = original.jump ?? current;
  const link = { ...original, text: picked || `${jump}手目`, jump, paragraphStart: !before && original.paragraphStart };
  editorIds.set(link, editorIds.get(original));
  model.pieces.splice(pieceIndex, 1, ...(before ? [{ ...original, text: before }] : []), link,
    ...(after ? [{ ...original, text: after, paragraphStart: false }] : []));
  pieceIndex += Number(Boolean(before));
  refresh(true);
});
get('remove-passage').addEventListener('click', () => {
  const piece = selected();
  if (!piece) return;
  model.pieces.splice(pieceIndex, 1);
  const next = selected();
  if (piece.kind === 'text' && piece.paragraphStart && next?.kind === 'text') {
    next.paragraphStart = true;
  }
  if (piece.kind === 'heading' && !piece.continuesHeading && next?.kind === 'heading' && next.continuesHeading) {
    next.continuesHeading = false;
  }
  refresh(true);
});

function mountBoard() {
  board = mountCommentaryBoard(get('board-position'), record, {
    icons,
    onPick(point) {
      const piece = selected();
      if (piece && piece.kind !== 'markdown') {
        applyBoardOperation({ jump: current, ...board.coordinates(point) });
      } else {
        pickedPoint = point;
        board.selectPoint(point);
      }
    },
  });
  board.selectPoint(pickedPoint);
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
    pickedPoint = undefined;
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
    pieceIndex = 0;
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
