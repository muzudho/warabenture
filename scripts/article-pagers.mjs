import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const origin = 'https://warabenture.com';
const styles = '<link rel="stylesheet" href="/assets/article-pager.css">';
const route = file => `/${file.replace(/index\.html$/, '')}`;
const keyFor = (href, base) => {
  const url = new URL(href, origin + route(base));
  return url.origin === origin ? url.pathname.slice(1).replace(/\/$/, '/index.html') : '';
};
const linkTargets = (html, file) => [...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)].map(([, href]) => keyFor(href, file));
const isArticle = html => html.includes('</main>') && !/<meta[^>]+http-equiv\s*=\s*["']?refresh|data-legacy-redirect/i.test(html);
const byName = new Intl.Collator('en', { numeric: true }).compare;
const chronological = (a, b) => a.localeCompare(b, 'en');

export function articlePagerPlans(pages) {
  const plans = new Map();
  function group(members, index, games) {
    const files = [...new Set(members)].filter(file => !plans.has(file) && isArticle(pages.get(file) || ''));
    files.forEach((file, i) => plans.set(file, { index, games, previous: files[i - 1], next: files[i + 1] }));
  }
  for (const game of ['go', 'shogi', 'renju', 'chess']) {
    const articles = [...pages.keys()].filter(file => file.startsWith(`${game}/`));
    for (const index of articles.filter(file => /\/official-games\/[^/]+\/index\.html$/.test(file))) {
      const tournament = index.slice(0, -'index.html'.length);
      const members = linkTargets(pages.get(index), index).filter(file => /^shogi\/game-analysis\/\d{8}-[^/]+\/index\.html$/.test(file)
        || (file.startsWith(tournament) && file !== index));
      group(members, index, true);
    }
    const categories = game === 'go' || game === 'shogi'
      ? ['lessons', 'tactics', 'game-analysis', 'self-play'] : ['self-play'];
    for (const category of categories) {
      const index = `${game}/${category}/index.html`;
      if (!pages.has(index)) continue;
      const games = category === 'game-analysis' || category === 'self-play';
      const slug = games ? '\\d{8}-[^/]+' : '\\d+';
      const pattern = new RegExp(`^${game}/${category}/${slug}/index\\.html$`);
      const members = articles.filter(file => pattern.test(file));
      if (category === 'self-play') {
        // For comparisons without precise start times, follow the newest-first
        // article lists in reverse when constructing the chronological chain.
        const archives = articles.filter(file => new RegExp(`^${game}/self-play/\\d{4}/\\d{2}/index\\.html$`).test(file))
          .sort((a, b) => chronological(b, a));
        const listed = [...new Set([index, ...archives].flatMap(file => linkTargets(pages.get(file), file))
          .filter(file => members.includes(file)))];
        const order = [...listed.reverse(), ...members.filter(file => !listed.includes(file)).sort(chronological)];
        const dayOf = file => file.split('/')[2].slice(0, 8);
        const timeOf = file => /\/\d{8}-((?:[01]\d|2[0-3])[0-5]\d(?:[0-5]\d)?)-/.exec(file)?.[1].padEnd(6, '0');
        order.sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
        const timedByDay = new Map();
        order.forEach((file, position) => {
          if (!timeOf(file)) return;
          const day = dayOf(file);
          if (!timedByDay.has(day)) timedByDay.set(day, []);
          timedByDay.get(day).push({ file, position });
        });
        for (const timed of timedByDay.values()) {
          const sorted = timed.map(entry => entry.file).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
          timed.forEach(({ position }, i) => { order[position] = sorted[i]; });
        }
        group(order, index, games);
      } else {
        group(members.sort(games ? chronological : byName), index, games);
      }
    }
  }
  return plans;
}

export function renderArticlePager(html, file, plan) {
  const { index, games, previous, next } = plan;
  const link = (target, position, label, rel = '') => target
    ? `<a class="article-pager__${position}" href="${route(target)}"${rel}><img src="/assets/article-pager-arrow.png" width="28" height="28" alt=""><span>${label}</span></a>`
    : '';
  const links = `\n  ${link(previous, 'previous', games ? '前局' : '前の記事', ' rel="prev"')}\n  ${link(index, 'index', '一覧')}\n  ${link(next, 'next', games ? '次局' : '次の記事', ' rel="next"')}\n`;
  const pager = (position, label) => `<nav class="article-pager article-pager--${position}" aria-label="${label}の${games ? '対局' : '記事'}ナビゲーション">${links}</nav>`;
  const top = pager('top', '冒頭');
  const bottom = pager('bottom', '末尾');
  if (index.endsWith('/self-play/index.html')) {
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    return html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (_, opening, body, closing) => {
      body = body.replace(/<nav\b[^>]*class="(?:article-pager(?: [^"]*)?|pager)"[^>]*>[\s\S]*?<\/nav>/g, '');
      return [opening, top.replaceAll('\n', eol), body.trim(), bottom.replaceAll('\n', eol), closing].join(eol);
    }).replace('</head>', ending => html.includes('/assets/article-pager.css') ? ending : styles + eol + ending);
  }
  return html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (_, opening, body, closing) => {
    body = body.replace(/^\s*<nav\s+class="article-pager article-pager--top"[^>]*>[\s\S]*?<\/nav>/, '');
    const start = `${opening}\n${top}\n`;
    const oldPager = /<nav\s+class="(?:article-pager(?: article-pager--bottom)?|pager)"[^>]*>[\s\S]*?<\/nav>/;
    if (oldPager.test(body)) return start + body.trimStart().replace(oldPager, () => bottom) + closing;

    // Remove only a trailing navigation link, retaining related articles, tournament sources, and comparison links.
    const tailStart = body.lastIndexOf('<p');
    const tail = body.slice(tailStart);
    const match = tail.match(/^(<p(?:\s[^>]*)?>)([\s\S]*?)<\/p>(?=\s*(?:<script\b[\s\S]*?<\/script>\s*)*$)/);
    if (match) {
      const [, tag, contents] = match;
      const revised = contents.replace(/(?:\s*[／｜|]\s*)?<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>\s*$/, (original, href, label) => {
        const target = keyFor(href, file);
        return /一覧|研究の入口|分析へ戻る/.test(label)
          && (target === index || target === `${file.split('/')[0]}/index.html` || /^go\/game-analysis\/\d{4}\/\d{2}\/index\.html$/.test(target)) ? '' : original;
      });
      if (revised !== contents) body = body.slice(0, tailStart) + tail.replace(match[0], revised.trim() ? `${tag}${revised}</p>` : '');
    }
    return start + body.trim() + `\n${bottom}\n` + closing;
  }).replace('</head>', ending => html.includes(styles) ? ending : `${styles}\n${ending}`);
}

