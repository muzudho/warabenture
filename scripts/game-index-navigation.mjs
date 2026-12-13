export const gameNames = { go: '囲碁', shogi: '将棋', renju: '連珠', chess: 'チェス' };

export function gameIndexTrail(game, label, { tournament = false } = {}) {
  const brand = '<a class="brand" href="/"><span class="brand-mark" aria-hidden="true">わ</span><span>ワラベンチャー<small>WARABENTURE</small></span></a>';
  if (!game) return `<nav class="game-index-trail" aria-label="${label}">\n  ${brand}\n</nav>`;
  const name = gameNames[game];
  const archive = tournament ? `
  <span class="game-index-trail__separator" aria-hidden="true">›</span>
  <a class="game-index-trail__game" href="/${game}/official-games/" aria-label="${name}の公式戦全局集"><span class="article-category-mark article-category-mark--trophy" aria-hidden="true"><span></span></span></a>` : '';
  return `<nav class="game-index-trail${tournament ? ' game-index-trail--tournament' : ''}" aria-label="${label}">
  ${brand}
  <span class="game-index-trail__separator" aria-hidden="true">›</span>
  <a class="game-index-trail__game" href="/${game}/" aria-label="${name}研究の入口"><img src="/assets/${game}-research-icon.png" width="40" height="40" alt=""></a>${archive}
</nav>`;
}
