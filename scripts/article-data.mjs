const author = /<p(?: class="(?:small|news-note)")?>\s*(?:<strong>\s*執筆(?:日)?[：:]?\s*<\/strong>|執筆(?:日)?[：:])[\s\S]*?<\/p>/g;
const researchDate = /<p class="small">(\d{4}-\d{2}-\d{2})時点の研究記録です。実装の適用範囲と、実際の配布版への反映は区別してください。<\/p>/;
const matchData = /<div class="article-meta"[^>]*>\s*<p\b[^>]*>[\s\S]*?<\/p>\s*<\/div>|<p(?: class="(?:small|news-note)")?>\s*<strong>\s*(?:棋戦|大会|対局日時|対局日|執筆日|執筆)[：:]?\s*<\/strong>[\s\S]*?<\/p>/g;
const reference = /<section id="reference-games"[\s\S]*?<\/section>/;
const downloads = {
  'game-analysis/20261129-1003-maru-vs-kifuwarabe/index.html': 'maru-vs-kifuwarabe.sgf',
  'game-analysis/20261203-010004-kifuwarabe-vs-suisho5/index.html': 'kifuwarabe-vs-suisho5.csa',
};

export function addArticleData(html, page) {
  if (html.includes('id="article-data-title"')) return html;
  const reading = /^(?:lessons|tactics)\/\d+\/index\.html$/.test(page);
  const match = /^(?:game-analysis\/\d{8}-[^/]+|self-play\/[^/]+|official-games\/[^/]+(?:\/[^/]+)?)\/index\.html$/.test(page);
  if (!reading && !match) return html;

  const data = [];
  html = html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (all, opening, body, closing) => {
    function take(pattern, format = block => block) {
      body = body.replace(pattern, block => { data.push(format(block)); return ''; });
    }
    if (reading) {
      take(author);
      take(researchDate);
      take(reference);
    } else {
      take(matchData, block => block.replace(/^<div class="article-meta"[^>]*>\s*|\s*<\/div>$/g, ''));
      if (!data.length && /^game-analysis\//.test(page)) {
        take(/<h2>対局の記録<\/h2>\s*<p>[\s\S]*?<\/p>\s*<p>対局ID：[\s\S]*?<\/p>/, block => block.replace('<h2>対局の記録</h2>', ''));
      }
      if (!data.length && /^(?:self-play|official-games)\//.test(page)) {
        take(/<p class="(?:lead|small|shogi-game-meta)">(?:(?!<\/p>)[\s\S])*?<\/p>/, block => block);
      }
      const file = downloads[page];
      if (file) data.push(`<p><strong>棋譜</strong>　<a href="${file}" download>${file}</a>（公開済みの着手記録から再構成）</p>`);
    }
    if (!data.length) return all;
    const panel = `\n<section class="article-data" aria-labelledby="article-data-title"><h2 id="article-data-title" lang="en">DATA</h2>\n${data.join('\n')}\n</section>\n`;
    if (!reading) return opening + body.replace('</h1>', tag => tag + panel) + closing;
    const pager = /<nav class="pager"(?=[\s>])/;
    return opening + (pager.test(body) ? body.replace(pager, tag => panel + tag) : body + panel) + closing;
  });
  return data.length ? html.replace('</head>', '<link rel="stylesheet" href="/assets/article-data.css">\n</head>') : html;
}