const hash = text => createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');

export async function updateArticlePagers({ root, categories = ['official-games', 'game-analysis', 'self-play', 'lessons', 'tactics'] }) {
  const pages = new Map();
  for (const game of ['go', 'shogi', 'renju', 'chess']) {
    for (const category of categories) {
      if (game !== 'go' && game !== 'shogi' && category !== 'self-play') continue;
      const directory = `${game}/${category}`;
      const entries = await readdir(path.join(root, 'docs', directory), { recursive: true });
      await Promise.all(entries.filter(name => /(?:^|[/\\])index\.html$/.test(name)).map(async name => {
        const file = `${directory}/${name.replaceAll('\\', '/')}`;
        pages.set(file, await readFile(path.join(root, 'docs', file), 'utf8'));
      }));
    }
  }
  const plans = articlePagerPlans(pages);
  const updated = [];
  for (const game of ['go', 'shogi', 'renju', 'chess']) {
    const tracked = game === 'go' || game === 'shogi';
    const trackingFile = path.join(root, 'content', `${game}-import-hashes.json`);
    const originalTracking = tracked ? await readFile(trackingFile, 'utf8') : '';
    const tracking = tracked ? JSON.parse(originalTracking) : {};
    const writes = [];
    for (const [file, plan] of plans) {
      if (!file.startsWith(`${game}/`)) continue;
      const original = pages.get(file);
      const content = renderArticlePager(original, file, plan);
      if (content === original) continue;
      const key = game === 'go' ? `docs/${file}` : file.slice(game.length + 1);
      if (tracking[key] === hash(original)) tracking[key] = hash(content);
      writes.push({ file, original, content });
    }
    if (tracked && await readFile(trackingFile, 'utf8') !== originalTracking) throw Error(`Import hashes changed while building ${game} pagers`);
    for (const { file, original, content } of writes) {
      const target = path.join(root, 'docs', file);
      if (await readFile(target, 'utf8') !== original) throw Error(`Article changed while building pager: ${file}`);
      await writeFile(target, content);
      updated.push(file);
    }
    const nextTracking = `${JSON.stringify(tracking, null, 2)}\n`;
    if (tracked && nextTracking !== originalTracking) {
      const temporary = `${trackingFile}.${randomUUID()}.tmp`;
      await writeFile(temporary, nextTracking);
      await rename(temporary, trackingFile);
    }
  }
  return { plans, updated };
}
