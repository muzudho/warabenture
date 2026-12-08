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

export function addSharedArticleReplay(html, game, article) {
  if (game === 'go' && ['tactics/48/index.html', 'game-analysis/20261129-1003-maru-vs-kifuwarabe/index.html'].includes(article)) {
    const query = new URLSearchParams({
      kifu: '/go/game-analysis/20261129-1003-maru-vs-kifuwarabe/maru-vs-kifuwarabe.sgf',
      commentary: '/go/tactics/48/commentary.md', teme: '339',
    }).toString().replaceAll('&', '&amp;');
    return html.replace(/<figure\b/, `<p><a href="/play-ground/go-commentary/v1/?${query}">だれでも棋譜わらべで全局を見る</a></p>\n$&`);
  }
  if (game === 'shogi' && article === 'lessons/2/index.html') {
    return html.replace(/<figure id="reference-board-1"[\s\S]*?data-replay-at="capture:20"[^>]*>[\s\S]*?<\/p>/,
      '<div data-article-replay="shogi" data-kifu="/shogi/game-analysis/20261203-010004-kifuwarabe-vs-suisho5/kifuwarabe-vs-suisho5.csa" data-commentary="commentary.md">\n$&\n</div>')
      .replace('</head>', '<link rel="stylesheet" href="/assets/commentary-board.css"></head>');
  }
  return html;
}
