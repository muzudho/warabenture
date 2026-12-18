const categories = [
  {path: 'lessons', label: '気づきメモ', symbol: 'idea'},
  {path: 'tactics', label: '作戦ノート', symbol: 'plan'},
  {path: 'game-analysis', label: '実戦棋譜分析|実践の棋譜分析|実戦棋譜の分析', symbol: 'record'}
];

// Keep the name in the link's HTML so browsers can translate it.
function categoryCaption(symbol, text) {
  return `<span class="article-category-label"><span class="article-category-mark article-category-mark--${symbol}" aria-hidden="true"><span></span></span><span>${text}</span></span>`;
}

export function articleCategoryLinks(html) {
  let added = false;
  for (const {path, label, symbol} of categories) {
    const link = new RegExp(`<a href="((?:(?:go|shogi)/)?${path}/)">(<h2>)?(${label})(</h2>)?(?=<)`, 'g');
    html = html.replace(link, (original, href, heading, text, end) => {
      if (Boolean(heading) !== Boolean(end)) return original;
      added = true;
      const caption = categoryCaption(symbol, text);
      return `<a href="${href}" class="article-category-link">${heading ? `<h2>${caption}</h2>` : caption}`;
    });
  }
  if (added && !html.includes('/assets/article-category-links.css')) {
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/article-category-links.css">\n</head>');
  }
  return html;
}

export function addSelfPlayLink(html, { prefix = '', card = false } = {}) {
  const href = `${prefix}self-play/`;
  html = html.replace(/(\/assets\/article-category-links\.css)(?:\?[^"<>]*)?"/g, '$1?v=self-play"');
  if (html.includes(`href="${href}"`)) return html;
  const neighbour = new RegExp(`<a href="${prefix}game-analysis/"[^>]*>[\\s\\S]*?</a>`);
  const caption = categoryCaption('self-play', '自己対局分析');
  const content = card ? `<h2>${caption}</h2><p>同じ条件で指し比べ、指し手や結果の変化を追う。</p>` : caption;
  return html.replace(neighbour, link => `${link}<a href="${href}" class="article-category-link">${content}</a>`);
}

export function addExperimentLink(html, { card = false, prefix = '' } = {}) {
  const caption = categoryCaption('experiment', '自由研究');
  const content = card ? `<h2>${caption}</h2><p>局面を作って、駒の配置や手順を試す。</p>` : caption;
  const button = `<a class="article-category-link" href="${prefix}experiments/">${content}</a>`;
  const options = prefix || '(?:\\/(?:go|shogi|renju|chess)\\/)?';
  const existing = new RegExp(`<a\\b[^>]*\\bhref="${options}experiments/"[^>]*>[\\s\\S]*?</a>`);
  if (existing.test(html)) return html.replace(existing, () => button);
  const neighbour = new RegExp(`<a\\b[^>]*\\bhref="${options}self-play/"[^>]*>[\\s\\S]*?</a>`);
  return html.replace(neighbour, link => `${link}\n${button}`);
}
