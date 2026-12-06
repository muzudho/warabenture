// Shared presentation for static positions and legacy interactive game replays.
(async () => {
  const [{pieceIcon}, {showBoardCrop, addBoardCoordinates, createShogiReplayGuide}, {prepareArticleNotation, iconNotation}, {setupLessonReplay}, {addReplayNavigation, replayKeyframes, seekReplay}, {numberGlyph}] = await Promise.all([
    import('./shogi-piece-icons.js'),
    import('./shogi-board-crop.js?v=20261205-notation'),
    import('./shogi-notation.js'),
    import('./shogi-lesson-replay.js?v=replay-reader'),
    import('./replay-navigation.js'),
    import('./number-glyphs.js'),
  ]);
  const cookieName = 'warabenture_shogi_pieces';
  let mode = document.cookie.split(';').some(s => s.trim() === `${cookieName}=icons`) ? 'icons' : 'kanji';
  const article = document.querySelector('main[data-shogi-article]');
  const legacy = article?.querySelector('#seek[type="range"]');
  const previous = article?.querySelector('#prev');
  const next = article?.querySelector('#next');
  if (legacy && previous && next && legacy.parentElement.parentElement.contains(previous)) {
    const container = previous.parentElement;
    const steps = (legacy.dataset.keyframes || legacy.value).trim().split(/\s+/).map(Number);
    container.classList.add('shogi-lesson-seek');
    const keyframes = replayKeyframes(steps, legacy);
    const sync = addReplayNavigation(legacy, previous, next, keyframes);
    previous.addEventListener('click', sync);
    next.addEventListener('click', sync);
    if (keyframes.length && Number(legacy.value) !== keyframes[0]) seekReplay(legacy, keyframes[0]);
  }
  const playerNames = [article?.dataset.shogiSente || '', article?.dataset.shogiGote || ''];
  const shortNames = shortenPlayerNames(playerNames);
  let articleNotation = [];
  function renderArticleNotation() {
    for (const {node, kanji, icons} of articleNotation) node.textContent = mode === 'icons' ? icons : kanji;
  }
  // Small SVG silhouettes derived from the concept board, kept crisp at mobile sizes.
  const shapes = {
    '歩':'<circle cx="20" cy="11" r="8"/><path d="M15 22h10l-1 6 8 7H8l8-7ZM4 38h32v5H4Z"/>',
    '香':'<path d="M20 2 8 21l9 5v17h6V26l9-5Z"/><path d="M20 8v14" class="icon-cutout-stroke" stroke="#f4ce86" stroke-width="2"/>',
    '桂':'<path d="m14 2 5 6 10-2 8 13-6 16H10l9-12-9 4-8-8L13 9Z M7 38h29v5H7Z"/><circle cx="24" cy="14" r="2" class="icon-cutout-fill" fill="#f4ce86"/><path d="m30 12 3 9-4 9" fill="none" class="icon-cutout-stroke" stroke="#f4ce86" stroke-width="2"/>',
    '銀':'<path d="m20 4 11 9v15l-11 7-11-7V13zM5 39v-5l8-4 7 8 7-8 8 4v5z"/><path d="m12 17 8 4 8-4v5l-6 3v7h-4v-7l-6-3z" class="icon-cutout-fill" fill="#f4ce86"/>',
    // One ink color. The crest, badge and armor details reveal the wood underneath.
    '金':`<path class="gold-helmet-shell" fill-rule="evenodd" d="
      M3 3Q10 .5 16 6Q13 8 14 12L15.5 13A4.5 4.5 0 1 1 24.5 13L26 12Q27 8 24 6Q30 .5 37 3Q32 6 31 11L30.7 12.2C34 16 36.5 21.5 39 27Q35 29 32 30L33.5 33.5 29 34 26 27Q25.5 32 29 36Q20 41 11 36Q14.5 32 14 27L11 34 6.5 33.5 8 30Q5 29 1 27C3.5 21.5 6 16 9.3 12.2L9 11Q8 6 3 3Z
      M6 4.1Q10.4 3.1 13.5 6.3Q11 9 12.7 13.5Q15 17.5 20 17.5Q25 17.5 27.3 13.5Q29 9 26.5 6.3Q29.6 3.1 34 4.1Q30.7 6.6 29.7 11.5Q27.3 21 20 21Q12.7 21 10.3 11.5Q9.3 6.6 6 4.1Z
      M23 12.6a3 3 0 1 0-6 0 3 3 0 1 0 6 0Z
      M11.6 22Q20 25 28.4 22L29.3 24.6Q20 27.7 10.7 24.6Z
      M6.3 21.3Q8 22.7 10 23.9L8.2 28.1Q5.3 27.2 3.7 26Z
      M33.7 21.3Q32 22.7 30 23.9L31.8 28.1Q34.7 27.2 36.3 26Z
      M13.8 33.6Q20 35.8 26.2 33.6L27.2 35.4Q20 38 12.8 35.4Z"/>`,
    '玉':'<path d="M18 1h4v5h5v4h-5v5h-4v-5h-5V6h5Z"/><path d="M20 17C10 7-1 18 6 27L11 33H29L34 27C41 18 30 7 20 17Z"/><path d="M18 20C10 12 6 19 10 25L14 30h4ZM22 20C30 12 34 19 30 25L26 30h-4Z" class="icon-cutout-fill" fill="#f4ce86"/><path d="M9 35h22v4H9ZM7 41h26v3H7Z"/>',
    '角':'<path d="M20 3c-18 15-11 22-5 24l-4 6h18l-4-6C38 20 25 8 20 3M9 35h22v4H9z"/><path d="m24 10-9 12" fill="none" class="icon-cutout-stroke" stroke="#f4ce86" stroke-width="3"/>',
    '飛':'<path d="M3 3h8v7h5V3h8v7h5V3h8v14l-6 5H9l-6-5ZM10 25h20v12H10ZM7 40h26v4H7Z"/>'
  };
  function icon(label) {
    return pieceIcon(label,shapes);
  }
  function paint(piece) {
    const promoted = {'成香':'杏','成桂':'圭','成銀':'全','龍':'竜'};
    const raw = piece.dataset.shogiGlyph || piece.textContent.trim();
    const label = promoted[raw] || raw;
    piece.dataset.shogiGlyph = label;
    piece.classList.add('shogi-board-piece');
    piece.classList.toggle('shogi-major', /^[玉王飛角竜馬]$/.test(label));
    piece.classList.toggle('shogi-icon-mode', mode === 'icons');
    piece.classList.toggle('shogi-promoted', /^[と杏圭全竜馬]$/.test(label));
    piece.setAttribute('aria-label',label);
    const svg = mode === 'icons' ? icon(label) : null;
    if (svg) piece.innerHTML = svg; else piece.textContent = label;
  }
  function shortenPlayerNames(names) {
    const limit = 14;
    const segmenter = Intl.Segmenter ? new Intl.Segmenter() : null;
    const graphemes = names.map(name => segmenter
      ? Array.from(segmenter.segment(name), part => part.segment)
      : Array.from(name));
    const abbreviate = (letters, offset = 0) => {
      const end = offset + limit;
      return (offset ? '...' : '') + letters.slice(offset, end).join('') + (letters.length > end ? '...' : '');
    };
    const prefixes = graphemes.map(letters => abbreviate(letters));
    if (names[0] === names[1] || prefixes[0] !== prefixes[1]) return prefixes;

    // Use the same window on both names, starting shortly before they differ.
    let difference = 0;
    while (graphemes[0][difference] === graphemes[1][difference]) difference++;
    const offset = Math.max(0, difference - 3);
    const distinct = graphemes.map(letters => abbreviate(letters, offset));
    return distinct[0] === distinct[1] ? names : distinct;
  }
  function tray(text, side) {
    const box = document.createElement('div');
    box.className = 'shogi-hand-tray'; box.dataset.side = side;
    const title = document.createElement('span'); title.className = 'shogi-hand-title';
    const index = side === 'white' ? 1 : 0;
    const turn = index ? '後手' : '先手';
    const name = playerNames[index];
    const short = shortNames[index];
    title.textContent = name ? `${turn} ${short} の駒台` : `${turn}の駒台`;
    if (short !== name) {
      title.title = `${turn} ${name} の駒台`;
      const visible = document.createElement('span');
      visible.setAttribute('aria-hidden', 'true');
      visible.textContent = title.textContent;
      const full = document.createElement('span');
      full.className = 'shogi-hand-title-full';
      full.textContent = title.title;
      title.replaceChildren(visible, full);
    }
    const items = document.createElement('span'); items.className = 'shogi-hand-items';
    const counts = new Map([...text.matchAll(/(飛|角|金|銀|桂|香|歩)\s*(\d+)/g)].map(([,label,count]) => [label,Number(count)]));
    for (const label of '飛角金銀桂香歩') {
      const item = document.createElement('span'); item.className = 'shogi-hand-item';
      const count = counts.get(label);
      if (count > 0) {
        const piece = document.createElement('span'); piece.className = 'shogi-hand-piece'; piece.textContent = label;
        const number = document.createElement('span'); number.className = 'shogi-hand-count';
        number.setAttribute('role', 'img'); number.setAttribute('aria-label', `${count}枚`);
        number.innerHTML = [...`×${count}`].map(numberGlyph).join('');
        item.append(piece,number);
      } else {
        item.setAttribute('aria-hidden', 'true');
      }
      items.append(item);
    }
    if (![...counts.values()].some(count => count > 0)) {
      const empty = document.createElement('span');
      empty.className = 'shogi-hand-empty'; empty.textContent = '持ち駒なし';
      items.append(empty);
    }
    box.append(title,items); return box;
  }
  const observed = [...document.querySelectorAll('#black-hand,#white-hand')];
  const boards = [...document.querySelectorAll('#board,.shogi-static')];
  const observer = new MutationObserver(update);
  function update() {
    observer.disconnect();
    for (const board of boards) {
      for (const piece of board.querySelectorAll(':scope > div > span,:scope > span > i')) {
        paint(piece);
      }
    }
    for (const el of observed) {
      if (el.querySelector('.shogi-hand-tray')) continue;
      el.append(tray(el.textContent,el.id === 'white-hand' ? 'white' : 'black'));
      // The original text is replaced, while the ID used by replay scripts stays intact.
      while (el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) el.firstChild.remove();
    }
    for (const piece of document.querySelectorAll('.shogi-hand-piece')) paint(piece);
    for (const el of observed) observer.observe(el,{childList:true,subtree:true});
    for (const board of boards) observer.observe(board,{childList:true,subtree:true});
  }
  const labelRanks = [];
  const lessonLabels = [];
  for (const board of boards) {
    if (board.id === 'board') {
      const whiteHand = document.getElementById('white-hand');
      const blackHand = document.getElementById('black-hand');
      labelRanks.push(addBoardCoordinates(board, undefined, {whiteHand, blackHand}));
      const cells = [...board.querySelectorAll(':scope > div')];
      if (legacy && typeof game !== 'undefined' && Array.isArray(game.frames) && cells.length === 81) {
        const guideMove = createShogiReplayGuide(board, cells, game.frames);
        const updateGuide = () => guideMove(Number(legacy.value));
        legacy.addEventListener('input', updateGuide);
        previous?.addEventListener('click', updateGuide);
        next?.addEventListener('click', updateGuide);
        updateGuide();
      }
      continue;
    }
    const crop = showBoardCrop(board);
    const coordinates = board.closest('figure')?.querySelector('.shogi-coordinates, p');
    if (coordinates?.textContent === '左から９～１筋、上から一～九段。後手の駒は逆向き。') {
      coordinates.textContent = '筋は上辺、段は右辺。後手の駒は逆向き。';
    }
    const holding = board.nextElementSibling;
    let whiteHand, blackHand;
    if (holding?.tagName === 'P' && holding.textContent.includes('持ち駒')) {
      const parts = holding.textContent.split('／');
      const black = parts.find(s=>s.includes('先手')) || '';
      const white = parts.find(s=>s.includes('後手')) || '';
      whiteHand = tray(white,'white');
      blackHand = tray(black,'black');
      holding.remove();
    }
    labelRanks.push(addBoardCoordinates(board, crop, {whiteHand, blackHand}));
    const refresh = setupLessonReplay(board, {
      updateHands([black, white]) {
        if (blackHand) blackHand.replaceChildren(...tray(black, 'black').childNodes);
        if (whiteHand) whiteHand.replaceChildren(...tray(white, 'white').childNodes);
      },
      repaint: update,
      formatLabel: label => mode === 'icons' ? iconNotation(label) : label,
    });
    if (refresh) lessonLabels.push(refresh);
  }
  for (const render of labelRanks) render(mode);
  articleNotation = prepareArticleNotation(article);
  renderArticleNotation();
  if (boards.length || articleNotation.length) {
    const controls = document.createElement('div'); controls.className = 'shogi-piece-switch';
    controls.setAttribute('role','group'); controls.setAttribute('aria-label','駒の表示 / Piece style');
    const guide = document.createElement('p'); guide.className = 'shogi-move-legend';
    guide.textContent = '● １マス / one square　━ 走る方向 / sliding　桂の斜め棒は前２段・横１筋への跳躍 / Knight jump。駒の向きが前方です。先手はアイボリー、後手はチャコール / Ivory moves first, charcoal moves second.';
    const choices = [['kanji','漢字で表示 / Kanji','歩'],['icons','アイコンで表示 / Icons',icon('歩')]];
    for (const [value,label,face] of choices) {
      const button = document.createElement('button'); button.type = 'button';
      button.setAttribute('aria-label',label); button.title = label;
      if(value === 'icons') button.innerHTML = face; else button.textContent = face;
      button.setAttribute('aria-pressed',String(mode === value));
      button.addEventListener('click',() => {
        mode = value;
        document.cookie = `${cookieName}=${value}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
        for(const child of controls.children) child.setAttribute('aria-pressed',String(child === button));
        update();
        for (const render of labelRanks) render(mode);
        renderArticleNotation();
        for (const refresh of lessonLabels) refresh();
        guide.hidden = mode !== 'icons';
      });
      controls.append(button);
    }
    const first = boards[0];
    const replay = first?.closest('section[aria-label="棋譜再生"]');
    const figure = first?.closest('figure');
    if (replay) replay.before(controls);
    else if (figure) figure.prepend(controls);
    else article?.querySelector('h1')?.after(controls);
    if (first) controls.after(guide);
    guide.hidden = mode !== 'icons';
  }
  update();
})();
