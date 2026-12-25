import { spawnSync } from 'node:child_process';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCreationHistoryPage } from './creation-history.mjs';
import { mergeTakeawayList } from './takeaway-list.mjs';
import { articleListBadges } from './article-mastheads.mjs';
import { readCommentary } from '../docs/assets/vendor/kifuwarabe-studio-0.6.0/shared/commentary-markdown.js';
import { formatSiteNavigation, removeTakeawayReturnLinks } from './site-navigation.mjs';
import { normalizeArticleDataPanels } from './article-data.mjs';
import { formatSelfPlayEntries } from './self-play-indexes.mjs';
import { addSelfPlayPlayerCharacters } from './self-play-players.mjs';
import { articlePagerPlans, renderArticlePager } from './article-pagers.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = await realpath(path.join(root, 'docs'));
const origin = 'https://warabenture.com';
const statusPath = 'news/publication-status.json';
const interval = 3600;
const check = process.argv.includes('--check');
const immediate = process.argv.includes('--now');
const games = ['go', 'shogi', 'renju', 'chess'];
const categories = ['game-analysis', 'self-play', 'development', 'lessons', 'tactics', 'official-games', 'experiments'];
const articlePattern = /^(?:\/(?:go|shogi|renju|chess))\/(?:(?:game-analysis|self-play|development|experiments)\/\d{8}-[\w-]+|(?:lessons|tactics)\/\d+|official-games\/[\w-]+\/[\w-]+)\/$/;
const attachmentPattern = /\.(?:sgf|pgn|csa|kif|ki2|kifu|md)$|\/moves\.json$/i;
const hrefPattern = /\b(href|src|data-kifu|data-commentary)="([^"<>]+)"/g;
const cardPattern = /<article\s+class="self-play-entry"[^>]*>[^]*?<\/article>|<li(?:\s[^>]*)?>[^]*?<\/li>/g;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const safePath = file => /^[\w./-]+$/.test(file) && !file.split('/').some(part => !part || part === '.' || part === '..');
const htmlPath = url => url.slice(1).replace(/\/$/, '/index.html');

async function local(file, optional = false) {
  if (!safePath(file)) throw Error(`Invalid public path: ${file}`);
  const name = path.join(docs, file);
  try {
    if (await realpath(name) !== name) throw Error(`Redirected local file: ${file}`);
    const bytes = await readFile(name);
    if (!file.endsWith('.html')) return bytes;
    let html = formatSiteNavigation(bytes.toString('utf8'), file);
    if (articlePattern.test('/' + file.replace(/index\.html$/, ''))) {
      html = normalizeArticleDataPanels(html);
      if (/^(?:go|shogi|renju|chess)\/self-play\//.test(file)
        && await publicFile('assets/characters/girl-board-front-oblique-480x672-v4.png', 'HEAD')
        && await publicFile('assets/characters/warabemochi-portrait-v1.png', 'HEAD')) {
        html = await addSelfPlayPlayerCharacters(html, file, docs, {
          allowSukonbushi: Boolean(await publicFile('assets/characters/sukonbushi-portrait-v6.png', 'HEAD')),
          allowTsumerandamushi: Boolean(await publicFile('assets/characters/tsumerandamushi-portrait-v1.png', 'HEAD')),
          allowRandamushi: Boolean(await publicFile('assets/characters/randamushi-portrait-v1.png', 'HEAD')),
        });
      }
    }
    return Buffer.from(html);
  } catch (error) {
    if (optional && error.code === 'ENOENT') return null;
    throw error;
  }
}

function reference(value, from) {
  const url = URL.parse(value.replaceAll('&amp;', '&'), origin + from);
  return url?.origin === origin ? url.pathname.replace(/\/index\.html$/, '/') : null;
}

