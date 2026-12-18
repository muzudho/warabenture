import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { updateCreationHistory } from './creation-history.mjs';
import { expandBoardDetails } from './shogi-board-visibility.mjs';
import { articleNames } from './article-names.mjs';
import { addLessonReferences } from './lesson-references.mjs';
import { addArticleData } from './article-data.mjs';
import { addExperimentLink, addSelfPlayLink, articleCategoryLinks } from './article-category-links.mjs';
import { articleListBadges, articleMasthead } from './article-mastheads.mjs';
import { researchWorld } from './research-world.mjs';
import { addResearchCover } from './research-cover.mjs';
import { engineBuildLabels } from './engine-build-labels.mjs';
import { normalizeShogiReplayRecords } from './shogi-replay-records.mjs';
import { addSharedArticleReplay, normalizeReplayCommentary } from './replay-commentary.mjs';
import { addGameIndexDetails, addGamePlayers, addOfficialGamesLink, formatGameIndex, linkOfficialGameBreadcrumb, shogiGameIndexPages } from './shogi-game-pages.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] || path.join(root, '../KifuwarabeShogiMaple/docs/ref'));
const dest = path.join(root, 'docs/shogi');
const trackingFile = path.join(root, 'content/shogi-import-hashes.json');
const tracking = JSON.parse(await readFile(trackingFile, 'utf8').catch(e => { if(e.code === 'ENOENT') return '{}'; throw e; }));
const hash = b => createHash('sha256').update(b.toString().replace(/\r\n/g, '\n')).digest('hex');
const pending = [];

function formatLesson(html) {
  const header = '<header><a href="/" style="margin-right:1.5rem">ワラベンチャー</a><a href="/shogi/">きふわらべの将棋研究</a></header>';
  const breadcrumbs = '<nav aria-label="パンくず"><a href="/shogi/">記事一覧</a> / <a href="/shogi/lessons/">気づきメモ一覧</a></nav>';
  return html
    .replace('<link rel="stylesheet" href="/assets/portal.css">', '<link rel="stylesheet" href="/go/articles.css">')
    .replace('<link rel="stylesheet" href="/assets/news.css">', '')
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/, header)
    .replace('<main class="news-page wrap">', `<main>${breadcrumbs}`)
    .replace(/(<p>\s*<strong>執筆日：[\s\S]*?<\/p>)(\s*)(<p class="intro">[\s\S]*?<\/p>)/,
      (_, metadata, gap, lead) => lead.replace('class="intro"', 'class="lead"') + gap + metadata.replace('<p>', '<p class="small">'))
    .replace(/(<\/h1>\s*)<p>/, '$1<p class="lead">')
    .replace(/<details><summary>/g, '<details class="article-note"><summary>')
    .replaceAll('class="news-note"', 'class="small"');
}

async function walk(dir) {
  for(const e of await readdir(dir, {withFileTypes:true})) {
    const file = path.join(dir,e.name);
    if(e.isSymbolicLink()) throw new Error('Symlinks are not public article sources.');
    if(e.isDirectory()) { await walk(file); continue; }
    const rel = path.relative(source,file);
    const key = rel.split(path.sep).join('/');
    const replayAsset = /^(?:self-play|game-analysis)\/\d{8}-[a-z0-9-]+\/(?:game\.csa|commentary\.md|variation\.csa|variation\.md)$/.test(key);
    if (!replayAsset && !/\.(html|css|js|json|svg)$/i.test(rel)) throw new Error(`Unsupported public asset: ${rel}`);
    const raw = await readFile(file);
    let html = /\.html$/i.test(rel) ? engineBuildLabels(articleNames(expandBoardDetails(raw.toString('utf8'))), 'shogi', key) : null;
    if (html) {
      if (!html.includes('/assets/shogi-boards.css')) {
        html = html.replace('</head>', '<link rel="stylesheet" href="/assets/shogi-boards.css"><script src="/assets/shogi-boards.js" defer></script></head>');
      }
      html = html.replace(/\/assets\/shogi-boards\.(css|js)(?:\?v=[^"]+)?"/g,
        (_, extension) => `/assets/shogi-boards.${extension}?v=20261205-side-colors"`);
    }
    if (html && key === 'index.html') {
      const links = addSelfPlayLink(addOfficialGamesLink(articleCategoryLinks(html)), { card: true });
      html = addResearchCover(addExperimentLink(links, { card: true }), 'shogi');
    }
    if (html && key === 'game-analysis/index.html') {
      html = await addGameIndexDetails(formatGameIndex(html), href =>
        readFile(path.join(source, 'game-analysis', href, 'index.html'), 'utf8').catch(error => {
          if (error.code === 'ENOENT') return '';
          throw error;
        }));
    }
    if (html && /^(lessons|tactics)\/index\.html$/.test(key)) html = articleListBadges(html, key.split('/')[0]);
    if (html && /^game-analysis\/\d{8}-[^/]+\/index\.html$/.test(key)) {
      html = linkOfficialGameBreadcrumb(addGamePlayers(html));
    }
    if (html && /^lessons\/\d+\/index\.html$/.test(key)) html = formatLesson(html);
    if (html) html = normalizeShogiReplayRecords(html, key);
    if (html && /^(?:lessons\/\d+|tactics\/\d+|game-analysis\/\d{8}-[^/]+)\/index\.html$/.test(key)) {
      html = html.replace(/<main\b/, '<main data-shogi-article');
    }
    if (html) html = addArticleData(addLessonReferences(researchWorld(articleMasthead(html, 'shogi', key), 'shogi'), 'shogi', key), key);
    const rendered = html === null ? null : addSharedArticleReplay(normalizeReplayCommentary(html), 'shogi', key);
    if (key === 'game-analysis/index.html') {
      const { latest, months } = shogiGameIndexPages(rendered);
      await queue(key, Buffer.from(latest));
      for (const [month, page] of months) await queue(`game-analysis/${month}index.html`, Buffer.from(page));
    } else {
      await queue(key, rendered === null ? raw : Buffer.from(rendered));
    }
  }
}
async function queue(key, data) {
  const target = path.join(dest, key);
  const old = await readFile(target).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (old && hash(old) !== hash(data) && hash(old) !== tracking[key]) throw new Error(`Local edit protected: ${key}`);
  pending.push({ target, key, data });
}
await walk(source);
for(const {target,key,data} of pending) { await mkdir(path.dirname(target),{recursive:true}); await writeFile(target,data); tracking[key]=hash(data); }
await writeFile(trackingFile,JSON.stringify(tracking,null,2)+'\n');
await updateCreationHistory({root});
console.log(`Imported ${pending.length} public Shogi files. Existing URLs and local edits are protected.`);
