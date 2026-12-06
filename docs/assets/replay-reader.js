const desktop = matchMedia('screen and (min-width: 880px) and (min-height: 560px)');
const readers = [];
let queued = false;
let wideLayout = desktop.matches;

function commentBlock(node, parent) {
  while (node && node.parentElement !== parent) node = node.parentElement;
  return node?.matches('h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, table, [data-replay-commentary]') ? node : null;
}

function reveal(reader, link) {
  const pane = reader.pane;
  if (!pane || reader.ply === undefined) return;
  const active = reader.notes.filter(({ node, steps }) => pane.contains(node) && steps.includes(reader.ply));
  for (const { node } of reader.active) node.removeAttribute('data-reader-active');
  for (const { node } of active) node.setAttribute('data-reader-active', '');
  reader.active = active;
  const area = pane.getBoundingClientRect();
  const visible = node => {
    const rect = node.getBoundingClientRect();
    return rect.top >= area.top + 8 && rect.bottom <= area.bottom - 8;
  };
  const prose = active.filter(note => !note.heading);
  const target = (link && pane.contains(link) ? link : null)
    ?? prose.find(note => visible(note.node))?.node
    ?? prose[0]?.node ?? active[0]?.node;
  if (!target || visible(target)) return;
  const text = target.getBoundingClientRect();
  const heading = target.closest('p, ul, ol, blockquote, table')?.previousElementSibling;
  const headingTop = heading?.matches('h2, h3, h4') ? heading.getBoundingClientRect().top : text.top;
  const top = text.bottom - headingTop <= area.height - 24 ? headingTop : text.top;
  pane.scrollTop += top - area.top - 12;
}

function restore(reader) {
  if (!reader.pane) return;
  for (const { node } of reader.active) node.removeAttribute('data-reader-active');
  reader.active = [];
  for (const [node, marker] of reader.moved) marker.replaceWith(node);
  reader.wrapper.remove();
  reader.pane = null;
}

function resizeReader(reader, width, height) {
  const wrapper = reader.wrapper;
  const parent = wrapper.parentElement;
  const style = getComputedStyle(parent);
  const minWidth = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const widthLimit = Math.max(minWidth, document.documentElement.clientWidth - 40);
  const heightLimit = Math.max(reader.baseHeight, window.innerHeight - 24);
  reader.size = {
    width: Math.round(Math.max(minWidth, Math.min(widthLimit, width))),
    height: Math.round(Math.max(reader.baseHeight, Math.min(heightLimit, height))),
  };
  wrapper.style.setProperty('--reader-width', `${reader.size.width}px`);
  wrapper.style.setProperty('--reader-height', `${reader.size.height}px`);
  wrapper.setAttribute('data-resized', '');
}

function addResizeHandle(reader) {
  const wrapper = reader.wrapper;
  const handle = document.createElement('button');
  handle.className = 'replay-reader__resize';
  handle.type = 'button';
  handle.setAttribute('aria-label', '盤図と解説のサイズを変更。矢印キーで調整、Escapeで元に戻す');
  handle.title = 'ドラッグでサイズ調整・ダブルクリックで元に戻す';
  wrapper.append(handle);
  let drag;

  function size() {
    const { width, height } = wrapper.getBoundingClientRect();
    reader.baseHeight ??= height;
    return { width, height };
  }

  function reset() {
    reader.size = null;
    wrapper.removeAttribute('data-resized');
    requestAnimationFrame(() => reveal(reader));
  }

  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = { ...size(), x: event.clientX, y: event.clientY, id: event.pointerId };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    // The left and right edges move together around the article's center.
    resizeReader(reader, drag.width + 2 * (event.clientX - drag.x), drag.height + event.clientY - drag.y);
  });
  handle.addEventListener('lostpointercapture', () => {
    drag = null;
    reveal(reader);
  });
  handle.addEventListener('dblclick', reset);
  handle.addEventListener('keydown', event => {
    const horizontal = { ArrowLeft: -1, ArrowRight: 1 }[event.key] || 0;
    const vertical = { ArrowUp: -1, ArrowDown: 1 }[event.key] || 0;
    if (event.key === 'Escape') reset();
    else if (horizontal || vertical) {
      const { width, height } = size();
      resizeReader(reader, width + horizontal * 40, height + vertical * 32);
      reveal(reader);
    } else return;
    event.preventDefault();
  });
}

