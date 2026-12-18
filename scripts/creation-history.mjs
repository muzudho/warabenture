import { readFile, writeFile, readdir, mkdir, rename, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameIndexTrail } from './game-index-navigation.mjs';
import { formatSiteNavigation } from './site-navigation.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const decode = text => text.replace(/&(?:amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-f]+);/gi, entity => {
  const named = { '&amp;':'&', '&quot;':'"', '&apos;':"'", '&lt;':'<', '&gt;':'>', '&nbsp;':' ' };
  if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];
  return String.fromCodePoint(entity[2].toLowerCase() === 'x' ? parseInt(entity.slice(3,-1),16) : parseInt(entity.slice(2,-1),10));
});
async function load(file, fallback) { try { return JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } }
async function save(file, text) {
  if (await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return null; throw e; }) === text) return;
  await mkdir(path.dirname(file), { recursive:true });
  await writeFile(file + '.tmp', text);
  await rename(file + '.tmp', file);
}
function dateLabel(iso) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('ja-JP', { timeZone:'Asia/Tokyo', year:'numeric', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date(iso)).map(p => [p.type,p.value]));
  return `${values.year}年${values.month}月${values.day}日 ${values.hour}:${values.minute}`;
}
function headlines(entries) {
  return '<ol class="news-headlines">' + entries.map(entry => `<li><time datetime="${escape(entry.recordedAt)}">${dateLabel(entry.recordedAt)}</time><a href="${escape(entry.url)}">${escape(entry.title)}</a></li>`).join('') + '</ol>';
}

export function renderCreationHistoryPage(entries) {
  return formatSiteNavigation(`<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="ワラベンチャーに新しく加わったページを、最近30件まで紹介します。">
  <title>最近の新規作成履歴 | ワラベンチャー</title>
  <link rel="canonical" href="https://warabenture.com/news/">
  <link rel="stylesheet" href="../assets/portal.css">
  <link rel="stylesheet" href="../assets/news.css">
  <link rel="stylesheet" href="../assets/game-index-trail.css">
  <link rel="stylesheet" href="../assets/analysis-intro.css">
  <script type="module" src="../assets/news-publication-status.js"></script>
</head>
<body>
<a class="skip" href="#main">本文へ</a>
<header class="site-header wrap">
${gameIndexTrail(null, 'ページ上部のナビゲーション')}
</header>
<main id="main" class="news-page wrap creation-history-page">
  <p class="eyebrow">NEW ON WARABENTURE</p>
  <h1>最近の新規作成履歴</h1>
  <section class="analysis-dialogue" aria-label="前回の公開確認と次回の目安">
    <div class="analysis-dialogue__turn analysis-dialogue__turn--kurokichi">
      <img class="analysis-dialogue__face" src="../assets/analysis-face-kurokichi.png" width="48" height="48" alt="">
      <div>
        <p class="analysis-dialogue__speaker">黒吉</p>
        <p class="analysis-dialogue__bubble" id="news-publication-status">公開確認の結果は、記録ができ次第ここで知らせるぜ。</p>
      </div>
    </div>
  </section>
  <p class="intro">冒険の続きを、ヘッドラインで。<br>新しく加わったページを最近30件まで紹介します。</p>
  <p class="news-note">日時は新規ページを最初に記録した時刻です（日本時間）。記事の更新・転送ページは含めません。履歴の導入前から公開されているページの日時は推測せず、この一覧には追加していません。</p>
  <div class="news-list-heading"><h2>新しいページ</h2><span>${entries.length}件 / 最大30件</span></div>
  ${headlines(entries)}
  <p class="news-back"><a href="/">トップページへ戻る</a></p>
</main>
<footer class="site-footer wrap creation-history-footer">
${gameIndexTrail(null, 'ページ下部のナビゲーション')}
<p>きふわらべと、その作者の冒険。</p>
</footer>
</body>
</html>
`, 'news/index.html');
}

