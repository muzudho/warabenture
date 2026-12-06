// The visible move number can differ from the slider index in a partial replay.
const references = {
  'go/lessons/8/index.html': [
    { name: '対Maru（CGOS）', kind: 'リモート実戦', replay: 'card-replay-0', article: '/go/game-analysis/20261129-1003-maru-vs-kifuwarabe/', file: '/go/game-analysis/20261129-1003-maru-vs-kifuwarabe/maru-vs-kifuwarabe.sgf', moves: [[222, 222, 223, 223]] },
  ],
  'shogi/lessons/2/index.html': [
    { name: '対Suisho5（Floodgate）', kind: 'リモート実戦', replay: 'capture', article: '/shogi/game-analysis/20261203-010004-kifuwarabe-vs-suisho5/', file: '/shogi/game-analysis/20261203-010004-kifuwarabe-vs-suisho5/kifuwarabe-vs-suisho5.csa', moves: [[16, 16], [17, 17, 20, 20]] },
  ],
  'shogi/lessons/3/index.html': [
    { name: '対komadokun_depth10（Floodgate）', kind: 'リモート実戦', replay: 'defense', moves: [[27, 1, 28, 2]] },
  ],
  'shogi/lessons/4/index.html': [
    { name: '対senba_pH01', kind: 'リモート実戦', replay: 'opening', moves: [[3, 3, 5, 5], [6]] },
    { name: '対FlatEarth', kind: 'リモート実戦', replay: 'promotion', moves: [[3, 3, 6, 6]] },
  ],
  'shogi/lessons/5/index.html': [
    { name: '対haifrz-6（Floodgate、04:00ごろ）', kind: 'リモート実戦', replay: 'actual', moves: [[40, 0, 44, 4]] },
    { name: '対haifrz-6（Floodgate、05:30ごろ）', kind: 'リモート実戦', replay: 'first-slot9', moves: [[40, 0, 48, 8]] },
  ],
};

export const lessonReferencePages = Object.keys(references);

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

export function addLessonReferences(html, game, page) {
  const entries = references[`${game}/${page}`];
  if (!entries || html.includes('id="reference-games"')) return html;

  const rows = entries.map((entry, index) => {
    let id = `reference-board-${index + 1}`;
    let boardFound = false;
    html = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/g, figure => {
      if (boardFound || ![`data-replay="${entry.replay}"`, `data-replay-id="${entry.replay}"`].some(key => figure.includes(key))) return figure;
      boardFound = true;
      const existing = figure.match(/^<figure\b[^>]*\sid="([^"]+)"/)?.[1];
      if (existing) {
        id = existing;
        return figure;
      }
      return figure.replace('<figure', `<figure id="${id}"`);
    });

    const move = (number, ply) => {
      const label = `${number}手目`;
      return boardFound && Number.isInteger(ply) ? `<a href="#${escape(id)}" data-replay-ply="${ply}">${label}</a>` : label;
    };
    const moves = entry.moves.map(([start, firstPly, end, lastPly]) =>
      move(start, firstPly) + (end === undefined ? '' : `〜${move(end, lastPly)}`)).join('、');
    const links = [];
    if (entry.file) links.push(`<a href="${escape(entry.file)}" download>${escape(entry.file.split('/').at(-1))}</a>（公開済みの着手記録から再構成）`);
    if (entry.article) links.push(`<a href="${escape(entry.article)}">この対局の実戦棋譜分析を読む</a>`);
    if (!links.length && boardFound) links.push(`<a href="#${escape(id)}">本文の再生盤図</a>`);
    return `    <div><dt>棋譜</dt><dd>${escape(entry.name)} ／ ${escape(entry.kind)}${links.map(link => ` · ${link}`).join('')}</dd><dt>注目局面</dt><dd>${moves}</dd></div>`;
  });
  const section = `<section id="reference-games" class="lesson-references" aria-labelledby="reference-games-title">
  <h3 id="reference-games-title">参考棋譜</h3>
  <dl>
${rows.join('\n')}
  </dl>
</section>`;
  if (game === 'shogi' && page === 'lessons/2/index.html') {
    html = html.replace('<p><a href="/shogi/game-analysis/20261203-010004-kifuwarabe-vs-suisho5/">この対局の実戦棋譜分析を読む</a></p>', '');
  }
  const pager = /<nav class="pager"(?=[\s>])/;
  return html.replace('</head>', '<script src="/assets/lesson-references.js" type="module"></script>\n</head>')
    .replace(pager.test(html) ? pager : /<\/main>/, end => `\n${section}\n${end}`);
}