function mount(reader, blocks) {
  const wrapper = document.createElement('div');
  wrapper.className = 'replay-reader';
  const board = document.createElement('div');
  board.className = 'replay-reader__board';
  const sidebar = document.createElement('div');
  sidebar.className = 'replay-reader__sidebar';
  const pane = document.createElement('div');
  pane.className = 'replay-reader__commentary';
  pane.setAttribute('role', 'region');
  pane.setAttribute('aria-label', '盤図に対応する解説');
  pane.tabIndex = 0;
  reader.figure.before(wrapper);
  wrapper.append(board, sidebar);
  sidebar.append(pane);
  reader.moved = [reader.figure, ...blocks].map(node => {
    const marker = document.createComment('replay-reader');
    node.before(marker);
    (node === reader.figure ? board : pane).append(node);
    return [node, marker];
  });
  reader.wrapper = wrapper;
  reader.pane = pane;
  reader.baseHeight = null;
  addResizeHandle(reader);
  requestAnimationFrame(() => {
    if (reader.wrapper !== wrapper || !wrapper.isConnected) return;
    if (reader.size && !wrapper.hasAttribute('data-resized')) {
      reader.baseHeight = wrapper.getBoundingClientRect().height;
      resizeReader(reader, reader.size.width, reader.size.height);
    }
    reveal(reader);
  });
}

function layout() {
  queued = false;
  wideLayout = desktop.matches;
  readers.forEach(restore);
  if (!wideLayout) return;

  const groups = Map.groupBy(readers, reader => reader.figure.parentElement);
  for (const [parent, group] of groups) {
    if (!parent) continue;
    const siblings = [...parent.children];
    const owners = new Map();
    for (const reader of group) {
      const index = siblings.indexOf(reader.figure);
      for (const { node } of reader.notes) {
        const block = commentBlock(node, parent);
        if (!block) continue;
        const distance = Math.abs(siblings.indexOf(block) - index);
        if (!owners.has(block) || distance < owners.get(block).distance) owners.set(block, { reader, distance });
      }
    }
    for (const [block, { reader }] of owners) {
      // Carry adjacent section headings along with their prose, but leave headings for other content in place.
      let before = siblings[siblings.indexOf(block) - 1];
      if (before === reader.figure) before = siblings[siblings.indexOf(before) - 1];
      if (before?.matches('h2:not(#article-data-title), h3, h4') && !owners.has(before)) owners.set(before, { reader });
    }
    for (const reader of group) {
      const blocks = siblings.filter(block => owners.get(block)?.reader === reader);
      if (blocks.length) mount(reader, blocks);
    }
  }
}

function syncLayout() {
  if (wideLayout !== desktop.matches) layout();
}

desktop.addEventListener('change', syncLayout);
window.addEventListener('resize', syncLayout);

export function connectReplayReader(figure, notes) {
  const commentary = notes.filter(({ node }) => !figure.contains(node));
  if (!commentary.length) return () => {};
  const reader = { figure, notes: commentary, active: [] };
  readers.push(reader);
  figure.addEventListener('replay-link', ({ detail }) => {
    reader.ply = detail.ply;
    reveal(reader, detail.link);
  });
  if (readers.length === 1) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('replay-reader.css?v=resize', import.meta.url).href;
    document.head.append(stylesheet);
  }
  if (!queued) {
    queued = true;
    queueMicrotask(layout);
  }
  return ply => {
    if (ply === reader.ply) return;
    reader.ply = ply;
    reveal(reader);
  };
}
