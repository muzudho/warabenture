// Shared presentation for static positions and legacy interactive game replays.
(() => {
  function tray(text, side) {
    const box = document.createElement('div');
    box.className = 'shogi-hand-tray'; box.dataset.side = side;
    const title = document.createElement('span'); title.className = 'shogi-hand-title';
    title.textContent = `${side === 'white' ? '後手' : '先手'}の駒台`;
    const items = document.createElement('span'); items.className = 'shogi-hand-items';
    const pieces = [...text.matchAll(/(飛|角|金|銀|桂|香|歩)\s*(\d+)/g)].filter(m => +m[2] > 0);
    for (const [,label,count] of pieces) {
      const item = document.createElement('span'); item.className = 'shogi-hand-item';
      const piece = document.createElement('span'); piece.className = 'shogi-hand-piece'; piece.textContent = label;
      const number = document.createElement('span'); number.className = 'shogi-hand-count'; number.textContent = `×${count}`;
      item.append(piece,number); items.append(item);
    }
    if (!pieces.length) items.textContent = '持ち駒なし';
    box.append(title,items); return box;
  }
  const observed = [...document.querySelectorAll('#black-hand,#white-hand')];
  const boards = [...document.querySelectorAll('#board,.shogi-static')];
  const observer = new MutationObserver(update);
  function update() {
    observer.disconnect();
    const promoted = { '成香':'杏', '成桂':'圭', '成銀':'全', '龍':'竜' };
    for (const board of boards) {
      for (const piece of board.querySelectorAll(':scope > div > span,:scope > span > i')) {
        const label = piece.textContent.trim();
        if (promoted[label]) piece.textContent = promoted[label];
        piece.classList.toggle('shogi-promoted', /^[と杏圭全竜馬]$/.test(piece.textContent));
      }
    }
    for (const el of observed) {
      if (el.querySelector('.shogi-hand-tray')) continue;
      el.append(tray(el.textContent,el.id === 'white-hand' ? 'white' : 'black'));
      // The original text is replaced, while the ID used by replay scripts stays intact.
      while (el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) el.firstChild.remove();
    }
    for (const el of observed) observer.observe(el,{childList:true,subtree:true});
    for (const board of boards) observer.observe(board,{childList:true,subtree:true});
  }
  for (const board of document.querySelectorAll('.shogi-static')) {
    const holding = board.nextElementSibling;
    if (!holding || holding.tagName !== 'P' || !holding.textContent.includes('持ち駒')) continue;
    const parts = holding.textContent.split('／');
    const black = parts.find(s=>s.includes('先手')) || '';
    const white = parts.find(s=>s.includes('後手')) || '';
    board.before(tray(white,'white'));
    holding.replaceWith(tray(black,'black'));
  }
  update();
})();
