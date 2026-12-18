import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameIndexTrail, gameNames } from './game-index-navigation.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const tagline = 'きふわらべと、その作者の冒険。';
const stylesheet = '<link rel="stylesheet" href="/assets/game-index-trail.css">';
const hash = html => createHash('sha256').update(html.replaceAll('\r\n', '\n')).digest('hex');

export function formatResearchPageNavigation(html, game, studio = false) {
  if (html.includes('site-header wrap research-page-frame') || html.includes('data-site-navigation')) return html;
  const header = `<header class="site-header wrap research-page-frame">
${gameIndexTrail(game, 'ページ上部の階層ナビゲーション')}
</header>`;
  const footer = notes => `<footer class="site-footer wrap research-page-frame">
${gameIndexTrail(game, 'ページ下部の階層ナビゲーション')}
${notes || `<p>${tagline}</p>`}
</footer>`;
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  html = html.replaceAll('\r\n', '\n');
  if (!html.includes('/assets/game-index-trail.css')) {
    html = html.replace('</head>', `${stylesheet}\n</head>`);
  }

  if (studio) {
    html = html.replace(/<nav class="commentary-site-head"[^>]*>([\s\S]*?)<\/nav>\s*<main>/, (_, links) => {
      const related = links.replaceAll(new RegExp(`^ +<a[^>]*href="/(?:${game}/)?">[^<]*</a>\\n`, 'gm'), '');
      return `${header}\n  <main data-research-page="studio">
    <nav class="studio-related-links" aria-label="棋譜わらべの関連ページ">${related}</nav>`;
    }).replace(/\s*<footer class="commentary-disclaimer">([\s\S]*?)<\/footer>\s*<\/main>/,
      (_, notes) => `\n  </main>\n${footer(`<div class="commentary-disclaimer">${notes.trim()}</div>`)}`);
  } else {
    html = html.replace(/(?:<header\b[^>]*>(?:(?!<main\b)[\s\S])*?<\/header>\s*)?(?=<main\b)/, () => {
      // A page without a header still needs the site navigation.
      return `${header}\n`;
    })
      .replace(/<main\b(?![^>]*\bdata-research-page\s*=)/, '<main data-research-page="articles"')
      .replace(/<\/main>(?:\s*<footer\b[^>]*>([\s\S]*?)<\/footer>)?/, (_, content) => {
        const notes = content?.replace(/<a class="footer-brand" href="\/">WARABENTURE<\/a>/, '').trim();
        const customNotes = notes && ![tagline, `<p>${tagline}</p>`, `<span>${tagline}</span>`].includes(notes);
        return `</main>\n${footer(customNotes ? `<div class="research-footer-note">${notes}</div>` : '')}`;
      });
  }
  if (!html.includes(header) || !html.includes('site-footer wrap research-page-frame')) {
    throw Error(`Could not find the navigation for ${game}`);
  }
  return html.replaceAll('\n', eol);
}

export function formatGameArticleNavigation(html, game) {
  if (!html.includes('</main>') || /data-official-game-article|data-legacy-redirect|http-equiv\s*=\s*["']?refresh/i.test(html)) return html;
  if (/<header\b[^>]*>\s*<nav class="game-index-trail"/.test(html)
      && /<footer\b[^>]*>\s*<nav class="game-index-trail"/.test(html)) return html;
  return formatResearchPageNavigation(html, game);
}

export async function updateResearchPageNavigation({ root = defaultRoot } = {}) {
  const docs = path.join(root, 'docs');
  let updated = 0;
  for (const game of Object.keys(gameNames)) {
    const studio = path.join(docs, 'play-ground', 'kifuwarabe-studio', game, 'latest', 'index.html');
    const studioHtml = await readFile(studio, 'utf8');
    const next = formatResearchPageNavigation(studioHtml, game, true);
    if (next !== studioHtml) {
      await writeFile(studio, next);
      updated++;
    }
    const tracked = game === 'go' || game === 'shogi';
    const trackingFile = path.join(root, 'content', `${game}-import-hashes.json`);
    const tracking = tracked ? JSON.parse(await readFile(trackingFile, 'utf8')) : {};
    let trackingChanged = false;
    async function update(relative, formatter) {
      const file = path.join(docs, game, relative);
      const html = await readFile(file, 'utf8');
      if (!html.includes('</main>')) return;
      const formatted = formatter(html, game);
      if (formatted === html) return;
      await writeFile(file, formatted);
      updated++;
      const key = game === 'go' ? `docs/${game}/${relative}` : relative;
      if (tracking[key] === hash(html)) {
        tracking[key] = hash(formatted);
        trackingChanged = true;
      }
    }
    await update('index.html', formatResearchPageNavigation);
    for (const category of ['lessons', 'tactics', 'game-analysis', 'self-play']) {
      const directory = path.join(docs, game, category);
      const gameArticle = category === 'game-analysis' || category === 'self-play';
      const articlePath = gameArticle ? /^\d{8}-[^/]+\/index\.html$/ : /^(?:\d+\/)?index\.html$/;
      const entries = await readdir(directory, { recursive: true }).catch(error => {
        if (gameArticle && error.code === 'ENOENT') return [];
        throw error;
      });
      for (const entry of entries) {
        const relative = entry.replaceAll('\\', '/');
        if (!articlePath.test(relative)) continue;
        await update(`${category}/${relative}`, gameArticle ? formatGameArticleNavigation : formatResearchPageNavigation);
      }
    }
    if (trackingChanged) await writeFile(trackingFile, `${JSON.stringify(tracking, null, 2)}\n`);
  }
  return updated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Updated navigation on ${await updateResearchPageNavigation()} research pages.`);
}
