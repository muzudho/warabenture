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
  return newestTakeawaysFirst(html
    .replace(/<a href="(\d+\/)">(気づき|作戦)\s*[#＃]\s*(\d+)(?:\s*[:：]\s*|\s+)([^<]+)<\/a>/g,
      (original, href, label, number, title) => {
        if (label !== logo.name) return original;
        const parity = Number(number) % 2 ? 'odd' : 'even';
        return `<a class="takeaway-title" href="${href}"><span class="takeaway-badge" data-series-parity="${parity}">${mastheadLogo(logo)} <span>#${number}</span></span><span class="takeaway-title-text">${title}</span></a>`;
      })
    .replace(/\/assets\/takeaway-list\.css(?:\?v=[^"]+)?"/, '/assets/takeaway-list.css?v=mini-series"'));
}

export function articleMasthead(html, game, file) {
  if (html.includes('class="article-masthead"')) return html;
  const card = /^(lessons|tactics)\/(\d+)\/index\.html$/.exec(file);
  const record = /^game-analysis\/\d{8}-\d{4,6}-[^/]+\/index\.html$/.test(file);
  if (!card && !record) return html;

  const logo = series[card ? card[1] : game === 'shogi' ? 'shogi-record' : 'go-record'];
  const heading = /(?:<p class="eyebrow">([^<]*)<\/p>\s*)?(<h1\b[^>]*>)([\s\S]*?)<\/h1>/i;
  if (!heading.test(html)) return html;

  return html.replace(heading, (_, eyebrow = '', opening, title) => {
    let subtitle = '';
    if (card) {
      title = title.replace(/^(?:気づき|作戦)\s*[#＃]\s*[0-9０-９]+\s*[:：]\s*/, '');
    } else {
      title = title.replace(/^実戦(?:棋譜)?分析\s*[:：]\s*/, '');
      subtitle = eyebrow.replace(/^実戦棋譜分析(?:\s*[\/／]\s*|$)|^KIFUWARABE SHOGI MAPLE$/, '');
    }
    const number = card?.[2];
    const parity = number ? ` data-series-parity="${Number(number.at(-1)) % 2 ? 'odd' : 'even'}"` : '';
    return `<div class="article-masthead"${parity}>${mastheadLogo(logo)}${number ? articleNumber(number) : ''}</div>\n${opening}${title}</h1>${subtitle ? `\n<p class="eyebrow">${subtitle}</p>` : ''}`;
  }).replace('</head>', '<link rel="stylesheet" href="/assets/article-mastheads.css?v=20261204-badge"></head>');
}

