import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { updateCreationHistory } from './creation-history.mjs';
import { articleNames } from './article-names.mjs';
import { addLessonReferences } from './lesson-references.mjs';
import { addArticleData, collectArticleBacklinks, setArticleBacklinks } from './article-data.mjs';
import { addSelfPlayLink, articleCategoryLinks } from './article-category-links.mjs';
import { articleListBadges, articleMasthead } from './article-mastheads.mjs';
import { researchWorld } from './research-world.mjs';
import { engineBuildLabels } from './engine-build-labels.mjs';
import { addGoArchiveEntries, addGoResearchArtwork, formatGoGameIndex, goGameDetails, goGameIndexEntries, goGamePlayers } from './go-game-pages.mjs';
import { addSharedArticleReplay, normalizeReplayCommentary } from './replay-commentary.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] || path.join(root, '../KifuwarabeGoPolypropylene/docs/ref'));
const dest = path.join(root, 'docs/go');
const registryFile = path.join(root, 'content/go-permalinks.json');
const registry = JSON.parse(await readFile(registryFile, 'utf8').catch(e => { if (e.code === 'ENOENT') return '{}'; throw e; }));
const trackingFile = path.join(root, 'content/go-import-hashes.json');
const tracking = JSON.parse(await readFile(trackingFile, 'utf8').catch(e => { if (e.code === 'ENOENT') return '{}'; throw e; }));
const rawHash = value => createHash('sha256').update(value).digest('hex');
const hash = (value, file) => rawHash(/\.(html|css|js|json|txt|svg)$/i.test(file) ? value.toString().replace(/\r\n/g, '\n') : value);
const backlinks = await collectArticleBacklinks();

