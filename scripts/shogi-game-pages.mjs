import { shogiRecordLogo } from './article-mastheads.mjs';

const archive = '/shogi/official-games/';

const archiveLink = `<section class="shogi-official-feature" aria-labelledby="official-title">
<h2 id="official-title"><a class="article-category-link" href="${archive}"><span class="article-category-label"><span class="article-category-mark article-category-mark--trophy" aria-hidden="true"><span></span></span><span>きふわらべ公式戦全局集</span></span></a></h2>
<p>大会ごとの対局を、棋譜と解説で振り返る。</p>
</section>`;

export function formatGameIndex(html) {
  html = html
    .replace(/<section\b[^>]*\bid="denou-t2-20141101"[^>]*>[\s\S]*?<\/section>/, '')
    .replace('<p class="intro">一局の発見を、次の一局へ。</p>', '')
    .replace('<main class="news-page wrap">', '<main class="news-page wrap shogi-game-index">');
  html = withGameListStyles(html);
  const gameRow = /\s*<p>(?:(<time\b[^>]*>[^<]*<\/time>)\s*／\s*)?<a href="((\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})\d*-[^"/]+\/)">([^<]*)<\/a>\s*(?:—\s*)?([^<]*)<\/p>/g;
  const rows = [...html.matchAll(gameRow)].map(([, time, href, year, month, day, hour, minute, title, result]) => {
    const date = `${year}-${month}-${day}`;
    const timestamp = time || `<time datetime="${date}T${hour}:${minute}+09:00">${date} ${hour}:${minute}</time>`;
    return `<li><p class="shogi-game-meta">${timestamp}</p><p class="shogi-game-title"><a href="${href}">${title.replace(/^実戦分析：/, '')}</a></p><p class="shogi-game-result">${result}</p></li>`;
  });
  return html.replace(gameRow, '').replace('</h1>',
    `</h1>\n<h2 id="practice-games">${shogiRecordLogo()}</h2>\n<ul class="shogi-game-list" aria-labelledby="practice-games">\n${rows.join('\n')}\n</ul>\n`);
}

export function addGamePlayers(html) {
  if (/\bdata-shogi-(?:sente|gote)=/.test(html)) return html;
  const players = new Map();
  const paired = html.match(/<strong>対局者：<\/strong>\s*先手\s+([^<]+?)\s*／\s*後手\s+([^<]+)</);
  const legacy = html.match(/<p>先手：([^<。]+)。後手：([^<。]+)。/);
  if (paired || legacy) {
    const [, black, white] = paired || legacy;
    players.set('sente', black.replace(/（サーバー名[^）]*）$/, '').trim());
    players.set('gote', white.trim());
  } else {
    for (const [, name, side] of html.matchAll(/<strong>対局(?:者|相手)：<\/strong>\s*([^<]+?)（(先手|後手)(?:、[^）]*)?）/g)) {
      players.set(side === '先手' ? 'sente' : 'gote', name.trim());
    }
  }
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
