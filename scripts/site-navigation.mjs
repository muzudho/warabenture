import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderSiteTrail } from '../docs/assets/site-navigation.js';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const tagline = 'きふわらべと、その作者の冒険。';
const links = [
  ['article-category-links.css', '<link rel="stylesheet" href="/assets/article-category-links.css">'],
  ['site-navigation.css', '<link rel="stylesheet" href="/assets/site-navigation.css">'],
  ['site-navigation.js', '<script type="module" src="/assets/site-navigation.js"></script>'],
];

export function isNavigationPage(file, html) {
  return /^(?:index\.html|(?:go|shogi|renju|chess|dev-journal|about|news|play-ground)\/[\w./-]+\.html)$/.test(file)
    && !file.split('/').some(part => part === '.' || part === '..')
    && /<main\b/i.test(html) && html.includes('</main>')
    && !/http-equiv\s*=\s*["']?refresh|data-legacy-redirect/i.test(html);
}

function removeTrail(content) {
  return content.replace(/<nav\b[^>]*class="game-index-trail[^"<>]*"[^>]*>[\s\S]*?<\/nav>/g, '').trim();
}

function moveStudioDisclaimer(html, file) {
  if (!/^play-ground\/kifuwarabe-studio\/(?:go|shogi|renju|chess)\/latest\/index\.html$/.test(file)) return html;
  html = html.replace(/<main\b(?![^>]*\bdata-research-page=)/, '<main data-research-page="studio"');
  const legacy = /<footer class="commentary-disclaimer">([\s\S]*?)<\/footer>/;
  const disclaimer = html.match(legacy);
  if (!disclaimer || !html.includes('data-site-navigation')) return html;
  const note = `<div class="commentary-disclaimer">${disclaimer[1]}</div>`;
  return html.replace(disclaimer[0], '').replace(/<footer\b[^>]*\bdata-site-navigation\b[^>]*>[\s\S]*?<\/footer>/, footer => {
    const fallback = `<div class="site-navigation-note"><p>${tagline}</p></div>`;
    return footer.includes(fallback) ? footer.replace(fallback, `<div class="site-navigation-note">${note}</div>`)
      : footer.replace('</footer>', `${note}\n</footer>`);
  });
}

export function formatSiteNavigation(html, file) {
  if (!isNavigationPage(file, html)) return html;
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const pathname = '/' + file.replace(/index\.html$/, '');
  if (html.includes('/assets/site-navigation.js') && (html.match(/\bdata-site-navigation\b/g) ?? []).length === 2) {
    return moveStudioDisclaimer(html.replace(/<nav\b[^>]*class="game-index-trail[^"<>]*"[^>]*aria-label="(ページ(?:上部|下部)の階層ナビゲーション)"[^>]*>[\s\S]*?<\/nav>/g,
      (_, label) => renderSiteTrail(pathname, label).replaceAll('\n', eol)), file);
  }
  let result = html.replaceAll('\r\n', '\n');
  for (const [asset, tag] of links) {
    if (!result.includes(asset)) result = result.replace(/<\/head>/i, `${tag}\n</head>`);
  }

  const bodyStart = result.search(/<body\b/i);
  const mainStart = result.search(/<main\b/i);
  const mainEnd = result.lastIndexOf('</main>') + '</main>'.length;
  const prefix = result.slice(0, mainStart);
  const suffix = result.slice(mainEnd);
  const headerPattern = /<header\b[^>]*>([\s\S]*?)<\/header>/i;
  const oldHeader = prefix.slice(bodyStart).match(headerPattern);
  const oldStudioNav = prefix.slice(bodyStart).match(/<nav\b[^>]*class="commentary-site-head"[^>]*>([\s\S]*?)<\/nav>/i);
  let headerExtra = '';
  if (oldHeader) {
    let rest = removeTrail(oldHeader[1]).replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, '').trim();
    if (pathname === '/') headerExtra = oldHeader[1].match(/<nav\b[^>]*aria-label="メイン"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? '';
    rest = rest.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/g, '').replace(/^[\s／›|]+$/, '').trim();
    if (rest) headerExtra += `<div class="site-navigation-note">${rest}</div>`;
  } else if (oldStudioNav) {
    const related = oldStudioNav[1].replace(/<a\b[^>]*class="commentary-home"[^>]*>[\s\S]*?<\/a>/, '').trim();
    if (related) headerExtra = `<nav class="studio-related-links" aria-label="棋譜わらべの関連ページ">${related}</nav>`;
  }
  const header = `<header class="site-header wrap site-navigation-frame" data-site-navigation>\n${renderSiteTrail(pathname, 'ページ上部の階層ナビゲーション')}${headerExtra ? '\n' + headerExtra : ''}\n</header>\n`;

  const footerPattern = /<footer\b[^>]*>([\s\S]*?)<\/footer>/i;
  const oldFooter = suffix.match(footerPattern);
  const notes = oldFooter ? removeTrail(oldFooter[1]).replace(/<a\b[^>]*class="footer-brand"[^>]*>[\s\S]*?<\/a>/g, '').trim() : '';
  const footer = `\n<footer class="site-footer wrap site-navigation-frame" data-site-navigation>\n${renderSiteTrail(pathname, 'ページ下部の階層ナビゲーション')}\n<div class="site-navigation-note">${notes || `<p>${tagline}</p>`}</div>\n</footer>\n`;

  const navigation = oldHeader ?? oldStudioNav;
  const before = navigation ? prefix.replace(navigation[0], header) : prefix + header;
  const after = oldFooter ? suffix.replace(oldFooter[0], footer) : footer + suffix;
  return moveStudioDisclaimer(before + result.slice(mainStart, mainEnd) + after, file).replaceAll('\n', eol);
}

const hash = html => createHash('sha256').update(html.replaceAll('\r\n', '\n')).digest('hex');

export async function updateSiteNavigation({ root = defaultRoot } = {}) {
  const docs = path.join(root, 'docs');
  const tracked = {};
  for (const game of ['go', 'shogi']) {
    const filename = path.join(root, 'content', `${game}-import-hashes.json`);
    tracked[game] = { filename, value: JSON.parse(await readFile(filename, 'utf8')), modified: false };
  }
  let count = 0;
  for (const name of await readdir(docs, { recursive: true })) {
    const file = name.replaceAll('\\', '/');
    if (!/^(?:index\.html|(?:go|shogi|renju|chess|dev-journal|about|news|play-ground)\/[\w./-]+\.html)$/.test(file)) continue;
    const filename = path.join(docs, file);
    const old = await readFile(filename, 'utf8');
    const next = formatSiteNavigation(old, file);
    if (next === old) continue;
    await writeFile(filename, next);
    const game = file.split('/')[0];
    const tracking = tracked[game];
    if (tracking) {
      const key = game === 'go' ? `docs/${file}` : file.slice(game.length + 1);
      if (tracking.value[key] === hash(old)) {
        tracking.value[key] = hash(next);
        tracking.modified = true;
      }
    }
    count++;
  }
  for (const { filename, value, modified } of Object.values(tracked)) if (modified) await writeFile(filename, JSON.stringify(value, null, 2) + '\n');
  return count;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Updated site navigation on ${await updateSiteNavigation()} pages.`);
}
