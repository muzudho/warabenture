
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs/', import.meta.url));
const origin = 'https://warabenture.com';
const archiveTitle = 'きふわらべ公式戦全局集';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = value => value.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (entity, key) => {
  if (key.startsWith('#')) {
    const number = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
  }
  return entities[key.toLowerCase()] ?? entity;
});
const plain = html => decode(html.replace(/<[^>]+>/g, '')).trim();
const attribute = (tag, name) => {
  const value = tag.match(new RegExp('\\s'+name+'="([^"]*)"'))?.[1];
  return value && decode(value);
};
const anchor = /<a\b[^>]*\shref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
const timeElement = /<time\b[^>]*datetime="([^"]+)"[^>]*>/;
const dateText = date => date.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日');
const firstDate = (html, route) => html.match(timeElement)?.[1].slice(0, 10) ??
  route.match(/\/(\d{4})(\d\d)(\d\d)-/)?.slice(1).join('-') ?? '';
const sameSite = (href, page) => {
  const url = new URL(href, origin + page);
  return url.origin === origin && !url.hash && !url.search ? url.pathname : '';
};
const routeFile = route => decodeURIComponent(route).slice(1) + (route.endsWith('/') ? 'index.html' : '');
const readPage = route => readFile(path.join(root, routeFile(route)), 'utf8');

function archiveLinks(html, route, pattern) {
  return [...html.matchAll(anchor)].flatMap(([, href, label]) => {
    const target = sameSite(decode(href), route);
    return pattern.test(target) ? [{ target, title: plain(label) }] : [];
  });
}

function rowMetadata(row, article, tournamentDate, title) {
  const meta = row.match(/<p class="shogi-game-meta">([\s\S]*?)<\/p>/)?.[1] ?? '';
  const round = plain(meta.replace(/<time\b[^>]*>[\s\S]*?<\/time>/, '')).replace(/^[·／]\s*/, '') ||
    title.match(/^第[0-9０-９]+局/)?.[0] || '';
  const datetime = meta.match(timeElement)?.[1] ?? article.match(timeElement)?.[1] ?? '';
  const day = datetime.slice(0, 10);
  const clock = datetime.match(/T(\d\d:\d\d)/)?.[1] ?? '';
  const text = [day && day !== tournamentDate ? dateText(day) : '', clock].filter(Boolean).join(' ');
  return [text ? '<time datetime="'+escape(datetime)+'">'+escape(text)+'</time>' : '', escape(round)].filter(Boolean).join(' ');
}

async function matchRow(game, viewer, tournamentDate, target, title, row) {
  const html = await readPage(target);
  const tag = html.match(/<[^>]+\bdata-article-replay="(?:go|shogi)"[^>]*>/)?.[0] ?? '';
  const files = ['data-kifu', 'data-commentary'].map(name => {
    const value = attribute(tag, name);
    return value ? sameSite(value, target) : '';
  });
  const hasReplay = files.every(Boolean);
  if (tag && !hasReplay) throw new Error('Incomplete article replay: '+target);
  if (hasReplay) await Promise.all(files.map(async file => {
    if (!(await stat(path.join(root, routeFile(file)))).isFile()) throw new Error('Missing replay file: '+file);
  }));
  const url = hasReplay ? viewer+'?'+new URLSearchParams({ kifu: files[0], commentary: files[1] }) : target;
  const participants = html.match(/<strong>対局者[^<]*<\/strong>\s*(?:黒|先手)\s*([^<]+?)\s*／\s*(?:白|後手)\s*([^<]+?)\s*(?=<br|<\/p)/)?.slice(1);
  const names = participants?.map(plain).join(' 対 ') || title.replace(/^第[0-9０-９]+局\s+/, '');
  const noMoves = /(?:記録\s*0手|着手0手|着手記録なし|棋譜に着手は記録されなかった)/.test(html);
  const note = hasReplay ? (noMoves ? '（着手記録なし）' : '') : '（記事で読む）';
  return {
    hasReplay,
    html: '        <li><a href="'+escape(url)+'"><span class="commentary-match-round">'+rowMetadata(row, html, tournamentDate, title)+'</span><span>'+escape(names+note)+'</span></a></li>',
  };
}