export async function updateCreationHistory({ root = defaultRoot, now = new Date(), newPages } = {}) {
  const docs = path.join(root,'docs');
  await mkdir(path.join(root,'.deploy'), { recursive:true });
  const lockFile = path.join(root,'.deploy/creation-history.lock');
  const lock = await open(lockFile,'wx');
  try {
    const stateFile = path.join(root,'content/creation-history-state.json');
    const historyFile = path.join(root,'content/creation-history.json');
    const state = await load(stateFile,null);
    if (!state) throw new Error('Initialize content/creation-history-state.json with the existing page URLs before recording new pages.');
    const history = await load(historyFile,{ version:1, entries:[] });
    const pages = new Map();
    async function walk(dir) {
      for (const entry of await readdir(dir,{withFileTypes:true})) {
        const file = path.join(dir,entry.name);
        if (entry.isSymbolicLink()) throw new Error('Public history does not follow symlinks');
        if (entry.isDirectory()) {
          if (file !== path.join(docs, 'assets', 'vendor')) await walk(file);
          continue;
        }
        if (!entry.name.endsWith('.html')) continue;
        const html = await readFile(file,'utf8');
        if (/<meta[^>]+http-equiv\s*=\s*["']?refresh|<html\b[^>]*\b(?:data-legacy-redirect\b|data-article-revision="archived")/i.test(html)) continue;
        const relative = path.relative(docs,file).split(path.sep).join('/');
        if (relative === 'news/index.html') continue;
        const url = '/' + relative.replace(/index\.html$/,'').split('/').map(encodeURIComponent).join('/');
        const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || relative).replace(/<[^>]*>/g,'').replace(/\s*\|.*$/s,'').trim());
        pages.set(url,title);
      }
    }
    await walk(docs);
    pages.set('/news/','最近の新規作成履歴');
    const known = new Set(state.knownPages);
    const added = [...pages].filter(([url]) => !known.has(url) && (!newPages || newPages.has(url)))
      .map(([url,title]) => ({url,title,recordedAt:now.toISOString()}));
    const entries = [...added,...history.entries.filter(entry => pages.has(entry.url)).map(entry => ({...entry,title:pages.get(entry.url)}))]
      .sort((a,b) => b.recordedAt.localeCompare(a.recordedAt) || a.url.localeCompare(b.url,'en')).slice(0,30);
    for (const { url } of added) known.add(url);
    const portalEntries = entries.slice(0,3).map(entry => /^\/play-ground\/kifuwarabe-studio\/(?:go|shogi|renju|chess)\/latest\/$/.test(entry.url)
      ? {...entry, url: entry.url+'?mode=editor'} : entry);
    const preview = `<section class="latest-pages" aria-labelledby="latest-pages-title"><h2 id="latest-pages-title">最近できたページ</h2>${headlines(portalEntries)}<a class="text-link" href="news/" aria-label="最近できたページをもっと見る">もっと見る</a></section>`;
    const portalFile = path.join(docs,'index.html');
    const portal = await readFile(portalFile,'utf8');
    const marker = /<!-- creation-history:start -->[\s\S]*?<!-- creation-history:end -->/;
    if (!marker.test(portal)) throw new Error('The portal needs creation-history start/end markers.');
    await save(path.join(docs,'news/index.html'),renderCreationHistoryPage(entries));
    await save(path.join(docs,'news/recent.json'),JSON.stringify({version:1,entries},null,2)+'\n');
    await save(portalFile,portal.replace(marker,`<!-- creation-history:start -->\n${preview}\n<!-- creation-history:end -->`));
    await save(historyFile,JSON.stringify({version:1,entries},null,2)+'\n');
    await save(stateFile,JSON.stringify({version:1,knownPages:[...known].sort()},null,2)+'\n');
    return { added:added.length, recent:entries.length };
  } finally { await lock.close(); await unlink(lockFile); }
}
