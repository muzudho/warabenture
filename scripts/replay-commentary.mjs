// Adapt the original article markup while keeping its replay keys and mark positions.
export function normalizeReplayCommentary(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<[a-z][\w:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^"'<>])*)?>/gi,
    (tag, rawText) => {
      if (rawText || tag.startsWith('<!--') || !/\sdata-(?:go|shogi)-at=/.test(tag)) return tag;
      return tag
        .replace(/\sdata-(?:go|shogi)-at=(["'])(.*?)\1/, (_, quote, points) => {
          if (/\sdata-replay-at=/.test(tag)) return '';
          const mark = /\sdata-replay-(?:detail|mark)\b/.test(tag) ? '' : ' data-replay-mark';
          return ` data-replay-at=${quote}${points}${quote}${mark}`;
        })
        .replace(/\sdata-replay-detail(?=\s|\/?>)/, '');
    });
}

export function updateStudioLinks(html, articlePath) {
  const site = new URL(articlePath, 'https://warabenture.com');
  return html.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<a\b(?:\s+(?:"[^"]*"|'[^']*'|[^"'<>])*)?>/gi,
    (anchor, rawText) => {
      if (rawText || anchor.startsWith('<!--')) return anchor;
      return anchor.replace(/(\shref\s*=\s*)(["'])(.*?)\2/i, (attribute, name, quote, href) => {
        if (!href.includes('play-ground/')) return attribute;
        let previous;
        try {
          previous = new URL(href.replaceAll('&amp;', '&'), site);
        } catch {
          return attribute;
        }
        if (previous.hostname !== site.hostname || !['https:', 'http:'].includes(previous.protocol)) return attribute;
        const match = /^\/play-ground\/(chess|go|renju|shogi)-commentary(?:\/v1)?(?:\/index\.html)?\/?$/.exec(previous.pathname);
        if (!match) return attribute;
        const game = match[1];
        const page = '/play-ground/kifuwarabe-studio/' + game + '/latest/';
        const legacyBase = /\/v1\//.test(previous.pathname)
          ? previous : new URL('/play-ground/' + game + '-commentary/v1/', previous);
        let relativeFiles = false;
        for (const parameter of ['kifu', 'commentary']) {
          const value = previous.searchParams.get(parameter)?.trim();
          if (!value || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(value)) continue;
          let file;
          try {
            file = new URL(value, legacyBase);
          } catch {
            return attribute;
          }
          previous.searchParams.set(parameter, file.origin === previous.origin
            ? file.pathname + file.search + file.hash
            : file.href);
          relativeFiles = true;
        }
        const suffix = relativeFiles
          ? (previous.search + previous.hash).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
          : href.slice(href.search(/[?#]|$/));
        return name + quote + page + suffix + quote;
      });
    });
}

export function addSharedArticleReplay(html, game, article) {
  html = updateStudioLinks(html, '/' + game + '/' + article.replace(/index\.html$/, ''));
  if (game === 'go' && ['tactics/48/index.html', 'game-analysis/20261129-1003-maru-vs-kifuwarabe/index.html'].includes(article)) {
    const query = new URLSearchParams({
      kifu: '/go/game-analysis/20261129-1003-maru-vs-kifuwarabe/maru-vs-kifuwarabe.sgf',
      commentary: '/go/tactics/48/commentary.md', teme: '339',
    }).toString().replaceAll('&', '&amp;');
    return html.replace(/<figure\b/, `<p><a href="/play-ground/kifuwarabe-studio/go/latest/?${query}">だれでも棋譜わらべで全局を見る</a></p>\n$&`);
  }
  if (game === 'shogi' && article === 'lessons/2/index.html') {
    return html.replace(/<figure id="reference-board-1"[\s\S]*?data-replay-at="capture:20"[^>]*>[\s\S]*?<\/p>/,
      '<div data-article-replay="shogi" data-kifu="/shogi/game-analysis/20261203-010004-kifuwarabe-vs-suisho5/kifuwarabe-vs-suisho5.csa" data-commentary="commentary.md">\n$&\n</div>')
      .replace('</head>', '<link rel="stylesheet" href="/assets/commentary-board.css"></head>');
  }
  if (game === 'shogi' && article === 'game-analysis/20261212-172951-zengoma-v2-vs-kifuwarabe/index.html'
      && !html.includes('data-article-replay="shogi"')) {
    return html.replace(/<figure id="rook-knight-board">[\s\S]*?(?=<details><summary>検証範囲<\/summary>)/, (replay) => {
      const fallback = replay.replace(/<script type="application\/json" class="shogi-lesson-frames" data-replay="rook-knight">[\s\S]*?<\/script>\s*/, '');
      return `<div data-article-replay="shogi" data-kifu="game.csa" data-commentary="commentary.md">\n${fallback}</div>\n`;
    }).replace('36手、後手勝ち（詰み）</p>', '36手、後手勝ち（詰み）<br><strong>棋譜</strong>　<a href="game.csa" download>game.csa</a></p>');
  }
  return html;
}