async function tournamentSection(game, viewer, tournament) {
  const { target, title } = tournament;
  const html = await readPage(target);
  const date = firstDate(html, target);
  const pattern = new RegExp('^(?:'+target+'[^/]+/|/'+game+'/game-analysis/\\d{8}-[^/]+/)$');
  const rows = [];
  const seen = new Set();
  for (const [, row] of html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)) {
    for (const match of archiveLinks(row, target, pattern)) {
      if (seen.has(match.target)) continue;
      rows.push(await matchRow(game, viewer, date, match.target, match.title, row));
      seen.add(match.target);
    }
    if (!/<a\b/.test(row) && /棋譜なし|抜け番/.test(row)) {
      rows.push({ html:'        <li><span class="commentary-match-unavailable">'+escape(plain(row.replace(/<\/(?:p|strong)>/g, '　')))+'</span></li>' });
    }
  }
  if (!rows.length) return null;
  const slug = target.split('/').at(-2);
  const legacyIds = { '20171111-sdt5': 'sdt5', '20161008-sdt4': 'sdt4', '20151121-sdt3': 'sdt3', '201505-wcsc25': 'wcsc25' };
  const id = legacyIds[slug] ?? 'tournament-' + slug;
  const time = date ? '<time datetime="'+escape(date)+'">'+dateText(date)+'</time>' : '';
  return { replays: rows.filter(row => row.hasReplay).length, total: rows.length, html: [
    '    <section class="commentary-tournament" aria-labelledby="'+id+'">',
    '      <h2 id="'+id+'">'+time+'<a href="'+escape(target)+'">'+escape(title)+'</a></h2>',
    '      <ul class="commentary-match-list" role="list">',
    ...rows.map(row => row.html),
    '      </ul>',
    '    </section>',
  ].join('\n') };
}

export async function updateCommentaryArchives() {
  const summaries = [];
  for (const [game, label] of [['go', '囲碁'], ['shogi', '将棋']]) {
    const official = '/'+game+'/official-games/';
    const playground = '/play-ground/'+game+'-commentary/';
    const viewer = '/play-ground/kifuwarabe-studio/'+game+'/latest/';
    const tournaments = archiveLinks(await readPage(official), official, new RegExp('^'+official+'[^/]+/$'));
    const sections = [];
    for (const tournament of tournaments) {
      const section = await tournamentSection(game, viewer, tournament);
      if (section) sections.push(section);
    }

    const output = [
      '<!doctype html>', '<html lang="ja">', '<head>', '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>'+label+'　'+archiveTitle+' | ワラベンチャー</title>',
      '  <link rel="stylesheet" href="/assets/commentary-playground.css">', '</head>', '<body>',
      '  <nav class="commentary-site-head" aria-label="ナビゲーション">',
      '    <a class="commentary-home" href="/">ワラベンチャー</a>',
      '    <a href="'+viewer+'">'+label+'　だれでも棋譜わらべ</a>', '  </nav>',
      '  <main class="commentary-archive">', '    <header class="commentary-page-head">',
      '      <h1>'+archiveTitle+'</h1>',
      '      <p>対局名を選ぶと、棋譜と解説を「だれでも棋譜わらべ」で開けます。'+
        (game === 'shogi' ? '「記事で読む」の対局は記事の盤図で見られます。' : '')+'</p>',
      ...(game === 'go' ? ['      <p>AI竜星戦2017とAI竜星戦2018の、きふわらべの棋譜は見つかりませんでした。</p>'] : []),
      '    </header>', ...sections.map(section => section.html),
      '    <p><a href="'+official+'">大会別の実戦棋譜分析へ</a></p>',
      '  </main>', '</body>', '</html>', '',
    ].join('\n');
    const route = playground+'official-games/';
    const file = path.join(root, routeFile(route));
    const previous = await readFile(file, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    if (output !== previous) {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, output);
    }
    summaries.push({ game, tournaments: sections.length, replays: sections.reduce((total, s) => total+s.replays, 0), total: sections.reduce((total, s) => total+s.total, 0) });
  }
  return summaries;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const { game, tournaments, replays, total } of await updateCommentaryArchives()) {
    console.log(game+': '+tournaments+' tournaments, '+replays+' shared replays, '+total+' entries');
  }
}

