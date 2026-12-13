import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameIndexTrail, gameNames } from './game-index-navigation.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const tagline = 'きふわらべと、その作者の冒険。';
const stylesheet = '<link rel="stylesheet" href="/assets/game-index-trail.css">';
const hash = html => createHash('sha256').update(html.replaceAll('\r\n', '\n')).digest('hex');

function formatPage(html, game, studio) {
  if (html.includes('site-header wrap research-page-frame')) return html;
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
    html = html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, () => header)
      .replace(/<main\b/, '<main data-research-page="articles"')
      .replace(/<\/main>(?:\s*<footer\b[^>]*>([\s\S]*?)<\/footer>)?/, (_, content) => {
        const notes = content?.trim();
        return `</main>\n${footer(notes ? `<div class="research-footer-note">${notes}</div>` : '')}`;
      });
  }
  if (!html.includes(header) || !html.includes('site-footer wrap research-page-frame')) {
    throw Error(`Could not find the navigation for ${game}`);
  }
  return html.replaceAll('\n', eol);
}

export async function updateResearchPageNavigation({ root = defaultRoot } = {}) {
  const docs = path.join(root, 'docs');
  let updated = 0;
  for (const game of Object.keys(gameNames)) {
    const studio = path.join(docs, 'play-ground', 'kifuwarabe-studio', game, 'latest', 'index.html');
    const studioHtml = await readFile(studio, 'utf8');
    const next = formatPage(studioHtml, game, true);
    if (next !== studioHtml) {
      await writeFile(studio, next);
      updated++;
    }
    const tracked = game === 'go' || game === 'shogi';
    const trackingFile = path.join(root, 'content', `${game}-import-hashes.json`);
    const tracking = tracked ? JSON.parse(await readFile(trackingFile, 'utf8')) : {};
    let trackingChanged = false;
    for (const category of ['lessons', 'tactics']) {
      const directory = path.join(docs, game, category);
      for (const entry of await readdir(directory, { recursive: true })) {
        const relative = entry.replaceAll('\\', '/');
        if (!/^(?:\d+\/)?index\.html$/.test(relative)) continue;
        const file = path.join(directory, entry);
        const html = await readFile(file, 'utf8');
        if (!html.includes('</main>')) continue;
        const formatted = formatPage(html, game, false);
        if (formatted === html) continue;
        await writeFile(file, formatted);
        updated++;
        const key = game === 'go' ? `docs/${game}/${category}/${relative}` : `${category}/${relative}`;
        if (tracking[key] === hash(html)) {
          tracking[key] = hash(formatted);
          trackingChanged = true;
        }
      }
    }
    if (trackingChanged) await writeFile(trackingFile, `${JSON.stringify(tracking, null, 2)}\n`);
  }
  return updated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Updated navigation on ${await updateResearchPageNavigation()} research pages.`);
}