async function managedWrite(file, value, links) {
  const key = path.relative(root, file).split(path.sep).join('/');
  const previous = await readFile(file).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
  const rendered = links?.length ? setArticleBacklinks(value, links) : value;
  let previousBase = previous;
  if (previous && links?.length) {
    const withoutLinks = setArticleBacklinks(previous.toString());
    if (hash(setArticleBacklinks(withoutLinks, links), file) === hash(previous, file)) {
      previousBase = withoutLinks;
    }
  }
  const known = tracking[key];
  if (previous && hash(previous, file) !== hash(rendered, file) &&
      (!known || ![hash(previous, file), rawHash(previous), hash(previousBase, file)].includes(known))) {
    throw new Error(`Local edit protected: ${key}. Reconcile the source / site edit before importing.`);
  }
  await writeFile(file, rendered);
  tracking[key] = hash(value, file);
}
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isSymbolicLink()) throw new Error(`Symlink not supported: ${entry.name}`);
    if (entry.isDirectory()) files.push(...await walk(path.join(dir, entry.name)));
    else files.push(path.join(dir, entry.name));
  }
  return files;
}
const files = await walk(source);
const mapping = new Map();
const articles = [];
const games = new Map();
for (const file of files) {
  const rel = path.relative(source, file).split(path.sep).join('/');
  let target = rel;
  const nestedGame = /^game-analysis\/\d{4}\/\d{2}\/[^/]+\/index\.html$/.test(rel);
  const directGame = /^game-analysis\/\d{8}-\d{4,6}-(?:kifuwarabe-vs-([^/]+)|([^/]+)-vs-kifuwarabe)\/index\.html$/.exec(rel);
  if (nestedGame || directGame) {
    const html = await readFile(file, 'utf8');
    const date = html.match(/<time\s+datetime="(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    const text = html.replace(/<[^>]*>/g, '');
    const opponent = directGame ? directGame[1] || directGame[2] : rel.split('/')[3].split('-')[1];
    const intro = text.slice(0, 1800);
    const blackKifu = directGame ? Boolean(directGame[1]) : /黒(?:は)?きふわらべ[、，,]/.test(intro);
    const whiteKifu = directGame ? Boolean(directGame[2]) : /白(?:は)?きふわらべ/.test(intro) || /きふわらべ（思考エンジン・白）/.test(intro);
    if (!date || blackKifu === whiteKifu) throw new Error(`Confirm date / colors: ${rel}`);
    const players = blackKifu ? `kifuwarabe-vs-${opponent}` : `${opponent}-vs-kifuwarabe`;
    const slug = `${date[1]}${date[2]}${date[3]}-${date[4]}${date[5]}-${players}`;
    if (nestedGame) {
      target = registry[rel] || `game-analysis/${slug}/index.html`;
      registry[rel] = target;
    }
    articles.push({ title: articleNames(html.match(/<title>(.*?)\s*\|/s)[1]), url: `/go/${target.replace(/index\.html$/, '')}`, date: `${date[1]}-${date[2]}-${date[3]} ${date[4]}:${date[5]}` });
    games.set(articles.at(-1).url, goGameDetails(html, goGamePlayers(html, blackKifu, opponent)));
  }
  mapping.set(rel, target);
}
if (new Set(mapping.values()).size !== mapping.size) throw new Error('URL collision: keep seconds or add a stable suffix.');
const archives = new Map();
const summaries = new Map();
let recent = [];
for (const rel of mapping.keys()) {
  const month = /^game-analysis\/(\d{4}\/\d{2}\/)index\.html$/.exec(rel)?.[1];
  if (!month && rel !== 'game-analysis/index.html') continue;
  const html = articleNames(await readFile(path.join(source, rel), 'utf8'));
  const entries = goGameIndexEntries(html, new URL(rel, 'https://warabenture.com/go/')).map(entry => {
    const original = decodeURIComponent(entry.href.slice('/go/'.length));
    const mapped = mapping.get(original) || mapping.get(original.replace(/\/$/, '') + '/index.html');
    return mapped ? { ...entry, href: '/go/' + mapped.replace(/index\.html$/, '') } : entry;
  });
  if (month) archives.set(month, entries);
  else {
    recent = entries;
    for (const {href, description} of entries) summaries.set(href, description);
  }
}
addGoArchiveEntries(archives, recent);
function escape(text) { return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); }
for (const file of files) {
  const rel = path.relative(source, file).split(path.sep).join('/');
  const target = mapping.get(rel);
  const output = path.join(dest, target);
  await mkdir(path.dirname(output), { recursive: true });
  // 応援欄はワラベンチャー側の１か所で管理。取り込み元の設定で上書きしない。
  if (rel === 'article-links.js') {
    const local = await readFile(output).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
    if (local !== null) continue;
  }
  if (!rel.endsWith('.html')) {
    let value = await readFile(file);
    if (rel === 'cards.json') value = articleNames(value.toString());
    if (rel === 'articles.css') {
      // サイトでは碁と将棋の盤図ツールを共通のスタイルで表示する。
      const copyStyles = /^\.go-copy \{[^\n]*\n[\s\S]*?^\.go-copy-status \{[^\n]*\n/m;
      const standalone = value.toString().replace(/\r\n/g, '\n');
      if (!copyStyles.test(standalone)) throw new Error('Go board copy styles changed; reconcile with the shared stylesheet.');
      value = '@import url("../assets/replay-board-tools.css");\n'
        + '@import url("../assets/commentary-board.css");\n'
        + standalone.replace(copyStyles, '');
    }
    await managedWrite(output, value);
    continue;
  }
  let html = engineBuildLabels(articleNames(await readFile(file, 'utf8')), 'go', target);
  const articleList = /^(lessons|tactics)\/index\.html$/.exec(rel);
  if (articleList) {
    html = html.replace(/<p class="eyebrow">(気づきメモ|作戦ノート)<\/p>\s*(?=<h1>\1一覧<\/h1>)/, '');
    html = html.replace('<ol class="card-list">', '<ol class="card-list takeaway-list" role="list">');
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/takeaway-list.css">\n</head>');
  }
  html = html.replace(/\b(href|src)="([^"<>]+)"/g, (all, attr, value) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value)) return all;
    const original = new URL(value, `https://source.invalid/${rel}`);
    const old = decodeURIComponent(original.pathname.slice(1));
    const mapped = mapping.get(old) || mapping.get(`${old.replace(/\/$/, '')}/index.html`);
    if (!mapped) return all;
    let relative = path.posix.relative(path.posix.dirname(target), mapped);
    if (mapped.endsWith('index.html')) relative = relative.replace(/index\.html$/, '') || './';
    return `${attr}="${relative}${original.search}${original.hash}"`;
  });
  if (articleList) html = articleListBadges(html, articleList[1]);
  const month = /^game-analysis\/(\d{4}\/\d{2}\/)index\.html$/.exec(rel)?.[1];
  if (rel === 'game-analysis/index.html' || month) html = formatGoGameIndex(games, archives, summaries, month);
  const canonical = `https://warabenture.com/go/${target.replace(/index\.html$/, '')}`;
  html = html.replace('</head>', `<link rel="canonical" href="${canonical}"></head>`);
  html = html.replace(/<header>/, '<header><a href="/" style="margin-right:1.5rem">ワラベンチャー</a>');
  if (rel === 'index.html') {
    html = addGoResearchArtwork(addSelfPlayLink(articleCategoryLinks(html)))
      .replace(/<h2>図の読み方<\/h2>\s*<ul>[\s\S]*?<\/ul>/, '')
      .replace(/<h2>記事の読み方<\/h2>(?:\s*<p>[\s\S]*?<\/p>)+/, '');
  }
  html = articleMasthead(html, 'go', target);
  html = html.replace(/<h2>例外と注意点<\/h2>(\s*(?:<p\b[^>]*>[\s\S]*?<\/p>\s*)+)(?=<(?:details|h[2-6]|nav|\/main)\b)/g,
    '<details class="article-note"><summary>例外と注意点</summary>$1</details>');
  const needsBoardControls = html.includes('class="go-copy"') || /\bdata-article-replay=["']go["']/.test(html);
  if (needsBoardControls && !html.includes('/assets/go-board-controls.js')) {
    html = html.replace('</head>', '<link rel="stylesheet" href="/assets/go-board-controls.css?v=position-notes"><script src="/assets/go-board-controls.js?v=position-notes" type="module"></script></head>');
  }
  const page = normalizeReplayCommentary(addArticleData(addLessonReferences(researchWorld(html, 'go'), 'go', target), target));
  await managedWrite(output, addSharedArticleReplay(page, 'go', target), backlinks.get('/go/' + target.slice(0, -'index.html'.length)));
  if (target !== rel) {
    const alias = path.join(dest, rel);
    await mkdir(path.dirname(alias), { recursive: true });
    const localUrl = '/go/' + target.replace(/index\.html$/, '');
    await managedWrite(alias, `<!doctype html><html lang="ja"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${escape(localUrl)}"><link rel="canonical" href="${canonical}"><title>記事を移動しました</title><p><a href="${escape(localUrl)}">記事を読む</a></p><script>location.replace(${JSON.stringify(localUrl)}+location.search+location.hash)</script></html>`);
  }
}
await mkdir(path.dirname(registryFile), { recursive: true });
await writeFile(registryFile, JSON.stringify(registry, null, 2) + '\n');
articles.sort((a, b) => b.date.localeCompare(a.date));
await managedWrite(path.join(root, 'docs/articles.json'), JSON.stringify(articles, null, 2) + '\n');
await writeFile(trackingFile, JSON.stringify(tracking, null, 2) + '\n');
console.log(`Imported ${files.length} files, ${articles.length} game analyses into docs/go. Permalinks saved.`);
const history = await updateCreationHistory();
console.log(`Creation history: ${history.added} new pages, ${history.recent} recent headlines.`);
