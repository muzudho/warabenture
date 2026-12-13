export function gameIndexTrail(game, label) {
  const name = game === 'go' ? '囲碁' : '将棋';
  return `<nav class="game-index-trail" aria-label="${label}">
  <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">わ</span><span>ワラベンチャー<small>WARABENTURE</small></span></a>
  <span class="game-index-trail__separator" aria-hidden="true">›</span>
  <a class="game-index-trail__game" href="/${game}/" aria-label="${name}研究の入口"><img src="/assets/${game}-research-icon.png" width="40" height="40" alt=""></a>
</nav>`;
}
