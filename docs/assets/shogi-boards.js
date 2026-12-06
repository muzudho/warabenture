// Shared presentation for static positions and legacy interactive game replays.
(async () => {
  const [{pieceIcon}, {showBoardCrop, addBoardCoordinates, createShogiReplayGuide}, {prepareArticleNotation, iconNotation}, {setupLessonReplay}, {addReplayNavigation, replayKeyframes, seekReplay}, {numberGlyph}] = await Promise.all([
    import('./shogi-piece-icons.js?v=commentary'),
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
  function icon(label) {
    return pieceIcon(label);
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
