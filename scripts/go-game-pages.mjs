const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function addGoResearchArtwork(html) {
  const artwork = `<figure class="chess-research-link">
  <a class="chess-illustration chess-illustration--castle" href="/chess/"><img src="/assets/chess-illustrations.jpg" width="1774" height="887" decoding="async" alt="城とナイトを描いたチェスのイラスト。チェスのページへ"></a>
  <figcaption><a href="/chess/">チェスのページへ</a></figcaption>
</figure>`;
  return html.replace('</head>', '<link rel="stylesheet" href="/assets/chess.css"></head>')
    .replace('</h1>', `</h1>\n${artwork}\n`);
}

export function goGamePlayers(html, blackKifu, opponentSlug) {
  const opponent = html.match(/<strong>対局相手[：:]?\s*<\/strong>\s*([^<]+)/)?.[1];
  const pair = html.match(/<strong>対局[：:]\s*<\/strong>\s*黒\s*([^、<]+)、\s*白\s*([^。<]+)/);
  if (pair && !opponent) return { black: pair[1].trim(), white: pair[2].trim() };
  // The article uses HTML text, so preserve its already-escaped player name.
  const name = opponent?.replace(/\s*（(?:黒|白|棋譜表記：[^）]+)）\s*$/, '').trim() || opponentSlug;
  return blackKifu ? { black: 'きふわらべ', white: name } : { black: name, white: 'きふわらべ' };
}

function archiveLinks(archiveFiles) {
  const years = new Map();
  for (const file of archiveFiles) {
    const archive = /^game-analysis\/(\d{4})(?:\/(\d{2}))?\/index\.html$/.exec(file);
    if (!archive) continue;
    const [, year, month] = archive;
    if (!years.has(year)) years.set(year, { months: [] });
    const entry = years.get(year);
    if (month) entry.months.push(month);
    else entry.hasYear = true;
  }
  return [...years.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([year, entry]) => {
    const label = entry.hasYear ? `<a href="${year}/">${year}年</a>` : `${year}年`;
    const months = entry.months.sort().reverse().map(month => `<li><a href="${year}/${month}/">${Number(month)}月</a></li>`);
    return `<li>${label}${months.length ? `<ul>${months.join('')}</ul>` : ''}</li>`;
  }).join('\n');
}

export function formatGoGameIndex(html, games, archiveFiles) {
  const sourceSection = /<h2>年別の一覧<\/h2>[\s\S]*?<ul class="card-list">([\s\S]*?)<\/ul>/;
  const rowPattern = /<li>\s*<a href="([^"<>]+)">([\s\S]*?)<\/a>\s*<p>\s*<time datetime="([^"]+)">[^<]*<\/time>\s*<br\s*\/?>\s*([\s\S]*?)<\/p>\s*<\/li>/g;
  const section = sourceSection.exec(html);
  if (!section) throw new Error('囲碁の実戦棋譜一覧に、年別の一覧と対局リストが必要です。');
  const entries = [...section[1].matchAll(rowPattern)];
  if (section[1].replace(rowPattern, '').trim()) throw new Error('囲碁の実戦棋譜一覧に未対応の掲載形式があります。');
  const rows = entries.map(([, href, title, datetime, description]) => {
    const game = games.get(new URL(href, 'https://warabenture.com/go/game-analysis/').pathname);
    if (!game) throw new Error(`囲碁の実戦棋譜一覧の参照先を確認してください: ${href}`);
    const date = dateFormat.format(new Date(datetime)).replace(/\s*(?=\d{2}:\d{2}$)/, ' ');
    return `  <li>
    <p class="go-game-date"><time datetime="${datetime}">${date}</time></p>
    <p class="go-game-title"><a href="${href}">${title}</a></p>
    <p class="go-game-players"><span>黒 <strong>${game.black}</strong></span> <span class="go-game-versus">vs</span> <span>白 <strong>${game.white}</strong></span></p>
    <p class="go-game-summary">${description}</p>
  </li>`;
  });
  return html.replace('<main>', '<main class="go-game-index">')
    .replace('</head>', '<link rel="stylesheet" href="/assets/go-game-list.css"></head>')
    .replace(sourceSection, () => `<div class="go-game-layout">
<nav class="go-game-archive" aria-labelledby="game-archive-title">
  <h2 id="game-archive-title">年別の一覧</h2>
  <ul>${archiveLinks(archiveFiles)}</ul>
</nav>
<section class="go-game-recent" aria-labelledby="recent-games-title">
<h2 id="recent-games-title">新しい分析</h2>
<p class="small">対局日時の新しい順（日本時間）</p>
<ul class="go-game-list" role="list">
${rows.join('\n')}
</ul>
</section>
</div>`);
}
