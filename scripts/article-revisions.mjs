const origin = 'https://warabenture.com';
const revisionNav = /<nav class="article-revision"[^>]*>[\s\S]*?<\/nav>\s*/;

function withRevisionLinks(html, current, links) {
  const nav = `<nav class="article-revision" aria-label="記事の版">第${current}版　${links.join(' ／ ')}</nav>`;
  return html.replace(revisionNav, '').replace('</h1>', `</h1>\n${nav}\n`);
}

export function archiveArticleRevision(html, url, revision) {
  const archivedUrl = `${url}v${revision}/`;
  const base = new URL(url, origin);
  const preserved = html
    .replace(/<html\b/, '<html data-article-revision="archived"')
    .replace(/\b(href|src|data-kifu|data-commentary)="([^"<>]+)"/g, (match, attribute, value) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value)) return match;
      const target = new URL(value, base);
      return `${attribute}="${target.pathname}${target.search}${target.hash}"`;
    })
    .replace(/(<link rel="canonical" href=")[^"]+(")/, `$1${origin}${archivedUrl}$2`);
  return withRevisionLinks(preserved, revision, [`<a href="${url}">最新版を読む</a>`]);
}

export function latestArticleRevision(html, url, revision) {
  const links = Array.from({length: revision - 1}, (_, i) => revision - 1 - i)
    .map(number => `<a href="${url}v${number}/">第${number}版</a>`);
  return withRevisionLinks(html, revision, links);
}
