const author = /<p(?: class="(?:small|news-note)")?>\s*(?:<strong>\s*執筆(?:日)?[：:]?\s*<\/strong>|執筆(?:日)?[：:])[\s\S]*?<\/p>/g;
const researchDate = /<p class="small">(\d{4}-\d{2}-\d{2})時点の研究記録です。実装の適用範囲と、実際の配布版への反映は区別してください。<\/p>/;
const matchData = /<div class="article-meta"[^>]*>\s*<p\b[^>]*>[\s\S]*?<\/p>\s*<\/div>|<p(?: class="(?:small|news-note)")?>\s*<strong>\s*(?:棋戦|大会|対局日時|対局日|執筆日|執筆)[：:]?\s*<\/strong>[\s\S]*?<\/p>/g;
const reference = /<section id="reference-games"[\s\S]*?<\/section>/;
const downloads = {
  'game-analysis/20261129-1003-maru-vs-kifuwarabe/index.html': 'maru-vs-kifuwarabe.sgf',
  'game-analysis/20261203-010004-kifuwarabe-vs-suisho5/index.html': 'kifuwarabe-vs-suisho5.csa',
};
const docsRoot = fileURLToPath(new URL('../docs/', import.meta.url));
const origin = 'https://warabenture.com';
const matchPage = /^\/(?:go|shogi|renju|chess)\/(?:game-analysis|self-play)\/\d{8}-[\w-]+\/?$/;
const relatedRow = /[ \t]*<p class="article-data-related">[^\r\n]*<\/p>\r?\n?/;
const dataTitle = /^\s*<h[2-6]\b[^>]*>\s*DATA\s*<\/h[2-6]>\s*/i;

// A DATA panel can contain other sections, such as the reference-game list.
function findDataPanels(body) {
  const panels = [];
  const sections = [];
  for (const match of body.matchAll(/<section\b[^>]*>|<\/section\s*>/gi)) {
    const tag = match[0];
    if (tag.startsWith('</')) {
      const section = sections.pop();
      if (!section?.data || sections.some(parent => parent.data)) continue;
      panels.push({ start: section.start, end: match.index + tag.length,
        content: body.slice(section.contentStart, match.index) });
    } else {
      const classes = tag.match(/\sclass\s*=\s*["']([^"']*)["']/i)?.[1].split(/\s+/) ?? [];
      sections.push({ start: match.index, contentStart: match.index + tag.length,
        data: classes.includes('article-data') });
    }
  }
  return panels.sort((a, b) => a.start - b.start);
}

function renderArticleData(content, eol = '\n') {
  return `<section class="article-data" aria-labelledby="article-data-title"><h2 id="article-data-title" lang="en">DATA</h2>${eol}${content.trim()}${eol}</section>`;
}

const playerCharacters = {
  unassigned: { label: 'キャラクター未設定', image: '/assets/characters/girl-board-front-oblique-480x672-v4.png' },
  randamushi: { label: 'らんだむし', image: '/assets/characters/randamushi-portrait-v1.png' },
  tsumerandamushi: { label: 'つめらんだむし', image: '/assets/characters/tsumerandamushi-portrait-v1.png' },
  warabemochi: { label: 'わらべもち', image: '/assets/characters/warabemochi-portrait-v1.png' },
  sukonbushi: { label: '酢紺ぶし', image: '/assets/characters/sukonbushi-portrait-v6.png' },
};

const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function renderPlayerPortrait(side, character) {
  const entry = playerCharacters[character];
  if (!entry) throw Error(`Unknown player character: ${character}`);
  return `<figure data-character="${character}"><img src="${entry.image}" width="120" height="168" alt="${entry.label}"><figcaption>${escapeHtml(side)}</figcaption></figure>`;
}

export function setUnassignedPlayerCharacter(html, side, character) {
  return replacePlayerCharacter(html, side, 'unassigned', character);
}

