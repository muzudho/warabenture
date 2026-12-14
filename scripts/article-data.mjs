const author = /<p(?: class="(?:small|news-note)")?>\s*(?:<strong>\s*執筆(?:日)?[：:]?\s*<\/strong>|執筆(?:日)?[：:])[\s\S]*?<\/p>/g;
const researchDate = /<p class="small">(\d{4}-\d{2}-\d{2})時点の研究記録です。実装の適用範囲と、実際の配布版への反映は区別してください。<\/p>/;
const matchData = /<div class="article-meta"[^>]*>\s*<p\b[^>]*>[\s\S]*?<\/p>\s*<\/div>|<p(?: class="(?:small|news-note)")?>\s*<strong>\s*(?:棋戦|大会|対局日時|対局日|執筆日|執筆)[：:]?\s*<\/strong>[\s\S]*?<\/p>/g;
const reference = /<section id="reference-games"[\s\S]*?<\/section>/;
const downloads = {
  'game-analysis/20261129-1003-maru-vs-kifuwarabe/index.html': 'maru-vs-kifuwarabe.sgf',
  'game-analysis/20261203-010004-kifuwarabe-vs-suisho5/index.html': 'kifuwarabe-vs-suisho5.csa',
};
const docsRoot = fileURLToPath(new URL('../docs/', import.meta.url));
const origin = 'https://warabenture.com';
const matchPage = /^\/(?:go|shogi|renju|chess)\/(?:game-analysis|self-play)\/\d{8}-[\w-]+\/?$/;
const dataPanel = /<section\b[^>]*\bclass="article-data"[^>]*>[\s\S]*?<\/section>/;
const relatedRow = /[ \t]*<p class="article-data-related">[^\r\n]*<\/p>\r?\n?/;

export async function collectArticleBacklinks(docs = docsRoot) {
  const backlinks = new Map();
  for (const game of Object.keys(gameNames)) {
    for (const [category, label] of [['lessons', '気づきメモ'], ['tactics', '作戦ノート']]) {
      const directory = path.join(docs, game, category);
      const articles = await readdir(directory, { withFileTypes: true });
      for (const article of articles.sort((a, b) => Number(a.name) - Number(b.name))) {
        if (!article.isDirectory() || !/^\d+$/.test(article.name)) continue;
        const href = `/${game}/${category}/${article.name}/`;
        const html = await readFile(path.join(directory, article.name, 'index.html'), 'utf8');
        const title = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '').trim();
        if (!title) continue;
        const targets = new Set();
        for (const [, link] of html.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi)) {
          const url = URL.parse(link, origin + href);
          if (!url || url.origin !== origin) continue;
          const match = url.pathname.replace(/\/index\.html$/, '/');
          if (matchPage.test(match)) targets.add(match.endsWith('/') ? match : match + '/');
        }
        for (const target of targets) {
          if (!backlinks.has(target)) backlinks.set(target, []);
          backlinks.get(target).push({ href, label, title });
        }
      }
    }
  }
  return backlinks;
}

export function setArticleBacklinks(html, links = []) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const row = links.length ? '  <p class="article-data-related"><strong>関連記事：</strong> ' +
    links.map(({ href, label, title }) => `<a href="${href}">${label}「${title}」</a>`).join(' ／ ') + '</p>' + eol : '';
  if (dataPanel.test(html)) {
    return html.replace(dataPanel, panel =>
      panel.replace(relatedRow, '').replace(/[ \t]*<\/section>$/, closing => row + closing));
  }
  if (!row) return html;
  const panel = '<section class="article-data" aria-labelledby="article-data-title">' + eol +
    '<h2 id="article-data-title" lang="en">DATA</h2>' + eol + row + '</section>';
  const withPanel = html.replace('</h1>', '</h1>' + eol + panel);
  return html.includes('/assets/article-data.css') ? withPanel :
    withPanel.replace('</head>', '<link rel="stylesheet" href="/assets/article-data.css">' + eol + '</head>');
}

export async function updateArticleBacklinks({ docs = docsRoot } = {}) {
  const backlinks = await collectArticleBacklinks(docs);
  for (const game of Object.keys(gameNames)) {
    for (const category of ['game-analysis', 'self-play']) {
      const directory = path.join(docs, game, category);
      const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return [];
      });
      for (const entry of entries) {
        const href = `/${game}/${category}/${entry.name}/`;
        if (!entry.isDirectory() || !matchPage.test(href)) continue;
        const file = path.join(directory, entry.name, 'index.html');
        const html = await readFile(file, 'utf8').catch(error => {
          if (error.code !== 'ENOENT') throw error;
          return null;
        });
        if (html === null) continue;
        const updated = setArticleBacklinks(html, backlinks.get(href));
        if (updated !== html) await writeFile(file, updated);
      }
    }
  }
}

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
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameNames } from './game-index-navigation.mjs';
