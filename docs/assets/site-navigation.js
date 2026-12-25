export const gameNames = { go: '囲碁', shogi: '将棋', renju: '連珠', chess: 'チェス', reversi: 'リバーシ' };

const categories = {
  lessons: ['気づきメモ', 'idea', '気づき'],
  tactics: ['作戦ノート', 'plan', '作戦'],
  'game-analysis': ['実戦棋譜分析', 'record', '実戦棋譜'],
  'self-play': ['自己対局分析', 'self-play', '自己対局'],
  experiments: ['自由研究', 'experiment', '自由研究'],
  'official-games': ['公式戦全局集', 'trophy', '公式戦'],
  development: ['開発の読み物', 'experiment', '開発'],
};

const brand = '<a class="brand" href="/"><span class="brand-mark" aria-hidden="true">わ</span><span>ワラベンチャー<small>WARABENTURE</small></span></a>';
const separator = '<span class="game-index-trail__separator" aria-hidden="true">›</span>';
const iconLink = (href, label, icon, caption) => `<a class="game-index-trail__game game-index-trail__game--captioned" href="${href}" aria-label="${label}" title="${label}">${icon}<span class="game-index-trail__caption" aria-hidden="true">${caption}</span></a>`;
const categoryIcon = name => `<span class="article-category-mark article-category-mark--${name}" aria-hidden="true"><span></span></span>`;

// The same template is used by the static site generators and the browser.
export function renderSiteTrail(pathname, label) {
  const parts = pathname.replace(/index\.html$/, '').split('/').filter(Boolean);
  const [section, category] = parts;
  let game = Object.hasOwn(gameNames, section) ? section : undefined;
  if (section === 'play-ground') {
    game = ['kifuwarabe-studio', 'match'].includes(category) ? parts[2] : category?.replace(/-commentary$/, '');
    if (!Object.hasOwn(gameNames, game)) game = undefined;
  }
  const links = [brand];
  if (section === 'play-ground' && ['lobby', 'match'].includes(category)) {
    links.push(iconLink('/play-ground/lobby/', '対局ロビー', '<img src="/assets/practice-lobby-icon-v1.png" width="40" height="40" alt="">', 'ロビー'));
  } else if (game) {
    const name = gameNames[game];
    links.push(iconLink(`/${game}/`, `${name}研究の入口`, `<img src="/assets/${game}-research-icon.png" width="40" height="40" alt="">`, name));
    if (section === game && parts.length > 2 && Object.hasOwn(categories, category) && (category !== 'development' || game === 'go')) {
      const [title, icon, caption] = categories[category];
      links.push(iconLink(`/${game}/${category}/`, `${name}の${title}`, categoryIcon(icon), caption));
    }
  } else if (section === 'dev-journal') {
    links.push(iconLink('/dev-journal/', 'きふわらべ開発通信', categoryIcon('dialogue'), '開発通信'));
    if (category === 'measurements') {
      links.push(iconLink('/dev-journal/measurements/', 'きふわらべの身体測定', '<img src="/assets/measurements-icon.png" width="40" height="40" alt="">', '身体測定'));
    } else if (category === 'bot-lot') {
      links.push(iconLink('/dev-journal/bot-lot/', '黒吉のボットロット公園', '<img src="/assets/bot-lot-icon.png" width="40" height="40" alt="">', '公園'));
      if (parts[2] === 'journal') {
        links.push(iconLink('/dev-journal/bot-lot/journal/', '黒吉のボットロット公園管理日誌', categoryIcon('record'), '管理日誌'));
      } else if (parts[2] === 'accounts') {
        links.push(iconLink('/dev-journal/bot-lot/accounts/', '黒吉のボットロット運営帳簿', categoryIcon('plan'), '運営帳簿'));
      }
    }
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