export function replacePlayerCharacter(html, side, previous, character) {
  return html.replace(/<!-- article-players:start -->[\s\S]*?<!-- article-players:end -->/, block =>
    block.replace(/<figure data-character="([a-z]+)">[\s\S]*?<\/figure>/g, (figure, current) =>
      current === previous &&
      figure.includes(`<figcaption>${escapeHtml(side)}</figcaption>`) ? renderPlayerPortrait(side, character) : figure));
}

function mateDescription(depth) {
  if (depth === undefined) return null;
  const label = String(depth).replace(/[0-9]/g, digit => String.fromCharCode(digit.charCodeAt(0) + 0xfee0));
  return `${label === 'n' ? 'ｎ' : label}手詰めを見逃さない`;
}

function renderPlayerInfo(info) {
  return info.length
    ? `<span class="article-data-player-info"><span class="article-data-player-info-label">付加情報</span><span>${info.join(' ／ ')}</span></span>`
    : '';
}

function describeMate(info, depth) {
  const description = mateDescription(depth);
  if (!description) return info;
  const details = info.filter(value => !/^即勝ち(?:設定|のみ(?:オン)?)?$/.test(value) && !/^[０-９0-9ｎn]+手詰めを見逃さない$/.test(value));
  return [...details, description];
}

export function setPlayerMateDescription(html, side, depth, character = 'tsumerandamushi') {
  return html.replace(/<!-- article-players:start -->[\s\S]*?<!-- article-players:end -->/, block => {
    const portrait = renderPlayerPortrait(side, character);
    if (!block.includes(portrait)) return block;
    return block.replace(/<p class="article-data-player-name"[^>]*>[\s\S]*?<\/p>/g, row => {
      if (!row.includes(`data-player-side="${escapeHtml(side)}"`) && !row.includes(`<strong>${escapeHtml(side)}</strong>`)) return row;
      const infoPattern = /<span class="article-data-player-info"><span class="article-data-player-info-label">付加情報<\/span><span>(.*?)<\/span><\/span>/;
      const previous = row.match(infoPattern);
      const info = previous ? previous[1].split(' ／ ') : [];
      const next = renderPlayerInfo(describeMate(info, depth));
      return previous ? row.replace(infoPattern, () => next) : row.replace('</p>', next + '</p>');
    });
  });
}

const playerBlock = /<!-- article-players:start -->[\s\S]*?<!-- article-players:end -->/;
const playerRow = /<p class="article-data-player-name"[^>]*>[\s\S]*?<\/p>/g;

function comparableName(name) {
  return name.normalize('NFKC').replace(/\s+/g, '');
}

function matchingPlayer(text, players) {
  for (const player of players) {
    const prefix = new RegExp(`^${player.side}(?:は|[：:・])?\\s*`);
    const suffix = new RegExp(`[（(]${player.side}[）)]$`);
    const name = prefix.test(text) ? text.replace(prefix, '') : suffix.test(text) ? text.replace(suffix, '') : null;
    if (name === null) continue;
    const left = formatPlayerIdentity(name.trim());
    const right = formatPlayerIdentity(player.name);
    if (comparableName(name) === comparableName(player.name)) return { player, additionalInfo: [] };
    if (comparableName(left.name) !== comparableName(right.name)) continue;
    const trial = identity => identity.additionalInfo.find(value => /^試験\s*\d+$/.test(value));
    if (trial(left) && trial(right) && comparableName(trial(left)) !== comparableName(trial(right))) continue;
    return { player, additionalInfo: left.additionalInfo.filter(value => !right.additionalInfo.some(detail => comparableName(detail) === comparableName(value))) };
  }
  return undefined;
}

