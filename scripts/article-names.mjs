// Normalize reader-facing names when articles are imported from either research repository.
export function articleNames(text) {
  return text
    .replace(/(戦訓|戦術)(?:カード)?[ \t　]*[#＃]?[ \t　]*([0-9０-９]+)/g,
      (_, category, number) => `${category === '戦訓' ? '気づき' : '作戦'}#${number.normalize('NFKC')}`)
    .replaceAll('戦訓カード', '気づきメモ')
    .replaceAll('戦術カード', '作戦ノート')
    .replaceAll('戦訓一覧', '気づきメモ一覧')
    .replaceAll('戦術一覧', '作戦ノート一覧')
    .replaceAll('このカード集の使い方', '記事の読み方')
    .replaceAll('関連する記事・カード', '関連記事')
    .replace(/(?:公開)?カード集/g, '記事一覧')
    .replaceAll('このカードは', 'この記事は')
    .replaceAll('教示をカード化', '教示を記事に整理')
    .replaceAll('観測カード', '観測メモ')
    .replaceAll('戦訓・戦術', '気づきメモ・作戦ノート')
    .replaceAll('対局記、戦訓、戦術', '対局記、気づきメモ、作戦ノート')
    .replaceAll('戦訓は失敗を繰り返さないための記録、戦術は', '気づきメモは対局で学んだことの記録、作戦ノートは')
    .replaceAll('既存の反復回避を整理した戦訓。', '既存の反復回避を整理した気づきメモ。')
    .replaceAll('関連する記事と戦術</h2>', '関連する記事と作戦ノート</h2>')
    .replaceAll('関連する戦術</h2>', '関連する作戦ノート</h2>');
}
