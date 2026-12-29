import { mountLobby } from '../vendor/kifuwarabe-studio-0.6.1-dev/match/lobby.js?v=felt-1';
import { mountPracticeMatch } from '../vendor/kifuwarabe-studio-0.6.1-dev/match/match.js?v=felt-1';
import { studioGameOptions } from '../studio-game-options.js?v=20261223-reversi-practice';

const assetBase = new URL('../', import.meta.url);
const studioBase = new URL('vendor/kifuwarabe-studio-0.6.1-dev/', assetBase);
const portraitBase = new URL('match/img/', studioBase);
const root = document.querySelector('[data-practice]');
const game = root.dataset.game;
if (!game) {
  const { chess960BackRank } = await import(new URL('chess/chess960.js', studioBase).href);
  mountLobby(root, { iconBase: assetBase, portraitBase, chess960BackRank, matchPath: game => `/play-ground/match/${game}/latest/` });
} else {
  const gameOptions = ['dobutsu-shogi', 'backgammon'].includes(game)
    ? (await import(new URL(`${game}/config.js?v=felt-1`, studioBase).href)).gameOptions
    : await studioGameOptions(game);
  const boardBase = game === 'reversi' ? new URL('vendor/kifuwarabe-studio-0.6.0/', assetBase) : studioBase;
  await mountPracticeMatch(root, { game, studioBase: boardBase, portraitBase, gameOptions, lobbyUrl:'/play-ground/lobby/' });
  const notice = document.createElement('p');
  notice.className = 'practice-rules';
  notice.textContent = 'この対局ではきふわらべは学習しません。';
  root.querySelector('[data-rules]')?.after(notice);
}