function duplicatedParticipant(field, players) {
  const text = field.replace(/<[^>]*>/g, '').trim();
  const match = /^(対局相手|対局者)\s*[：:]?\s*(.+)$/.exec(text);
  if (!match) return null;
  const [, label, names] = match;
  const sentenceEnd = names.indexOf('。');
  const participants = sentenceEnd === -1 ? names : names.slice(0, sentenceEnd);
  const note = sentenceEnd === -1 ? '' : names.slice(sentenceEnd + 1).trim();
  const separator = new RegExp(`[／/、]\\s*(?=${players.map(player => player.side).join('|')})`);
  const parts = participants.split(separator);
  const matches = parts.map(part => matchingPlayer(part.trim(), players));
  if (matches.every(Boolean)) return { label, matches, note };
  // A study can explicitly name the same program on both sides.
  if (players.every(player => comparableName(player.name) === comparableName(participants))) return { label, matches: players.map(player => ({ player, additionalInfo: [] })), note };
  return null;
}

function foldParticipantFields(body, players, roles, additionalInfo) {
  return body.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/g, (paragraph, attributes, content) => {
    const fields = content.split(/(<br\s*\/?>)/gi);
    const duplicates = fields.map((field, index) => index % 2 === 0 ? duplicatedParticipant(field, players) : null);
    if (!duplicates.some(Boolean)) return paragraph;
    for (const duplicate of duplicates.filter(Boolean)) {
      if (duplicate.matches.length === 1) roles.set(duplicate.matches[0].player.side, duplicate.label);
      for (const {player, additionalInfo: details} of duplicate.matches) {
        additionalInfo.set(player.side, [...(additionalInfo.get(player.side) ?? []), ...details]);
      }
    }
    if (attributes.includes('data-player-source-row') || content.includes('data-player-source-row')) return paragraph;
    if (fields.every((field, index) => index % 2 || !field.trim() || duplicates[index])) {
      const notes = duplicates.filter(duplicate => duplicate?.note).map(duplicate => `<p><strong>対局補足</strong>　${escapeHtml(duplicate.note)}</p>`);
      return `<p${attributes} hidden data-player-source-row>${content}</p>${notes.join('')}`;
    }
    let hiddenField = false;
    const next = fields.map((field, index) => {
      if (index % 2) return hiddenField ? '' : field;
      hiddenField = Boolean(duplicates[index]);
      if (!hiddenField) return field;
      const separator = fields[index + 1] ?? '';
      const note = duplicates[index].note ? `<strong>対局補足</strong>　${escapeHtml(duplicates[index].note)}${separator}` : '';
      return `<span hidden data-player-source-row>${field}${separator}</span>${note}`;
    });
    return `<p${attributes}>${next.join('')}</p>`;
  });
}

