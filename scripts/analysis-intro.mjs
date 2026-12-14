function analysisIntro(opening, closing = 'その棋譜をください。わたしが中身を厳選して記事を書くぜ。', note = '') {
  return `<ol class="analysis-dialogue" role="list" aria-label="きふわらべと黒吉の対話">
  <li class="analysis-dialogue__turn">
    <img class="analysis-dialogue__face" src="/assets/analysis-face-kifuwarabe.png" width="48" height="48" alt="">
    <div>
      <p class="analysis-dialogue__speaker">きふわらべ</p>
      <p class="analysis-dialogue__bubble">${opening}</p>
    </div>
  </li>
  <li class="analysis-dialogue__turn analysis-dialogue__turn--kurokichi">
    <img class="analysis-dialogue__face" src="/assets/analysis-face-kurokichi.png" width="48" height="48" alt="">
    <div>
      <p class="analysis-dialogue__speaker">黒吉</p>
      <p class="analysis-dialogue__bubble">${closing}${note ? `<span class="analysis-dialogue__note">${note}</span>` : ''}</p>
    </div>
  </li>
</ol>`;
}

export function selfPlayIntro(game) {
  const dialogues = {
    go: [
      'わたしが黒と白の両方を持って、ひとりで碁を打つぜ。',
      'その棋譜をください。石の生き死にや、形が変わった一手に注目して記事を書くぜ。',
    ],
    shogi: ['わたしが先手、後手の両方を持って、１人対局するぜ。'],
    renju: [
      'わたしが黒と白の両方を持って、ひとりで連珠を打つぜ。',
      'その棋譜をください。五連をねらう手や、それを防ぐ手に注目して記事を書くぜ。',
    ],
    chess: [
      'わたしが白と黒の両方を持って、ひとりでチェスを指すぜ。',
      'その棋譜をください。王手をかわした手や、詰みにつながった手に注目して記事を書くぜ。',
    ],
  };
  return analysisIntro(...dialogues[game]);
}

export function goLiveIntro() {
  return analysisIntro('家の中からお父んのパソコンを使って、対局サーバーにつなぎ、ほかの思考エンジンと碁を打つぜ。');
}

export function officialGamesIntro(game, note) {
  const played = game === 'go' ? '打った' : '指した';
  return analysisIntro(`お父んに、大会に連れて行ってもらって${played}んだぜ。`,
    'インターネット上からその棋譜を集めました。わたしが解説記事を書くぜ。', note);
}

export function addShogiLiveIntro(html) {
  const intro = analysisIntro('家の中からお父んのパソコンを使って、リモートで他の誰か（思考エンジン）と対局するぜ。');
  return html.replace(/<\/h1>(?:\s*<ol class="analysis-dialogue"[^]*?<\/ol>)?/, `</h1>\n${intro}`);
}
