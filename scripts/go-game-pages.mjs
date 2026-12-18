import { goRecordLogo } from './article-mastheads.mjs';
import { gameIndexTrail } from './game-index-navigation.mjs';
import { goLiveIntro } from './analysis-intro.mjs';

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function goGamePlayers(html, blackKifu, opponentSlug) {
  const opponent = html.match(/<strong>対局相手[：:]?\s*<\/strong>\s*([^<]+)/)?.[1];
  const pair = html.match(/<strong>対局[：:]\s*<\/strong>\s*黒\s*([^、<]+)、\s*白\s*([^。<]+)/);
  if (pair && !opponent) return { black: pair[1].trim(), white: pair[2].trim() };
  // The article uses HTML text, so preserve its already-escaped player name.
  const name = opponent?.replace(/\s*（(?:黒|白|棋譜表記：[^）]+)）\s*$/, '').trim() || opponentSlug;
  return blackKifu ? { black: 'きふわらべ', white: name } : { black: name, white: 'きふわらべ' };
}

const indexUrl = 'https://warabenture.com/go/game-analysis/';

export function goGameIndexEntries(html, page = indexUrl) {
  const list = html.match(/<ul class="card-list">([\s\S]*?)<\/ul>/)?.[1];
  if (list === undefined) throw Error('囲碁の対局リストが見つかりません。');
  const row = /<li>\s*<a href="([^"<>]+)">([^<]*)<\/a>\s*<p>\s*<time datetime="([^"]+)">[^<]*<\/time>\s*(?:<br\s*\/?>|／)\s*((?:(?!<\/li>)[\s\S])*?)<\/p>\s*<\/li>/g;
  if (list.replace(row, '').trim()) throw Error('囲碁の実戦棋譜一覧に未対応の掲載形式があります。');
  return [...list.matchAll(row)].map(([, href, title, datetime, description]) => ({
    href: new URL(href, page).pathname, title, datetime, description,
  }));
}

const boardSizePattern = /([0-9０-９]{1,2})\s*路(?:盤)?/;
const resultSizePrefix = new RegExp(`^${boardSizePattern.source}\\s*(?:[、,]\\s*|$)`);
const readBoardSize = value => value.match(boardSizePattern)?.[1].normalize('NFKC') || '';

export function goGameDetails(html, { black, white }) {
  const result = html.match(/<strong>結果[：:]?\s*<\/strong>\s*([^<]+)/)?.[1]?.trim();
  const server = html.match(/<strong>(?:対局サーバー|サーバー|対局場所)[：:]?\s*<\/strong>\s*([^<]+)/)?.[1]?.trim();
  const conditions = [...html.matchAll(/<strong>(?:対局条件|対局|盤サイズ|盤の大きさ)[：:]?\s*<\/strong>\s*([^<]+)/g)];
  const recordedSize = html.match(/([0-9０-９]{1,2})\s*路(?:盤)?\s*[、・,]\s*コミ/);
  const boardSize = conditions.map(([, value]) => readBoardSize(value)).find(Boolean) ||
    (recordedSize ? readBoardSize(recordedSize[0]) : '');
  return {
    black: black.replace(/^黒(?:は|[：:]\s*|\s+|(?=[a-z0-9]))/i, ''),
    white: white.replace(/^白(?:は|[：:]\s*|\s+|(?=[a-z0-9]))/i, ''),
    result,
    boardSize,
    server: server || (/\bCGOS\s*(?:第?\d+局|[（(]|の対局|棋譜|対局|面積)|<strong>[^<]*<\/strong>\s*CGOS\b/i.test(html) ? 'CGOS' : ''),
  };
}

const monthLabel = path => `${path.slice(0, 4)}年${Number(path.slice(5, 7))}月`;
const yearForDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit' });
const pathForDate = datetime => {
  const parts = yearForDate.formatToParts(new Date(datetime));
  return parts.find(part => part.type === 'year').value + '/' + parts.find(part => part.type === 'month').value + '/';
};

export function addGoArchiveEntries(archives, recent) {
  const known = new Set([...archives.values()].flat().map(entry => entry.href));
  for (const entry of recent) {
    if (known.has(entry.href)) continue;
    const month = pathForDate(entry.datetime);
    if (!archives.has(month)) archives.set(month, []);
    archives.get(month).push(entry);
    known.add(entry.href);
  }
}

function goGameRow(entry, game, summary) {
  if (!game) throw Error(`囲碁の実戦棋譜一覧の参照先を確認してください: ${entry.href}`);
  const date = dateFormat.format(new Date(entry.datetime)).replace(/\s*(?=\d{2}:\d{2}$)/, ' ');
  const archiveResult = /^(?:黒|白)[^／]*・(?:黒|白)[^／]*／\s*(.+)$/.exec(entry.description)?.[1];
  const recordedResult = game.result || archiveResult || '';
  const boardSize = game.boardSize || readBoardSize(recordedResult.match(resultSizePrefix)?.[0] ?? '') ||
    readBoardSize(archiveResult?.match(resultSizePrefix)?.[0] ?? '');
  const result = recordedResult.replace(resultSizePrefix, '');
  const winner = result.match(/(?:^|[、。／\s]|手で)([黒白])(?:の)?(?:[0-9０-９.．]+(?:点|目)(?:半)?|中押し|時間切れ|反則|不戦)?勝(?:ち|利)/)?.[1];
  const black = winner === '黒' ? `<strong>${game.black}</strong>` : game.black;
  const white = winner === '白' ? `<strong>${game.white}</strong>` : game.white;
  const note = summary || (!archiveResult ? entry.description : '');
  const details = [
    game.server,
    [boardSize && `${boardSize}路`, result.replace(/(勝ち|引き分け|持碁)。$/, '$1')].filter(Boolean).join('、'),
    `黒 ${black} vs 白 ${white}`,
    note && note !== result && `<span class="go-game-summary">${note}</span>`,
  ].filter(Boolean).join(' ／ ');
  return `<li><p class="go-game-date"><time datetime="${entry.datetime}">${date}</time></p><p class="go-game-title"><a href="${entry.href}">${entry.title}</a></p><p class="go-game-result">${details}</p></li>`;
}

export function mergeGoGameIndex(current, generated, latest = false) {
  const group = /(<h3 id="(games-\d{4}-\d{2})">[^<]+<\/h3>\s*<ul class="go-game-list" aria-labelledby="\2">)([\s\S]*?)(<\/ul>)/g;
  const groups = new Map();
  for (const [, opening, id, contents, closing] of [...current.matchAll(group), ...generated.matchAll(group)]) {
    if (!groups.has(id)) groups.set(id, { opening, closing, rows: new Map() });
    const rows = groups.get(id).rows;
    const pattern = /<li><p class="go-game-date"><time datetime="([^"]+)">[^<]*<\/time><\/p><p class="go-game-title"><a href="([^"]+)">[\s\S]*?<\/li>/g;
    if (contents.replace(pattern, '').trim()) throw Error(`囲碁の対局一覧に未対応の掲載形式があります: ${id}`);
    for (const [row, datetime, href] of contents.matchAll(pattern)) {
      if (!rows.has(href)) rows.set(href, { row, timestamp: Date.parse(datetime) });
    }
  }
  if (!groups.size || !current.match(group)?.length || !generated.match(group)?.length) {
    throw Error('囲碁の対局一覧を統合できません。');
  }
  let remaining = latest ? 30 : Infinity;
  const combined = [...groups].sort(([a], [b]) => b.localeCompare(a)).flatMap(([, { opening, closing, rows }]) => {
    const sorted = [...rows.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, remaining);
    remaining -= sorted.length;
    return sorted.length ? [opening + '\n' + sorted.map(({ row }) => row).join('\n') + '\n' + closing] : [];
  }).join('\n');
  const existing = [...current.matchAll(group)];
  for (let index = 1; index < existing.length; index++) {
    const prior = existing[index - 1];
    if (current.slice(prior.index + prior[0].length, existing[index].index).trim()) {
      throw Error('囲碁の対局一覧の月別グループ間に手動編集があります。');
    }
  }
  return current.slice(0, existing[0].index) + combined +
    current.slice(existing.at(-1).index + existing.at(-1)[0].length);
}

export function formatGoGameIndex(games, archives, summaries, month = '') {
  const indexPath = '/go/game-analysis/';
  const archivePaths = [...archives.keys()].sort().reverse();
  const label = month ? monthLabel(month) : '';
  const entries = (month ? archives.get(month) : [...archives.values()].flat())
    .toSorted((a, b) => Date.parse(b.datetime) - Date.parse(a.datetime));
  if (!month) entries.splice(30);
  const groups = Map.groupBy(entries, item => pathForDate(item.datetime));
  const latest = `<li><a href="${indexPath}"${month ? '' : ' aria-current="page"'}>最新記事</a></li>`;
  const navigation = archivePaths.map(path =>
    `<li><a href="${indexPath}${path}"${month === path ? ' aria-current="page"' : ''}>${monthLabel(path)}</a></li>`).join('');
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${label ? label + 'の' : ''}囲碁の実戦棋譜分析 | ワラベンチャー</title>
<link rel="stylesheet" href="/assets/portal.css"><link rel="stylesheet" href="/assets/news.css">
<link rel="stylesheet" href="/assets/go-game-list.css"><link rel="stylesheet" href="/assets/research-world.css">
</head><body data-research-world="go">
<header class="site-header wrap">
${gameIndexTrail('go', 'ページ上部の階層ナビゲーション')}
</header>
<main class="news-page wrap go-game-index">
<p class="eyebrow">KIFUWARABE GO POLYPROPYLENE</p><h1>囲碁の実戦棋譜分析</h1>
${month ? '' : goLiveIntro()}
<div class="go-game-layout">
<nav class="go-game-archive" aria-labelledby="go-months-title">
  <h2 id="go-months-title">月別一覧</h2>
  <ul>${latest}${navigation}</ul>
</nav>
<section class="go-game-recent" aria-labelledby="go-recent-title">
<h2 id="go-recent-title">${goRecordLogo()}</h2>
${month ? '' : '<p class="go-game-view">最新記事</p>'}
${[...groups].map(([path, rows]) => {
  const id = 'games-' + path.slice(0, -1).replace('/', '-');
  return `<h3 id="${id}">${monthLabel(path)}（日本時間）</h3>
<ul class="go-game-list" aria-labelledby="${id}">
${rows.map(entry => goGameRow(entry, games.get(entry.href), summaries.get(entry.href))).join('\n')}
</ul>`;
}).join('\n')}
</section>
</div>
</main>
<footer class="site-footer wrap go-game-footer">
${gameIndexTrail('go', 'ページ下部の階層ナビゲーション')}
<p>きふわらべと、その作者の冒険。</p>
</footer>
</body></html>
`;
}