export function formatArticlePlayerPresentation(html, players) {
  const [panel] = findDataPanels(html);
  if (!panel || !playerBlock.test(panel.content)) return html;
  const roles = new Map();
  const additionalInfo = new Map();
  const body = html.slice(panel.start, panel.end);
  const originalBlock = body.match(playerBlock)[0];
  const beforeBlock = body.slice(0, body.indexOf(originalBlock));
  const afterBlock = body.slice(body.indexOf(originalBlock) + originalBlock.length);
  const foldedBefore = foldParticipantFields(beforeBlock, players, roles, additionalInfo);
  const foldedAfter = foldParticipantFields(afterBlock, players, roles, additionalInfo);
  const distinctRoles = roles.size === 2 && new Set(roles.values()).size === 2;
  const ordered = distinctRoles ? [...players].sort((a, b) => Number(roles.get(b.side) === '対局者') - Number(roles.get(a.side) === '対局者')) : players;
  const oldRows = [...originalBlock.matchAll(playerRow)].map(match => match[0]);
  const rows = ordered.map(player => {
    const side = escapeHtml(player.side);
    const row = oldRows.find(value => value.includes(`data-player-side="${side}"`) || value.includes(`<strong>${side}</strong>`));
    if (!row) return null;
    const label = distinctRoles ? `${roles.get(player.side)}（${player.side}）` : player.side;
    const formatted = row.replace(/ data-player-side="[^"]*"| data-winner="[^"]*"/g, '')
      .replace(/<p class="article-data-player-name"/, `<p class="article-data-player-name" data-player-side="${side}"${player.winner ? ' data-winner="true"' : ''}`)
      .replace(/<strong>[^<]*<\/strong>/, `<strong>${escapeHtml(label)}</strong>`);
    const infoPattern = /<span class="article-data-player-info"><span class="article-data-player-info-label">付加情報<\/span><span>(.*?)<\/span><\/span>/;
    const previous = formatted.match(infoPattern);
    const current = previous ? previous[1].split(' ／ ') : [];
    const extra = (additionalInfo.get(player.side) ?? []).map(escapeHtml);
    const tactics = player.tactics ?? [];
    const settings = (player.settings ?? []).map(escapeHtml);
    const linked = new Map(tactics.map(tactic => [tactic.number, tactic]));
    const merged = [...new Set([...current, ...extra, ...settings])].flatMap(detail => {
      if (!tactics.length) return [detail];
      if (detail.startsWith('<a data-player-tactic=')) return [];
      const text = detail.replace(tacticReferencePattern, (original, numbers) => {
        const ids = numbers.normalize('NFKC').match(/\d+/g).map(Number);
        return ids.every(id => linked.has(id)) ? '' : original;
      }).replace(/[、・,\s]+$/, '');
      return text ? [text] : [];
    });
    if (['go', 'shogi', 'renju', 'chess'].includes(player.game)) {
      for (const tactic of tactics) merged.push(`<a data-player-tactic="${Number(tactic.number)}" href="/${player.game}/tactics/${Number(tactic.number)}/">作戦#${Number(tactic.number)} ${tactic.enabled ? 'オン' : 'オフ'}</a>`);
    }
    if (!extra.length && !tactics.length && !settings.length) return formatted;
    const nextInfo = renderPlayerInfo(merged);
    return previous ? formatted.replace(infoPattern, () => nextInfo) : formatted.replace('</p>', nextInfo + '</p>');
  });
  if (rows.some(row => !row) || rows.length !== oldRows.length) return html;
  const eol = body.includes('\r\n') ? '\r\n' : '\n';
  let nextBlock = originalBlock.replace(oldRows.join(eol), () => rows.join(eol));
  const portraits = [...nextBlock.matchAll(/<figure data-character="[^"]+">[\s\S]*?<\/figure>/g)].map(match => match[0]);
  const orderedPortraits = ordered.map(player => portraits.find(figure => figure.includes(`<figcaption>${escapeHtml(player.side)}</figcaption>`)));
  if (orderedPortraits.every(Boolean) && portraits.length === orderedPortraits.length) {
    nextBlock = nextBlock.replace(portraits.join(eol + '  '), () => orderedPortraits.join(eol + '  '));
  }
  const next = html.slice(0, panel.start) + foldedBefore + nextBlock + foldedAfter + html.slice(panel.end);
  return next.replace(/(href="\/assets\/article-data\.css)(?:\?[^"]*)?(")/g, '$1?v=20261220-player-results$2');
}

// The article author specifies the two sides, names, and character IDs.
export function setArticlePlayerCharacters(html, players) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const rows = players.map(({ side, name, additionalInfo, mateDepth }) => {
    const identity = additionalInfo ? { name, additionalInfo } : formatPlayerIdentity(name);
    const info = renderPlayerInfo(describeMate(identity.additionalInfo.map(escapeHtml), mateDepth));
    return `<p class="article-data-player-name" data-player-source-name="${escapeHtml(name)}"><strong>${escapeHtml(side)}</strong><span class="article-data-player-identity">${escapeHtml(identity.name)}</span>${info}</p>`;
  });
  const portraits = players.map(({ side, character = 'unassigned' }) => `  ${renderPlayerPortrait(side, character)}`);
  const block = [
    '<!-- article-players:start -->',
    '<div class="article-data-players">',
    ...rows,
    '<div class="article-data-player-portraits" aria-label="対局者のキャラクター">',
    ...portraits,
    '</div>',
    '</div>',
    '<!-- article-players:end -->',
  ].join(eol);
  html = normalizeArticleDataPanels(html);
  html = html.replace(/(href="\/assets\/article-data\.css)(?:\?[^"]*)?(")/g,
    '$1?v=20261220-player-info$2');
  const existing = /<!-- article-players:start -->[\s\S]*?<!-- article-players:end -->/;
  if (existing.test(html)) return formatArticlePlayerPresentation(html.replace(existing, () => block), players);
  const [panel] = findDataPanels(html);
  if (!panel) {
    html = html.replace('</h1>', '</h1>' + eol + renderArticleData(block, eol));
    return formatArticlePlayerPresentation(normalizeArticleDataPanels(html), players);
  }
  const oldPanel = html.slice(panel.start, panel.end);
  const nextPanel = panel.content.match(dataTitle)
    ? oldPanel.replace(/<\/section>$/, () => block + eol + '</section>')
    : renderArticleData(panelContent(panel) + eol + block, eol);
  return formatArticlePlayerPresentation(html.slice(0, panel.start) + nextPanel + html.slice(panel.end), players);
}

function panelContent(panel) {
  let content = panel.content.replace(dataTitle, '').trim();
  for (const nested of findDataPanels(content).reverse()) {
    content = content.slice(0, nested.start) + panelContent(nested) + content.slice(nested.end);
  }
  return content;
}

function replaceDataPanels(body, panels, replacement = '') {
  for (let index = panels.length - 1; index >= 0; index--) {
    const { start, end } = panels[index];
    body = body.slice(0, start) + (index === 0 ? replacement : '') + body.slice(end);
  }
  return body;
}

export function normalizeArticleDataPanels(html) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  let hasPanel = false;
  const normalized = html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (all, opening, body, closing) => {
    const panels = findDataPanels(body);
    hasPanel = panels.length > 0;
    if (!panels.length || (panels.length === 1 && !findDataPanels(panels[0].content).length)) return all;
    const content = panels.map(panelContent).filter(Boolean).join(eol);
    return opening + replaceDataPanels(body, panels, renderArticleData(content, eol)) + closing;
  });
  return hasPanel && !normalized.includes('/assets/article-data.css')
    ? normalized.replace('</head>', '<link rel="stylesheet" href="/assets/article-data.css">' + eol + '</head>')
    : normalized;
}