const remoteReads = new Map();
function publicFile(file, method = 'GET') {
  const key = method + ' ' + file;
  if (!remoteReads.has(key)) {
    remoteReads.set(key, (async () => {
      const url = new URL('/' + file, origin);
      url.searchParams.set('publication-check', String(Date.now()));
      const response = await fetch(url, { method, cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (response.status === 404) return null;
      if (!response.ok || response.redirected) throw Error(`Public response ${response.status}: ${file}`);
      return method === 'HEAD' ? true : Buffer.from(await response.arrayBuffer());
    })());
  }
  return remoteReads.get(key);
}

async function concurrent(items, visit) {
  const iterator = items.entries();
  const results = [];
  await Promise.all(Array.from({ length: 10 }, async () => {
    for (const [index, item] of iterator) results[index] = await visit(item);
  }));
  return results;
}

const previousStatus = await publicFile(statusPath);
const lastCheck = Date.parse(previousStatus ? JSON.parse(previousStatus).checkedAt : '');
if (!check && !immediate && Date.now() < lastCheck + interval * 1000) {
  console.log('Queued until one hour after the previous publication check.');
  process.exit(0);
}

function articleCards(html, directory) {
  const cards = new Map();
  for (const [row] of html.matchAll(cardPattern)) {
    const links = [...row.matchAll(hrefPattern)].map(([, , href]) => reference(href, directory));
    const article = links.find(url => url && articlePattern.test(url) && url.startsWith(directory.replace(/\d{4}\/\d{2}\/$/, '')));
    if (article) cards.set(article, row);
  }
  return cards;
}

const indexes = new Map();
const candidates = new Set();
for (const game of games) {
  for (const category of categories) {
    const directory = `${game}/${category}`;
    const main = await local(directory + '/index.html', true);
    if (!main) continue;
    const names = await readdir(path.join(docs, directory), { recursive: true });
    const indexPaths = ['index.html', ...names.map(name => name.replaceAll('\\', '/'))
      .filter(name => /^(?:\d{4}\/\d{2}|[\w-]+)\/index\.html$/.test(name) &&
        (category === 'official-games' || /^\d{4}\/\d{2}\//.test(name)))];
    for (const name of indexPaths) {
      const file = directory + '/' + name;
      const html = (name === 'index.html' ? main : await local(file)).toString('utf8');
      const url = '/' + file.replace(/index\.html$/, '');
      const cards = articleCards(html, url);
      if (!cards.size) continue;
      indexes.set(file, { html, url, cards, category });
      for (const article of cards.keys()) candidates.add(article);
    }
  }
}

const correctionPrefix = '--correct-article=';
const corrections = new Set(process.argv.filter(arg => arg.startsWith(correctionPrefix)).map(arg => arg.slice(correctionPrefix.length)));
for (const url of corrections) {
  if (!articlePattern.test(url) || !candidates.has(url)) throw Error(`Correction is not a listed article: ${url}`);
}

const planned = new Map();
const articles = new Map();
const recorded = JSON.parse((await readFile(path.join(root, 'content/creation-history.json'), 'utf8'))).entries;
const knownDates = new Map(recorded.map(entry => [entry.url, entry.recordedAt]));
const missing = await concurrent([...candidates], async url => await publicFile(htmlPath(url), 'HEAD') ? null : url);
const protectedText = /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_-]{20,}|file:\/\/\/|[a-z]:[\\/](?:Users|Projects)[\\/]/i;
function addContent(file, bytes, old = null) {
  if (protectedText.test(bytes.toString('utf8'))) throw Error(`Review local or private data: ${file}`);
  if (!old?.equals(bytes)) planned.set(file, { old, next: bytes });
}

// Include only the generated public journal and accounts pages, once the
// park has been published. The underlying activity records are private.
const botLot = 'dev-journal/bot-lot';
if (await publicFile(botLot + '/index.html', 'HEAD')) {
  for (const section of ['journal', 'accounts']) {
    const directory = botLot + '/' + section;
    const main = await local(directory + '/index.html', true);
    if (!main) continue;
    const names = (await readdir(path.join(docs, directory), { recursive: true }))
      .map(name => name.replaceAll('\\', '/'))
      .filter(name => /^\d{4}\/\d{2}\/index\.html$/.test(name));
    for (const name of ['index.html', ...names]) {
      const file = directory + '/' + name;
      const bytes = name === 'index.html' ? main : await local(file);
      addContent(file, bytes, await publicFile(file));
    }
  }
}

const goRedirects = JSON.parse(await readFile(path.join(root, 'content/go-permalinks.json'), 'utf8'));
for (const url of missing.filter(Boolean)) {
  const file = htmlPath(url);
  const bytes = await local(file);
  const html = bytes.toString('utf8');
  if (/<meta[^>]+http-equiv=["']refresh/i.test(html) || !/<main\b/i.test(html)) continue;
  const title = html.match(/<h1\b[^>]*>([^<]+)<\/h1>/i)?.[1];
  if (!title) throw Error(`Article title absent: ${file}`);
  addContent(file, bytes);
  articles.set(url, { title, html, recordedAt: knownDates.get(url) });
}

const correctedArticles = new Map();
for (const url of corrections) {
  const file = htmlPath(url);
  const old = await publicFile(file);
  if (!old) throw Error(`Correction is not published yet: ${file}`);
  const bytes = await local(file);
  const html = bytes.toString('utf8');
  if (!/<main\b/i.test(html) || /<meta[^>]+http-equiv=["']refresh/i.test(html)) throw Error(`Correction is not an article: ${file}`);
  addContent(file, bytes, old);
  correctedArticles.set(url, { html });
}

// Link a newly published self-play article to the already public sequence.
// Refresh its immediate neighbours as part of the same publication.
const changedSelfPlay = [...articles.keys(), ...correctedArticles.keys()]
  .filter(url => /^\/(?:go|shogi|renju|chess)\/self-play\//.test(url));
for (const game of new Set(changedSelfPlay.map(url => url.split('/')[1]))) {
  const base = `${game}/self-play/`;
  const pages = new Map([...indexes].filter(([file]) => file.startsWith(base))
    .map(([file, entry]) => [file, entry.html]));
  const folders = await readdir(path.join(docs, base), { withFileTypes: true });
  const articleFiles = folders.filter(entry => entry.isDirectory() && /^\d{8}-[\w-]+$/.test(entry.name))
    .map(entry => base + entry.name + '/index.html');
  await concurrent(articleFiles, async file => {
    const url = '/' + file.replace(/index\.html$/, '');
    if (articles.has(url) || await publicFile(file, 'HEAD')) {
      pages.set(file, await readFile(path.join(docs, file), 'utf8'));
    }
  });
  const plans = articlePagerPlans(pages);
  const touched = new Set();
  for (const url of changedSelfPlay.filter(url => url.startsWith('/' + base))) {
    const file = htmlPath(url);
    const plan = plans.get(file);
    if (!plan) continue;
    for (const entry of [file, plan.previous, plan.next]) if (entry) touched.add(entry);
  }
  for (const file of touched) {
    const url = '/' + file.replace(/index\.html$/, '');
    const article = articles.get(url) ?? correctedArticles.get(url);
    const old = planned.get(file)?.old ?? await publicFile(file);
    const source = article?.html ?? old?.toString('utf8');
    if (!source) continue;
    const html = renderArticlePager(source, file, plans.get(file));
    if (article) article.html = html;
    addContent(file, Buffer.from(html), old);
  }
}

const dependencies = new Set();
for (const [url, { html }] of [...articles, ...correctedArticles]) {
  const original = url.startsWith('/go/') && Object.entries(goRedirects).find(([, target]) => '/go/' + target === url + 'index.html')?.[0];
  const folders = [url, ...(original ? ['/go/' + original.replace(/index\.html$/, '')] : [])];
  for (const [, , href] of html.matchAll(hrefPattern)) {
    const target = reference(href, url);
    if (!target || target === url) continue;
    const file = target === '/' ? 'index.html' : htmlPath(target);
    if (!safePath(file)) throw Error(`Unsupported article reference: ${target}`);
    if (attachmentPattern.test(target) && folders.some(folder => target.startsWith(folder)) && !planned.has(file)) {
      const old = corrections.has(url) ? await publicFile(file) : null;
      if (corrections.has(url) || !await publicFile(file, 'HEAD')) {
        const bytes = await local(file);
        if (file.endsWith('.md')) {
          try { readCommentary(bytes.toString('utf8')); }
          catch (error) { throw Error(`Invalid commentary: ${file}: ${error.message}`); }
        }
        addContent(file, bytes, old);
      }
    }
    dependencies.add(file);
  }
}

function mergeIndex(before, index, additions) {
  // Preserve the live index markup and take only the cards approved for this publication.
  if (index.category === 'lessons' || index.category === 'tactics') {
    const merged = mergeTakeawayList(before, index.html, additions.map(([, card]) => card));
    if (!merged) throw Error(`Article list missing: ${index.url}`);
    return merged;
  }
  if (index.category === 'experiments') {
    const list = /(<ol class="news-headlines"[^>]*>)([\s\S]*?)(<\/ol>)/;
    if (!list.test(before)) throw Error(`Experiment list missing: ${index.url}`);
    return before.replace(list, (_, opening, contents, closing) => {
      const rows = [...contents.matchAll(cardPattern)].map(([row]) => row).concat(additions.map(([, row]) => row));
      const entries = rows.map(row => {
        const time = Date.parse(row.match(/<time\b[^>]*\bdatetime="([^"]+)"/)?.[1]);
        if (!Number.isFinite(time)) throw Error(`Experiment article date missing: ${index.url}`);
        return { time, row };
      });
      entries.sort((a, b) => b.time - a.time);
      return opening + '\n' + entries.map(({ row }) => row).join('\n') + '\n' + closing;
    }).replace(/\s*<p class="experiment-empty">[^<]*<\/p>/, '');
  }
  const legacyShogi = /<ul class="shogi-game-list" aria-labelledby="practice-games">/;
  if (index.url === '/shogi/game-analysis/' && legacyShogi.test(before)) {
    const archiveLinks = new Set();
    for (const [, card] of additions) {
      const date = card.match(/<time\b[^>]*datetime="(\d{4})-(\d{2})/)?.slice(1).join('/');
      if (!date) throw Error('Missing Shogi archive month');
      const archive = index.url + date + '/';
      if (!before.includes(`href="${archive}"`)) archiveLinks.add(archive);
    }
    const links = [...archiveLinks].map(url => `<p><a href="${url}">${url.slice(-8, -4)}年${Number(url.slice(-3, -1))}月の一覧</a></p>`).join('\n');
    return before.replace(legacyShogi, match => links + (links ? '\n' : '') + match + '\n' +
      additions.toReversed().map(([, card]) => card).join('\n'));
  }
  if (index.category === 'game-analysis' || index.category === 'self-play') {
    let html = before;
    for (const [url, card] of additions) {
      const date = card.match(/<time\b[^>]*datetime="(\d{4})-(\d{2})/)?.slice(1).join('-');
      if (!date) throw Error(`Missing archive month: ${url}`);
      const id = index.category === 'self-play' ? `self-play-${date}` : `games-${date}`;
      const opening = new RegExp(`<h3[^>]* id="${id}"[^>]*>[^<]+</h3>` +
        (index.category === 'game-analysis' ? `\\s*<ul class="[^"]+" aria-labelledby="${id}">` : ''));
      if (!opening.test(html)) {
        const template = index.html.match(opening)?.[0];
        const firstGroup = /(?:<section aria-labelledby="self-play-\d{4}-\d{2}">\s*)?<h3[^>]* id="(?:games|self-play)-\d{4}-\d{2}"[^>]*>/;
        if (!template || !firstGroup.test(html)) throw Error(`Archive section missing: ${index.url}`);
        const group = index.category === 'self-play' ? `<section aria-labelledby="${id}">\n${template}\n</section>` : `${template}\n</ul>`;
        html = html.replace(firstGroup, match => group + '\n' + match);
        const monthUrl = index.url + date.replace('-', '/') + '/';
        const monthLink = [...index.html.matchAll(/<li><a href="([^"]+)"[^>]*>[^<]+<\/a><\/li>/g)]
          .find(([, href]) => href === monthUrl);
        const latestLink = /(<li><a href="[^"]+"[^>]*>最新記事<\/a><\/li>)/;
        if (!monthLink || !latestLink.test(html)) throw Error(`Month archive link missing: ${monthUrl}`);
        html = html.replace(latestLink, match => match + monthLink[0]);
      }
      html = html.replace(opening, match => match + '\n  ' + card);
    }
    return html;
  }
  const list = /<(?:ul|ol) class="(?:card-list(?: takeaway-list)?|news-headlines|[\w-]*official[\w-]*)"[^>]*>/;
  if (!list.test(before)) throw Error(`Article list missing: ${index.url}`);
  return before.replace(list, match => match + '\n' + additions.map(([, card]) => card).join('\n'));
}

const publicationStamp = new Date().toISOString();

function experimentPublicationRow(row, recordedAt) {
  const pattern = /(<time\b[^>]*datetime=")[^"]+(">)[^<]+(<\/time>)/;
  if (!pattern.test(row)) throw Error('Experiment row date missing');
  const jst = new Date(Date.parse(recordedAt) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const [date, clock] = jst.split('T');
  const [year, month, day] = date.split('-');
  const label = `${year}年${month}月${day}日 ${clock}`;
  return row.replace(pattern, (_, first, second, last) => first + jst + ':00+09:00' + second + label + last);
}

for (const [file, index] of indexes) {
  const selected = [...index.cards].filter(([url]) => articles.has(url)).map(([url, row]) => [
    url, index.category === 'experiments' ? experimentPublicationRow(row, articles.get(url).recordedAt ?? publicationStamp) : row,
  ]);
  const corrected = [...index.cards].filter(([url]) => corrections.has(url));
  if (!selected.length && !corrected.length) continue;
  const old = await publicFile(file);
  if (!old) {
    // A new monthly page may be created once all of its article cards are public or in this batch.
    if (!/\/\d{4}\/\d{2}\/index\.html$/.test(file)) throw Error(`Existing list unavailable: ${file}`);
    for (const url of index.cards.keys()) dependencies.add(htmlPath(url));
    addContent(file, Buffer.from(index.html));
    continue;
  }
  const original = old.toString('utf8');
  const before = index.category === 'self-play' ? formatSelfPlayEntries(original) : original;
  const liveCards = articleCards(before, index.url);
  const additions = selected.filter(([url]) => !liveCards.has(url));
  let after = before;
  for (const [url, card] of corrected) {
    const liveCard = liveCards.get(url);
    if (!liveCard) throw Error(`Correction is missing from the public list: ${url} in ${file}`);
    if (liveCard !== card) after = after.replace(liveCard, () => card);
  }
  if (additions.length) after = mergeIndex(after, index, additions.reverse());
  if (index.category === 'lessons' || index.category === 'tactics') {
    after = removeTakeawayReturnLinks(articleListBadges(after, index.category), file);
  }
  if (index.category === 'self-play') after = formatSelfPlayEntries(after);
  if (after !== original) planned.set(file, { old, next: Buffer.from(after) });
}
await concurrent([...dependencies].filter(file => !planned.has(file)), async file => {
  if (!await publicFile(file, 'HEAD')) throw Error(`Article references a file that is not published: ${file}`);
});

if (articles.size) {
  const previous = await publicFile('news/recent.json');
  const data = JSON.parse(previous);
  const recent = [...data.entries];
  for (const [url, article] of articles) {
    if (!recent.some(entry => entry.url === url)) {
      recent.push({ url, title: article.title, recordedAt: article.recordedAt ?? publicationStamp });
    }
  }
  recent.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt) || a.url.localeCompare(b.url));
  const entries = recent.slice(0, 30);
  planned.set('news/recent.json', { old: previous, next: Buffer.from(JSON.stringify({ ...data, entries }, null, 2) + '\n') });
  const list = /<ol class="news-headlines">[^]*?<\/ol>/;
  for (const file of ['news/index.html', 'index.html']) {
    const old = await publicFile(file);
    const html = old.toString('utf8');
    const pattern = file === 'index.html' ? new RegExp(`(<!-- creation-history:start -->[^]*?)${list.source}`) : list;
    if (!pattern.test(html)) throw Error(`News list missing: ${file}`);
    const replacement = renderCreationHistoryPage(file === 'index.html' ? entries.slice(0, 3) : entries).match(list)[0];
    const next = html.replace(pattern, (matched, prefix) => (typeof prefix === 'string' ? prefix : '') + replacement);
    planned.set(file, { old, next: Buffer.from(next) });
  }
}

console.log(`Pending articles: ${articles.size}`);
if (corrections.size) console.log(`Articles checked for corrections: ${corrections.size}`);
for (const file of planned.keys()) console.log(file);
console.log(statusPath);
if (check) process.exit(0);

const { host, livePath, deployPath } = JSON.parse(await readFile(path.join(root, '.deploy/vps.json'), 'utf8'));
if (!/^[a-zA-Z0-9_.@-]+$/.test(host) ||
    ![livePath, deployPath].every(p => /^\/[a-zA-Z0-9_./-]+$/.test(p) && !p.split('/').includes('..'))) {
  throw Error('Invalid deployment configuration');
}
const updates = [...planned].map(([file, { old, next }]) => [file, old ? sha(old) : null, next.toString('base64')]);
const payload = Buffer.from(JSON.stringify({
  livePath, deployPath, updates, statusPath, statusHash: previousStatus ? sha(previousStatus) : null,
  immediate, interval,
})).toString('base64');
const transaction = await readFile(path.join(root, 'scripts/publish-article-batch.py'), 'utf8');
const ssh = spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=15', host, 'python3 -'],
  { cwd: root, input: `payload = '${payload}'\n` + transaction, encoding: 'utf8', timeout: 180000, windowsHide: true });
if (ssh.error || ssh.status !== 0) throw Error(ssh.error?.message || ssh.stderr || ssh.stdout);
const result = JSON.parse(ssh.stdout);
if (result.result === 'deferred') {
  console.log('Publication deferred by hourly lock.');
} else {
  remoteReads.clear();
  await concurrent([...planned], async ([file, { next }]) => {
    if (!(await publicFile(file))?.equals(next)) throw Error(`Public publication mismatch: ${file}`);
  });
  const status = JSON.parse(await publicFile(statusPath));
  if (status.checkedAt !== result.checkedAt || status.result !== result.result) throw Error('Public publication status differs');
  console.log(`Publication verified: ${result.result}, ${result.checkedAt}`);
}
