const covers = {
  go: 'きふわらべが碁盤をのぞき込み、黒石を打つ場所を考えている。',
  shogi: 'きふわらべが将棋盤に向かい、駒を並べて次の一手を考えている。',
};

export function addResearchCover(html, game) {
  const artwork = `<figure class="research-cover"><img src="/assets/${game}-research-cover.jpg" width="1774" height="887" alt="${covers[game]}"></figure>`;
  if (html.includes('class="research-cover"')) return html;
  if (game === 'go' && html.includes('class="chess-research-link"')) {
    html = html
      .replace(/<figure class="chess-research-link">[\s\S]*?<\/figure>\s*/, '')
      .replace('<link rel="stylesheet" href="/assets/chess.css">', '');
  }
  return html.replace('</head>', '<link rel="stylesheet" href="/assets/research-cover.css">\n</head>')
    .replace('</h1>', `</h1>\n${artwork}\n`);
}