export async function collectArticleBacklinks(docs = docsRoot) {
  const backlinks = new Map();
  for (const game of Object.keys(gameNames)) {
    for (const [category, label] of [['lessons', '気づきメモ'], ['tactics', '作戦ノート']]) {
      const directory = path.join(docs, game, category);
      const articles = await readdir(directory, { withFileTypes: true });
      for (const article of articles.sort((a, b) => Number(a.name) - Number(b.name))) {
        if (!article.isDirectory() || !/^\d+$/.test(article.name)) continue;
        const href = `/${game}/${category}/${article.name}/`;
        const html = await readFile(path.join(directory, article.name, 'index.html'), 'utf8');
        const title = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '').trim();
        if (!title) continue;
        const targets = new Set();
        for (const [, link] of html.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi)) {
          const url = URL.parse(link, origin + href);
          if (!url || url.origin !== origin) continue;
          const match = url.pathname.replace(/\/index\.html$/, '/');
          if (matchPage.test(match)) targets.add(match.endsWith('/') ? match : match + '/');
        }
        for (const target of targets) {
          if (!backlinks.has(target)) backlinks.set(target, []);
          backlinks.get(target).push({ href, label, title });
        }
      }
    }
  }
  return backlinks;
}

export function setArticleBacklinks(html, links = []) {
  html = normalizeArticleDataPanels(html);
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const row = links.length ? '  <p class="article-data-related"><strong>関連記事：</strong> ' +
    links.map(({ href, label, title }) => `<a href="${href}">${label}「${title}」</a>`).join(' ／ ') + '</p>' + eol : '';
  const [panel] = findDataPanels(html);
  if (panel) {
    const original = html.slice(panel.start, panel.end);
    const updated = original.replace(relatedRow, '').replace(/[ \t]*<\/section>$/, closing => row + closing);
    return html.slice(0, panel.start) + updated + html.slice(panel.end);
  }
  if (!row) return html;
  const newPanel = renderArticleData(row, eol);
  const withPanel = html.replace('</h1>', '</h1>' + eol + newPanel);
  return html.includes('/assets/article-data.css') ? withPanel :
    withPanel.replace('</head>', '<link rel="stylesheet" href="/assets/article-data.css">' + eol + '</head>');
}

