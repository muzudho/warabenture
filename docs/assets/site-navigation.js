export const gameNames = { go: '囲碁', shogi: '将棋', renju: '連珠', chess: 'チェス' };

const categories = {
  lessons: ['気づきメモ', 'idea'],
  tactics: ['作戦ノート', 'plan'],
  'game-analysis': ['実戦棋譜分析', 'record'],
  'self-play': ['自己対局分析', 'self-play'],
  experiments: ['自由研究', 'experiment'],
  'official-games': ['公式戦全局集', 'trophy'],
  development: ['開発の読み物', 'experiment'],
};

const brand = '<a class="brand" href="/"><span class="brand-mark" aria-hidden="true">わ</span><span>ワラベンチャー<small>WARABENTURE</small></span></a>';
const separator = '<span class="game-index-trail__separator" aria-hidden="true">›</span>';
const iconLink = (href, label, icon) => `<a class="game-index-trail__game" href="${href}" aria-label="${label}" title="${label}">${icon}</a>`;
const categoryIcon = name => `<span class="article-category-mark article-category-mark--${name}" aria-hidden="true"><span></span></span>`;

// The same template is used by the static site generators and the browser.
export function renderSiteTrail(pathname, label) {
  const parts = pathname.replace(/index\.html$/, '').split('/').filter(Boolean);
  const [section, category] = parts;
  let game = Object.hasOwn(gameNames, section) ? section : undefined;
  if (section === 'play-ground') {
    game = category === 'kifuwarabe-studio' ? parts[2] : category?.replace(/-commentary$/, '');
    if (!Object.hasOwn(gameNames, game)) game = undefined;
  }
  const links = [brand];
  if (game) {
    const name = gameNames[game];
    links.push(iconLink(`/${game}/`, `${name}研究の入口`, `<img src="/assets/${game}-research-icon.png" width="40" height="40" alt="">`));
    if (section === game && parts.length > 2 && Object.hasOwn(categories, category) && (category !== 'development' || game === 'go')) {
      const [title, icon] = categories[category];
      links.push(iconLink(`/${game}/${category}/`, `${name}の${title}`, categoryIcon(icon)));
    }
  } else if (section === 'dev-journal') {
    links.push(iconLink('/dev-journal/', 'きふわらべ開発通信', categoryIcon('dialogue')));
  }
  const tournament = game && section === game && category === 'official-games' && parts.length > 2;
  return `<nav class="game-index-trail${tournament ? ' game-index-trail--tournament' : ''}" aria-label="${label}">\n  ${links.join(`\n  ${separator}\n  `)}\n</nav>`;
}

function mountSiteNavigation() {
  const header = document.querySelector('body > header[data-site-navigation]');
  const footer = document.querySelector('body > footer[data-site-navigation]');
  const main = document.querySelector('body > main');
  if (!header || !footer || !main) return;

  for (const [frame, label] of [[header, 'ページ上部の階層ナビゲーション'], [footer, 'ページ下部の階層ナビゲーション']]) {
    const template = document.createElement('template');
    template.innerHTML = renderSiteTrail(location.pathname, label);
    const previous = frame.querySelector(':scope > .game-index-trail');
    if (previous) previous.replaceWith(template.content);
    else frame.prepend(template.content);
  }
  const paper = main.querySelector(':scope > .gym-book') ?? main;
  const measure = () => {
    const style = getComputedStyle(paper);
    const width = paper.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (const frame of [header, footer]) frame.style.setProperty('--site-navigation-paper-width', `${Math.max(0, width)}px`);
  };
  measure();
  new ResizeObserver(measure).observe(paper);
}

if (typeof document !== 'undefined') mountSiteNavigation();
