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
