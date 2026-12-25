import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameIndexTrail, gameNames } from './game-index-navigation.mjs';
import { selfPlayLogo } from './article-mastheads.mjs';
import { selfPlayIntro } from './analysis-intro.mjs';
import { updateArticlePagers } from './article-pagers.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://warabenture.com';
const tokyoMonth = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit',
});

export function formatSelfPlayEntries(html) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  return html.replace(/<article class="self-play-entry">[\s\S]*?<\/article>/g, article => {
    const title = article.match(/<h[234]>([^<]+)<\/h[234]>/)?.[1];
    const time = article.match(/<time\b[^>]*>[\s\S]*?<\/time>/)?.[0];
    const list = article.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/)?.[1];
    if (title && time && list) {
      const links = [...list.matchAll(/<li>\s*(<a\b[^>]*>[\s\S]*?<\/a>)\s*<\/li>/g)].map(match => match[1]);
      if (links.length && !list.replace(/<li>\s*<a\b[^>]*>[\s\S]*?<\/a>\s*<\/li>/g, '').trim()) {
        if (title === '王手に対して、玉を引くか、歩を打つか') {
          links.sort((a, b) => b.localeCompare(a));
        }
        return links.map(link => {
          const heading = link.replace(/(<a\b[^>]*>)/, '$1' + title + '。');
          return `<article class="self-play-entry">${time}<h4>${heading}</h4></article>`;
        }).join(eol + '  ');
      }
    }
    return article.replace(/\s*<p\b[^>]*>[\s\S]*?<\/p>/g, '');
  });
}

function readEntries(html, url) {
  html = formatSelfPlayEntries(html);
  const articles = [...html.matchAll(/<article class="self-play-entry">[^]*?<\/article>/g)].map(match => match[0]);
  // The original chess list stores dates and summaries after the article links.
  for (const [, href, title, year, month, day] of html.matchAll(
    /<li><a href="([^"]+)">([^<]+)<\/a>（(\d{4})年(\d{1,2})月(\d{1,2})日、([^<]+)）<\/li>/g,
  )) {
    const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    articles.push(`<article class="self-play-entry"><time datetime="${date}">${year}年${month}月${day}日</time><h4><a href="${href}">${title}</a></h4></article>`);
  }
  return articles.map(article => {
    const datetime = article.match(/<time\b[^>]*datetime="([^"]+)"/)?.[1];
    const timestamp = Date.parse(datetime?.length === 10 ? `${datetime}T00:00:00+09:00` : datetime);
    if (!Number.isFinite(timestamp)) throw Error(`自己対局記事の日付を確認してください: ${url}`);
    const tokens = Object.fromEntries(tokyoMonth.formatToParts(timestamp).map(({ type, value }) => [type, value]));
    const links = [];
    const rendered = article.replace(/<h[23]>/, '<h4>').replace(/<\/h[23]>/, '</h4>')
      .replace(/<a (?:class="text-link" )?href="([^"]+)"/g, (_, href) => {
        const target = new URL(href, url);
        if (target.origin !== origin) return `<a href="${href}"`;
        links.push(target.pathname);
        return `<a href="${target.pathname}${target.search}${target.hash}"`;
      });
    if (!links.length) throw Error(`自己対局記事へのリンクを確認してください: ${url}`);
    return { key: links.toSorted().join(' '), timestamp, month: `${tokens.year}/${tokens.month}/`, html: rendered };
  });
}

const monthLabel = month => `${month.slice(0, 4)}年${Number(month.slice(5, 7))}月`;

function renderIndex(game, base, current, groups, entries) {
  const name = gameNames[game];
  const heading = `${name}の自己対局分析`;
  const title = current ? `${monthLabel(current)}の${heading}` : heading;
  const latest = `<li><a href="${base}"${current ? '' : ' aria-current="page"'}>最新記事</a></li>`;
  const months = [...groups.keys()].map(month =>
    `<li><a href="${base}${month}"${current === month ? ' aria-current="page"' : ''}>${monthLabel(month)}</a></li>`).join('');
  const sections = [...Map.groupBy(entries, entry => entry.month)].map(([month, cards]) => {
    const id = 'self-play-' + month.slice(0, -1).replace('/', '-');
    return `<section aria-labelledby="${id}">
  <h3 id="${id}">${monthLabel(month)}（日本時間）</h3>
  ${cards.map(card => card.html).join('\n  ')}
</section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | ワラベンチャー</title>
<link rel="canonical" href="${origin}${base}${current}">
<link rel="stylesheet" href="/assets/portal.css">
<link rel="stylesheet" href="/assets/news.css">
<link rel="stylesheet" href="/assets/research-world.css">
<link rel="stylesheet" href="/assets/self-play.css">
<link rel="stylesheet" href="/assets/self-play-index.css">
</head>
<body data-research-world="${game}">
<a class="skip" href="#main">本文へ</a>
<header class="site-header wrap">
${gameIndexTrail(game, 'ページ上部の階層ナビゲーション')}
</header>
<main id="main" class="news-page wrap self-play-index">
<h1>${heading}</h1>
${current ? '' : selfPlayIntro(game)}
<div class="self-play-index-layout">
<nav class="self-play-index-archive" aria-labelledby="self-play-months">
  <h2 id="self-play-months">月別一覧</h2>
  <ul>${latest}${months}</ul>
</nav>
<section class="self-play-index-recent" aria-labelledby="results-title">
<h2 id="results-title">${selfPlayLogo()}</h2>
${current ? '' : '<p class="self-play-index-view">最新記事</p>'}
${sections}
</section>
</div>
</main>
<footer class="site-footer wrap self-play-index-footer">
${gameIndexTrail(game, 'ページ下部の階層ナビゲーション')}
<p>きふわらべと、その作者の冒険。</p>
</footer>
</body>
</html>
`;
}

export async function updateSelfPlayIndexes({ root = defaultRoot } = {}) {
  for (const game of Object.keys(gameNames)) {
    const base = `/${game}/self-play/`;
    const directory = path.join(root, 'docs', game, 'self-play');
    const index = path.join(directory, 'index.html');
    const html = await readFile(index, 'utf8');
    const current = readEntries(html, origin + base);
    if (!current.length) throw Error(`自己対局の一覧が空です: ${base}`);
    // Entries edited in the latest index take precedence over their monthly copies.
    const all = new Map(current.map(entry => [entry.key, entry]));
    for (const year of await readdir(directory, { withFileTypes: true })) {
      if (!year.isDirectory() || !/^\d{4}$/.test(year.name)) continue;
      for (const month of await readdir(path.join(directory, year.name), { withFileTypes: true })) {
        if (!month.isDirectory() || !/^(?:0[1-9]|1[0-2])$/.test(month.name)) continue;
        const folder = `${year.name}/${month.name}/`;
        const archived = await readFile(path.join(directory, folder, 'index.html'), 'utf8');
        for (const entry of readEntries(archived, origin + base + folder)) {
          if (!all.has(entry.key)) all.set(entry.key, entry);
        }
      }
    }
    const entries = [...all.values()].sort((a, b) => b.timestamp - a.timestamp);
    const groups = Map.groupBy(entries, entry => entry.month);
    for (const [month, cards] of groups) {
      const folder = path.join(directory, month);
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, 'index.html'), renderIndex(game, base, month, groups, cards));
    }
    await writeFile(index, renderIndex(game, base, '', groups, entries.slice(0, 30)));
  }
  await updateArticlePagers({ root, categories: ['self-play'] });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await updateSelfPlayIndexes();
  console.log('Updated latest and monthly self-play indexes for all four games.');
}
