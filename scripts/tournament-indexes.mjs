import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameIndexTrail } from './game-index-navigation.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const stylesheets = ['portal', 'news', 'article-category-links', 'game-index-trail', 'official-game-index'];

export function formatOfficialGamePage(html, game, { article = false } = {}) {
  const header = `<header class="site-header wrap">\n${gameIndexTrail(game, 'ページ上部の階層ナビゲーション', { tournament: true })}\n</header>`;
  const footer = `<footer class="site-footer wrap official-game-footer">\n${gameIndexTrail(game, 'ページ下部の階層ナビゲーション', { tournament: true })}\n<p>きふわらべと、その作者の冒険。</p>\n</footer>`;
  for (const name of stylesheets) {
    if (!html.includes(`/assets/${name}.css`)) {
      html = html.replace('</head>', `<link rel="stylesheet" href="/assets/${name}.css">\n</head>`);
    }
  }
  if (!html.includes('data-site-navigation')) {
    html = html
      .replace(/<header\b[^>]*>[\s\S]*?<\/header>/, () => header)
      .replace(/<\/main>(?:\s*<footer\b[^>]*>[\s\S]*?<\/footer>)?/, () => `</main>\n${footer}`);
  }
  if (article) {
    return html
      .replace(/<main\b(?![^>]*\bdata-official-game-article\b)/, '<main data-official-game-article')
      .replace(/^[ \t]*<nav aria-label="パンくず">[^\n]*<\/nav>\r?\n/gm, '');
  }
  return html
    .replace(/<main\b([^>]*)>/, (_, attributes) => {
      const added = ['news-page', 'wrap', 'official-game-index'];
      if (!/\bclass="/.test(attributes)) return `<main${attributes} class="${added.join(' ')}">`;
      return `<main${attributes.replace(/\bclass="([^"]*)"/, (_, current) =>
        `class="${[...new Set([...current.split(/\s+/).filter(Boolean), ...added])].join(' ')}"`)}>`;
    })
    .replace(/<nav aria-label="パンくず">\s*<a href="(?:\/(?:go|shogi)\/official-games\/|\.\.\/)">(?:きふわらべ)?公式戦全局集<\/a>\s*<\/nav>\s*/, '');
}

export async function updateTournamentIndexes({ root = defaultRoot } = {}) {
  const updated = [];
  const hash = html => createHash('sha256').update(html.replaceAll('\r\n', '\n')).digest('hex');
  for (const game of ['go', 'shogi']) {
    const trackingFile = path.join(root, 'content', `${game}-import-hashes.json`);
    const tracking = JSON.parse(await readFile(trackingFile, 'utf8'));
    let trackingChanged = false;
    const gameDirectory = path.join(root, 'docs', game);
    async function update(relative, article, official = true) {
      const file = path.join(gameDirectory, relative);
      const original = await readFile(file, 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
      if (!original?.includes('</main>')) return;
      if (!official && !/class="article-pager__index" href="\/shogi\/official-games\//.test(original)) return;
      const next = formatOfficialGamePage(original, game, { article });
      if (next !== original) {
        await writeFile(file, next);
        updated.push(`${game}/${relative}`);
        const key = game === 'go' ? `docs/${game}/${relative}` : relative;
        if (tracking[key] === hash(original)) {
          tracking[key] = hash(next);
          trackingChanged = true;
        }
      }
    }
    const official = await readdir(path.join(gameDirectory, 'official-games'), { recursive: true });
    for (const item of official.map(name => name.replaceAll('\\', '/'))) {
      if (!/^\d{6}(?:\d{2})?-[^/]+\/(?:[^/]+\/)?index\.html$/.test(item)) continue;
      await update(`official-games/${item}`, item.split('/').length === 3);
    }
    if (game === 'shogi') {
      for (const item of await readdir(path.join(gameDirectory, 'game-analysis'), { withFileTypes: true })) {
        if (item.isDirectory()) await update(`game-analysis/${item.name}/index.html`, true, false);
      }
    }
    if (trackingChanged) await writeFile(trackingFile, `${JSON.stringify(tracking, null, 2)}\n`);
  }
  return updated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Updated ${(await updateTournamentIndexes()).length} official game pages.`);
}
