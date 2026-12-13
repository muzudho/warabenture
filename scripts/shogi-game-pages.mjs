import { shogiRecordLogo } from './article-mastheads.mjs';
import { gameIndexTrail } from './game-index-navigation.mjs';
import { addShogiLiveIntro } from './analysis-intro.mjs';

const archive = '/shogi/official-games/';
const gameIndex = '/shogi/game-analysis/';

export function formatGameIndexNavigation(html) {
  return html
    .replace('/assets/shogi-game-list.css"', '/assets/shogi-game-list.css?v=research-nav"')
    .replace(/<header class="site-header wrap">[\s\S]*?<\/header>/,
      `<header class="site-header wrap">\n${gameIndexTrail('shogi', 'ページ上部の階層ナビゲーション')}\n</header>`)
    .replace(/<p>\s*<a href="(?:\/shogi\/|\.\.\/)">将棋研究の入口へ<\/a>\s*<\/p>/, '')
    .replace(/<footer class="site-footer wrap">[\s\S]*?<\/footer>/,
      `<footer class="site-footer wrap shogi-game-footer">\n${gameIndexTrail('shogi', 'ページ下部の階層ナビゲーション')}\n<p>きふわらべと、その作者の冒険。</p>\n</footer>`);
}

const archiveLink = `<section class="shogi-official-feature" aria-labelledby="official-title">
<h2 id="official-title"><a class="article-category-link" href="${archive}"><span class="article-category-label"><span class="article-category-mark article-category-mark--trophy" aria-hidden="true"><span></span></span><span>きふわらべ公式戦全局集</span></span></a></h2>
<p>大会ごとの対局を、棋譜と解説で振り返る。</p>
</section>`;