export async function updateArticleBacklinks({ docs = docsRoot } = {}) {
  const backlinks = await collectArticleBacklinks(docs);
  for (const game of Object.keys(gameNames)) {
    for (const category of ['game-analysis', 'self-play']) {
      const directory = path.join(docs, game, category);
      const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return [];
      });
      for (const entry of entries) {
        const href = `/${game}/${category}/${entry.name}/`;
        if (!entry.isDirectory() || !matchPage.test(href)) continue;
        const file = path.join(directory, entry.name, 'index.html');
        const html = await readFile(file, 'utf8').catch(error => {
          if (error.code !== 'ENOENT') throw error;
          return null;
        });
        if (html === null) continue;
        const updated = setArticleBacklinks(html, backlinks.get(href));
        if (updated !== html) await writeFile(file, updated);
      }
    }
  }
}

export function addArticleData(html, page) {
  if (html.includes('id="article-data-title"')) return normalizeArticleDataPanels(html);
  const reading = /^(?:lessons|tactics)\/\d+\/index\.html$/.test(page);
  const match = /^(?:game-analysis\/\d{8}-[^/]+|self-play\/[^/]+|official-games\/[^/]+(?:\/[^/]+)?)\/index\.html$/.test(page);
  if (!reading && !match) return normalizeArticleDataPanels(html);

  const data = [];
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  html = html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/, (all, opening, body, closing) => {
    const existing = findDataPanels(body);
    body = replaceDataPanels(body, existing);
    function take(pattern, format = block => block) {
      body = body.replace(pattern, block => { data.push(format(block)); return ''; });
    }
    if (reading) {
      take(author);
      take(researchDate);
      take(reference);
    } else {
      take(matchData, block => block.replace(/^<div class="article-meta"[^>]*>\s*|\s*<\/div>$/g, ''));
      if (!data.length && !existing.length && /^game-analysis\//.test(page)) {
        take(/<h2>対局の記録<\/h2>\s*<p>[\s\S]*?<\/p>\s*<p>対局ID：[\s\S]*?<\/p>/, block => block.replace('<h2>対局の記録</h2>', ''));
      }
      if (!data.length && !existing.length && /^(?:self-play|official-games)\//.test(page)) {
        take(/<p class="(?:lead|small|shogi-game-meta)">(?:(?!<\/p>)[\s\S])*?<\/p>/, block => block);
      }
      const file = downloads[page];
      if (file) data.push(`<p><strong>棋譜</strong>　<a href="${file}" download>${file}</a>（公開済みの着手記録から再構成）</p>`);
    }
    data.push(...existing.map(panelContent).filter(Boolean));
    if (!data.length) return all;
    const panel = eol + renderArticleData(data.join(eol), eol) + eol;
    if (!reading) return opening + body.replace('</h1>', tag => tag + panel) + closing;
    const pager = /<nav class="pager"(?=[\s>])/;
    return opening + (pager.test(body) ? body.replace(pager, tag => panel + tag) : body + panel) + closing;
  });
  return data.length && !html.includes('/assets/article-data.css') ? html.replace('</head>', '<link rel="stylesheet" href="/assets/article-data.css">' + eol + '</head>') : html;
}
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameNames } from './game-index-navigation.mjs';
import { formatPlayerIdentity } from './player-identity.mjs';
import { tacticReferencePattern } from './player-tactics.mjs';
