// These articles refer to specific historical builds. Deployment slots can be reused.
const labelsByArticle = {
  'shogi/lessons/5/index.html': [
    ['メープル８系', 'メープル＃８'],
    ['９系の初回実戦でも、合駒を選んだ', 'メープル＃９の初戦でも、合駒を選んだ'],
    ['同じ棋譜と時計で８系・９系を比較', '同じ棋譜と持ち時間でメープル＃８と＃９を比較'],
    ['９系', 'メープル＃９'],
    ['８系', 'メープル＃８'],
  ],
  'go/development/20261203-exposed-pass-comparison/index.html': [
    ['１系大会版', 'ポリプロピレン＃１（大会版）'],
  ],
  'go/development/20261203-static-life-move-comparison/index.html': [
    ['１系大会版', 'ポリプロピレン＃１（大会版）'],
  ],
  'go/game-analysis/20261204-2104-gnugo-vs-kifuwarabe/index.html': [
    ['２系と同じ実行版', '実戦で使ったポリプロピレン＃２'],
  ],
  'go/game-analysis/index.html': [
    ['２系が実戦で白H4を選び', 'ポリプロピレン＃２が実戦で白H4を選び'],
  ],
  'go/game-analysis/2026/12/index.html': [
    ['２系が実戦で白H4を選び', 'ポリプロピレン＃２が実戦で白H4を選び'],
  ],
};

export function engineBuildLabels(html, game, article) {
  const labels = labelsByArticle[`${game}/${article}`];
  if (!labels) return html;
  for (const [before, after] of labels) html = html.replaceAll(before, after);
  return html;
}