export function formatGameIndexMonths(html) {
  const gameList = /(<h2 id="practice-games">[^]*?<\/h2>)\s*<ul class="shogi-game-list" aria-labelledby="practice-games">\s*([^]*?)\s*<\/ul>/;
  return html.replace(gameList, (original, heading, list) => {
    const months = new Map();
    const rows = list.match(/<li>[^]*?<\/li>/g) ?? [];
    if (!rows.length || rows.join('').replace(/\s/g, '') !== list.replace(/\s/g, '')) return original;
    for (const row of rows) {
      const month = row.match(/<time\b[^>]*\bdatetime="(\d{4}-(?:0[1-9]|1[0-2]))-\d{2}/)?.[1];
      if (!month) return original;
      if (!months.has(month)) months.set(month, []);
      months.get(month).push(row);
    }
    const groups = [...months.keys()].sort().reverse().map(month => {
      const [year, number] = month.split('-');
      return { id: `games-${month}`, label: `${year}年${Number(number)}月`, rows: months.get(month) };
    });
    return `<div class="shogi-game-layout">
<nav class="shogi-game-archive" aria-labelledby="shogi-months-title">
  <h2 id="shogi-months-title">月別一覧</h2>
  <ul>${groups.map(({id, label}) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul>
</nav>
<section class="shogi-game-recent" aria-labelledby="practice-games">
${heading}
${groups.map(({id, label, rows}) => `<h3 class="shogi-game-month" id="${id}">${label}</h3>
<ul class="shogi-game-list" aria-labelledby="${id}">
${rows.join('\n')}
</ul>`).join('\n')}
</section>
</div>`;
  });
}

export function formatGameIndexDates(html) {
  return html.replace(/(<p class="shogi-game-meta"><time\b[^>]*>)(\d{4})-(\d{2})-(\d{2})( \d{2}:\d{2}<\/time>)/g,
    (_, start, year, month, day, time) => `${start}${year}年${Number(month)}月${Number(day)}日${time}`);
}

export function shogiGameIndexPages(html) {
  const monthSection = /<h3 class="shogi-game-month" id="games-(\d{4})-(\d{2})">([^<]+)<\/h3>\s*<ul class="shogi-game-list" aria-labelledby="games-\1-\2">[^]*?<\/ul>/g;
  const groups = [...html.matchAll(monthSection)];
  const pages = new Map();
  if (!groups.length) return { latest: addShogiLiveIntro(html), months: pages };

  const first = groups[0].index;
  const last = groups.at(-1).index + groups.at(-1)[0].length;
  const sidebar = current => `<nav class="shogi-game-archive" aria-labelledby="shogi-months-title">
  <h2 id="shogi-months-title">月別一覧</h2>
  <ul><li><a href="${gameIndex}"${current ? '' : ' aria-current="page"'}>最新記事</a></li>${groups.map(([, year, month, label]) => {
    const path = `${year}/${month}/`;
    return `<li><a href="${gameIndex}${path}"${current === path ? ' aria-current="page"' : ''}>${label}</a></li>`;
  }).join('')}</ul>
</nav>`;
  const withTimezone = ([section]) => section.replace('</h3>', '（日本時間）</h3>');
  const render = (sections, current) => (html.slice(0, first) + sections + html.slice(last))
    .replace(/<nav class="shogi-game-archive"[^]*?<\/nav>/, () => sidebar(current));
  for (const group of groups) {
    const [, year, month, label] = group;
    const path = `${year}/${month}/`;
    const section = withTimezone(group).replace(/href="(?=\d{8}-)/g, `href="${gameIndex}`);
    pages.set(path, render(section, path)
      .replace('<title>', `<title>${label}の`)
      .replace('https://warabenture.com/shogi/game-analysis/"', `https://warabenture.com${gameIndex}${path}"`));
  }
  const latestSections = [];
  let remaining = 30;
  for (const group of groups) {
    if (!remaining) break;
    latestSections.push(withTimezone(group).replace(/(<ul\b[^>]*>)\s*([^]*?)\s*<\/ul>/,
      (_, open, list) => {
        const rows = (list.match(/<li>[^]*?<\/li>/g) ?? []).slice(0, remaining);
        remaining -= rows.length;
        return `${open}\n${rows.join('\n')}\n</ul>`;
      }));
  }
  const latest = addShogiLiveIntro(render('<p class="shogi-game-view">最新記事</p>\n' + latestSections.join('\n'), ''));
  return { latest, months: pages };
}

export function formatGameIndex(html) {
  html = html
    .replace(/<section\b[^>]*\bid="denou-t2-20141101"[^>]*>[\s\S]*?<\/section>/, '')
    .replace('<p class="intro">一局の発見を、次の一局へ。</p>', '')
    .replace('<main class="news-page wrap">', '<main class="news-page wrap shogi-game-index">');
  html = formatGameIndexNavigation(withGameListStyles(html));
  const gameRow = /\s*<p>(?:(<time\b[^>]*>[^<]*<\/time>)\s*／\s*)?<a href="((\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})\d*-[^"/]+\/)">([^<]*)<\/a>\s*(?:—\s*)?([^<]*)<\/p>/g;
  const rows = [...html.matchAll(gameRow)].map(([, time, href, year, month, day, hour, minute, title, result]) => {
    const date = `${year}-${month}-${day}`;
    const timestamp = time || `<time datetime="${date}T${hour}:${minute}+09:00">${date} ${hour}:${minute}</time>`;
    return `<li><p class="shogi-game-meta">${timestamp}</p><p class="shogi-game-title"><a href="${href}">${title.replace(/^実戦分析：/, '')}</a></p><p class="shogi-game-result">${result}</p></li>`;
  });
  const list = html.replace(gameRow, '').replace('</h1>',
    `</h1>\n<h2 id="practice-games">${shogiRecordLogo()}</h2>\n<ul class="shogi-game-list" aria-labelledby="practice-games">\n${rows.join('\n')}\n</ul>\n`);
  return formatGameIndexDates(formatGameIndexMonths(list));
}

