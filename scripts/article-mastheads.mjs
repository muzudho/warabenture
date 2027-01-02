import { numberGlyph } from '../docs/assets/number-glyphs.js';
import { newestTakeawaysFirst } from './takeaway-list.mjs';

const assetDir = '/assets/article-mastheads';
const series = {
  lessons: {name: '気づき', image: 'kizuki-shooting-star.png', width: 1818, height: 720},
  tactics: {name: '作戦', image: 'sakusen.png', width: 2172, height: 724, crop: '394 0 1575 724'},
  'go-record': {name: '実戦棋譜', image: 'jissen-kifu-go-corrected.png', width: 2172, height: 724},
  'shogi-record': {name: '実戦棋譜', image: 'jissen-kifu-shogi-corrected.png', width: 2172, height: 724},
  'self-play': {name: '自己対局', image: 'self-play.png', width: 900, height: 300},
};

function articleNumber(number) {
  return `<span class="article-masthead-number" role="img" aria-label="#${number}">${[...`#${number}`].map(numberGlyph).join('')}</span>`;
}

function mastheadLogo({name, image, width, height, crop}) {
  const src = `${assetDir}/${image}`;
  if (crop) {
    const [, , cropWidth, cropHeight] = crop.split(' ');
    return `<svg class="article-masthead-logo" role="img" aria-label="${name}" viewBox="${crop}" width="${cropWidth}" height="${cropHeight}"><image href="${src}" width="${width}" height="${height}"/></svg>`;
  }
  return `<img class="article-masthead-logo" src="${src}" alt="${name}" width="${width}" height="${height}">`;
}

export function shogiRecordLogo() {
  return mastheadLogo(series['shogi-record']);
}

export function goRecordLogo() {
  return mastheadLogo(series['go-record']);
}

export function selfPlayLogo() {
  return mastheadLogo(series['self-play']);
}

export function articleListBadges(html, seriesName) {
  const logo = series[seriesName];
  const list = /<(ol|ul) class="(?:card-list(?: takeaway-list)?|news-headlines)"([^>]*)>([\s\S]*?)<\/\1>/;
  const prefix = new RegExp(`^${logo.name}\\s*[#＃]\\s*\\d+\\s*(?:[:：]\\s*|\\s+)?`);
  const numberLink = /<a\b([^>]*\bhref="(?:\.\/|\/(?:go|shogi|renju|chess|reversi)\/(?:lessons|tactics)\/)?(\d+)\/(?:index\.html)?"[^>]*)>([\s\S]*?)<\/a>/;
  const formatted = html.replace(list, (_, tag, attrs, body) => {
    const rows = body.replace(/<li\b[^>]*>[\s\S]*?<\/li>/g, row => {
      const link = row.match(numberLink);
      if (!link) return row;
      const [original, attributes, number, content] = link;
      const title = content.match(/<span class="takeaway-title-text">([\s\S]*?)<\/span>$/)?.[1] ?? content.replace(prefix, '');
      const parity = Number(number) % 2 ? 'odd' : 'even';
      const linkAttrs = attributes.replace(/\s*class="[^"]*"/, '').trim();
      const rendered = `<a class="takeaway-title" ${linkAttrs}><span class="takeaway-badge" data-series-parity="${parity}">${mastheadLogo(logo)} <span>#${number}</span></span><span class="takeaway-title-text">${title}</span></a>`;
      // Older lists put the series number in a separate span immediately before the link.
      const before = row.slice(0, link.index).replace(/<span>\s*(?:気づき|作戦)\s*[#＃]\s*\d+\s*<\/span>\s*$/, '');
      const after = row.slice(link.index + original.length).replace(/\s*<p\b[^>]*>[\s\S]*?<\/p>/g, '');
      return before + rendered + after;
    });
    return `<${tag} class="card-list takeaway-list"${attrs}>${rows}</${tag}>`;
  });
  if (formatted === html && !list.test(html)) return html;
  const style = '<link rel="stylesheet" href="/assets/takeaway-list.css?v=20261220-titles">';
  const styles = /<link\b[^>]*href="\/assets\/takeaway-list\.css(?:\?v=[^"]+)?"[^>]*>/;
  return newestTakeawaysFirst(styles.test(formatted)
    ? formatted.replace(styles, style)
    : formatted.replace('</head>', style + '\n</head>'));
}

export function articleMasthead(html, game, file) {
  const card = /^(lessons|tactics)\/(\d+)\/index\.html$/.exec(file);
  const record = /^game-analysis\/\d{8}-\d{4,6}-[^/]+\/index\.html$/.test(file);
  if (!card && !record) return html;

  // Some older titles repeat the series and number, even on pages with a logo.
  if (card) {
    html = html.replace(/(<h1\b[^>]*>)\s*(?:気づき(?:メモ)?|作戦(?:ノート)?)\s*[#＃]\s*[0-9０-９]+(?:\s*[:：]\s*|\s+)/i, '$1');
  }
  if (html.includes('class="article-masthead"')) return html;

  const logo = series[card ? card[1] : game === 'shogi' ? 'shogi-record' : 'go-record'];
  const heading = /(?:<p class="eyebrow">([^<]*)<\/p>\s*)?(<h1\b[^>]*>)([\s\S]*?)<\/h1>/i;
  if (!heading.test(html)) return html;

  return html.replace(heading, (_, eyebrow = '', opening, title) => {
    let subtitle = '';
    if (!card) {
      title = title.replace(/^実戦(?:棋譜)?分析\s*[:：]\s*/, '');
      subtitle = eyebrow.replace(/^実戦棋譜分析(?:\s*[\/／]\s*|$)|^KIFUWARABE SHOGI MAPLE$/, '');
    }
    const number = card?.[2];
    const parity = number ? ` data-series-parity="${Number(number.at(-1)) % 2 ? 'odd' : 'even'}"` : '';
    return `<div class="article-masthead"${parity}>${mastheadLogo(logo)}${number ? articleNumber(number) : ''}</div>\n${opening}${title}</h1>${subtitle ? `\n<p class="eyebrow">${subtitle}</p>` : ''}`;
  }).replace('</head>', '<link rel="stylesheet" href="/assets/article-mastheads.css?v=20261204-badge"></head>');
}