export async function addGameIndexDetails(html, readArticle) {
  const rows = /(<p class="shogi-game-meta"><time\b[^>]*>[^<]*<\/time>)([^<]*)(<\/p><p class="shogi-game-title"><a href="(\d{8}-[a-z0-9-]+\/)">[^<]*<\/a><\/p><p class="shogi-game-result">)(?:<span class="shogi-game-server">([^<]*)<\/span>(?: ／ )?)?([^<]*)(?:<span class="shogi-game-players">((?:[^<]|<strong>[^<]*<\/strong>)*)<\/span>)?<\/p>/g;
  const articles = await Promise.all([...html.matchAll(rows)].map(([, , , , href]) => readArticle(href)));
  let index = 0;
  return html.replace(rows, (_, time, place, title, href, listedServer, result, players = '') => {
    const article = articles[index++];
    const explicit = article.match(/<strong>(?:対局サーバー|サーバー|対局場所)：?<\/strong>\s*([^<]+)/)?.[1]?.trim();
    const floodgatePrefix = /^Floodgate\s*[、,]\s*/;
    const floodgate = floodgatePrefix.test(result) ||
      /<strong>(?:対局条件|結果)：?<\/strong>\s*Floodgate(?=[\s（、,。<])/i.test(article);
    const server = explicit || listedServer || place.replace(/^\s*(?:-|／)\s*/, '').trim() || (floodgate ? 'Floodgate' : '');
    if (players) result = result.replace(/\s+／\s*$/, '');
    result = result.replace(floodgatePrefix, '').trim()
      .replace(/((?:先手|後手)勝ち|千日手|持将棋|投了|引き分け)。$/, '$1');
    const names = gamePlayers(article);
    players = players.replace(/^[\s　]*／[\s　]*/, '');
    if (names.has('sente') && names.has('gote')) {
      const sente = names.get('sente').replaceAll('<', '&lt;');
      const gote = names.get('gote').replaceAll('<', '&lt;');
      const winner = result.match(/^(?:\d+手\s*[、,]\s*)?(先手|後手)(?:の)?(?:勝ち|勝利)(?=$|[。！!（\s])/)?.[1];
      players = `先手 ${winner === '先手' ? `<strong>${sente}</strong>` : sente} vs 後手 ${winner === '後手' ? `<strong>${gote}</strong>` : gote}`;
    }
    const details = [
      server && `<span class="shogi-game-server">${server}</span>`,
      result,
      players && `<span class="shogi-game-players">${players}</span>`,
    ].filter(Boolean).join(' ／ ');
    return `${time}${title}${details}</p>`;
  });
}

function gamePlayers(html) {
  const players = new Map();
  const main = html.match(/<main\b[^>]*>/)?.[0] ?? '';
  const paired = html.match(/<strong>対局者：?<\/strong>\s*先手\s+([^<]+?)\s*／\s*後手\s+([^<]+)</);
  const legacy = html.match(/<p>先手：([^<。]+)。後手：([^<。]+)。/);
  if (paired || legacy) {
    const [, black, white] = paired || legacy;
    players.set('sente', black.replace(/（サーバー名[^）]*）$/, '').trim());
    players.set('gote', white.trim());
  } else {
    for (const [, name, side] of html.matchAll(/<strong>対局(?:者|相手)：?<\/strong>\s*([^<]+?)（(先手|後手)(?:、[^）]*)?）/g)) {
      players.set(side === '先手' ? 'sente' : 'gote', name.trim());
    }
  }
  for (const [, side, name] of main.matchAll(/\bdata-shogi-(sente|gote)="([^"]+)"/g)) players.set(side, name);
  return players;
}

export function addGamePlayers(html) {
  if (/\bdata-shogi-(?:sente|gote)=/.test(html)) return html;
  const players = gamePlayers(html);
  const attributes = [...players].map(([side, name]) => ` data-shogi-${side}="${name.replaceAll('"', '&quot;')}"`).join('');
  return html.replace(/<main\b/, `<main${attributes}`);
}

export function linkOfficialGameBreadcrumb(html) {
  const tournament = `${archive}20141101-denou-t2/`;
  return html
    .replace('<a href="/shogi/game-analysis/#denou-t2-20141101">実戦棋譜分析</a>',
      `<a href="${tournament}">第２回将棋電王トーナメント</a>`)
    .replace('<a href="/shogi/game-analysis/#denou-t2-20141101">同じ大会の棋譜一覧へ戻る</a>',
      `<a href="${tournament}">同じ大会の棋譜一覧へ戻る</a>`);
}

export function addOfficialGamesLink(html) {
  return withGameListStyles(html.replace(/(<div class="reading-grid">[\s\S]*?<\/div>)/,
    `$1\n${archiveLink}\n`));
}

function withGameListStyles(html) {
  for (const css of ['article-category-links', 'shogi-game-list']) {
    if (!html.includes(`/assets/${css}.css`)) {
      html = html.replace('</head>', `<link rel="stylesheet" href="/assets/${css}.css"></head>`);
    }
  }
  return html;
}
